import { SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { openFleetBook } from '../lib/vessel/fleet-book';
import { interceptPhase, type Intercept } from '../lib/vessel/orders';
import { runShare } from '../lib/vessel/traffic';
import { burnSeconds, flightSeconds } from '../lib/world/forces';
import { fleetKey, fleetPositions, shipOf, type Capital } from './capitals';
import { harbour, lookAhead } from './harbour';
import type { DeckStatus } from './ship-ports';
import { commandable, fleetHost, rosterFor } from './vessel-roster';

// Vigil is Aurora's physical escort in the battle simulation. The other
// armed command hulls can leave the home fleet independently.
const responders = rosterFor(fleetHost).filter((v) => commandable(v) && v.battery && v.id !== 'vigil');
export type Patrol = {
  order: Intercept;
  ship: Capital;
  phase: Exclude<ReturnType<typeof interceptPhase>, 'home'>;
  progress: number;
  remaining: number;
  station?: { offset: Vec3; tangent: Vec3; period: number; separation: number };
};

export function interceptOptions(s: DeckStatus) {
  const book = openFleetBook();
  return responders.map((v) => ({
    ship: v.capital!,
    drive: v.drive!.g,
    hold:
      s.passage?.to === fleetKey(v.capital!) || s.plot?.to === fleetKey(v.capital!)
        ? 'Meeting Aurora'
        : book.dispatchHold(v.id, s.state.elapsed),
  }));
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

// Resolve the actual contact again when the order is committed. A selection
// made before the clock moved or another tab dispatched a ship can be stale.
export function dispatchIntercept(s: DeckStatus, world: string, target: string, hull: string) {
  if (s.preview) return false;
  const book = openFleetBook();
  const issued = s.state.elapsed;
  const epoch = s.jd - issued / SECONDS_PER_DAY;
  book.sight(epoch);
  const option = interceptOptions(s).find((v) => v.ship.hull === hull);
  if (!option || option.hold) return false;
  const name = target.startsWith('fleet/')
    ? rosterFor(world).find((v) => v.authority === 'hostile' && v.capital && fleetKey(v.capital) === target)?.name
    : harbour(s).sightings.find((v) => v.kind === 'pirate' && v.host === world && v.id === target)?.name;
  if (!name || !s.bodies.some((b) => b.body.id === world)) return false;
  const { seconds, burn } = interceptTime(s, world, option.drive);
  return book.dispatch({ hull, world, target, name, issued, arrive: issued + seconds, burn }, epoch);
}

// Keep station just outside the contact's track. Pirate fixes come from
// the moving traffic schedule, Jung fixes from their orbital elements.
function shadow(s: DeckStatus, order: Intercept) {
  const ring = s.orbitFor(order.world);
  const target = shipOf(order.target);
  if (target) {
    const fix = fleetPositions(s, ring).find((p) => fleetKey(p.ship) === order.target);
    if (!fix) return;
    const turn = (a: Vec3, b: Vec3) => a.map((v, i) => v * Math.cos(0.13) - b[i] * Math.sin(0.13)) as Vec3;
    const offset = turn(fix.offset, fix.tangent);
    return {
      period: fix.period,
      separation: Math.hypot(...subtract(offset, fix.offset)),
      offset,
      tangent: turn(fix.tangent, fix.offset.map((v) => -v) as Vec3),
    };
  }
  const traffic = harbour(s);
  const seen = traffic.sightings.find((v) => v.id === order.target && v.host === order.world);
  if (!seen) return;
  const [a, b] = traffic.making(seen, order.world);
  const outside = (v: Vec3) => v.map((x) => 1.07 * x) as Vec3;
  const offset = outside(a);
  const tangent = subtract(outside(b), offset).map((v) => (v * ring.period) / (TAU * lookAhead)) as Vec3;
  return { period: ring.period, offset, tangent, separation: Math.hypot(...subtract(offset, a)) };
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
