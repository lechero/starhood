import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { covers, dayOf, siteFix, sitesOn } from './ground-sites';
import { duel, openSpace, park, patrol, patrolAt, stationSpace } from './battle-trials';
import { command, exitCost, habits, mindOf } from './raid-command';
import { approach, raidFrom, raidStarts, raidEntry, type RaidStart } from './raid-start';
import { rangeTo, ratedG, type Unit, type VesselBattle } from './vessel-battle';

const size = (v: Vec3) => Math.hypot(...v);

describe('where a raid comes from', () => {
  function engaged(start: RaidStart, seed = 2) {
    const { game } = patrol();
    game.assemble();
    const before = game.units.map((u) => ({ id: u.id, position: [...u.position], velocity: [...u.velocity] }));
    game.engage(start, seed);
    return { game, before };
  }
  /** Height, speed and climb about Earth of the lead raider. */
  function orbit(game: VesselBattle, unit: Unit) {
    const state = game.space.state(unit, game.origin);
    const earth = game.space.world('earth', game.space.elapsed);
    const r = subtract(state.position, earth.position);
    const v = subtract(state.velocity, earth.velocity);
    const radius = size(r);
    return { radius, speed: size(v), round: Math.sqrt(earth.mu / radius), climb: r.reduce((s, x, i) => s + x * v[i], 0) / radius };
  }

  it.each(raidStarts.map((r) => r.start))('%s moves nobody who is already there', (start) => {
    const { game, before } = engaged(start);
    for (const { id, position, velocity } of before) {
      const unit = game.get(id)!;
      expect(unit.position).toEqual(position);
      expect(unit.velocity).toEqual(velocity);
    }
    expect(game.hostiles.filter((u) => u.kind === 'Ship')).toHaveLength(2);
    expect(game.hostiles.filter((u) => u.kind === 'Fighter')).toHaveLength(start === 'Scramble' ? 4 : 0);
    for (const raider of game.hostiles) expect(orbit(game, raider).radius).toBeGreaterThan(6371 + 600);
  });

  it('puts every one of them on a real orbit or pass', () => {
    const at = (start: RaidStart) => {
      const { game } = engaged(start);
      return { ...orbit(game, game.hostiles[0]), ours: orbit(game, game.flag), range: rangeTo(game.flag, game.hostiles[0]) / 1000, game };
    };
    for (const start of ['High orbit', 'Low orbit', 'Far side'] as const) {
      const { speed, round, climb } = at(start);
      expect(speed / round, start).toBeCloseTo(1, 3);
      expect(Math.abs(climb), start).toBeLessThan(0.01);
    }
    expect(at('High orbit').radius).toBeGreaterThan(2 * at('High orbit').ours.radius);
    expect(at('Low orbit').radius).toBeLessThan(0.7 * at('Low orbit').ours.radius);
    const far = at('Far side');
    expect(far.radius / far.ours.radius).toBeCloseTo(1, 2);
    expect(far.game.space.occluded(far.game.flag.position, far.game.hostiles[0].position, far.game.origin)).toBe(true);
    const inbound = at('Inbound');
    expect(inbound.range).toBeCloseTo(raidFrom, -1);
    expect(inbound.speed).toBeGreaterThan(9);
    expect(inbound.speed).toBeLessThan(15);
    expect(at('Flyby').speed).toBeGreaterThan(17);
  });

  it('gives the same raid for the same seed and another for the next', () => {
    const place = (start: RaidStart, seed: number) => engaged(start, seed).game.hostiles[0].position;
    for (const { start } of raidStarts) {
      expect(place(start, 4)).toEqual(place(start, 4));
      expect(size(subtract(place(start, 4), place(start, 5)))).toBeGreaterThan(1e5);
    }
  });

  it('comes in behind Earth and clear of the ground’s radars more often than chance', { timeout: 60_000 }, () => {
    const space = stationSpace();
    const ship = space.state({ position: [0, 0, 0], velocity: [0, 0, 0] }, [0, 0, 0]);
    const earth = space.world('earth', ship.elapsed);
    const world = { ...earth, radius: space.sightRadius('earth') };
    const watched = (at: Vec3, seconds: number) =>
      sitesOn('earth').some((s) => covers(siteFix(s, earth.body, dayOf(space.epoch, ship.elapsed + seconds)).at, at));
    const mean = (habit: 'pirate' | 'exercise') => {
      let hidden = 0;
      let seen = 0;
      for (let seed = 1; seed <= 16; seed++) {
        const { from } = raidEntry(space, ship, 'Inbound', seed, habit);
        const way = approach(ship, world, from, 12, watched);
        hidden += way.hidden / 16;
        seen += way.seen / 16;
      }
      return { hidden, seen };
    };
    const plan = mean('exercise');
    const sly = mean('pirate');
    expect(sly.hidden).toBeGreaterThan(1.5 * plan.hidden);
    expect(sly.seen).toBeLessThan(plan.seen);
  });
});

describe('how a raider thinks', () => {
  function alone(habit: keyof typeof habits, offset: Vec3) {
    const { game, rook } = duel(openSpace(), offset);
    rook.mind = mindOf(habit, 0);
    const forget = () => game.tracks.restore({ ...game.tracks.checkpoint(), theirs: [] });
    return { game, rook, forget };
  }

  it('never reacts to a ship that her side has not found', () => {
    // The same raider twice, with Aurora in two very different places.
    const run = (offset: Vec3) => {
      const { game, rook, forget } = alone('jung', offset);
      forget();
      game.flag.posture = 'silent';
      game.flag.jink = false;
      const from = [...rook.position];
      for (let i = 0; i < 90; i++) game.advance(20);
      return { game, rook, moved: subtract(rook.position, from as Vec3), held: game.tracks.held(game.flag) };
    };
    for (const offset of [[60e6, 0, 0], [-30e6, 35e6, 9e6]] as Vec3[]) {
      const { game, rook, moved, held } = run(offset);
      expect(held).toBe(false);
      expect(rook.course).toBeUndefined();
      expect(rook.mind!.stance).toBe('Inbound');
      expect(size(moved)).toBeLessThan(1000);
      expect(rook.rack!.fired).toBeFalsy();
      expect(game.units.filter((u) => u.kind === 'Missile')).toEqual([]);
    }
  });

  it('acts on a track, not on where the ship really is', () => {
    const { game, rook } = alone('jung', [40e6, 0, 0]);
    // A track left over from before Aurora moved away.
    game.advance(1);
    game.commit();
    const estimate = game.tracks.theirEstimate(game.flag, ratedG(game.flag))!;
    const picture = game.picture(rook)[0];
    expect(size(subtract(picture.position, estimate.position))).toBeLessThan(1);
  });

  it('hides, empties her cells at once and leaves early if she is a pirate', () => {
    const { pirate, jung, exercise } = habits;
    expect(pirate.sly && !jung.sly && !exercise.sly).toBe(true);
    expect(jung.press && !pirate.press && !exercise.press).toBe(true);
    expect(pirate.run).toBeGreaterThan(jung.run);
    const stance = (habit: 'pirate' | 'jung') => {
      const { game, rook } = alone(habit, [30e6, 0, 0]);
      rook.hp = 0.5 * rook.maxHp;
      game.advance(30);
      return rook.mind!.stance;
    };
    expect(stance('pirate')).toBe('Break off');
    expect(stance('jung')).toBe('Attack');
  });

  it('leaves for good when she is hurt, even by ships she never found', () => {
    // In orbit round Earth and unseen, with a hull that is nearly gone.
    const { game, rook } = duel(stationSpace(), [0, 0, 6e6]);
    game.flag.mind = undefined;
    rook.mind = mindOf('exercise', 0);
    rook.hp = 0.1 * rook.maxHp;
    const blind = () => game.tracks.restore({ ...game.tracks.checkpoint(), theirs: [] });
    blind();
    expect(exitCost(game, rook)).toBeGreaterThan(1500);
    game.advance(60);
    expect(rook.mind.stance).toBe('Break off');
    expect(rook.course?.kind).toBe('Break off');
    // Cut short, she burns again as soon as she can, and says so only once.
    rook.course = undefined;
    for (let i = 0; i < 90 && !game.result; i++) {
      blind();
      game.advance(120);
    }
    expect(exitCost(game, rook)).toBeLessThan(900);
    expect(game.log.filter((e) => e.text === rook.name + ' is breaking off')).toHaveLength(1);
  });

  it('goes to look when nobody comes round, and home when there is nobody to find', { timeout: 60_000 }, () => {
    // Alone on the far side of Ceres, on Aurora's own orbit. Neither of them
    // would ever come into view of the other.
    const raid = () => {
      const { game } = patrolAt('ceres', 1010);
      game.scenario = { hostiles: [{ name: 'Rust Heron', hull: 'vigil', hp: 70 }], allies: [], pickets: 0, message: '', tag: 'raid:0' };
      game.engage('Far side', 1);
      const [heron] = game.hostiles;
      return { game, heron };
    };
    const { game, heron } = raid();
    while (!heron.course && game.now < 7200) game.advance(20);
    expect(game.now).toBeGreaterThan(2900);
    expect(heron.course?.kind).toBe('Move');
    expect(heron.course!.deltaV).toBeLessThan(0.2 * 24_000);
    while (!game.targets.length && !game.result && game.now < 5 * 3600) game.advance(20);
    expect(game.targets.map((u) => u.name)).toContain('Rust Heron');

    // The same crew, with nobody it could ever see.
    const empty = raid();
    const blind = () => empty.game.tracks.restore({ ...empty.game.tracks.checkpoint(), theirs: [] });
    while (empty.heron.mind!.stance !== 'Break off' && !empty.game.result && empty.game.now < 10 * 3600) {
      blind();
      empty.game.advance(20);
    }
    expect(empty.heron.mind!.looks).toBeGreaterThan(0);
    expect(empty.heron.mind!.stance === 'Break off' || !!empty.game.result).toBe(true);
  });

  it('waits for cover before she lights her drive, if she is sly', () => {
    const lit = (habit: 'pirate' | 'jung') => {
      const { game, rook } = alone(habit, [70e6, 0, 0]);
      // In the open, and going to pass far too wide.
      rook.velocity = [0, 3000, 0];
      game.tracks.acquire(rook, ratedG);
      for (let i = 0; i < 30; i++) game.advance(20);
      return !!rook.course;
    };
    expect(lit('jung')).toBe(true);
    expect(lit('pirate')).toBe(false);
  });

  it('keeps what it takes to get home, over whole raids', { timeout: 180_000 }, () => {
    for (const start of ['Inbound', 'High orbit', 'Low orbit'] as RaidStart[]) {
      const { game } = patrol();
      game.assemble();
      game.engage(start, 3);
      const raiders = game.hostiles;
      while (!game.result && game.battleTime < 86_400) {
        game.advance(120);
        // The margin in the cost is the reserve itself.
        for (const raider of raiders)
          if (raider.hp && raider.mind!.stance !== 'Break off')
            expect(raider.deltaV, start).toBeGreaterThan(exitCost(game, raider) - 800);
      }
      expect(game.result).toBeTruthy();
    }
  });

  it('gives the player’s own ships the same weapons and the same rules when they are free to act', () => {
    const { game, rook } = duel(openSpace(), [15e6, 0, 0]);
    const vigil = game.create('Vigil', 'vigil', 'Ship', true, [0, 0, 0], [0, 0, 0], 70);
    park(game, vigil, [2e5, 0, 0]);
    vigil.rack = { ...structuredClone(rook.rack!), fired: false };
    vigil.mind = mindOf('fleet', 0);
    vigil.deltaV = 20_000;
    command(game, vigil);
    expect(vigil.rack.fired).toBe(true);
    expect(game.log.some((e) => e.text.startsWith('Vigil fires'))).toBe(true);
  });
});
