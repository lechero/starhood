import { expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { gravity } from './aurora/flight-physics';
import { QUIET_RANGE, silentRange } from '../lib/flight/ranges';
import { BattleField } from './battle-field';
import {
  BattleTracks,
  Forecasts,
  closestApproach,
  driveReach,
  forecastAt,
  forecastHorizon,
  forecastLabel,
  forecastMarks,
  heard,
  recentSamples,
  shows,
  type Emitter,
} from './battle-tracks';
import { arena } from './battle-trials';
import { battleStep, ratedG } from './vessel-battle';

const emitter = (id: number, kind: Emitter['kind'], friendly: boolean, position: Vec3, change: Partial<Emitter> = {}) =>
  ({
    id,
    kind,
    friendly,
    length: kind === 'Ship' ? 700 : 30,
    position,
    velocity: [0, 0, 0],
    load: 0,
    deltaV: 2000,
    age: 10,
    ignition: 0,
    ...change,
  }) as Emitter;

it('heats a drive quickly under thrust and lets it cool slowly afterwards', () => {
  const tracks = new BattleTracks();
  const ship = emitter(1, 'Ship', true, [0, 0, 0]);
  const missile = emitter(2, 'Missile', false, [3000, 0, 0]);
  const rated = (u: Emitter) => (u.kind === 'Ship' ? 0.5 : 40);
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += battleStep) tracks.observe([ship, missile], battleStep, rated);
  };
  tracks.observe([ship, missile], 0, rated);
  expect(tracks.of(ship)!.heat).toBe(0);
  ship.load = 0.5;
  missile.load = 40;
  run(1);
  const quick = tracks.of(missile)!.heat;
  expect(quick).toBeGreaterThan(0.95);
  expect(tracks.of(ship)!.heat).toBeGreaterThan(0.4);
  expect(tracks.of(ship)!.heat).toBeLessThan(quick);
  run(8);
  expect(tracks.of(ship)!.heat).toBeGreaterThan(0.98);
  ship.load = missile.load = 0;
  run(4);
  // The motor is nearly dark. The capital's radiators still glow.
  expect(tracks.of(missile)!.heat).toBeLessThan(0.25);
  expect(tracks.of(ship)!.heat).toBeGreaterThan(0.7);
  run(120);
  expect(tracks.of(ship)!.heat).toBeLessThan(0.01);
  // An overburn past the rating runs hotter, within a bound.
  ship.load = 4;
  run(20);
  expect(tracks.of(ship)!.heat).toBeGreaterThan(1.1);
  expect(tracks.of(ship)!.heat).toBeLessThanOrEqual(1.25);
});

it('keeps a round cold until its motor lights', () => {
  const tracks = new BattleTracks();
  const round = emitter(4, 'Torpedo', true, [0, 0, 0], { age: 0, ignition: 1, load: 15 });
  for (let i = 0; i < 30; i++) {
    tracks.observe([round], battleStep, () => 15);
    round.age += battleStep;
  }
  expect(tracks.of(round)!.heat).toBe(0);
  for (let i = 0; i < 60; i++) {
    tracks.observe([round], battleStep, () => 15);
    round.age += battleStep;
  }
  expect(tracks.of(round)!.heat).toBeGreaterThan(0.5);
});

it('sees a burning motor much farther than a coasting one, and a hull farther than both', () => {
  const reach = (kind: Emitter['kind'], warmth: number, posture?: Emitter['posture'], load = 0) =>
    shows({ kind, length: kind === 'Ship' ? 700 : 30, load, posture }, warmth) / 1000;
  expect(reach('Missile', 1)).toBeGreaterThan(10 * reach('Missile', 0));
  expect(reach('Fighter', 0)).toBeLessThan(reach('Fighter', 1));
  // A cold ship under way, the same ship with her radiators shut, and one
  // with her drive lit.
  expect(reach('Ship', 0)).toBeCloseTo(QUIET_RANGE, -2);
  expect(reach('Ship', 0, 'silent')).toBeCloseTo(silentRange(700), -2);
  expect(reach('Ship', 1, 'link', 0.95)).toBeGreaterThan(900_000);
  expect(heard('radar')).toBe(90e6);
  expect(heard('silent')).toBe(0);
});

it('names the sensor that holds each track and coasts a lost one from its last fix', () => {
  const tracks = new BattleTracks();
  tracks.hidden = true;
  let wall = false;
  tracks.sight = { masked: () => wall };
  const flag = emitter(1, 'Ship', true, [0, 0, 0]);
  const raider = emitter(2, 'Ship', false, [70e6, 0, 0], { velocity: [-3000, 800, 0], deltaV: 24_000 });
  const units = [flag, raider];
  const run = (seconds: number, step = 10) => {
    for (let t = 0; t < seconds; t += step) {
      for (const u of units) u.position = u.position.map((n, i) => n + u.velocity[i] * step) as Vec3;
      for (const ghost of tracks.ghosts) ghost.position = ghost.position.map((n, i) => n + ghost.velocity[i] * step) as Vec3;
      tracks.observe(units, step, () => 0.95);
    }
  };
  run(10);
  expect(tracks.of(flag)!.source).toBe('Link');
  // Cold, and far beyond any radar: her radiators give a direction and no more.
  expect(tracks.of(raider)!.source).toBe('Heat');
  expect(tracks.stage(raider, 70e6)).toBe('Bearing');
  expect(tracks.solves(raider, 'missile')).toBe(false);
  const first = tracks.of(raider)!.error;
  // Watching the direction change gives the range.
  run(1800);
  expect(tracks.of(raider)!.error).toBeLessThan(first / 10);
  expect(tracks.stage(raider, 65e6)).toBe('Track');
  expect(tracks.solves(raider, 'missile')).toBe(true);
  // Something comes between. The plot coasts her on.
  wall = true;
  run(10);
  expect(tracks.of(raider)!.source).toBe('Lost');
  const start = tracks.estimate(raider);
  run(600);
  const held = tracks.estimate(raider);
  expect(held.lost).toBe(true);
  expect(held.age).toBeCloseTo(600, 6);
  // She did not burn, so she is close to where dead reckoning puts her.
  expect(Math.hypot(...held.position.map((x, i) => x - raider.position[i]))).toBeLessThan(2e6);
  expect(held.spread).toBeGreaterThan(start.spread + driveReach(600, 0.95, 24_000) * 0.9);
  expect(tracks.solves(raider, 'missile')).toBe(false);
  wall = false;
  run(10);
  expect(tracks.of(raider)!.source).toBe('Heat');
  // Near enough for the radar, once somebody switches it on.
  raider.position = [25e6, 0, 0];
  run(10);
  expect(tracks.of(raider)!.source).toBe('Heat');
  flag.posture = 'radar';
  run(10);
  expect(tracks.of(raider)!.source).toBe('Radar');
  expect(tracks.of(raider)!.error).toBeLessThan(3000);
  expect(tracks.stage(raider, 25e6)).toBe('Solution');
});

it('finds each side by the same rules, and gives away whoever sends', () => {
  const tracks = new BattleTracks();
  tracks.hidden = true;
  const flag = emitter(1, 'Ship', true, [0, 0, 0], { posture: 'silent' });
  const raider = emitter(2, 'Ship', false, [60e6, 0, 0], { posture: 'silent' });
  const look = () => tracks.observe([flag, raider], 60, () => 0.95);
  const found = () => [tracks.held(raider), tracks.held(flag)];
  look();
  expect(found()).toEqual([false, false]);
  flag.posture = 'radar';
  look();
  // Heard three times as far away as it finds anything.
  expect(found()).toEqual([false, true]);
  expect(tracks.heldBy(flag)!.source).toBe('Signals');
  flag.posture = 'silent';
  raider.load = 0.95;
  look();
  expect(found()).toEqual([true, false]);
  raider.load = 0;
  // The radiators stay warm for a while after the drive is out.
  look();
  expect(found()).toEqual([true, false]);
  for (let i = 0; i < 400; i++) look();
  expect(found()).toEqual([false, false]);
});

it('records recent and long histories with the heat at each sample and forgets dead contacts', () => {
  const tracks = new BattleTracks();
  const ship = emitter(1, 'Ship', true, [0, 0, 0], { velocity: [100, 0, 0], load: 0.5 });
  const other = emitter(2, 'Fighter', true, [0, 500, 0]);
  for (let i = 0; i < 60 * 30; i++) {
    ship.position = [ship.position[0] + 100 * battleStep, 0, 0];
    tracks.observe(i < 600 ? [ship, other] : [ship], battleStep, () => 0.5);
  }
  const track = tracks.of(ship)!;
  expect(track.recent).toHaveLength(recentSamples);
  expect(track.recentHeat).toHaveLength(recentSamples);
  expect(track.wake).toHaveLength(30);
  expect(track.wakeHeat.at(-1)).toBeGreaterThan(0.99);
  expect(track.wakeHeat[0]).toBeLessThan(0.1);
  expect(track.wake.at(-1)![0] - track.wake.at(-2)![0]).toBeCloseTo(100, 6);
  expect(tracks.of(other)).toBeUndefined();
});

it('bounds what a drive can do: quadratic while burning, linear once the propellant is gone', () => {
  const g = 2;
  const a = g * gravity;
  expect(driveReach(0, g, 500)).toBe(0);
  expect(driveReach(10, g, 5000)).toBeCloseTo(0.5 * a * 100, 6);
  const burn = 500 / a;
  expect(driveReach(burn, g, 500)).toBeCloseTo(0.5 * a * burn ** 2, 6);
  expect(driveReach(burn + 100, g, 500) - driveReach(burn, g, 500)).toBeCloseTo(500 * 100, 6);
  expect(driveReach(30, 0, 500)).toBe(0);
  expect(driveReach(30, g, 0)).toBe(0);
});

it('finds the closest approach inside the horizon and never looks backwards', () => {
  const a = { position: [0, 0, 0] as Vec3, velocity: [100, 0, 0] as Vec3 };
  const b = { position: [1000, 200, 0] as Vec3, velocity: [0, 0, 0] as Vec3 };
  const pass = closestApproach(a, b, 60);
  expect(pass.time).toBeCloseTo(10, 9);
  expect(pass.miss).toBeCloseTo(200, 9);
  expect(pass.point).toEqual([1000, 0, 0]);
  expect(closestApproach(a, b, 4).time).toBe(4);
  const receding = closestApproach(a, { ...b, position: [-500, 0, 0] }, 60);
  expect(receding.time).toBe(0);
  expect(receding.miss).toBe(500);
});

it('scales the forecast with the view and marks it at round intervals', () => {
  expect(forecastHorizon(2000)).toBe(20);
  expect(forecastHorizon(64000)).toBeCloseTo(192);
  expect(forecastHorizon(5e6)).toBe(1800);
  expect(forecastMarks(24)).toEqual([5, 10, 15, 20]);
  expect(forecastMarks(192)).toEqual([60, 120, 180]);
  expect(forecastMarks(1800)).toEqual([300, 600, 900, 1200, 1500, 1800]);
  for (const horizon of [20, 47, 200, 777, 1800]) expect(forecastMarks(horizon).length).toBeLessThanOrEqual(6);
  expect(forecastLabel(30)).toBe('+30s');
  expect(forecastLabel(90)).toBe('+1.5m');
  expect(forecastLabel(600)).toBe('+10m');
});

it('forecasts a straight coast in open space and a tidal curve near a planet', () => {
  const state = { position: [1000, 0, 0] as Vec3, velocity: [50, 20, 0] as Vec3 };
  const open = new Forecasts().get(1, state, 0, 100, 20);
  expect(open.path).toHaveLength(21);
  expect(open.path.at(-1)).toEqual([6000, 2000, 0]);
  expect(forecastAt(open, 50)).toEqual([3500, 1000, 0]);
  expect(forecastAt(open, 500)).toEqual([6000, 2000, 0]);
  const mu = 3.986e14;
  const r = 2e7;
  const field = new BattleField({
    name: 'Earth',
    radius: 6.371e6,
    mu,
    position: [-r, 0, 0],
    velocity: [0, -Math.sqrt(mu / r), 0],
  });
  const cache = new Forecasts(field, [0, 0, 0]);
  const offset = { position: [50000, 0, 0] as Vec3, velocity: [0, 0, 0] as Vec3 };
  const near = cache.get(2, offset, 0, 1800, 40);
  const end = near.path.at(-1)!;
  // Farther from the planet than the reference: it falls behind and outwards.
  expect(Math.hypot(end[0] - 50000, end[1], end[2])).toBeGreaterThan(5000);
  // The long step agrees with the simulation's own integrator.
  const fine = field.coast(offset.position, offset.velocity, [0, 0, 0], 1800, 1).path.at(-1)!;
  expect(Math.hypot(...end.map((n, i) => n - fine[i]))).toBeLessThan(60);
  // A held forecast is reused until the clock or the horizon has moved on.
  expect(cache.get(2, offset, 0.1, 1810, 40)).toBe(near);
  expect(cache.get(2, offset, 0.5, 1800, 40)).not.toBe(near);
  expect(cache.get(2, offset, 0.5, 900, 40).horizon).toBe(900);
  cache.prune(new Set([7]));
  expect(cache.get(2, offset, 0.5, 900, 40).time).toBe(0.5);
});

it('follows every contact of a live engagement from its first tick', () => {
  // Raiders whose batteries are too badly hurt to shoot at a round.
  const quiet = () => {
    const game = arena();
    for (const raider of game.targets) raider.battery = 0.5;
    return game;
  };
  const game = quiet();
  for (const unit of game.units) expect(game.tracks.of(unit)).toBeDefined();
  const fired = game.order('Missiles')!;
  game.advance(0.9);
  expect(game.tracks.time).toBeCloseTo(game.time, 6);
  expect(game.tracks.of(fired)!.heat).toBeGreaterThan(0.2);
  for (const unit of game.units) {
    const track = game.tracks.of(unit)!;
    expect(track.rated).toBe(ratedG(unit));
    expect(track.heat).toBeGreaterThanOrEqual(0);
    expect(track.heat).toBeLessThanOrEqual(1.25);
    if (unit.friendly) expect(track.source).toBe('Link');
    else expect(track.source).toBe('Radar');
    expect(track.recent.at(-1)!.every(Number.isFinite)).toBe(true);
  }
  // The exact simulation is unchanged by the plot built on top of it.
  const plain = quiet();
  plain.order('Missiles');
  plain.advance(0.9);
  expect(plain.units.map((u) => u.position)).toEqual(game.units.map((u) => u.position));
});

it('holds a contact on radar farther out once the sensor array is refitted', () => {
  const held = (reach: number) => {
    const tracks = new BattleTracks();
    tracks.hidden = true;
    tracks.reach = reach;
    const flag = emitter(1, 'Ship', true, [0, 0, 0], { posture: 'radar' });
    // Just past what the radar she sailed with finds of a frigate.
    const raider = emitter(2, 'Ship', false, [31e6, 0, 0], { posture: 'silent' });
    tracks.observe([flag, raider], 1, () => 0.95);
    return tracks.of(raider)!.source;
  };
  expect(held(1)).toBe('Unseen');
  expect(held(1.15)).toBe('Radar');
});

it('places a contact at once from two directions, where one ship has to wait for hers to change', () => {
  const placed = (apart?: number) => {
    const tracks = new BattleTracks();
    tracks.hidden = true;
    const units = [
      emitter(1, 'Ship', true, [0, 0, 0]),
      emitter(2, 'Ship', false, [70e6, 0, 0], { velocity: [-3000, 800, 0], deltaV: 24_000 }),
    ];
    if (apart) units.push(emitter(3, 'Ship', true, [0, apart, 0]));
    tracks.observe(units, 10, () => 0.95);
    return tracks.of(units[1])!;
  };
  expect(placed().source).toBe('Heat');
  const alone = placed().error;
  const [near, far] = [placed(1e6).error, placed(2e7).error];
  expect(far).toBeLessThan(alone / 20);
  // The wider apart they are, the better the two lines cross.
  expect(far).toBeLessThan(near);
});
