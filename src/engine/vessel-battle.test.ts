import { describe, expect, it } from 'vitest';
import { gravity } from './aurora/flight-physics';
import { launchTubes, slot } from './aurora/airframes';
import { lanes, rounds } from './aurora/ordnance-flight';
import { metresPerUnit } from './aurora/profile';
import { battleStep, crosses, fly, isRound, rangeTo, VesselBattle, wreckLife } from './vessel-battle';
import type { FlagStrike } from './vessel-battle';

describe('Vessel battle', () => {
  it('uses the same finite impulse and inertial coast for every moving model', () => {
    const game = new VesselBattle();
    expect(new Set(game.units.map((u) => u.kind))).toEqual(new Set(['Ship', 'Fighter', 'Missile', 'Torpedo']));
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
    const battle = new VesselBattle('corinari');
    battle.advance(3);
    const [x, y, z] = battle.flag.velocity;
    const missile = battle.order('Missiles')!;
    const torpedo = battle.order('Torpedoes')!;
    const fighter = battle.order('Wing')!;
    expect(missile.velocity).toEqual([x, y, z + rounds.Missiles.eject]);
    expect(torpedo.velocity).toEqual([x + rounds.Torpedoes.eject, y, z]);
    expect(fighter.velocity).toEqual([x + 128, y, z]);
    expect(fighter.model).toBe('corinari');
    // It leaves a starboard lane with its tail ahead of the launch slot.
    const [ahead, abeam, up] = fighter.position.map((v, i) => (v - battle.flag.position[i]) / metresPerUnit);
    expect(ahead - fighter.length / 2 / metresPerUnit).toBeGreaterThan(slot.fore);
    expect(abeam).toBeCloseTo(-launchTubes[0].y);
    expect(up).toBeCloseTo(launchTubes[0].z);
    expect(battle.order('Wing')).toBeUndefined();
    expect(battle.ammo.Wing).toBe(1);
    battle.advance(0.45);
    expect(missile.load + torpedo.load + fighter.load).toBe(0);
    battle.advance(0.2);
    expect(missile.load).toBeCloseTo(rounds.Missiles.g);
    expect(torpedo.load).toBeCloseTo(rounds.Torpedoes.g);
    battle.advance(6);
    expect(battle.order('Wing')).toBeDefined();
    battle.advance(7);
    expect(battle.order('Wing')).toBeUndefined();
    expect(battle.ammo.Wing).toBe(0);
  });

  it('tells the magazines of every round that leaves a tube, and of nothing else', () => {
    const battle = new VesselBattle('eagle');
    const fired: string[] = [];
    battle.onFire = (round) => fired.push(round);
    battle.ammo.Missiles = 1;
    battle.advance(3);
    expect(battle.order('Missiles')).toBeDefined();
    battle.advance(6);
    // The rack is empty. Nothing leaves and nothing is struck off.
    expect(battle.order('Missiles')).toBeUndefined();
    expect(battle.order('Torpedoes')).toBeDefined();
    battle.order('Evade');
    expect(fired).toEqual(['Missiles', 'Torpedoes']);
  });

  it('fires from every missile cell and cycles through the four forward tubes', () => {
    const battle = new VesselBattle();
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
    const game = new VesselBattle();
    const [a, b] = game.targets;
    const m = game.order('Missiles')!;
    game.selectTarget(game.flag.id);
    expect(game.lock).toBe(a.id);
    game.selectTarget(b.id);
    const t = game.order('Torpedoes')!;
    expect(m.target).toBe(a.id);
    expect(t.target).toBe(b.id);
    const distance = rangeTo(t, b);
    game.advance(6);
    expect(rangeTo(t, b)).toBeLessThan(distance);
    expect(game.get(t.id)).toBe(t);
    expect(new Set(game.units.map((u) => u.id)).size).toBe(game.units.length);
    expect(new Set(game.units.map((u) => u.name)).size).toBe(game.units.length);
  });

  it('resolves a crossing between frames and rejects a parallel miss', () => {
    const game = new VesselBattle();
    const m = game.units.find(isRound)!;
    const craft = game.units.find((u) => u.kind === 'Fighter')!;
    m.previous = [-60, 0, 0];
    m.position = [60, 0, 0];
    craft.previous = [0, -50, 0];
    craft.position = [0, 50, 0];
    expect(crosses(m, craft)).toBe(true);
    m.previous[2] = m.position[2] = 120;
    expect(crosses(m, craft)).toBe(false);
  });

  it('preserves motion and combat results across different display rates and pauses', () => {
    const a = new VesselBattle(),
      b = new VesselBattle();
    for (const game of [a, b]) {
      game.order('Missiles');
      game.order('Evade');
    }
    const before = structuredClone(b.units);
    b.advance(0);
    expect(b.units).toEqual(before);
    for (let i = 0; i < 395; i++) a.advance(0.08);
    b.advance(31.6);
    expect(a.time).toBe(b.time);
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
    const game = new VesselBattle();
    const opening = new VesselBattle();
    const first = game.order('Missiles')!;
    for (let i = 0; i < 20 && !game.result; i++) {
      game.order('Torpedoes');
      game.advance(3);
      game.order('Missiles');
      game.advance(2);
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
    opening.advance(151);
    expect(opening.result).toBe('Aurora disabled');
  });

  it('hands every hit on the flagship to her armor and takes her integrity back', () => {
    const game = new VesselBattle();
    const strikes: FlagStrike[] = [];
    game.setHull(40);
    expect(game.flag.hp).toBe(100);
    game.armor = {
      strike: (hit) => {
        strikes.push(hit);
        return { hull: 73, note: 'Gun deck holed', point: [120, 40, 8] };
      },
    };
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
    expect(game.message).toMatch(/^Aurora · Gun deck holed · T\d\d$/);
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
    game.advance(120);
    expect(game.result).toBe('Aurora disabled');
    expect(game.message).toMatch(/^Aurora destroyed · /);
  });

  it('holds the launchers, the close defense and the drives her circuits have lost', () => {
    const game = new VesselBattle();
    game.advance(1);
    Object.assign(game.readiness, { missiles: false, tubes: false, thrust: 0 });
    expect(game.order('Missiles')).toBeUndefined();
    expect(game.message).toBe('Aurora · Missile cells offline');
    expect(game.order('Torpedoes')).toBeUndefined();
    expect(game.message).toBe('Aurora · Torpedo tubes offline');
    expect(game.order('Evade')).toBeUndefined();
    expect(game.message).toBe('Aurora · Drives offline');
    expect(game.ammo).toEqual({ Missiles: 12, Torpedoes: 6, Wing: 2, Evade: 4 });
    // With no thrust she coasts: her velocity is what it was.
    const coasting = [...game.flag.velocity];
    game.advance(5);
    expect(game.flag.velocity).toEqual(coasting);
    expect(game.flag.load).toBe(0);
    game.readiness.missiles = true;
    expect(game.order('Missiles')).toBeDefined();

    // The same battle with and without the close defense.
    const screened = new VesselBattle(),
      bare = new VesselBattle();
    bare.readiness.pointDefense = false;
    const broken = (g: VesselBattle) => {
      let n = 0,
        last = '';
      while (g.time < 60) {
        g.advance(battleStep);
        if (g.message !== last && /^[MT]\d\d destroyed · Aurora$/.test(g.message)) n++;
        last = g.message;
      }
      return n;
    };
    expect(broken(screened)).toBeGreaterThan(0);
    expect(broken(bare)).toBe(0);
    expect(bare.flag.hp).toBeLessThan(screened.flag.hp);
  });

  it('cripples a raider by where she is hit and leaves her wreck to coast', () => {
    const game = new VesselBattle();
    const rook = game.units.find((u) => u.name === 'Rook')!;
    const notes: string[] = [];
    let last = '';
    while (rook.hp && game.time < 100) {
      game.advance(battleStep);
      if (game.message !== last && game.message.startsWith('Rook')) notes.push(game.message);
      last = game.message;
    }
    expect(notes.some((m) => m.includes('· battery hit ·'))).toBe(true);
    expect(notes.some((m) => m.includes('· drive hit ·'))).toBe(true);
    // Cannon fire never finds a battery or a drive.
    expect(notes.filter((m) => /Eagle/.test(m)).every((m) => !m.includes('hit'))).toBe(true);
    expect(rook.battery).toBeLessThan(1);
    expect(rook.battery).toBeGreaterThanOrEqual(0.5);
    expect(rook.drive).toBeLessThan(1);
    expect(rook.drive).toBeGreaterThanOrEqual(0.4);
    expect(rook.wounds!.length).toBeGreaterThan(2);
    expect(rook.wounds!.length).toBeLessThanOrEqual(8);
    expect(game.flag.battery).toBeUndefined();

    expect(game.get(rook.id)).toBeUndefined();
    const wreck = game.wrecks.find((w) => w.unit === rook)!;
    expect(wreck.time).toBe(game.time);
    expect(game.effects.at(-1)!.kill).toBe(true);
    const from = [...rook.position],
      drift = [...rook.velocity];
    game.advance(4);
    expect(game.wrecks).toContain(wreck);
    expect(rook.velocity).toEqual(drift);
    rook.position.forEach((v, i) => expect(v).toBeCloseTo(from[i] + drift[i] * 4, 6));
    game.advance(wreckLife(rook) - 4 + 0.1);
    expect(game.wrecks).not.toContain(wreck);
    expect(wreckLife({ kind: 'Fighter' })).toBeLessThan(wreckLife(rook));
  });
});
