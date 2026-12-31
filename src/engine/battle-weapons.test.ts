import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { ENGINES, PD_RANGE, gunReach, partSpeed, solutionError, tacticalReach } from '../lib/flight/ranges';
import { arms, closest, cruise, dodged, slugHit, slugOdds, type Shell } from './battle-weapons';
import { duel, openSpace, park, stationSpace } from './battle-trials';
import { channelsOf, leak } from './close-defense';
import { gravity } from './aurora/flight-physics';
import { rangeTo, ratedG, tickWithin, type Unit, type VesselBattle } from './vessel-battle';
import { fittedEnvelopes } from './vessel-battle-overlay';

const size = (v: Vec3) => Math.hypot(...v);
/** Fly until the round is done, and say how near it came and when. */
function flight(game: VesselBattle, shot: Unit, target: Unit, most = 4000) {
  const from = game.time;
  let miss = Infinity;
  let at = 0;
  for (let i = 0; i < most * 4 && shot.hp; i++) {
    const before = { shot: [...shot.position] as Vec3, target: [...target.position] as Vec3 };
    game.advance(0.25);
    const pass = closest({ previous: before.shot, position: shot.position }, { previous: before.target, position: target.position });
    if (pass && pass.miss < miss) {
      miss = pass.miss;
      at = game.now - 0.25 + 0.25 * pass.at - from;
    }
  }
  return { miss, seconds: at };
}
/** A place `range` away on the side where nothing is in between. */
function open(game: VesselBattle, range: number): Vec3 {
  const earth = game.space.worlds().find((w) => w.id === 'earth')!;
  const out = subtract(game.flag.position, earth.position);
  // Out and to one side, so that gravity pulls across the line of fire.
  const side = [out[1], -out[0], 0.3 * size(out)] as Vec3;
  const way = out.map((x, i) => x / size(out) + side[i] / size(side)) as Vec3;
  return way.map((x) => (x * range) / size(way)) as Vec3;
}

describe('slugs', () => {
  it('bends with gravity to a coasting target 35,000 km off, to within the track', () => {
    const { game, rook } = duel(stationSpace(), [1, 0, 0]);
    park(game, rook, open(game, 35_000_000), [900, -700, 300]);
    rook.length = 1;
    game.tracks.acquire(rook, ratedG);
    const { flag } = game;
    // A perfect fix, to see the aim by itself.
    const estimate = game.tracks.estimate.bind(game.tracks);
    game.tracks.estimate = (unit) => (unit === rook ? { ...estimate(unit), position: rook.position, velocity: rook.velocity } : estimate(unit));
    const { seconds } = game.quote(flag, rook, 'Slugs');
    const line = [...rook.position].map((x, i) => x - flag.position[i]) as Vec3;
    const shot = game.launch(flag, rook, 'Slugs');
    const flown = flight(game, shot, rook, 200);
    expect(flown.miss).toBeLessThan(1000 * solutionError.rail);
    expect(flown.miss).toBeLessThan(200);
    expect(flown.seconds).toBeGreaterThan(90);
    expect(Math.abs(flown.seconds - seconds) / seconds).toBeLessThan(0.05);
    // Straight at where she will be, with nothing said about gravity, it is out by kilometres.
    const pull = subtract(game.space.tide(rook.position, game.origin), game.space.tide(flag.position, game.origin));
    expect((size(pull) * flown.seconds ** 2) / 2).toBeGreaterThan(3000);
    expect(size(line)).toBeCloseTo(35e6, -3);
  });

  it('hits what cannot tell it is coming, and misses what steps aside in time', () => {
    const length = 700;
    expect(slugHit(0, length)).toBeGreaterThan(0.85);
    expect(slugHit(1500, length)).toBeLessThan(0.05);
    // A frigate at 0.95 g has moved 470 m by the time a slug has come 3,600 km.
    const safe = (km: number) => slugOdds(length, dodged(0.95, km / ENGINES.rail.speed, 0.25));
    expect(safe(400)).toBeGreaterThan(0.85);
    expect(safe(20_000)).toBeLessThan(0.08);
    expect(dodged(0.95, 10)).toBeCloseTo(0.5 * 0.95 * gravity * 10 ** 2, 6);
  });

  it('is the rail gun of the catalog, as far and as fast', () => {
    expect(arms.Slugs.reach).toBe(1000 * gunReach({ reach: 'rail', damage: 14 }));
    expect(arms.Slugs.speed).toBe(1000 * partSpeed.rail!);
    const { game } = duel(openSpace(), [30e6, 0, 0]);
    expect(fittedEnvelopes(game, game.flag).find(([, name]) => name === 'RAILGUNS')![0]).toBe(arms.Slugs.reach);
  });

  it('asks more of a track than anything that steers', () => {
    const { game, rook } = duel(openSpace(), [30e6, 0, 0]);
    const track = game.tracks.of(rook)!;
    track.error = 20_000;
    expect(game.blocked(game.flag, rook, 'Slugs')).toBe('Fix ±20 km · needs 5 km');
    expect(game.blocked(game.flag, rook, 'Missiles')).toBe('');
    track.error = 2e6;
    expect(game.blocked(game.flag, rook, 'Missiles')).toMatch(/^Fix ±2,000 km/);
  });
});

describe('rounds that steer', () => {
  it.each([
    ['Missiles', 3500],
    ['Missiles', 47_000],
    ['Torpedoes', 20_000],
    ['Drones', 30_000],
  ] as [Shell, number][])('%s at %i km take the time that was quoted, within 5%%', (shell, km) => {
    const { game, rook } = duel(stationSpace(), [1, 0, 0]);
    park(game, rook, open(game, 1000 * km), [1200, 800, -400]);
    rook.battery = 0.5;
    game.tracks.acquire(rook, ratedG);
    const { seconds, chance } = game.quote(game.flag, rook, shell);
    expect(chance).toBeGreaterThan(0);
    const shot = game.launch(game.flag, rook, shell);
    const boost = shot.ignition;
    // The batteries on the ground may join in, so time this round alone.
    rook.hp = rook.maxHp = 1e5;
    for (let i = 0; i < 12_000 && shot.hp; i++) game.advance(0.25);
    const end = game.log.find((e) => e.kind === 'hit' && e.text.includes(shot.name))!;
    expect(Math.abs(end.time - boost - seconds) / seconds).toBeLessThan(0.05);
    // And what it said when it was fired agrees with both.
    expect(shot.due! - boost - seconds).toBeLessThan(0.02 * seconds + 1);
  });

  it('reaches as far as the table says and no farther', () => {
    const { game, rook } = duel(openSpace(), [1e6, 0, 0]);
    const track = () => (game.tracks.acquire(rook, ratedG), game.blocked(game.flag, rook, 'Drones'));
    park(game, rook, [40e6, 0, 0]);
    expect(track()).toBe('');
    park(game, rook, [42e6, 0, 0]);
    expect(track()).toBe('Past 41,000 km');
    expect(tacticalReach.drone).toBe(41_000);
    // Nothing with 54 km/s in it ever catches one that leaves at 70.
    park(game, rook, [30e6, 0, 0], [70_000, 0, 0]);
    game.tracks.acquire(rook, ratedG);
    expect(game.quote(game.flag, rook, 'Torpedoes')).toEqual({ seconds: Infinity, chance: 0 });
  });

  it('gives up on a contact that is lost, once it has flown past where she would be', () => {
    const { game, rook } = duel(openSpace(), [40e6, 0, 0]);
    rook.posture = 'silent';
    rook.battery = 0.5;
    const shot = game.launch(game.flag, rook, 'Missiles');
    game.advance(60);
    expect(game.tracks.of(rook)!.source).toBe('Lost');
    // She has gone off to one side at 60 km/s, and nobody sees it.
    game.commit();
    rook.velocity = [0, 60_000, 0];
    for (let i = 0; i < 300 && shot.hp; i++) game.advance(10);
    expect(shot.hp).toBe(0);
    expect(rook.hp).toBe(rook.maxHp);
  });
});

describe('the last few thousand kilometres', () => {
  // A salvo as a ship fires it: the share that gets through, and what was said.
  // With `beside`, a second raider stands that many metres off her target.
  function salvo(shell: 'Missiles' | 'Torpedoes', count: number, length = 700, beside = 0) {
    let through = 0;
    let said = 0;
    const seeds = 16;
    for (let seed = 1; seed <= seeds; seed++) {
      const at: Vec3 = [9e6 + 2e5 * (seed % 7), 1e6 * (seed % 11), 3e5 * seed];
      const { game, rook, talon } = duel(openSpace(), at);
      rook.hp = rook.maxHp = 1e5;
      rook.length = length;
      if (beside) {
        game.units.push(talon);
        talon.mind = undefined;
        talon.docked = 0;
        talon.length = length;
        park(game, talon, [at[0], at[1] + beside, at[2]]);
        game.tracks.acquire(talon, ratedG);
      }
      game.ammo[shell] = count;
      game.advance(seed * 1.7);
      game.commit();
      said += game.quote(game.flag, rook, shell, count).chance;
      game.salvo(game.flag, rook, shell, count);
      const kind = arms[shell].kind;
      for (let i = 0; i < 1200 && (i < 60 || game.units.some((s) => s.kind === kind && s.hp)); i++) game.advance(1);
      through += Math.round((1e5 - rook.hp) / arms[shell].damage);
    }
    return { real: through / seeds / count, said: said / seeds };
  }

  it('stops a few rounds and is swamped by many that arrive together', { timeout: 240_000 }, () => {
    for (const shell of ['Missiles', 'Torpedoes'] as const) {
      const [two, eight, sixteen] = [2, 8, 16].map((n) => salvo(shell, n));
      expect(two.real, shell).toBeLessThan(0.1);
      expect(eight.real, shell).toBeGreaterThan(0.25);
      expect(sixteen.real, shell).toBeGreaterThan(eight.real);
    }
  });

  it('says before firing how much of a salvo gets through', { timeout: 240_000 }, () => {
    for (const [shell, count, length] of [
      ['Missiles', 4, 700],
      ['Missiles', 8, 700],
      ['Missiles', 16, 1400],
      ['Torpedoes', 4, 700],
      ['Torpedoes', 6, 700],
      ['Torpedoes', 16, 700],
    ] as ['Missiles' | 'Torpedoes', number, number][]) {
      const { real, said } = salvo(shell, count, length);
      expect(Math.abs(real - said), shell + ' ' + count).toBeLessThan(0.13);
    }
    // A second raider covers her from beside her, and hardly from 600 km off,
    // where only her interceptors reach.
    const near = salvo('Missiles', 8, 700, 10_000);
    const off = salvo('Missiles', 8, 700, 600_000);
    expect(near.real).toBeLessThan(off.real / 2);
    for (const { real, said } of [near, off]) expect(Math.abs(real - said)).toBeLessThan(0.13);
    // With her battery out she stops nothing, and that is said too.
    const { game, rook } = duel(openSpace(), [9e6, 0, 0]);
    expect(game.quote(game.flag, rook, 'Missiles').chance).toBeLessThan(0.05);
    rook.battery = 0.5;
    expect(game.quote(game.flag, rook, 'Missiles').chance).toBeGreaterThan(0.9);
  });

  it('spends the whole boost on speed, also at a raider that comes in fast', () => {
    for (const closing of [0, 20_000, 30_000]) {
      const { game, rook } = duel(openSpace(), [45e6, 1e6, 0], [-closing, 0, 0]);
      game.salvo(game.flag, rook, 'Missiles', 6);
      for (let i = 0; i < 40; i++) game.advance(10);
      const shots = game.units.filter((u) => u.kind === 'Missile' && u.hp);
      expect(shots).toHaveLength(6);
      const speeds = shots.map((s) => size(subtract(s.velocity, game.flag.velocity)));
      // The last one out is as fast as the first, so they land together.
      expect(Math.min(...speeds), 'at ' + closing).toBeGreaterThan(0.995 * cruise('Missiles'));
    }
  });

  it('lights the torpedoes of a salvo together, however slowly they leave', () => {
    const { game, rook } = duel(openSpace(), [20e6, 0, 0]);
    game.salvo(game.flag, rook, 'Torpedoes', 4);
    game.advance(4 * arms.Torpedoes.reload);
    const shots = game.units.filter((u) => u.kind === 'Torpedo');
    expect(shots).toHaveLength(4);
    const lit = shots.map((s) => game.time - s.age + s.ignition);
    expect(Math.max(...lit) - Math.min(...lit)).toBeLessThan(0.1);
    const due = shots.map((s) => s.due!);
    expect(Math.max(...due) - Math.min(...due)).toBeLessThan(0.5);
  });

  it('takes more to swamp a bigger ship, or two that stand together', { timeout: 60_000 }, () => {
    expect(channelsOf(1400)).toBe(2 * channelsOf(700));
    const way = { seconds: 300, spacing: 0.8 };
    const one = { channels: 1 };
    expect(leak('Missile', 12, [{ channels: 2 }], way)).toBeLessThan(leak('Missile', 12, [one], way));
    expect(leak('Missile', 12, [one, one], way)).toBeLessThan(leak('Missile', 12, [one], way) / 3);
    // One by one they are shot one by one.
    expect(leak('Torpedo', 12, [one], { ...way, spacing: 2.5 })).toBeLessThan(leak('Torpedo', 12, [one], { ...way, spacing: 0 }) / 3);
    expect(leak('Slug', 1, [{ channels: 8 }], way)).toBe(1);
    expect(PD_RANGE).toBe(3500);
  });

  it('goes over to single ticks inside 500 km and back, with no jump either way', () => {
    // Close enough to be flown in ticks, and then gone past at 12 km/s.
    const run = (step: number) => {
      const { game, rook } = duel(openSpace(), [-1.2e6, 40_000, 0], [12_000, 0, 0]);
      const shot = game.launch(game.flag, rook, 'Missiles');
      shot.ignition = 1e6;
      const seen: { time: number; range: number; tick: number }[] = [];
      for (let t = 0; t < 200; t += step) {
        const before = game.tick;
        game.advance(step);
        seen.push({ time: game.now, range: rangeTo(shot, rook), tick: game.tick - before });
      }
      return { game, rook, seen };
    };
    const { seen, rook } = run(0.5);
    expect(Math.min(...seen.map((s) => s.range))).toBeLessThan(tickWithin / 5);
    // The range changes as evenly across the handover as anywhere else.
    for (let i = 2; i < seen.length; i++) {
      const [a, b, c] = [seen[i - 2], seen[i - 1], seen[i]].map((s) => s.range);
      const bend = Math.abs(c - 2 * b + a);
      // Straight past at 40 km, the most it can bend is v²t²/miss.
      expect(bend).toBeLessThan((12_000 * 0.5) ** 2 / 40_000 + 1);
    }
    // One big step or many small ones end in the same place.
    const other = run(20);
    other.rook.position.forEach((x, i) => expect(x).toBeCloseTo(rook.position[i], 2));
  });

  it('tells the real miss distance, from between the ticks', () => {
    // 15 km/s covers 250 m in a tick: it has to look between them.
    const pass = closest(
      { previous: [-125, 30, 0], position: [125, 30, 0] },
      { previous: [0, 0, 0], position: [0, 0, 0] },
    )!;
    expect(pass.miss).toBeCloseTo(30, 6);
    expect(pass.at).toBeCloseTo(0.5, 6);
    expect(closest({ previous: [-300, 0, 0], position: [-50, 0, 0] }, { previous: [0, 0, 0], position: [0, 0, 0] })).toBeUndefined();
  });

  it('sends every ship’s rounds to land together', () => {
    const { game, rook } = duel(openSpace(), [20e6, 0, 0]);
    game.order('Missiles', 4);
    // Fired in a ripple, a cell at a time.
    game.advance(4 * arms.Missiles.reload + 1);
    const shots = game.units.filter((u) => u.kind === 'Missile');
    expect(shots).toHaveLength(4);
    const due = shots.map((s) => s.due!);
    expect(Math.max(...due) - Math.min(...due)).toBeLessThan(3 * arms.Missiles.reload + 1);
    expect(rook.hp).toBe(rook.maxHp);
  });
});
