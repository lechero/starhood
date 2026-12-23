import { railState } from './aurora/catapult';
import { describe, expect, it } from 'vitest';
import { subtract } from '../lib/flight/propagator';
import { gravity } from './aurora/flight-physics';
import { BattleField } from './battle-field';
import { canCommand, plannedPosition, planMove, profile } from './fleet-orders';
import { battleStep, isRound, VesselBattle } from './vessel-battle';

function drill() {
  const game = new VesselBattle('eagle', new BattleField());
  const fleet = game.commands!;
  const allies = game.units.filter(canCommand);
  const [flag, vigil, eagle, wing] = allies;
  return { game, fleet, allies, flag, vigil, eagle, wing };
}

describe('Admiral orders', () => {
  it('selects only live crewed allies, toggles individual units and handles reinforcements and losses', () => {
    const { game, fleet, allies, flag, vigil } = drill();
    expect(new VesselBattle().commands).toBeUndefined();
    expect(fleet.members).toEqual([flag]);
    fleet.select(game.units.map((u) => u.id));
    expect(fleet.members).toEqual(allies);
    fleet.select([flag.id], true);
    expect(fleet.members).not.toContain(flag);
    const launch = game.order('Wing')!;
    fleet.select([launch.id], true);
    expect(fleet.members).toContain(launch);
    fleet.issue({ kind: 'Coast' });
    vigil.hp = 0;
    game.advance(battleStep);
    expect(fleet.selected.has(vigil.id)).toBe(false);
    expect(fleet.tasks.has(vigil.id)).toBe(false);
    expect(fleet.tasks.has(launch.id)).toBe(true);
    fleet.select([game.lock, 999]);
    expect(fleet.issue({ kind: 'Auto' })).toBe(false);
  });

  it('plots distinct screening slots and spends at most the available acceleration each tick', () => {
    const { game, fleet, allies, flag, vigil, eagle } = drill();
    fleet.select(allies.map((u) => u.id));
    const start = [...flag.position];
    const reserve = allies.map((u) => u.deltaV);
    fleet.issue({ kind: 'Move', point: [-3000, -500, 0] });
    expect(flag.position).toEqual(start);
    const slots = allies.map((u) => {
      const task = fleet.tasks.get(u.id)!;
      if (task.kind !== 'Move') throw Error('Missing move');
      return task;
    });
    expect(slots[0].goal).toEqual([-3000, -500, 0]);
    expect(slots[2].goal[0]).toBeGreaterThan(slots[0].goal[0]);
    expect(slots[2].goal[1]).toBeGreaterThan(slots[0].goal[1]);
    expect(slots[3].goal[1]).toBeLessThan(slots[0].goal[1]);
    expect(slots[2].plan.duration).toBeLessThan(slots[0].plan.duration);
    expect(profile(eagle).g).toBeGreaterThan(profile(vigil).g);
    expect(profile(vigil).g).toBeGreaterThan(profile(flag).g);
    game.advance(battleStep);
    allies.forEach((unit, i) => {
      const spent = reserve[i] - unit.deltaV;
      expect(spent).toBeGreaterThan(0);
      expect(spent).toBeLessThanOrEqual(profile(unit).g * gravity * battleStep + 1e-10);
    });
  });

  it('accelerates then brakes a line to the planned slots at a common arrival time', () => {
    const { game, fleet, allies } = drill();
    game.units = game.units.filter((u) => !isRound(u));
    for (const enemy of game.targets) enemy.nextFire = Infinity;
    fleet.select(allies.map((u) => u.id));
    fleet.formation = 'Line';
    fleet.issue({ kind: 'Move', point: [-3500, 200, 0] });
    const eta = fleet.summary.roster[0].eta!;
    expect(eta).toBeGreaterThan(10);
    const plans = allies.map((u) => {
      const task = fleet.tasks.get(u.id)!;
      if (task.kind !== 'Move') throw Error('Missing move');
      expect(task.plan.start + task.plan.duration).toBeCloseTo(eta);
      expect(plannedPosition(task.plan, 0)).toEqual(u.position);
      expect(Math.hypot(...subtract(plannedPosition(task.plan, eta), task.goal))).toBeLessThan(1e-7);
      return task;
    });
    game.advance(eta / 2);
    allies.forEach((u, i) =>
      expect(Math.hypot(...subtract(plannedPosition(plans[i].plan, game.time), u.position))).toBeLessThan(3),
    );
    game.advance(eta / 2 + 5);
    expect(new Set(plans.map((t) => t.goal.join(','))).size).toBe(4);
    allies.forEach((u, i) => {
      expect(Math.hypot(...subtract(plans[i].goal, u.position))).toBeLessThan(1);
      expect(Math.hypot(...u.velocity)).toBeLessThan(1);
      expect(u.deltaV).toBeCloseTo((u.kind === 'Ship' ? 1750 : 5000) - plans[i].plan.dv, 0);
    });
  });

  it('includes the cold launch and rejects an unaffordable group burn without partially applying it', () => {
    const { game, fleet, flag } = drill();
    const wing = game.order('Wing')!;
    const goal: [number, number, number] = [1300, 2200, 0];
    const plan = planMove(wing, goal, game.time);
    expect(plan.start).toBe(wing.ignition);
    fleet.select([flag.id, wing.id]);
    fleet.issue({ kind: 'Coast' });
    wing.deltaV = 1;
    expect(fleet.issue({ kind: 'Move', point: goal })).toBe(false);
    expect(fleet.warning).toContain(wing.name);
    expect(fleet.tasks.get(flag.id)?.kind).toBe('Coast');
    wing.deltaV = 5000;
    expect(fleet.issue({ kind: 'Move', point: goal })).toBe(true);
    game.advance(1);
    expect(wing.deltaV).toBe(5000);
    const task = fleet.tasks.get(wing.id)!;
    if (task.kind !== 'Move') throw new Error('Missing wing rendezvous');
    expect(Math.hypot(...subtract(plannedPosition(task.plan, 1), wing.position))).toBeLessThan(1e-7);
    expect(
      Math.hypot(...subtract(subtract(wing.position, flag.position), railState(-1, false, 1).position)),
    ).toBeLessThan(1e-7);
    game.advance(wing.ignition - 1);
    expect(task.plan.origin).toEqual(wing.position);
    expect(task.plan.first).toEqual(wing.velocity);
    expect(wing.deltaV).toBe(5000);
    expect(
      Math.hypot(...subtract(subtract(wing.velocity, flag.velocity), railState(-1, false, wing.ignition).velocity)),
    ).toBeLessThan(1e-7);
    game.advance(1);
    expect(wing.deltaV).toBeLessThan(5000);
  });

  it('directs a squadron independently of the flag lock and disengages when the target is destroyed', () => {
    const { game, fleet, eagle, vigil, flag } = drill();
    const [rook, talon] = game.targets;
    fleet.select([eagle.id, vigil.id]);
    expect(fleet.issue({ kind: 'Attack', target: flag.id })).toBe(false);
    expect(fleet.issue({ kind: 'Attack', target: game.units.find(isRound)!.id })).toBe(false);
    expect(fleet.issue({ kind: 'Attack', target: talon.id })).toBe(true);
    expect(game.lock).toBe(rook.id);
    game.advance(9.1);
    expect(eagle.target).toBe(talon.id);
    expect(game.units.some((u) => u.launcher === vigil.id && u.target === talon.id)).toBe(true);
    expect(game.ammo.Missiles).toBe(12);
    talon.hp = 0;
    game.advance(battleStep);
    expect(fleet.tasks.size).toBe(0);
    expect(eagle.target).toBe(0);
  });

  it('uses the flagship magazine and cooldowns, then returns to independent flight', () => {
    const { game, fleet, flag } = drill();
    const enemy = game.targets[1];
    fleet.issue({ kind: 'Attack', target: enemy.id });
    expect(game.lock).toBe(enemy.id);
    game.advance(1);
    expect(game.ammo.Missiles).toBe(11);
    expect(game.order('Missiles')).toBeUndefined();
    expect(game.units.filter((u) => u.launcher === flag.id && u.target === enemy.id)).toHaveLength(1);
    fleet.issue({ kind: 'Auto' });
    game.advance(6);
    expect(game.ammo.Missiles).toBe(11);
    expect(fleet.tasks.size).toBe(0);
    expect(flag.target).toBe(0);
  });
});
