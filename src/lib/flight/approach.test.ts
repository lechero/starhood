import { helmApproachOrder } from './helm-approach';
import { expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { jdFromIso } from '../astro/time';
import { type Approach } from './approach';
import { orbitOf } from './hand-helm';
import { FlightSimulation } from './simulation';
import { norm, planCourse, stationAt, type Course } from './navigation';
import { subtract } from './propagator';
import { parseShipSave, restoreShip, saveShip } from './ship-save';

const epoch = jdFromIso('2026-12-31T04:08:00Z');
const launch = () => new FlightSimulation(sol, 'earth', epoch);
const orbit: Approach = { kind: 'orbit', altitude: 800, speed: 1, retrograde: false };
const sling: Approach = { ...orbit, kind: 'sling', speed: 1.65 };
const plan = (s: FlightSimulation, target: string, approach?: Approach, slot = 0, drive = 1) =>
  planCourse(sol, { ...s.order(target, drive), constantDrive: true, destinationSlot: slot, approach,
    localApproach: target === s.reference.id });

function fly(ship: FlightSimulation, c: Course) {
  ship.clock.paused = true;
  expect(ship.execute(c)).toBe(true);
  ship.clock.elapsed = c.flip;
  ship.sync();
  const saved = parseShipSave(saveShip(ship, c, 1000));
  const resumed = restoreShip(saved, 1000);
  expect(resumed.course?.approach).toEqual(c.approach);
  expect(norm(subtract(resumed.state.position, ship.state.position))).toBeLessThan(.001);
  resumed.clock.elapsed = c.arrival;
  resumed.sync();
  expect(resumed.fuel).toBeCloseTo(c.startFuel - c.fuelUsed, 6);
  expect(resumed.reference.id).toBe(c.target);
  return resumed;
}

function read(ship: FlightSimulation) {
  const g = ship.gravity, i = g.layout.indexOf(ship.reference.id);
  const velocity = g.velocity(i * 3, ship.state.elapsed);
  return orbitOf(ship.relativePosition(), subtract(ship.state.velocity, velocity), g.mu[i], ship.reference.radiusKm);
}

it.each(['earth', 'moon', 'mars'])('arrives in a circular orbit at %s without claiming a docking', target => {
  const ship = launch();
  const c = plan(ship, target, orbit);
  const s = fly(ship, c);
  expect(s.freeFlight).toBeDefined();
  expect(s.course).toBeNull();
  const o = read(s);
  expect(o.kind).toBe('orbit');
  expect(o.altitude).toBeCloseTo(800, 4);
  expect(o.speed).toBeCloseTo(o.circular, 6);
  const restored = restoreShip(parseShipSave(saveShip(s, c, 1000)), 1000);
  restored.clock.elapsed += 300;
  restored.sync();
  expect(read(restored).altitude).toBeCloseTo(800, 0);
});

it('can change the low point and speed again from Helm, then match the moving station', () => {
  const ship = launch();
  const moon = fly(ship, plan(ship, 'moon', orbit));
  const changed = fly(moon, plan(moon, 'moon', { ...orbit, altitude: 450, speed: 1.12 }));
  expect(read(changed).periapsis).toBeCloseTo(450, 5);
  expect(read(changed).apoapsis).toBeGreaterThan(900);
  const met = fly(changed, plan(changed, 'moon', undefined, 2));
  expect(met.phase).toBe('arrived');
  const berth = stationAt(met.gravity, 'moon', met.state.elapsed, met.state.position, 2);
  expect(norm(subtract(met.state.position, berth.state.position))).toBeLessThan(.001);
  expect(norm(subtract(met.state.velocity, berth.state.velocity))).toBeLessThan(1e-8);
});

it.each(['earth', 'mars'])('flies the inbound branch before an unpowered swing around %s', target => {
  const ship = launch();
  const s = fly(ship, plan(ship, target, sling));
  expect(read(s).kind).toBe('escape');
  expect(read(s).periapsis).toBeCloseTo(800, 4);
  const fuel = s.fuel;
  let min = Infinity;
  for (let i = 0; i < 180; i++) {
    s.clock.elapsed += 10;
    s.sync();
    min = Math.min(min, read(s).altitude);
  }
  expect(min).toBeCloseTo(800, 0);
  expect(read(s).altitude).toBeGreaterThan(1200);
  expect(s.fuel).toBe(fuel);
});

it('rejects unsafe approaches', () => {
  expect(() => plan(launch(), 'moon', { ...orbit, speed: 1.6 })).toThrow(/altitude and speed/);
  expect(() => plan(launch(), 'earth', { ...sling, altitude: -1 })).toThrow(/altitude and speed/);
});

it('matches a moving station at a standoff without granting a berth', () => {
  const ship = launch();
  const c = plan(ship, 'moon', { kind: 'match' }, 4);
  const met = fly(ship, c);
  const station = stationAt(met.gravity, 'moon', met.state.elapsed, met.state.position, 4);
  expect(met.freeFlight).toBeDefined();
  expect(norm(subtract(met.state.position, station.state.position))).toBeCloseTo(10, 4);
  expect(read(met).speed).toBeCloseTo(station.orbitSpeed, 7);
  expect(read(met).altitude).toBeCloseTo(station.altitude, 5);
});

it('replaces a Mars crossing from its actual position and remaining tank, with no free impulse', () => {
  const ship = launch();
  const c = plan(ship, 'mars');
  expect(ship.execute(c)).toBe(true);
  ship.clock.elapsed = (c.cutoff + c.brake) / 2;
  ship.sync();
  const start = structuredClone(ship.state);
  const fuel = ship.fuel;
  const order = helmApproachOrder(ship);
  const revised = planCourse(sol, { ...order, approach: { ...orbit, retrograde: true } });
  expect(revised.samples[0]).toMatchObject({ elapsed: start.elapsed, position: start.position, velocity: start.velocity });
  expect(revised.startFuel).toBe(fuel);
  expect(ship.execute(revised)).toBe(false);
  const met = fly(ship, revised);
  expect(read(met).periapsis).toBeCloseTo(800, 4);
  expect(helmApproachOrder(met).approach).toEqual({ ...orbit, retrograde: true });
});

it('does not silently change a capture after the clock moves', () => {
  const ship = launch();
  const c = plan(ship, 'moon', orbit);
  ship.clock.elapsed += 3;
  ship.sync();
  expect(ship.execute(c)).toBe(false);
  expect(ship.course).toBeNull();
});
