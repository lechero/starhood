import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000, TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { G } from './controls';
import { TANK_CAPACITY, availableDeltaV, propellant } from './fuel';
import {
  CAST_OFF_SPEED,
  DOCK_RANGE_KM,
  DOCK_SPEED,
  burnAxes,
  burnDirection,
  burnFrame,
  comeAbout,
  dockingWindow,
  flyHand,
  orbitOf,
  pathAhead,
  predictPath,
  type BurnAxis,
} from './hand-helm';
import { Propagator, subtract } from './propagator';
import { FlightSimulation } from './simulation';

const norm = (v: Vec3) => Math.hypot(...v);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Aurora on the station ring of Earth, cast off and coasting.
function adrift() {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  expect(sim.castOff(null)).toBe(true);
  sim.clock.paused = false;
  return sim;
}
const earth = (sim: FlightSimulation) => sim.gravity.layout.indexOf('earth');
// Her orbit about Earth as the helm reads it.
function orbit(sim: FlightSimulation) {
  const g = sim.gravity;
  const i = earth(sim);
  g.seek(sim.state.elapsed);
  const r = subtract(sim.state.position, g.position(3 * i));
  const v = subtract(sim.state.velocity, g.velocity(3 * i, sim.state.elapsed));
  return orbitOf(r, v, g.mu[i], g.layout.nodes[i].body.radiusKm);
}
// Run the clock on, as the deck does, with the drive along one direction.
// Gives back what the tank paid, as a change of speed.
function burn(sim: FlightSimulation, axis: BurnAxis, seconds: number, g = 1) {
  const tank = availableDeltaV(sim.fuel);
  expect(sim.setBurn({ axis, g })).toBe(true);
  // Come about first, so the whole of `seconds` is under thrust.
  for (let n = 0; n < 400 && sim.freeFlight?.turning !== false; n++) {
    sim.clock.elapsed += 0.5;
    sim.sync();
  }
  const from = sim.clock.elapsed;
  while (sim.clock.elapsed < from + seconds - 1e-9) {
    sim.clock.elapsed = Math.min(from + seconds, sim.clock.elapsed + 1);
    sim.sync();
  }
  sim.setBurn();
  return tank - availableDeltaV(sim.fuel);
}

describe('the six directions of an orbit', () => {
  const r: Vec3 = [7000, 0, 0];
  const v: Vec3 = [0, 7.5, 0];
  it('are square to one another, with radial out away from the world', () => {
    const { prograde, normal, radialOut } = burnFrame(r, v);
    expect(prograde).toEqual([0, 1, 0]);
    expect(normal[2]).toBeCloseTo(1, 12);
    expect(radialOut[0]).toBeCloseTo(1, 12);
    expect(dot(prograde, normal)).toBeCloseTo(0, 12);
    expect(dot(prograde, radialOut)).toBeCloseTo(0, 12);
  });
  it('come in opposite pairs', () => {
    for (let i = 0; i < burnAxes.length; i += 2) {
      const a = burnDirection(burnAxes[i], r, v);
      const b = burnDirection(burnAxes[i + 1], r, v);
      expect(norm(a)).toBeCloseTo(1, 12);
      expect(dot(a, b)).toBeCloseTo(-1, 12);
    }
  });
  it('keep a frame when she falls straight down', () => {
    const { prograde, normal, radialOut } = burnFrame(r, [-3, 0, 0]);
    for (const axis of [prograde, normal, radialOut]) expect(norm(axis)).toBeCloseTo(1, 12);
    expect(dot(prograde, normal)).toBeCloseTo(0, 12);
  });
  it('bring the bow round by the angle asked, also from dead astern', () => {
    const quarter = comeAbout([1, 0, 0], [0, 1, 0], Math.PI / 6);
    expect(Math.acos(dot(quarter, [1, 0, 0]))).toBeCloseTo(Math.PI / 6, 10);
    expect(Math.acos(dot(quarter, [0, 1, 0]))).toBeCloseTo(Math.PI / 3, 10);
    const astern = comeAbout([1, 0, 0], [-1, 0, 0], Math.PI / 6);
    expect(norm(astern)).toBeCloseTo(1, 12);
    expect(Math.acos(dot(astern, [1, 0, 0]))).toBeCloseTo(Math.PI / 6, 10);
    expect(comeAbout([1, 0, 0], [0, 1, 0], 2)).toEqual([0, 1, 0]);
  });
});

describe('reading an orbit', () => {
  const mu = 398600.4418;
  it('gives a round orbit its height, speed and time once round', () => {
    const r = 13700;
    const speed = Math.sqrt(mu / r);
    const o = orbitOf([r, 0, 0], [0, speed, 0], mu, 6371);
    expect(o.kind).toBe('orbit');
    expect(o.periapsis).toBeCloseTo(r - 6371, 5);
    expect(o.apoapsis).toBeCloseTo(r - 6371, 5);
    expect(o.period).toBeCloseTo(TAU * Math.sqrt(r ** 3 / mu), 3);
    expect(o.eccentricity).toBeCloseTo(0, 9);
    expect(o.escape / o.circular).toBeCloseTo(Math.SQRT2, 12);
  });
  it('tells an orbit that meets the ground from one that leaves', () => {
    const slow = orbitOf([13700, 0, 0], [0, 2, 0], mu, 6371);
    expect(slow.kind).toBe('impact');
    expect(slow.periapsis).toBeLessThan(0);
    const fast = orbitOf([13700, 0, 0], [0, 9, 0], mu, 6371);
    expect(fast.kind).toBe('escape');
    expect(fast.apoapsis).toBe(Infinity);
    expect(fast.period).toBe(Infinity);
    // Past the low point of an open path she is leaving, however low it was.
    expect(orbitOf([13700, 0, 0], [9, 0.5, 0], mu, 6371).kind).toBe('escape');
    expect(orbitOf([13700, 0, 0], [-9, 0.5, 0], mu, 6371).kind).toBe('impact');
  });
});

describe('the helm in hand', () => {
  it('casts off into the orbit she was berthed on, a push clear of it', () => {
    const docked = new FlightSimulation(sol, 'earth', J2000);
    const before = structuredClone(docked.state);
    const sim = adrift();
    expect(sim.phase).toBe('coasting');
    expect(sim.freeFlight?.fromSlot).toBeNull();
    expect(sim.state.position).toEqual(before.position);
    expect(norm(subtract(sim.state.velocity, before.velocity))).toBeCloseTo(CAST_OFF_SPEED, 9);
    expect(sim.fuel).toBeCloseTo(TANK_CAPACITY - propellant(TANK_CAPACITY, CAST_OFF_SPEED), 6);
    const o = orbit(sim);
    expect(o.kind).toBe('orbit');
    expect(o.apoapsis - o.periapsis).toBeLessThan(60);
    // Once away she cannot cast off again, and takes no berth by herself.
    expect(sim.castOff(null)).toBe(false);
  });

  it('keeps the orbit while the drive is dark', () => {
    const sim = adrift();
    const start = orbit(sim);
    sim.clock.elapsed += start.period / 2;
    sim.sync();
    const half = orbit(sim);
    expect(half.periapsis).toBeCloseTo(start.periapsis, -1);
    expect(half.apoapsis).toBeCloseTo(start.apoapsis, -1);
    expect(sim.fuel).toBeCloseTo(TANK_CAPACITY - propellant(TANK_CAPACITY, CAST_OFF_SPEED), 6);
  });

  it('raises the far side of the orbit with a prograde burn and pays for it', () => {
    const sim = adrift();
    const start = orbit(sim);
    const deltaV = burn(sim, 'prograde', 30);
    const after = orbit(sim);
    expect(after.kind).toBe('orbit');
    expect(after.apoapsis).toBeGreaterThan(start.apoapsis + 1500);
    // The low side stays about where she burned.
    expect(Math.abs(after.periapsis - start.periapsis)).toBeLessThan(120);
    expect(after.period).toBeGreaterThan(start.period);
    // Thirty seconds at one g, and the half second the last of the turn took.
    expect(deltaV).toBeGreaterThanOrEqual(30 * G - 1e-9);
    expect(deltaV).toBeLessThan(31 * G);
    // What the tank paid is the speed she gained.
    expect(after.speed - start.speed).toBeCloseTo(deltaV, 2);
    expect(sim.burn).toBe(0);
  });

  it('lowers the far side with a retrograde burn, and turns to do it', () => {
    const sim = adrift();
    const start = orbit(sim);
    const bow = sim.attitude.forward.clone();
    expect(sim.setBurn({ axis: 'retrograde', g: 1 })).toBe(true);
    sim.clock.elapsed += 1;
    sim.sync();
    // The bow is the other way round. She comes about before the drive lights.
    expect(sim.freeFlight?.turning).toBe(true);
    expect(sim.burn).toBe(0);
    burn(sim, 'retrograde', 30);
    expect(sim.attitude.forward.dot(bow)).toBeLessThan(-0.99);
    const after = orbit(sim);
    expect(after.periapsis).toBeLessThan(start.periapsis - 1500);
    expect(Math.abs(after.apoapsis - start.apoapsis)).toBeLessThan(120);
  });

  it('leaves the world when she burns past escape speed', () => {
    const sim = adrift();
    const start = orbit(sim);
    burn(sim, 'prograde', (1.02 * (start.escape - start.speed)) / G);
    const after = orbit(sim);
    expect(after.kind).toBe('escape');
    expect(after.speed).toBeGreaterThan(after.escape);
  });

  it('tilts the orbit with a normal burn and leaves its size nearly alone', () => {
    const sim = adrift();
    const g = sim.gravity;
    const plane = () => {
      g.seek(sim.state.elapsed);
      const i = earth(sim);
      return burnFrame(
        subtract(sim.state.position, g.position(3 * i)),
        subtract(sim.state.velocity, g.velocity(3 * i, sim.state.elapsed)),
      ).normal;
    };
    const before = plane();
    const start = orbit(sim);
    burn(sim, 'normal', 20);
    const tilt = Math.acos(dot(before, plane()));
    expect(tilt).toBeGreaterThan(0.02);
    expect(Math.abs(orbit(sim).period - start.period) / start.period).toBeLessThan(0.02);
  });

  it('does nothing while the clock stands still', () => {
    const sim = adrift();
    sim.setBurn({ axis: 'prograde', g: 1 });
    const before = structuredClone(sim.state);
    const tank = sim.fuel;
    sim.sync();
    sim.sync();
    expect(sim.state).toEqual(before);
    expect(sim.fuel).toBe(tank);
    // The order stands, and is flown once the clock runs.
    expect(sim.freeFlight?.burn).toEqual({ axis: 'prograde', g: 1 });
  });

  it('burns the tank dry and then coasts', () => {
    const sim = adrift();
    const g = new Propagator(sol, J2000);
    const state = structuredClone(sim.state);
    const fuel = 5;
    const reach = availableDeltaV(fuel);
    const bow = sim.attitude.forward.toArray() as Vec3;
    const flown = flyHand(g, state, fuel, { axis: 'prograde', g: 1 }, state.elapsed + 600, sim.references, bow);
    expect(flown.fuel).toBe(0);
    expect(flown.spent).toBeCloseTo(reach, 9);
    expect(flown.acceleration).toEqual([0, 0, 0]);
    expect(state.elapsed).toBeCloseTo(sim.state.elapsed + 600, 6);
    // In the sim the drive goes out with the tank.
    sim.restoreParkedFuel(5);
    sim.setBurn({ axis: 'prograde', g: 1 });
    sim.clock.elapsed += 600;
    sim.sync();
    expect(sim.fuel).toBe(0);
    expect(sim.freeFlight?.burn).toBeUndefined();
    expect(sim.setBurn({ axis: 'prograde', g: 1 })).toBe(false);
  });

  it('takes no burn at a berth', () => {
    const sim = new FlightSimulation(sol, 'earth', J2000);
    expect(sim.setBurn({ axis: 'prograde', g: 1 })).toBe(false);
  });
});

describe('the way ahead', () => {
  const ahead = (sim: FlightSimulation) =>
    predictPath(new Propagator(sol, J2000), sim.state, earth(sim), sim.references);

  it('draws a held orbit once round, with its low and high points', () => {
    const sim = adrift();
    burn(sim, 'prograde', 30);
    const o = orbit(sim);
    const path = ahead(sim);
    expect(path.end).toBe('orbit');
    expect(path.times.at(-1)! - path.from).toBeGreaterThan(o.period * 0.97);
    expect(path.times.at(-1)! - path.from).toBeLessThan(o.period * 1.06);
    const high = path.marks.find((m) => m.kind === 'apoapsis')!;
    expect(high.altitude / o.apoapsis).toBeCloseTo(1, 1);
    expect(high.elapsed - path.from).toBeGreaterThan(o.period * 0.4);
    // The path is about Earth, and starts where she is.
    const g = sim.gravity;
    g.seek(sim.state.elapsed);
    expect(path.points[0]).toEqual(subtract(sim.state.position, g.position(3 * earth(sim))));
    expect(norm(subtract(path.points.at(-1)!, path.points[0]))).toBeLessThan(0.1 * norm(path.points[0]));
  });

  it('agrees with where she then flies', () => {
    const sim = adrift();
    burn(sim, 'radialOut', 20);
    const path = ahead(sim);
    const i = Math.floor(path.points.length / 3);
    sim.clock.elapsed = path.times[i];
    sim.sync();
    sim.gravity.seek(sim.state.elapsed);
    const there = subtract(sim.state.position, sim.gravity.position(3 * earth(sim)));
    expect(norm(subtract(there, path.points[i]))).toBeLessThan(1);
  });

  it('ends on the ground when the orbit is too low', () => {
    const sim = adrift();
    const start = orbit(sim);
    burn(sim, 'retrograde', (0.6 * start.speed) / G);
    expect(orbit(sim).kind).toBe('impact');
    const path = ahead(sim);
    expect(path.end).toBe('impact');
    const mark = path.marks.at(-1)!;
    expect(mark.kind).toBe('impact');
    expect(norm(mark.at)).toBeCloseTo(6371, -1);
  });

  it('runs out of the hold of the world on an escape', () => {
    const sim = adrift();
    const start = orbit(sim);
    burn(sim, 'prograde', (1.6 * (start.escape - start.speed)) / G);
    const path = ahead(sim);
    expect(path.end).toBe('escape');
    const mark = path.marks.at(-1)!;
    expect(mark.kind).toBe('escape');
    expect(mark.into).toBe(0);
    expect(norm(mark.at)).toBeGreaterThan(1_000_000);
  });

  it('drops what is behind her', () => {
    const sim = adrift();
    const path = ahead(sim);
    expect(pathAhead(path, path.from)).toHaveLength(path.points.length - 1);
    expect(pathAhead(path, path.times[10])).toHaveLength(path.points.length - 11);
    expect(pathAhead(path, path.times.at(-1)!)).toEqual([]);
  });

  it('is quick enough to take again while she burns', () => {
    const sim = adrift();
    burn(sim, 'prograde', 60);
    const g = new Propagator(sol, J2000);
    const started = performance.now();
    for (let n = 0; n < 5; n++) predictPath(g, sim.state, earth(sim), sim.references);
    expect((performance.now() - started) / 5).toBeLessThan(200);
  });
});

describe('the docking window', () => {
  it('opens close in and slow', () => {
    expect(dockingWindow(DOCK_RANGE_KM / 2, DOCK_SPEED / 2)).toBe('ready');
    expect(dockingWindow(DOCK_RANGE_KM * 2, 0)).toBe('far');
    expect(dockingWindow(DOCK_RANGE_KM / 2, DOCK_SPEED * 2)).toBe('fast');
  });
});
