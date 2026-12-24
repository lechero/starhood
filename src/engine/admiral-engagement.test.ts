import { flush } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import { createBattleControls } from '../components/ship/VesselBattle';
import { J2000 } from '../lib/astro/constants';
import { fleetBook } from '../lib/vessel/fleet-book';
import { deploymentId, engagementId, OrderBook } from '../lib/vessel/orders';
import { AdmiralClock } from './admiral-clock';
import { AdmiralOrbit } from './admiral-orbit';
import { BattleField, localField } from './battle-field';
import { dispatchIntercept, interceptCommand } from './fleet-intercepts';
import { ShipSession } from './ship-session';
import { threatWorlds } from './space-operations';
import { isRound, rangeTo, ratedG, VesselBattle } from './vessel-battle';

afterEach(() => fleetBook.clear());

const responders = ['wayfarer', 'defender', 'intrepid'];
function send() {
  const session = new ShipSession(() => {}, J2000);
  const from = session.snapshot(true);
  const target = threatWorlds(from).find((w) => w.id === 'jupiter')!.ships[0];
  expect(dispatchIntercept(from, 'jupiter', target.id, ['wayfarer', 'vigil'])).toBe(false);
  expect(fleetBook.intercepts(0)).toEqual([]);
  expect(dispatchIntercept(from, 'jupiter', target.id, responders)).toBe(true);
  const orders = fleetBook.intercepts(0).sort((a, b) => a.arrive - b.arrive);
  expect(new Set(orders.map(engagementId)).size).toBe(1);
  session.toggleOrbit();
  function arrive(i: number) {
    session.advance(orders[i].arrive - session.ship.clock.elapsed);
    const mission = interceptCommand(session.snapshot(true), orders[i])!;
    const field = localField(mission.observer.status, session.ship.gravity);
    return { mission, field };
  }
  return { orders, arrive };
}

it('restores a battle from another arriving ship, adds reinforcements once and saves group orders', () => {
  const { orders, arrive } = send();
  const first = arrive(0);
  expect(first.mission.members).toHaveLength(1);
  const controls = () => createBattleControls(vi.fn(), vi.fn(), () => 'eagle', vi.fn());
  const lead = controls();
  lead.takeCommand(first.mission, first.field);
  flush();
  lead.directAttack();
  lead.setSpeed(4);
  flush();
  lead.tick(1000, 0.5, false);
  lead.game()!.flag.hp = 63;
  const snapshot = JSON.stringify(lead.checkpoint(orders));
  const all = arrive(2);
  const resumed = controls();
  resumed.restore(JSON.parse(snapshot));
  expect(resumed.canResume(orders[2])).toBe(true);
  resumed.takeCommand(all.mission, all.field);
  flush();
  const game = resumed.game()!;
  expect(resumed.speed()).toBe(4);
  expect(resumed.running()).toBe(false);
  expect(game.time).toBeCloseTo(2);
  expect(game.flag.hp).toBe(63);
  expect(game.flag.model).toBe(orders[0].hull);
  expect(game.commands!.tasks.get(game.flag.id)?.kind).toBe('Attack');
  game.reinforce(all.mission);
  expect(game.shooters).toHaveLength(3);
  expect(resumed.hud().ammo.Missiles).toBe(36);
  expect(game.commands!.issue({ kind: 'Attack', target: game.lock })).toBe(true);
  const target = game.get(game.lock)!;
  game.shooters.forEach((unit, i) => {
    unit.position = [target.position[0] - 9000, target.position[1] + (i - 1) * 4200, 0];
  });
  game.tracks.observe(game.units, 0, ratedG);
  game.order('Torpedoes');
  expect(game.units.filter(isRound).map((u) => u.launcher)).toEqual(game.shooters.map((u) => u.id));
  const next = new VesselBattle('eagle', all.field, false, all.mission);
  next.resume(JSON.parse(JSON.stringify(game.checkpoint())));
  expect(next.shooters.map((u) => (u.rack ?? next).ammo.Torpedoes)).toEqual([5, 5, 5]);
  expect(next.commands!.tasks.size).toBe(3);
  expect(next.order('Torpedoes')).toBeUndefined();
  next.advance(0.1);
  expect(next.units.filter(isRound).length).toBeGreaterThanOrEqual(3);
});

it('hands command to a survivor and returns the disabled ship and inbound relief with distinct outcomes', () => {
  const { orders, arrive } = send();
  const { mission, field } = arrive(1);
  const game = new VesselBattle('eagle', field, false, mission);
  expect(game.shooters).toHaveLength(2);
  const first = game.flag;
  game.shooters.find((u) => u !== first)!.rack!.ammo.Missiles = 4;
  first.hp = 0;
  game.advance(0.1);
  expect(game.lost).toEqual([deploymentId(mission.order)]);
  expect(game.flag).not.toBe(first);
  expect(game.ammo.Missiles).toBe(4);
  expect(game.result).toBeFalsy();
  const resumed = new VesselBattle('eagle', field, false, mission);
  resumed.resume(JSON.parse(JSON.stringify(game.checkpoint())));
  expect(resumed.shooters).toHaveLength(1);
  resumed.get(resumed.lock)!.hp = 0;
  resumed.advance(0.1);
  expect(resumed.outcome).toBe('cleared');
  const at = mission.order.arrive;
  expect(fleetBook.finishIntercept(mission.order, at, 'cleared', resumed.lost)).toBe(true);
  const restored = new OrderBook();
  restored.restore(fleetBook.save());
  expect(orders.map((order) => restored.intercept(order.hull, at)?.returnLeg?.outcome)).toEqual([
    'cleared',
    'disabled',
    undefined,
  ]);
  expect(restored.intercept(orders[2].hull, at)?.returnLeg?.home).toBeCloseTo(2 * at);
});

it('resumes Aurora with the same orbital state, sensor upgrade and 12 active deck craft', () => {
  const session = new ShipSession(() => {}, J2000);
  const carrier = () => new VesselBattle('eagle', new AdmiralOrbit(session.snapshot(), session.ship), true);
  const game = carrier();
  game.tracks.reach = 1.3;
  game.assemble();
  game.engage();
  expect(rangeTo(game.flag, game.get(game.lock)!)).toBeGreaterThan(game.tracks.shipRange);
  expect(game.order('Missiles')).toBeUndefined();
  game.order('Wing');
  game.advance(3);
  new AdmiralClock().step(session, game.time);
  expect(game.deck!.active).toHaveLength(12);
  const saved = JSON.stringify(game.checkpoint());
  const resumed = carrier();
  resumed.resume(JSON.parse(saved));
  expect(resumed.deck!.active.map((slot) => slot.unit!.position)).toEqual(
    game.deck!.active.map((slot) => slot.unit!.position),
  );
  expect(resumed.orbit!.state(resumed.flag, resumed.origin)).toEqual(game.orbit!.state(game.flag, game.origin));
  expect(resumed.tracks.shipRange).toBe(117000);
  expect(resumed.ready.Wing).toBe(game.ready.Wing);
  resumed.advance(2);
  expect(resumed.time).toBeCloseTo(5);
  expect(resumed.deck!.active.every((slot) => slot.unit?.deck === slot.rig)).toBe(true);
  expect(() => carrier().resume({ ...JSON.parse(saved), units: [] })).toThrow('Incomplete engagement');
});

it('requires a clear line around the orbital primary for both a radar track and a shot', () => {
  const { arrive } = send();
  const { mission } = arrive(0);
  const field = new BattleField({ name: 'Moon', mu: 1e10, radius: 3000, position: [-5000, 0, 0], velocity: [0, 0, 0] });
  const game = new VesselBattle('eagle', field, false, mission);
  expect(game.targets.every((u) => !field.occluded(game.flag.position, u.position, game.origin))).toBe(true);
  const target = game.get(game.lock)!;
  const [x, y, z] = game.flag.position;
  target.position = [x + 10000, y, z];
  game.tracks.observe(game.units, 0, ratedG);
  expect(game.tracks.of(target)?.source).toBe('Lost');
  expect(game.order('Missiles')).toBeUndefined();
  target.position = [x, y + 10000, z];
  game.tracks.observe(game.units, 0, ratedG);
  expect(game.tracks.of(target)?.source).toBe('Radar');
  expect(game.order('Missiles')?.launcher).toBe(game.flag.id);
});

it('keeps individual move orders when the rest of the formation changes targets', () => {
  const { arrive } = send();
  const { mission, field } = arrive(2);
  const controls = createBattleControls(vi.fn(), vi.fn(), () => 'eagle', vi.fn());
  controls.takeCommand(mission, field);
  flush();
  const game = controls.game()!;
  const [lead, wing, rear] = game.shooters;
  const orders = game.commands!;
  orders.select([lead.id, wing.id]);
  orders.issue({ kind: 'Attack', target: game.lock });
  orders.select([rear.id]);
  orders.issue({ kind: 'Move', point: [0, 0, 500] });
  orders.select([lead.id, wing.id, rear.id]);
  controls.nextTarget();
  flush();
  expect(orders.tasks.get(rear.id)?.kind).toBe('Move');
  expect(orders.tasks.get(wing.id)).toMatchObject({ kind: 'Attack', target: game.lock });
  expect(game.shooters).toHaveLength(3);
  expect(fleetBook.recall(mission.order.hull, mission.order.arrive)).toBe(true);
  const remaining = mission.members.filter((m) => m.order !== mission.order);
  game.reinforce({ ...mission, order: remaining[0].order, members: remaining });
  expect(game.shooters).toHaveLength(2);
  expect(game.shooters.some((u) => u.model === mission.order.hull)).toBe(false);
});
