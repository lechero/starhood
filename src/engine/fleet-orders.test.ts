import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { gravity } from './aurora/flight-physics';
import { railState } from './aurora/catapult';
import { arena, park, patrol, stationSpace } from './battle-trials';
import { canCommand, escortOffset, plannedPosition, planMove, profile, type Task } from './fleet-orders';
import { battleStep, rangeTo, ratedG, VesselBattle } from './vessel-battle';

const size = (v: Vec3) => Math.hypot(...v);
const sum = (a: Vec3, b: Vec3) => a.map((x, i) => x + b[i]) as Vec3;
function drill() {
  const game = arena();
  const fleet = game.commands;
  const allies = game.units.filter(canCommand);
  const [flag, vigil, eagle, wing] = allies;
  return { game, fleet, allies, flag, vigil, eagle, wing };
}
const local = (task?: Task) => {
  if (task?.kind !== 'Move' || !task.plan) throw Error('Missing move');
  return { ...task, plan: task.plan, at: () => sum(task.goal, task.frame.position) };
};

describe('Admiral orders at close quarters', () => {
  it('selects only live crewed allies, toggles individual units and handles reinforcements and losses', () => {
    const { game, fleet, allies, flag, vigil } = drill();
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
    const slots = allies.map((u) => local(fleet.tasks.get(u.id)));
    const goals = slots.map((s) => s.at());
    expect(goals[0]).toEqual([-3000, -500, 0]);
    expect(goals[2][0]).toBeGreaterThan(goals[0][0]);
    expect(goals[2][1]).toBeGreaterThan(goals[0][1]);
    expect(goals[3][1]).toBeLessThan(goals[0][1]);
    expect(slots[2].plan.duration).toBeLessThan(slots[0].plan.duration);
    expect(profile(eagle).g).toBeGreaterThan(profile(vigil).g);
    game.advance(battleStep);
    allies.forEach((unit, i) => {
      const spent = reserve[i] - unit.deltaV;
      expect(spent).toBeGreaterThan(0);
      expect(spent).toBeLessThanOrEqual(profile(unit).g * gravity * battleStep + 1e-10);
    });
  });

  it('accelerates then brakes a line to the planned slots at a common arrival time', () => {
    const { game, fleet, allies } = drill();
    fleet.select(allies.map((u) => u.id));
    fleet.formation = 'Line';
    const before = allies.map((u) => u.deltaV);
    fleet.issue({ kind: 'Move', point: [-3500, 200, 0] });
    const eta = fleet.summary.roster[0].eta!;
    expect(eta).toBeGreaterThan(10);
    const plans = allies.map((u) => {
      const task = local(fleet.tasks.get(u.id));
      expect(task.plan.start + task.plan.duration).toBeCloseTo(eta);
      expect(size(subtract(sum(plannedPosition(task.plan, 0), task.frame.position), u.position))).toBeLessThan(1e-7);
      expect(size(subtract(plannedPosition(task.plan, eta), task.goal))).toBeLessThan(1e-7);
      return task;
    });
    game.advance(eta / 2);
    allies.forEach((u, i) =>
      expect(size(subtract(sum(plannedPosition(plans[i].plan, game.time), plans[i].frame.position), u.position))).toBeLessThan(3),
    );
    game.advance(eta / 2 + 5);
    expect(new Set(plans.map((t) => t.goal.join(','))).size).toBe(4);
    allies.forEach((u, i) => {
      expect(size(subtract(plans[i].at(), u.position))).toBeLessThan(1);
      expect(size(u.velocity)).toBeLessThan(1);
      expect(before[i] - u.deltaV).toBeCloseTo(plans[i].plan.dv, 0);
    });
  });

  it('includes the cold launch and rejects an unaffordable group burn without partially applying it', () => {
    const { game, fleet, flag } = drill();
    const wing = game.order('Wing')!;
    const goal: Vec3 = [1300, 2200, 0];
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
    expect(size(subtract(subtract(wing.position, flag.position), railState(-1, false, 1).position))).toBeLessThan(1e-7);
    game.advance(wing.ignition - 1);
    const task = local(fleet.tasks.get(wing.id));
    expect(size(subtract(sum(task.plan.origin, task.frame.position), wing.position))).toBeLessThan(1e-6);
    expect(wing.deltaV).toBe(5000);
    expect(
      size(subtract(subtract(wing.velocity, flag.velocity), railState(-1, false, wing.ignition).velocity)),
    ).toBeLessThan(1e-7);
    game.advance(1);
    expect(wing.deltaV).toBeLessThan(5000);
  });

  it('directs a squadron independently of the flag lock and disengages when the target is destroyed', () => {
    const { game, fleet, eagle, vigil, flag } = drill();
    const [rook, talon] = game.targets;
    const round = game.order('Missiles')!;
    expect(round.launcher).toBe(flag.id);
    fleet.select([eagle.id, vigil.id]);
    expect(fleet.issue({ kind: 'Attack', target: flag.id })).toBe(false);
    expect(fleet.issue({ kind: 'Attack', target: round.id })).toBe(false);
    expect(fleet.issue({ kind: 'Attack', target: talon.id })).toBe(true);
    expect(game.lock).toBe(rook.id);
    const stores = game.ammo.Missiles;
    // A slug is there within the tick, so read what she says she fired at.
    const fired = () => game.log.filter((e) => e.text.startsWith('Vigil fires')).map((e) => e.text.split(' → ')[1]);
    game.advance(6);
    expect(fired().length).toBeGreaterThan(0);
    expect(new Set(fired())).toEqual(new Set(['Talon']));
    expect(eagle.target).toBe(talon.id);
    expect(game.ammo.Missiles).toBe(stores);
    talon.hp = 0;
    game.advance(battleStep);
    expect(fleet.tasks.size).toBe(0);
    expect(eagle.target).toBe(0);
  });

  it('uses the flagship magazine and cooldowns, then returns to independent flight', () => {
    const { game, fleet, flag } = drill();
    const enemy = game.targets[1];
    const stores = { ...game.ammo };
    fleet.issue({ kind: 'Attack', target: enemy.id });
    expect(game.lock).toBe(enemy.id);
    game.advance(1);
    const spent = () => stores.Slugs + stores.Missiles + stores.Torpedoes - game.ammo.Slugs - game.ammo.Missiles - game.ammo.Torpedoes;
    expect(spent()).toBeGreaterThan(0);
    game.advance(8);
    const fired = spent();
    fleet.issue({ kind: 'Auto' });
    game.advance(40);
    expect(spent()).toBe(fired);
    expect(fleet.tasks.size).toBe(0);
    expect(flag.target).toBe(0);
  });
});

describe('Orders in orbit', () => {
  function orbit(start: Parameters<VesselBattle['engage']>[0] = 'High orbit') {
    const { game } = patrol();
    game.assemble();
    game.engage(start, 2);
    for (const raider of game.hostiles) {
      raider.mind = undefined;
      raider.docked = 0;
      game.tracks.acquire(raider, ratedG);
    }
    const vigil = game.units.find((u) => u.name === 'Vigil')!;
    vigil.mind = undefined;
    return { game, vigil, fleet: game.commands, rook: game.hostiles[0] };
  }

  it.each(['High orbit', 'Low orbit', 'Far side', 'Inbound'] as const)(
    'arrives beside a raider that starts %s when it said, at her speed, for the Δv it said',
    (start) => {
      const { game, vigil, fleet, rook } = orbit(start);
      const order = { kind: 'Attack', target: rook.id } as const;
      fleet.select([vigil.id]);
      fleet.pace = 'Hard';
      const { rows, blocked } = fleet.quote(order);
      expect(blocked).toBe('');
      const [{ seconds, dv }] = rows;
      expect(rangeTo(vigil, rook)).toBeGreaterThan(18e6);
      expect(fleet.issue(order)).toBe(true);
      // Hold the first plan, so that the quote itself is what is tested, and
      // keep her from sinking the raider on the way in.
      (fleet.tasks.get(vigil.id) as Extract<Task, { kind: 'Attack' }>).planned = 1e9;
      Object.assign(vigil.rack!.ammo, { Slugs: 0, Missiles: 0, Torpedoes: 0, Drones: 0 });
      const before = vigil.deltaV;
      game.advance(seconds!);
      // Within the plot's own error of the place, and in step with her.
      const guns = game.reach(vigil, 'Slugs');
      expect(rangeTo(vigil, rook)).toBeLessThan(guns);
      expect(Math.abs(rangeTo(vigil, rook) - 0.75 * guns)).toBeLessThan(5000);
      expect(size(subtract(vigil.velocity, rook.velocity))).toBeLessThan(5);
      expect(before - vigil.deltaV).toBeCloseTo(dv!, -1);
    },
  );

  it('sends two ships to arrive at one time', () => {
    const { game, vigil, fleet } = orbit();
    game.flag.deltaV = 60_000;
    fleet.select([game.flag.id, vigil.id]);
    const point = sum(game.flag.position, [0, -9e6, 0]);
    expect(fleet.issue({ kind: 'Move', point })).toBe(true);
    expect(Math.abs(game.flag.course!.arrive - vigil.course!.arrive)).toBeLessThan(2);
  });

  it('says why an order cannot be flown, and gives none of it', () => {
    const { game, vigil, fleet, rook } = orbit('Flyby');
    fleet.select([vigil.id]);
    vigil.deltaV = 900;
    const quote = fleet.quote({ kind: 'Attack', target: rook.id });
    expect(quote.blocked).toMatch(/^Vigil · /);
    expect(quote.blocked.length).toBeGreaterThan(20);
    expect(fleet.issue({ kind: 'Attack', target: rook.id })).toBe(false);
    expect(fleet.warning).toBe(quote.blocked);
    expect(vigil.course).toBeUndefined();
    expect(game.message).toBe(quote.blocked);
  });

  it('shows what is left against what it takes to leave', () => {
    const { game, vigil, fleet } = orbit();
    const row = fleet.summary.roster.find((u) => u.id === vigil.id)!;
    // Escape from 13,700 km up is some 2.2 km/s more than the round orbit.
    expect(row.exit).toBeGreaterThan(2000);
    expect(row.exit).toBeLessThan(4000);
    expect(game.flag.deltaV).toBeGreaterThan(row.exit!);
  });

  it('holds a round orbit after a burn has spoiled it', () => {
    const { game, vigil, fleet } = orbit();
    vigil.velocity = sum(vigil.velocity, [600, -500, 200]);
    fleet.select([vigil.id]);
    expect(fleet.issue({ kind: 'Hold' })).toBe(true);
    game.advance(vigil.course!.arrive - game.time + 60);
    const reading = game.space.readingAt(vigil, game.origin);
    const low = reading.altitude;
    let least = Infinity,
      most = -Infinity;
    for (let i = 0; i < 30; i++) {
      game.advance(600);
      const { altitude } = game.space.readingAt(vigil, game.origin);
      least = Math.min(least, altitude);
      most = Math.max(most, altitude);
    }
    expect(most - least).toBeLessThan(0.03 * low);
  });

  it('breaks off away from the raiders with enough speed never to come back', () => {
    const { game, vigil, fleet, rook } = orbit('Low orbit');
    fleet.select([vigil.id]);
    fleet.pace = 'Hard';
    expect(fleet.issue({ kind: 'Break off' })).toBe(true);
    const before = rangeTo(vigil, rook);
    game.advance(3 * 3600);
    expect(rangeTo(vigil, rook)).toBeGreaterThan(before);
    expect(game.space.readingAt(vigil, game.origin).period).toBe(0);
  });

  it('brings the escort back beside the flagship', () => {
    const { game } = patrol();
    game.assemble();
    const vigil = game.units[1];
    park(game, vigil, [3e6, 0, 0]);
    game.commands.select([vigil.id]);
    expect(game.commands.issue({ kind: 'Form up' })).toBe(true);
    game.advance(vigil.course!.arrive - game.time + 1200);
    expect(size(subtract(subtract(vigil.position, game.flag.position), escortOffset))).toBeLessThan(5000);
  });
});

it('flies the exercise about a real world as well', () => {
  const game = new VesselBattle('eagle', stationSpace());
  expect(game.space.reading.name).toBe('Earth');
});
