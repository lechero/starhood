import { expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { TANK_CAPACITY } from './fuel';
import { planCourse } from './navigation';
import { elapsedAt, playback } from './playback';
import { parseShipSave, restoreShip, saveShip } from './ship-save';
import { FlightSimulation } from './simulation';

const now = 1700000000000;
const save = (ship: FlightSimulation) => parseShipSave(saveShip(ship, ship.course!, now));
const load = (ship: FlightSimulation, awayMs: number) => restoreShip(save(ship), now + awayMs);
function launch(target = 'moon', epoch = J2000) {
  const ship = new FlightSimulation(sol, 'earth', epoch);
  expect(ship.execute(planCourse(sol, ship.order(target, 1)))).toBe(true);
  return ship;
}

function sameFlight(actual: FlightSimulation, expected: FlightSimulation) {
  expect(actual.state).toEqual(expected.state);
  expect(actual.attitude.angles()).toEqual(expected.attitude.angles());
  expect(actual.fuel).toBeCloseTo(expected.fuel, 8);
  expect(actual.phase).toBe(expected.phase);
  expect(actual.reference.id).toBe(expected.reference.id);
  expect(actual.clock.paused).toBe(expected.clock.paused);
  expect(actual.clock.rate).toBe(expected.clock.rate);
  expect(actual.course?.slot).toBe(expected.course?.slot);
}

it('restores every Auto phase on the original timeline and stops exactly at the berth', () => {
  const ship = launch();
  const course = ship.course!;
  const departure = save(ship);
  expect(JSON.stringify(departure)).not.toContain('samples');
  for (const stage of playback(course).stages) {
    const ms = (stage.offset + stage.duration / 2) * 1000;
    const arrived = restoreShip(departure, now + ms);
    ship.clock.elapsed = elapsedAt(course, ms / 1000);
    expect(ship.clock.elapsed).toBeCloseTo((stage.start + stage.end) / 2, 8);
    ship.sync();
    sameFlight(arrived, ship);
  }
  const docked = restoreShip(departure, now + 86400000);
  expect(docked.clock.elapsed).toBe(course.arrival);
  expect(docked.clock.paused).toBe(true);
  expect(docked.phase).toBe('arrived');
  expect(docked.reference.id).toBe('moon');
  expect(docked.fuel).toBeCloseTo(course.startFuel - course.fuelUsed, 8);
  sameFlight(load(docked, 86400000), docked);
  docked.refuel();
  expect(load(docked, 86400000).fuel).toBe(TANK_CAPACITY);
});

it('keeps the parking wait and fixed-rate motion, including a replan far from the origin', () => {
  const ship = launch('mars', 2461392.517);
  ship.clock.rate = 600;
  expect(ship.course!.departure).toBeGreaterThan(0);
  const resumed = load(ship, 100);
  ship.clock.advance(0.1);
  sameFlight(resumed, ship);
  ship.clock.elapsed = ship.course!.arrival * 0.75;
  ship.sync();
  ship.clock.paused = true;
  expect(ship.execute(planCourse(sol, ship.order('mars', 2)))).toBe(true);
  const inFlight = load(ship, 12500);
  ship.clock.elapsed += 7500;
  ship.sync();
  sameFlight(inFlight, ship);
  inFlight.clock.paused = true;
  sameFlight(load(inFlight, 86400000), inFlight);
  sameFlight(load(ship, -60000), ship);
});

it('restores a delayed second departure from the moving lunar berth without a free refill', () => {
  const ship = launch('moon', 2461401);
  ship.clock.rate = 4320000;
  ship.clock.advance(0.1);
  const onward = planCourse(sol, ship.order('mars', 1));
  expect(ship.execute(onward)).toBe(true);
  expect(ship.phase).toBe('waiting');
  sameFlight(load(ship, 0), ship);
  const arrival = load(ship, 86400000);
  expect(arrival.reference.id).toBe('mars');
  expect(arrival.fuel).toBeCloseTo(onward.startFuel - onward.fuelUsed, 8);
});

it('rejects unknown versions, impossible timings and damaged transfer vectors', () => {
  const snapshot = save(launch());
  expect(() => parseShipSave(JSON.stringify({ ...snapshot, version: 2 }))).toThrow();
  expect(() => parseShipSave(JSON.stringify({ ...snapshot, elapsed: -1 }))).toThrow();
  snapshot.course!.outbound = [0, 0, 0];
  expect(() => restoreShip(snapshot, now)).toThrow();
});

it('gives Vigil the same share of her tanks when a save is older than battles at true distances', () => {
  const ship = launch();
  const state = { ...structuredClone(ship.state), impact: null };
  ship.escort = { state, deltaV: 1500.25 };
  const written = JSON.parse(saveShip(ship, ship.course!, now));
  // What she has left now is kept to the digit, however little it is.
  expect(written.escort.tank).toBe(24_000);
  expect(restoreShip(parseShipSave(JSON.stringify(written)), now).escort).toEqual({ state, deltaV: 1500.25 });

  // An old save has no tank size in it, and hers held 1,750 m/s.
  const old = (deltaV: number) =>
    restoreShip(parseShipSave(JSON.stringify({ ...written, escort: { state, deltaV } })), now).escort!.deltaV;
  expect(old(1750)).toBe(24_000);
  expect(old(875)).toBe(12_000);
  expect(old(0)).toBe(0);
  expect(old(18_000)).toBe(18_000);
});
