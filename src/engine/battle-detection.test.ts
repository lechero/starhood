import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { QUIET_RANGE, tacticalReach } from '../lib/flight/ranges';
import { arena, duel, openSpace, park, patrol, stationSpace } from './battle-trials';
import { rangeTo, ratedG, type Unit, type VesselBattle } from './vessel-battle';

const size = (v: Vec3) => Math.hypot(...v);
const source = (game: VesselBattle, unit: Unit) => game.tracks.of(unit)!.source;
const seen = (game: VesselBattle, unit: Unit) => !['Unseen', 'Lost'].includes(source(game, unit));

describe('who sees whom, and when', () => {
  // A raider comes straight in at 12 km/s from 120,000 km. Nobody burns.
  function approach(posture: Unit['posture'], load = 0) {
    const { game, rook } = duel(openSpace(), [120e6, 0, 0], [-12_000, 0, 0]);
    game.tracks.restore({ ...game.tracks.checkpoint(), entries: [], theirs: [] });
    rook.posture = posture;
    game.tracks.observe(game.units, 0, ratedG);
    let found: number | undefined;
    let railgun: number | undefined;
    let solved: number | undefined;
    for (let t = 0; t < 9660; t += 20) {
      rook.load = load;
      if (load) game.tracks.observe(game.units, 0, ratedG);
      else game.advance(20);
      const range = rangeTo(game.flag, rook) / 1000;
      if (seen(game, rook)) found ??= range;
      if (found !== undefined && !game.blocked(game.flag, rook, 'Slugs')) solved ??= range;
      if (range < tacticalReach.rail) railgun ??= game.now;
      if (load || range < 5000) break;
    }
    return { game, rook, found, solved, railgun };
  }

  it('holds a cold raider under way at 80,000 km, about 100 minutes before railguns reach her', () => {
    const { found, railgun, solved } = approach('link');
    expect(found!).toBeGreaterThan(QUIET_RANGE - 1000);
    expect(found!).toBeLessThan(QUIET_RANGE + 1000);
    const warning = railgun! - (120_000 - found!) / 12;
    expect(warning / 60).toBeGreaterThan(99);
    expect(warning / 60).toBeLessThan(103);
    // A direction is not a solution: a railgun still has to wait for one.
    expect(solved ?? 0).toBeLessThan(tacticalReach.rail);
  });

  it('finds one that burns much farther off, and one that runs silent much later', () => {
    expect(approach('silent', 1).found!).toBeGreaterThan(119_000);
    const silent = approach('silent').found!;
    expect(silent).toBeLessThan(15_000);
    expect(silent).toBeGreaterThan(5000);
  });

  it('never tells the player about a raider that nobody holds', () => {
    const { game } = patrol();
    game.assemble();
    // From farther out than any radar on the ground can see.
    game.engage('Inbound', 3);
    expect(game.targets).toEqual([]);
    expect(game.contacts.every((u) => u.friendly)).toBe(true);
    expect(game.lock).toBe(0);
    expect(game.message).toMatch(/^Raid warning/);
    expect(game.log.some((e) => /Rook|Talon/.test(e.text))).toBe(false);
    expect(game.order('Missiles')).toBeUndefined();
  });

  it('sees less into the Sun and a little less of a hull in the dark', () => {
    const { game, rook } = duel(stationSpace(), [30e6, 0, 0]);
    const { space, origin, flag } = game;
    const sun = space.worlds().find((w) => w.id === 'sun')!;
    const toSun = subtract(sun.position, flag.position);
    const along = (k: number) => toSun.map((x) => (x * k) / size(toSun)) as Vec3;
    park(game, rook, along(30e6));
    const into = space.light(flag.position, rook.position, origin);
    expect(into).toBeCloseTo(0.6, 5);
    // Behind Earth from the Sun, at the same distance from us as in the open.
    const earth = space.worlds().find((w) => w.id === 'earth')!;
    const shade = earth.position.map((x, i) => x - along(9e6)[i]) as Vec3;
    expect(space.sunlit(shade, origin)).toBe(false);
    expect(space.sunlit(earth.position.map((x, i) => x + along(9e6)[i]) as Vec3, origin)).toBe(true);
    expect(space.light(shade.map((x, i) => x + along(1e6)[i]) as Vec3, shade, origin)).toBeCloseTo(0.9, 5);
  });
});

describe('Earth in the way', () => {
  it('forecasts every loss and return of a coasting contact over two days, to within a step', { timeout: 60_000 }, () => {
    const { game } = patrol();
    game.assemble();
    game.engage('High orbit', 2);
    const [rook] = game.hostiles;
    game.units = [game.flag, rook];
    // The batteries on the ground will not end this one early.
    rook.hp = rook.maxHp = 1e9;
    // Nor will the end of the first day.
    game.fighting = false;
    rook.mind = undefined;
    rook.docked = 0;
    const { flag, space, origin } = game;
    const start = space.elapsed;
    const horizon = 2 * 86_400;
    const forecast = space.windows(flag, rook, origin, horizon);
    const real: { from: number; clear: boolean }[] = [];
    const step = 60;
    let last: boolean | undefined;
    for (let t = 0; t < horizon; t += step) {
      const clear = !space.occluded(flag.position, rook.position, origin);
      if (clear !== last) real.push({ from: t, clear });
      last = clear;
      game.advance(step);
    }
    expect(forecast.length).toBeGreaterThan(8);
    expect(forecast.map((w) => w.clear)).toEqual(real.map((w) => w.clear));
    forecast.forEach((w, i) => expect(Math.abs(w.from - start - real[i].from)).toBeLessThanOrEqual(step));
  });

  it('counts 100 km of air as part of Earth, and nothing of the kind at the Moon', () => {
    const space = stationSpace();
    expect(space.sightRadius('earth')).toBeCloseTo(6471, 0);
    expect(space.sightRadius('moon')).toBeCloseTo(1737, 0);
  });

  it('lets no sensor and no shot through, and says what is in the way', () => {
    const { game, rook } = duel(stationSpace(), [1000, 0, 0]);
    const { flag, space, origin } = game;
    const earth = space.worlds().find((w) => w.id === 'earth')!;
    park(game, rook, subtract(earth.position, flag.position).map((x) => 2 * x) as Vec3);
    rook.posture = 'radar';
    rook.load = 1;
    // The radars on that side of Earth would have her.
    game.tracks.ground = [];
    game.tracks.observe(game.units, 1, ratedG);
    expect(space.occluded(flag.position, rook.position, origin)).toBe(true);
    expect(source(game, rook)).toBe('Lost');
    game.tracks.acquire(rook, ratedG);
    expect(game.blocked(flag, rook, 'Missiles')).toBe('Behind Earth');
    // One that is fired all the same burns up, and does not come out behind.
    for (const shell of ['Missiles', 'Slugs'] as const) {
      const shot = game.launch(flag, rook, shell);
      for (let i = 0; i < 400 && shot.hp; i++) game.advance(5);
      expect(shot.hp).toBe(0);
    }
    expect(rook.hp).toBe(rook.maxHp);
    expect(game.log.filter((e) => /burned up over Earth/.test(e.text)).length).toBe(2);
  });

  it('has the same rules for both sides', () => {
    const { game, rook } = duel(openSpace(), [60e6, 0, 0]);
    game.tracks.restore({ ...game.tracks.checkpoint(), entries: [], theirs: [] });
    const held = () => [game.tracks.held(rook), game.tracks.held(game.flag)];
    rook.length = game.flag.length;
    for (const [ours, theirs, expected] of [
      ['silent', 'silent', [false, false]],
      ['link', 'silent', [false, true]],
      ['silent', 'link', [true, false]],
      ['radar', 'radar', [true, true]],
    ] as const) {
      game.flag.posture = ours;
      rook.posture = theirs;
      game.tracks.observe(game.units, 10, ratedG);
      expect(held(), ours + ' against ' + theirs).toEqual(expected);
    }
  });
});

it('opens the exercise with everybody where a real close pass would have them', () => {
  const { flag, targets } = arena();
  expect(targets.every((u) => rangeTo(flag, u) < 12_000)).toBe(true);
});

describe('what a ship can pass on', () => {
  it('keeps to herself what she sees from behind a world, until another ship can relay it', () => {
    const { game, rook } = duel(stationSpace(), [1000, 0, 0]);
    const { flag, space, origin } = game;
    const earth = subtract(space.worlds().find((w) => w.id === 'earth')!.position, flag.position);
    // No stations on the ground here, and so no relays of their own.
    game.tracks.ground = [];
    const place = (at: number[]) => at as Vec3;
    const scout = game.create('Scout', 'vigil', 'Ship', true, [0, 0, 0], [0, 0, 0], 50);
    scout.posture = 'radar';
    park(game, scout, place(earth.map((x) => 2 * x)));
    park(game, rook, place(earth.map((x) => 2.1 * x)));
    game.units = [flag, scout, rook];
    game.tracks.restore({ ...game.tracks.checkpoint(), entries: [], theirs: [] });
    game.tracks.observe(game.units, 0, ratedG);
    expect(space.occluded(flag.position, scout.position, origin)).toBe(true);
    expect(space.occluded(scout.position, rook.position, origin)).toBe(false);
    expect(source(game, rook)).toBe('Unseen');
    // One more ship well off to the side sees them both.
    const relay = game.create('Relay', 'vigil', 'Ship', true, [0, 0, 0], [0, 0, 0], 50);
    const side = [-earth[1], earth[0], 0];
    park(game, relay, place(earth.map((x, i) => x + 4 * side[i])));
    game.units = [flag, scout, relay, rook];
    game.tracks.observe(game.units, 0, ratedG);
    expect(space.occluded(relay.position, scout.position, origin)).toBe(false);
    expect(source(game, rook)).toBe('Radar');
  });
});
