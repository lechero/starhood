import { describe, expect, it } from 'vitest';
import { subtract } from '../lib/flight/propagator';
import { gravity } from './aurora/flight-physics';
import { launchTubes, slot } from './aurora/airframes';
import { releaseTime } from './aurora/catapult';
import { lanes, rounds } from './aurora/ordnance-flight';
import { metresPerUnit } from './aurora/profile';
import { arena, duel, openSpace, park, patrol } from './battle-trials';
import { closest } from './battle-weapons';
import { battleStep, facing, fly, isRound, rangeTo, ratedG, VesselBattle, wreckLife } from './vessel-battle';
import type { FlagStrike } from './vessel-battle';

describe('Vessel battle', () => {
  it('uses the same finite impulse and inertial coast for every moving model', () => {
    const game = arena();
    for (const action of ['Missiles', 'Torpedoes', 'Drones'] as const) game.order(action);
    expect(new Set(game.units.map((u) => u.kind))).toEqual(
      new Set(['Ship', 'Fighter', 'Missile', 'Torpedo', 'Drone']),
    );
    for (const unit of game.units) {
      unit.velocity = [10, -5, 2];
      unit.position = [0, 0, 0];
      unit.deltaV = (gravity * battleStep) / 2;
      const dv = unit.deltaV;
      fly(unit, [130, -5, 2], 1);
      expect(unit.load).toBeCloseTo(0.5);
      expect(unit.velocity[0]).toBeCloseTo(10 + dv);
      expect(unit.position[0]).toBeCloseTo((10 + 0.75 * dv) * battleStep, 9);
      expect(unit.deltaV).toBe(0);
      const x = unit.position[0];
      fly(unit, [0, 0, 0], 32);
      expect(unit.position[0] - x).toBeCloseTo((10 + dv) * battleStep, 9);
      expect(unit.velocity[1]).toBe(-5);
      expect(unit.load).toBe(0);
    }
  });

  it('launches from the moving flagship with the selected wing, cold tubes and limited stores', () => {
    const battle = arena('corinari');
    battle.advance(3);
    const [x, y, z] = battle.flag.velocity;
    const missile = battle.order('Missiles')!;
    const torpedo = battle.order('Torpedoes')!;
    const fighter = battle.order('Wing')!;
    expect(missile.velocity).toEqual([x, y, z + rounds.Missiles.eject]);
    expect(torpedo.velocity).toEqual([x + rounds.Torpedoes.eject, y, z]);
    // She starts on the rail, at rest beside the ship.
    expect(fighter.velocity).toEqual([x, y, z]);
    expect(fighter.model).toBe('corinari');
    expect(battle.order('Wing')).toBeUndefined();
    expect(battle.ammo.Wing).toBe(1);
    // Nothing to shoot at them on the way out.
    for (const raider of battle.targets) raider.battery = 0.5;
    battle.advance(0.45);
    expect(missile.load + torpedo.load + fighter.load).toBe(0);
    battle.advance(0.2);
    // The same motors as on every other board, whatever the range.
    expect(missile.load).toBeCloseTo(ratedG(missile), 1);
    expect(torpedo.load).toBeCloseTo(ratedG(torpedo), 1);
    battle.advance(releaseTime - battle.now + 3);
    // It leaves a starboard lane with its tail ahead of the launch slot.
    const [ahead, abeam, up] = fighter.position.map((v, i) => (v - battle.flag.position[i]) / metresPerUnit);
    expect(ahead - fighter.length / 2 / metresPerUnit).toBeGreaterThan(slot.fore);
    expect(abeam).toBeCloseTo(-launchTubes[0].y, 0);
    expect(up).toBeCloseTo(launchTubes[0].z, 0);
    expect(fighter.velocity[0]).toBeGreaterThan(100);
    battle.advance(4);
    expect(battle.order('Wing')).toBeDefined();
    battle.advance(7);
    expect(battle.order('Wing')).toBeUndefined();
    expect(battle.ammo.Wing).toBe(0);
  });

  it('tells the magazines of every round that leaves a tube, and of nothing else', () => {
    const battle = arena('eagle');
    const fired: string[] = [];
    battle.onFire = (round) => fired.push(round);
    battle.ammo.Missiles = 1;
    battle.advance(3);
    expect(battle.order('Missiles')).toBeDefined();
    battle.advance(1);
    // The rack is empty. Nothing leaves and nothing is struck off.
    expect(battle.order('Missiles')).toBeUndefined();
    expect(battle.order('Torpedoes')).toBeDefined();
    battle.order('Evade');
    expect(fired).toEqual(['Missiles', 'Torpedoes']);
  });

  it('fires from every missile cell and cycles through the four forward tubes', () => {
    const battle = arena();
    for (const model of ['Missiles', 'Torpedoes'] as const) {
      const bank = lanes[model].filter((lane) => lane.burn.velocity[0] >= 0);
      for (const lane of bank) {
        battle.ready[model] = 0;
        const shot = battle.order(model)!;
        expect(shot.position).toEqual(lane.burn.position.map((n, i) => n + battle.flag.position[i]));
      }
    }
  });

  it('keeps individual targets after relocking and gives every contact a distinct identity', () => {
    const game = arena();
    const [a, b] = game.targets;
    // Batteries this badly hurt no longer shoot at rounds.
    a.battery = b.battery = 0.5;
    const m = game.order('Missiles')!;
    game.selectTarget(game.flag.id);
    expect(game.lock).toBe(a.id);
    game.selectTarget(b.id);
    const t = game.order('Torpedoes')!;
    expect(m.target).toBe(a.id);
    expect(t.target).toBe(b.id);
    const distance = rangeTo(t, b);
    game.advance(3);
    expect(rangeTo(t, b)).toBeLessThan(distance);
    expect(game.get(t.id)).toBe(t);
    expect(new Set(game.units.map((u) => u.id)).size).toBe(game.units.length);
    expect(new Set(game.units.map((u) => u.name)).size).toBe(game.units.length);
  });

  it('finds the closest point of a crossing between frames, and none before or after it', () => {
    const round = { previous: [-60, 0, 0], position: [60, 0, 0] } as Parameters<typeof closest>[0];
    const hull = { previous: [0, -50, 0], position: [0, 50, 0] } as typeof round;
    expect(closest(round, hull)!.miss).toBeCloseTo(0);
    round.previous[2] = round.position[2] = 120;
    expect(closest(round, hull)!.miss).toBeCloseTo(120);
    // Still coming: she is not judged until she goes by.
    expect(closest({ previous: [-90, 0, 0], position: [-60, 0, 0] }, { previous: [0, 0, 0], position: [0, 0, 0] })).toBeUndefined();
  });

  it('preserves motion and combat results across different display rates and pauses', () => {
    const [a, b] = [arena('eagle', openSpace(), true), arena('eagle', openSpace(), true)];
    for (const game of [a, b]) {
      game.order('Missiles', 4);
      game.order('Evade');
    }
    const before = structuredClone(b.units);
    b.advance(0);
    expect(b.units).toEqual(before);
    for (let i = 0; i < 395; i++) a.advance(0.08);
    b.advance(31.6);
    expect(a.now).toBeCloseTo(b.now, 9);
    expect(a.units).toEqual(b.units);
    expect(a.effects).toEqual(b.effects);
    expect(a.ammo).toEqual(b.ammo);
    for (const u of a.units) {
      expect(u.trail.length).toBeLessThanOrEqual(49);
      expect(u.position.every(Number.isFinite)).toBe(true);
      expect(u.deltaV).toBeGreaterThanOrEqual(0);
    }
  });

  it('lets player fire change the outcome, stops at victory and isolates a fresh battle', () => {
    const game = arena();
    const opening = arena();
    const first = game.order('Missiles')!;
    for (let i = 0; i < 40 && !game.result; i++) {
      game.order('Torpedoes', 4);
      game.order('Missiles', 8);
      game.order('Slugs', 2);
      game.advance(12);
    }
    expect(game.result).toBe('Sector clear');
    expect(game.get(first.id)).toBeUndefined();
    expect(opening.time).toBe(0);
    expect(opening.ammo.Missiles).toBe(12);
    expect(opening.flag.hp).toBe(100);
    const stopped = game.time;
    game.advance(50);
    expect(game.time).toBe(stopped);
    expect(game.order('Evade')).toBeUndefined();
  });

  it('hands every hit on the flagship to her armor and takes her integrity back', () => {
    const game = arena();
    const rook = game.targets[0];
    const strikes: FlagStrike[] = [];
    game.setHull(40);
    expect(game.flag.hp).toBe(100);
    game.readiness.pointDefense = false;
    game.units = [game.flag, ...game.targets];
    game.armor = {
      strike: (hit) => {
        strikes.push(hit);
        return { hull: 73, note: 'Gun deck holed', point: [120, 40, 8] };
      },
    };
    const shot = game.launch(rook, game.flag, 'Torpedoes');
    let at = [0, 0, 0];
    while (!strikes.length && game.time < 100) {
      at = [...game.flag.position];
      game.advance(battleStep);
    }
    const [hit] = strikes;
    expect(hit.weapon).toBe('Torpedo');
    expect(hit.damage).toBe(32);
    expect(hit.roll).toBeGreaterThanOrEqual(0);
    expect(hit.roll).toBeLessThan(1);
    // The round is caught as it crosses her, inside her own length.
    expect(Math.hypot(...hit.from)).toBeLessThan(game.flag.length);
    expect(game.flag.hp).toBe(73);
    expect(game.message).toBe('Aurora · Gun deck holed · ' + shot.name);
    const flash = game.effects.at(-1)!;
    expect(flash.weapon).toBe('Torpedo');
    expect(flash.kill).toBe(false);
    expect(Math.hypot(...flash.position.map((v, i) => v - at[i] - [120, 40, 8][i]))).toBeLessThan(200 * battleStep);
    expect(game.flag.wounds).toHaveLength(1);
    expect(Math.hypot(...game.flag.wounds![0].from)).toBeCloseTo(1);
    // Her own damage control goes on reporting between hits.
    game.setHull(41.5);
    expect(game.flag.hp).toBe(41.5);
    game.armor = { strike: () => ({ hull: 0, note: 'lost' }) };
    game.launch(rook, game.flag, 'Missiles');
    game.advance(60);
    expect(game.result).toBe('Aurora disabled');
    expect(game.log.some((e) => e.text.startsWith('Aurora destroyed · '))).toBe(true);
  });

  it('holds the launchers, the close defense and the drives her circuits have lost', () => {
    const game = arena();
    game.advance(1);
    const stores = { ...game.ammo };
    Object.assign(game.readiness, { missiles: false, tubes: false, thrust: 0 });
    expect(game.order('Missiles')).toBeUndefined();
    expect(game.message).toBe('Aurora · Cells offline');
    expect(game.order('Torpedoes')).toBeUndefined();
    expect(game.message).toBe('Aurora · Tubes offline');
    expect(game.order('Evade')).toBeUndefined();
    expect(game.message).toBe('Aurora · Drives offline');
    expect(game.ammo).toEqual(stores);
    // With no thrust she coasts.
    const coasting = [...game.flag.velocity];
    game.advance(5);
    game.flag.velocity.forEach((v, i) => expect(v).toBeCloseTo(coasting[i], 6));
    expect(game.flag.load).toBe(0);
    game.readiness.missiles = true;
    expect(game.order('Missiles')).toBeDefined();
  });

  it('stops a few rounds and lets a salvo past, with her guns and interceptors or without', () => {
    const attack = (rounds: number, defended: boolean) => {
      const game = arena();
      const rook = game.targets[0];
      game.units = game.units.filter((u) => u === game.flag || u === rook);
      game.readiness.pointDefense = defended;
      game.armor = { strike: () => (hits++, { hull: 100, note: 'holds' }) };
      let hits = 0;
      park(game, rook, [9e6, 2e6, 0]);
      for (let i = 0; i < rounds; i++) game.launch(rook, game.flag, 'Missiles');
      while (game.units.some(isRound) && game.time < 2000) game.advance(1);
      return hits;
    };
    expect(attack(3, true)).toBe(0);
    expect(attack(3, false)).toBeGreaterThan(0);
    expect(attack(20, true)).toBeGreaterThan(4);
  });

  it('cripples a raider by where she is hit and leaves her wreck to coast', () => {
    const game = arena();
    const rook = game.targets[0];
    rook.hp = rook.maxHp = 200;
    const notes = () => game.log.map((e) => e.text).filter((text) => text.startsWith('Rook −'));
    const strike = () => {
      const shot = game.launch(game.flag, rook, 'Missiles');
      // Past her defence, a length off, and coming in from ahead.
      const ahead = facing(rook);
      shot.position = rook.position.map((x, i) => x + ahead[i] * 900) as typeof shot.position;
      shot.previous = [...shot.position];
      shot.velocity = rook.velocity.map((v, i) => v - ahead[i] * 60_000) as typeof shot.velocity;
      shot.age = shot.ignition = 0;
      game.advance(battleStep * 2);
    };
    for (let i = 0; i < 9; i++) {
      strike();
      game.advance(0.4);
    }
    expect(notes().some((m) => m.includes('· battery hit ·'))).toBe(true);
    expect(notes().some((m) => m.includes('· drive hit ·'))).toBe(true);
    expect(rook.battery).toBeLessThan(1);
    expect(rook.battery).toBeGreaterThanOrEqual(0.5);
    expect(rook.drive).toBeLessThan(1);
    expect(rook.drive).toBeGreaterThanOrEqual(0.4);
    expect(rook.wounds!.length).toBeGreaterThan(2);
    expect(rook.wounds!.length).toBeLessThanOrEqual(8);
    expect(game.flag.battery).toBeUndefined();
    while (rook.hp) strike();

    expect(game.get(rook.id)).toBeUndefined();
    const wreck = game.wrecks.find((w) => w.unit === rook)!;
    expect(game.time - wreck.time).toBeLessThanOrEqual(2 * battleStep);
    expect(game.effects.at(-1)!.kill).toBe(true);
    const from = [...rook.position],
      drift = [...rook.velocity],
      at = game.now;
    game.advance(4);
    expect(game.wrecks).toContain(wreck);
    rook.position.forEach((v, i) => expect(v).toBeCloseTo(from[i] + drift[i] * (game.now - at), 3));
    game.advance(wreckLife(rook) - 4 + 0.1);
    expect(game.wrecks).not.toContain(wreck);
    expect(wreckLife({ kind: 'Fighter' })).toBeLessThan(wreckLife(rook));
  });

  it('turns a hull to burn, and leaves her pointing that way', () => {
    const game = arena();
    const vigil = game.units[1];
    expect(facing(vigil)).toEqual([1, 0, 0]);
    game.commands.select([vigil.id]);
    expect(game.commands.issue({ kind: 'Move', point: [vigil.position[0], vigil.position[1] + 9000, 0] })).toBe(true);
    game.advance(18);
    expect(facing(vigil)[1]).toBeGreaterThan(0.8);
  });
});

describe('A saved battle', () => {
  it('goes on from the same instant to the same end, between two strides or on one', () => {
    const { session, orbit, game } = patrol();
    game.assemble();
    game.engage('Low orbit', 3);
    const restored = () => {
      const next = new VesselBattle('eagle', new (orbit.constructor as typeof import('./admiral-orbit').AdmiralOrbit)(session.snapshot(true), session.ship), true);
      next.orbit!.resume = (saved) => next.space.load(saved);
      next.resume(JSON.parse(JSON.stringify(game.checkpoint())));
      return next;
    };
    game.advance(1234.5);
    const next = restored();
    expect(next.now).toBeCloseTo(game.now, 9);
    game.advance(3600);
    next.advance(3600);
    expect(next.units.map((u) => u.name)).toEqual(game.units.map((u) => u.name));
    next.units.forEach((u, i) => expect(Math.hypot(...subtract(u.position, game.units[i].position))).toBeLessThan(0.01));
    expect(next.log).toEqual(game.log);
  });

  it('refuses one from before battles had their true distances', () => {
    const { game } = patrol();
    game.assemble();
    game.engage();
    const saved = { ...game.checkpoint(), version: 1 as never };
    expect(() => patrol().game.resume(saved)).toThrow('Saved by an older battle');
  });
});

it('stops a clock that runs ahead at the first hit of a salvo, and not at every one', () => {
  const { game, rook } = duel(openSpace(), [2_000_000, 0, 0]);
  rook.battery = 0.001;
  rook.hp = rook.maxHp = 5000;
  game.fighting = true;
  for (let i = 0; i < 8; i++) game.launch(game.flag, rook, 'Missiles');
  const halts: number[] = [];
  for (let i = 0; i < 400 && game.now < 600; i++) if (game.advance(10, true)) halts.push(game.now);
  const hits = game.log.filter((e) => e.kind === 'hit');
  expect(hits.length).toBeGreaterThan(3);
  expect(hits.at(-1)!.time - hits[0].time).toBeLessThan(30);
  const struck = halts.filter((t) => t >= hits[0].time - 1e-6 && t <= hits.at(-1)!.time + 1e-6);
  expect(struck).toHaveLength(1);
});
