import { SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { openFleetBook } from '../lib/vessel/fleet-book';
import { engagementId, interceptPhase, type Intercept } from '../lib/vessel/orders';
import { runShare } from '../lib/vessel/traffic';
import { burnSeconds, flightSeconds } from '../lib/world/forces';
import { fleetKey, fleetPositions, shipOf, type Capital } from './capitals';
import { fleetObserver } from './fleet-observer';
import { harbour, lookAhead } from './harbour';
import type { DeckStatus } from './ship-ports';
import { commandable, fleetHost, rosterFor } from './vessel-roster';

// Vigil is Aurora's physical escort in the battle simulation. The other
// armed command hulls can leave the home fleet independently. The Simurgh
// stays home: a carrier does not go after a raider without her wing.
const posted = ['vigil', 'simurgh'];
const responders = rosterFor(fleetHost).filter((v) => commandable(v) && v.battery && !posted.includes(v.id));
export type Patrol = {
  order: Intercept;
  ship: Capital;
  phase: Exclude<ReturnType<typeof interceptPhase>, 'home'>;
  progress: number;
  remaining: number;
  station?: {
    offset: Vec3;
    tangent: Vec3;
    period: number;
    separation: number;
    contact: { offset: Vec3; velocity: Vec3 };
  };
};

function assignment(order: Intercept, now: number) {
  switch (interceptPhase(order, now)) {
    case 'outbound': return 'En route to ' + order.name;
    case 'shadowing': return 'Intercepting ' + order.name;
    case 'returning': return order.returnLeg?.outcome === 'disabled' ? 'Disabled · recovering' : 'Returning to Earth';
  }
}

export function interceptOptions(s: DeckStatus) {
  const book = openFleetBook();
  return responders.map((v) => ({
    ship: v.capital!,
    drive: v.drive!.g,
    patrol: book.intercept(v.id, s.state.elapsed),
    hold:
      s.passage?.to === fleetKey(v.capital!) || s.plot?.to === fleetKey(v.capital!)
        ? 'Meeting Aurora'
        : book.dispatchHold(v.id, s.state.elapsed),
  })).map((entry) => ({
    ...entry,
    hold: entry.patrol ? assignment(entry.patrol, s.state.elapsed) : entry.hold,
  }));
}

// Vigil has a real berth beside Aurora. The task force has its own postings
// under individual unit IDs, even when two ships use the same hull model.
export function escortRoster(s: DeckStatus) {
  return [
    { ship: shipOf('fleet/vigil')!, hold: 'Posted to Aurora', left: undefined },
    ...interceptOptions(s).map(({ ship, hold, patrol }) => ({
      ship,
      hold,
      left: patrol && (patrol.returnLeg?.home ?? patrol.arrive) > s.state.elapsed
        ? (patrol.returnLeg?.home ?? patrol.arrive) - s.state.elapsed
        : undefined,
    })),
  ];
}

// Use the same drive timetable as scheduled traffic. Iterate the destination
// ephemeris because even Jupiter moves considerably during the crossing.
export function interceptTime(s: DeckStatus, world: string, drive: number) {
  const sky = harbour(s).world;
  const now = s.state.elapsed;
  const from = sky.centre(fleetHost, now);
  let seconds = 0;
  for (let i = 0; i < 8; i++) {
    const range = Math.hypot(...subtract(sky.centre(world, now + seconds), from));
    const next = flightSeconds(range, drive);
    if (Math.abs(next - seconds) < 1) {
      seconds = next;
      break;
    }
    seconds = next;
  }
  const range = Math.hypot(...subtract(sky.centre(world, now + seconds), from));
  return { seconds: Math.ceil(seconds), burn: burnSeconds(range, drive) };
}

function contactAt(s: DeckStatus, world: string, id: string) {
  if (id.startsWith('fleet/')) {
    const hull = rosterFor(world).find((v) => v.authority === 'hostile' && v.capital && fleetKey(v.capital) === id);
    if (hull?.capital) return { name: hull.name, ship: hull.capital };
  } else {
    const pirate = harbour(s).sightings.find((v) => v.kind === 'pirate' && v.host === world && v.id === id);
    if (pirate) return { name: pirate.name, ship: undefined };
  }
}

// Resolve the actual contact again when the order is committed. A selection
// made before the clock moved or another tab dispatched a ship can be stale.
export function dispatchIntercept(s: DeckStatus, world: string, target: string, hull: string | string[]) {
  if (s.preview) return false;
  const book = openFleetBook();
  const issued = s.state.elapsed;
  const epoch = s.jd - issued / SECONDS_PER_DAY;
  book.sight(epoch);
  const options = interceptOptions(s);
  const name = contactAt(s, world, target)?.name;
  if (!name || !s.bodies.some((b) => b.body.id === world)) return false;
  const orders: Intercept[] = [];
  for (const id of typeof hull === 'string' ? [hull] : hull) {
    const option = options.find((v) => v.ship.hull === id);
    if (!option || option.hold) return false;
    const { seconds, burn } = interceptTime(s, world, option.drive);
    orders.push({ hull: id, world, target, name, issued, arrive: issued + seconds, burn });
  }
  return book.dispatchGroup(orders, epoch);
}

// Keep station just outside the contact's track. Pirate fixes come from
// the moving traffic schedule, Jung fixes from their orbital elements.
function shadow(s: DeckStatus, order: Intercept) {
  // Adjacent patrol slots share the orbit without stacking hulls on the chart.
  const slot = responders.findIndex((v) => v.id === order.hull);
  const bearing = 0.13 + slot * 0.055;
  const ring = s.orbitFor(order.world);
  const target = shipOf(order.target);
  if (target) {
    const fix = fleetPositions(s, ring).find((p) => fleetKey(p.ship) === order.target);
    if (!fix) return;
    const turn = (a: Vec3, b: Vec3) => a.map((v, i) => v * Math.cos(bearing) - b[i] * Math.sin(bearing)) as Vec3;
    const offset = turn(fix.offset, fix.tangent);
    return {
      period: fix.period,
      separation: Math.hypot(...subtract(offset, fix.offset)),
      offset,
      tangent: turn(fix.tangent, fix.offset.map((v) => -v) as Vec3),
      // The contact herself, in km and km/s about her world.
      contact: { offset: fix.offset, velocity: fix.tangent.map((v) => (v * TAU) / fix.period) as Vec3 },
    };
  }
  const traffic = harbour(s);
  const seen = traffic.sightings.find((v) => v.id === order.target && v.host === order.world);
  if (!seen) return;
  const [a, b] = traffic.making(seen, order.world);
  const outside = (v: Vec3) => v.map((x) => (1.07 + 0.04 * slot) * x) as Vec3;
  const offset = outside(a);
  const tangent = subtract(outside(b), offset).map((v) => (v * ring.period) / (TAU * lookAhead)) as Vec3;
  return {
    period: ring.period,
    offset,
    tangent,
    separation: Math.hypot(...subtract(offset, a)),
    contact: { offset: a, velocity: subtract(b, a).map((v) => v / lookAhead) as Vec3 },
  };
}

export function patrolPicture(s: DeckStatus, orders: Intercept[]): Patrol[] {
  const now = s.state.elapsed;
  return orders.flatMap((order) => {
    const vessel = responders.find((v) => v.id === order.hull);
    if (!vessel || !s.bodies.some((b) => b.body.id === order.world)) return [];
    const phase = interceptPhase(order, now);
    if (phase === 'home') return [];
    const back = phase === 'returning' ? order.returnLeg : undefined;
    const duration = order.arrive - order.issued;
    const seconds = back ? back.home - now : now - order.issued;
    // Only the two interplanetary burns matter at this scale.
    const burn = order.burn;
    const progress = runShare(seconds / duration, burn / duration);
    return [
      {
        ship: vessel.capital!,
        order,
        phase,
        progress,
        remaining: Math.max(0, (back?.home ?? order.arrive) - now),
        station: phase === 'shadowing' ? shadow(s, order) : undefined,
      },
    ];
  });
}

// Arrival alone does not provide a firing solution. Reacquire
// the assigned contact and the responder's orbital frame at handoff.
export function interceptCommand(s: DeckStatus, order: Intercept) {
  if (
    s.preview ||
    s.state.impact ||
    order.returnLeg ||
    s.state.elapsed < order.arrive ||
    openFleetBook().intercept(order.hull, s.state.elapsed) !== order
  )
    return;
  const patrol = s.patrols?.find((p) => p.order === order);
  if (!patrol?.station || patrol.phase !== 'shadowing') return;
  const observer = fleetObserver(s, patrol.ship);
  const drive = responders.find((v) => v.id === order.hull)?.drive;
  if (!observer || !drive || observer.ship.id !== order.world) return;
  const contact = contactAt(s, order.world, order.target);
  if (!contact) return;
  const members = (s.patrols ?? []).flatMap((p) => {
    if (
      !p.station ||
      p.phase !== 'shadowing' ||
      engagementId(p.order) !== engagementId(order) ||
      openFleetBook().intercept(p.order.hull, s.state.elapsed) !== p.order
    )
      return [];
    const engine = responders.find((v) => v.id === p.ship.hull)?.drive;
    return engine ? [{ order: p.order, ship: p.ship, drive: engine }] : [];
  });
  return {
    order,
    observer,
    drive,
    members,
    target: contact.ship,
    fix: patrol.station.contact,
    world: s.orbitFor(order.world).host.name,
  };
}
export type InterceptCommand = NonNullable<ReturnType<typeof interceptCommand>>;
