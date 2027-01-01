import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { TANK_CAPACITY } from '../lib/flight/fuel';
import { norm, planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { parseShipSave, saveShip } from '../lib/flight/ship-save';
import { livingSol } from '../lib/world/system';
import { capitals, fleetFor, fleetKey, fleetPositions } from './capitals';
import { ShipSession } from './ship-session';

// Run the deck's own clock until she is there, as frames would.
function fly(session: ShipSession, until: number) {
  const { ship } = session;
  const phases: string[] = [];
  for (let frame = 0; frame < 20_000 && ship.clock.elapsed < until; frame++) {
    session.advance(1 / 30);
    if (phases.at(-1) !== ship.phase) phases.push(ship.phase);
    if (ship.clock.paused) throw new Error('The clock stopped at ' + ship.clock.elapsed + ' in ' + ship.phase);
  }
  return phases;
}
// Aurora off Neptune, where the Jung line lies: flown out from the yard on the
// one course every such session shares, docked at the ring and refuelled.
let outbound: ReturnType<typeof planCourse> | undefined;
function atNeptune() {
  const session = new ShipSession(() => {}, J2000);
  const { ship } = session;
  outbound ??= planCourse(livingSol, { ...ship.order('neptune', 1), constantDrive: true });
  if (!ship.execute(outbound)) throw new Error('Aurora has no course to Neptune');
  ship.clock.elapsed = outbound.arrival + 10;
  ship.sync();
  if (ship.reference.id !== 'neptune' || !ship.refuel()) throw new Error('Aurora is not docked at Neptune');
  return session;
}
// Where a hull is from Aurora, and how fast she moves against it.
function against(session: ShipSession, key: string) {
  const s = session.snapshot();
  const ring = s.orbitFor('earth');
  const contact = fleetPositions(s, ring).find((p) => fleetKey(p.ship) === key)!;
  const position = contact.offset.map((x, i) => x + ring.position[i]);
  const velocity = contact.tangent.map((v, i) => ring.velocity[i] + (v * 2 * Math.PI) / contact.period);
  return {
    range: norm(subtract(s.state.position, position as [number, number, number])),
    speed: norm(subtract(s.state.velocity, velocity as [number, number, number])),
  };
}

it('flies Aurora from the yard to a ship and keeps company astern of her', () => {
  const session = new ShipSession(() => {}, J2000);
  const { ship } = session;
  expect(session.snapshot().berth?.name).toBe('Meridian Yard');
  const quote = session.flyTo('fleet/intrepid');
  if (!quote.ok) throw new Error(quote.reason);
  expect(quote.name).toBe('Intrepid');
  expect(session.nav.planning).toBe(false);
  expect(ship.clock.paused).toBe(false);
  // Under way she is bound for the ship, at no berth, and takes no second order.
  session.advance(1 / 30);
  const bound = session.snapshot();
  expect(bound.passage).toMatchObject({ to: 'fleet/intrepid', name: 'Intrepid', state: 'underway' });
  expect(bound.berth).toBeUndefined();
  expect(bound.local).toBeNull();
  expect(bound.destination).toBeNull();
  expect(bound.meeting?.name).toBe('Intrepid');
  expect(bound.orbit?.host.id).toBe('earth');
  expect(session.flyTo('fleet/vigil')).toMatchObject({ ok: false, reason: 'Aurora is under way. Wait for her to arrive' });
  expect(session.dispatchFreight({ kind: 'buy', kg: 1 } as never)).toBe(false);

  const arrival = quote.legs.at(-1)!.arrival;
  const phases = fly(session, arrival + 1);
  expect(phases).toEqual(expect.arrayContaining(['accelerating', 'coasting', 'flipping', 'braking', 'parked']));
  const there = session.snapshot();
  expect(there.passage).toMatchObject({ to: 'fleet/intrepid', state: 'keeping' });
  expect(there.keeping).toEqual({ to: 'fleet/intrepid', name: 'Intrepid' });
  expect(there.berth).toBeUndefined();
  expect(there.local).toBeNull();
  expect(there.course).toBeNull();
  expect(there.fuel).toBeCloseTo(TANK_CAPACITY - quote.fuel, 6);
  const { range, speed } = against(session, 'fleet/intrepid');
  expect(range).toBeGreaterThan(4.9);
  expect(range).toBeLessThan(12);
  expect(there.passage!.range).toBeCloseTo(range, 6);
  // Two hulls a few km apart on one circle head a hair apart. The range holds.
  expect(speed).toBeLessThan(0.005);
  // An hour on she has not drifted from her station.
  fly(session, arrival + 3600);
  expect(against(session, 'fleet/intrepid').range).toBeCloseTo(range, 3);
  expect(session.flyTo('fleet/intrepid')).toMatchObject({ ok: false, reason: 'Aurora already keeps company with Intrepid' });
  expect(session.dispatchFreight({ kind: 'buy', kg: 1 } as never)).toBe(false);

  // The save puts her back astern of the ship, on the same clock.
  const saved = parseShipSave(saveShip(ship, session.nav, 1000));
  expect(saved.course).toBeNull();
  expect(saved.passage).toMatchObject({ to: 'fleet/intrepid', name: 'Intrepid', world: 'earth' });
  const resumed = new ShipSession(() => {}, saved, 1000);
  expect(resumed.ship.state.position).toEqual(ship.state.position);
  expect(resumed.snapshot().passage).toMatchObject({ state: 'keeping', name: 'Intrepid' });
  expect(resumed.ship.fuel).toBeCloseTo(ship.fuel, 6);
});

// Round Earth she meets a ship of her own fleet. The Jung destroyer lies off
// Neptune now, and is met there the same way.
it.each([
  ['earth', 'Defender', 'fleet/defender', 'Meridian 04'],
  ['neptune', 'Jung destroyer', 'fleet/jung-destroyer', 'Triton 04'],
])(
  'flies on from a ship round %s to a station of the ring and docks there',
  (world, name, hull, berth) => {
    const session = world === 'earth' ? new ShipSession(() => {}, J2000) : atNeptune();
    const out = session.flyTo(hull);
    if (!out.ok) throw new Error(out.reason);
    fly(session, out.legs.at(-1)!.arrival + 60);
    expect(session.snapshot().keeping).toEqual({ to: hull, name });
    const station = 'station/' + world + '/3';
    const back = session.flyTo(station);
    if (!back.ok) throw new Error(back.reason);
    expect(back.name).toBe(berth);
    fly(session, back.legs.at(-1)!.arrival + 1);
    const docked = session.snapshot();
    expect(session.ship.phase).toBe('arrived');
    expect(docked.passage).toBeUndefined();
    expect(docked.berth?.name).toBe(berth);
    expect(docked.local?.port.name).toBe(berth);
    expect(docked.local?.range).toBe(0);
    expect(session.flyTo(station)).toMatchObject({ ok: false, reason: 'Aurora is docked at ' + berth });
    expect(session.ship.refuel()).toBe(true);
    // Docked and refuelled survives the save, and she can plot on from the berth.
    const saved = parseShipSave(saveShip(session.ship, session.nav, 1000));
    expect(saved.refueled).toBe(true);
    const resumed = new ShipSession(() => {}, saved, 1000);
    expect(resumed.ship.phase).toBe('arrived');
    expect(resumed.ship.fuel).toBe(TANK_CAPACITY);
    expect(resumed.snapshot().berth?.name).toBe(berth);
    expect(resumed.ship.order('moon', 1).stationSlot).toBe(3);
  },
  60_000,
);

it('goes round the world in legs without stopping the clock, and picks the flight up from a save', () => {
  const session = new ShipSession(() => {}, J2000);
  // From the yard this ship is past the world. No single run reaches her.
  const quote = session.flyTo('fleet/vigil');
  if (!quote.ok) throw new Error(quote.reason);
  expect(quote.legs.length).toBeGreaterThan(1);
  const [first] = quote.legs;
  const last = quote.legs.at(-1)!;
  fly(session, (first.departure + first.arrival) / 2);
  const mid = session.snapshot();
  expect(mid.passage).toMatchObject({ name: 'Vigil', state: 'underway', arrival: last.arrival });
  const saved = parseShipSave(saveShip(session.ship, session.nav, 5000));
  expect(saved.passage?.legs).toHaveLength(quote.legs.length);
  const resumed = new ShipSession(() => {}, saved, 5000);
  expect(norm(subtract(resumed.ship.state.position, session.ship.state.position))).toBeLessThan(1e-6);
  expect(resumed.ship.route.map((leg) => leg.course.arrival)).toEqual(quote.legs.map((leg) => leg.arrival));
  expect(resumed.ship.fuel).toBeCloseTo(session.ship.fuel, 6);
  // Through the turn between the legs and on to the ship.
  fly(resumed, last.arrival + 1);
  expect(resumed.snapshot().passage).toMatchObject({ name: 'Vigil', state: 'keeping' });
  expect(against(resumed, 'fleet/vigil').range).toBeLessThan(12);
  expect(resumed.ship.fuel).toBeCloseTo(TANK_CAPACITY - quote.fuel, 6);
});

it('finds a flight from the yard to every ship round Earth', () => {
  const session = new ShipSession(() => {}, J2000);
  const round = fleetFor('earth');
  expect(round.length).toBeGreaterThan(0);
  for (const ship of round) {
    const quote = session.quotePassage(fleetKey(ship));
    if (!quote.ok) throw new Error(ship.name + ': ' + quote.reason);
    expect(quote.seconds).toBeLessThan(5 * 3600);
    expect(quote.fuel).toBeLessThan(TANK_CAPACITY / 2);
  }
  // A harder push is asked for without touching the setting: sooner there, for more fuel.
  const [easy, hard] = [1, 3].map((drive) => session.quotePassage(fleetKey(round[0]), drive));
  if (!easy.ok || !hard.ok) throw new Error('No passage');
  expect(hard.seconds).toBeLessThan(easy.seconds);
  expect(hard.fuel).toBeGreaterThan(easy.fuel);
  expect(hard.legs[0].drive).toBe(3);
  expect(session.quotePassage('station/earth/yard')).toMatchObject({ ok: false });
  expect(session.quotePassage('station/moon/2')).toMatchObject({ ok: false });
  const elsewhere = { ok: false, reason: 'Aurora can fly to a ship or a station of Earth' };
  expect(session.quotePassage('fleet/nobody')).toMatchObject(elsewhere);
  // A hull that circles another world is out of a passage's reach, and no Jung hull circles this one.
  const away = capitals.filter((ship) => !round.includes(ship));
  expect(away.filter((ship) => ship.faction === 'Jung')).toEqual(capitals.filter((ship) => ship.faction === 'Jung'));
  for (const ship of away) expect(session.quotePassage(fleetKey(ship)), ship.name).toMatchObject(elsewhere);
});

it('finds a flight from a berth at Neptune to every ship of the Jung line there', () => {
  const session = atNeptune();
  const line = fleetFor('neptune');
  expect(line.map((ship) => ship.hull)).toContain('ton-emora');
  // The ring is four times as wide as Earth's, so a flight is longer. One tank still makes it.
  for (const ship of line) {
    const quote = session.quotePassage(fleetKey(ship));
    if (!quote.ok) throw new Error(ship.name + ': ' + quote.reason);
    expect(quote.seconds).toBeLessThan(12 * 3600);
    expect(quote.fuel).toBeLessThan(TANK_CAPACITY);
  }
  const elsewhere = { ok: false, reason: 'Aurora can fly to a ship or a station of Neptune' };
  // The pickets lie off Uranus and the fleet off Earth.
  expect(session.quotePassage('fleet/jung-frigate')).toMatchObject(elsewhere);
  expect(session.quotePassage('fleet/vigil')).toMatchObject(elsewhere);
}, 60_000);
