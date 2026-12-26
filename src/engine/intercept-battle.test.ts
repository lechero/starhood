import { flush } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import { createBattleControls } from '../components/ship/VesselBattle';
import { J2000 } from '../lib/astro/constants';
import { fleetBook } from '../lib/vessel/fleet-book';
import { OrderBook } from '../lib/vessel/orders';
import { openSpace, park, spaceAt } from './battle-trials';
import { AdmiralOrbit } from './admiral-orbit';
import { dispatchIntercept, interceptCommand } from './fleet-intercepts';
import { ShipSession } from './ship-session';
import { operationsLayer, threatWorlds } from './space-operations';
import { ratedG, rangeTo, VesselBattle } from './vessel-battle';

afterEach(() => {
  fleetBook.clear();
  vi.unstubAllGlobals();
});

function closeContact(game: VesselBattle) {
  const enemy = game.get(game.lock)!;
  game.commit();
  park(game, enemy, [10_000, 0, 0]);
  enemy.mind = undefined;
  enemy.docked = 0;
  game.tracks.acquire(enemy, ratedG);
  game.tracks.observe(game.units, 0, ratedG);
}

function intercept(world = 'jupiter', hull = 'defender') {
  const session = new ShipSession(() => {}, J2000);
  const from = session.snapshot(true);
  const target = threatWorlds(from).find((w) => w.id === world)!.ships[0];
  expect(dispatchIntercept(from, world, target.id, hull)).toBe(true);
  const order = fleetBook.intercept(hull, 0)!;
  expect(interceptCommand(session.snapshot(true), order)).toBeUndefined();
  session.toggleOrbit();
  session.advance(order.arrive);
  const here = session.snapshot(true);
  const mission = interceptCommand(here, order)!;
  const field = spaceAt(session, mission.observer.status);
  return { session, target, order, here, mission, field };
}

it.each([
  ['jupiter', 'wayfarer'],
  ['saturn', 'defender'],
  ['uranus', 'intrepid'],
  ['neptune', 'defender'],
])('hands the assigned %s contact to %s at the patrol fix', (world, hull) => {
  const { mission, field, target, here } = intercept(world, hull);
  const battle = new VesselBattle('eagle', field, false, mission);
  expect(mission.observer.ship.id).toBe(world);
  expect(mission.observer.status.state.position).not.toEqual(here.state.position);
  expect(battle.flag.model).toBe(hull);
  expect(battle.flag.length).toBe(mission.observer.ship.span);
  expect(battle.commands!.members).toEqual([battle.flag]);
  expect(battle.commands!.summary.roster[0].g).toBe(mission.drive.g);
  expect(battle.get(battle.lock)?.name).toBe(target.name);
  if (target.ship) expect(battle.get(battle.lock)?.model).toBe(target.ship.hull);
  expect(battle.deck).toBeUndefined();
  expect(battle.order('Wing')).toBeUndefined();
  // The contact is where the watch has her: the same place about the same
  // world as on the Threat board, with the same speed.
  const enemy = battle.get(battle.lock)!;
  const { host, at } = battle.space.about(enemy.position, battle.origin);
  expect(host).toBe(world);
  mission.fix.offset.forEach((x, i) => expect(at[i]).toBeCloseTo(x, 0));
  const about = battle.space.world(world, battle.space.elapsed).velocity;
  const state = battle.space.state(enemy, battle.origin);
  mission.fix.velocity.forEach((x, i) => expect(state.velocity[i] - about[i]).toBeCloseTo(x, 4));
  expect(rangeTo(battle.flag, enemy)).toBeCloseTo(1000 * Math.hypot(...mission.fix.offset.map((x, i) => x - from(battle)[i])), -5);
  expect(rangeTo(battle.flag, enemy)).toBeGreaterThan(10e6);
  // Nothing hurries her in, and there is no clock on the fight.
  battle.commands.pace = 'Hard';
  expect(battle.commands.issue({ kind: 'Attack', target: battle.lock })).toBe(true);
  expect(battle.flag.course!.deltaV).toBeLessThan(battle.flag.deltaV);
});
const from = (battle: VesselBattle) => battle.space.about(battle.flag.position, battle.origin).at;

it('loses a raider that goes dark, says so, and finds her again by radar', () => {
  const { mission, field } = intercept('jupiter', 'wayfarer');
  const battle = new VesselBattle('eagle', field, false, mission);
  const enemy = battle.get(battle.lock)!;
  enemy.mind = undefined;
  enemy.posture = 'link';
  battle.advance(10);
  expect(battle.tracks.of(enemy)!.source).toBe('Heat');
  enemy.posture = 'silent';
  battle.advance(10);
  expect(battle.tracks.of(enemy)!.source).toBe('Lost');
  expect(battle.order('Missiles')).toBeUndefined();
  expect(battle.message).toBe('Wayfarer · Track lost');
  battle.flag.posture = 'radar';
  battle.advance(10);
  expect(battle.tracks.of(enemy)!.source).toBe('Radar');
  expect(battle.order('Missiles')?.launcher).toBe(battle.flag.id);
  expect(battle.ammo.Missiles).toBe(11);
});

it('ignores a missing fix, an already recalled ship and a stale result from another tab', () => {
  const { order, here } = intercept();
  expect(interceptCommand({ ...here, patrols: [] }, order)).toBeUndefined();
  expect(fleetBook.finishIntercept(order, order.arrive - 1, 'cleared')).toBe(false);
  expect(fleetBook.finishIntercept({ ...order }, order.arrive, 'cleared')).toBe(false);
  expect(fleetBook.recall(order.hull, order.arrive)).toBe(true);
  expect(interceptCommand(here, order)).toBeUndefined();
  expect(fleetBook.finishIntercept(order, order.arrive, 'cleared')).toBe(false);
  expect(fleetBook.intercepts(order.arrive)[0].returnLeg?.outcome).toBeUndefined();
});

it('keeps the home fleet and magazines intact, pauses on entry and resumes the same battle', () => {
  const { mission, field, order, session } = intercept();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const spend = vi.fn();
  const controls = createBattleControls(
    vi.fn(),
    vi.fn(),
    () => 'eagle',
    vi.fn(),
    () => new AdmiralOrbit(session.snapshot(true), session.ship),
    undefined,
    {
      kit: () => ({ Missiles: 3, Torpedoes: 2, reach: 16000 }),
      spend,
    },
  );
  controls.command();
  controls.setSpeed(10);
  flush();
  const local = controls.game()!;
  controls.takeCommand(mission, field);
  flush();
  const battle = controls.game()!;
  expect(controls.running()).toBe(false);
  expect(controls.speed()).toBe(1);
  expect(controls.hud().flagship).toBe('Defender');
  closeContact(battle);
  const viper = battle.create('Viper 1', 'falcon', 'Fighter', false, [...battle.get(battle.lock)!.position], [0, 0, 0], 12);
  battle.tracks.acquire(viper, ratedG);
  expect(battle.blocked(battle.flag, battle.get(battle.lock), 'Torpedoes')).toBe('No torpedo tubes');
  controls.order('Missiles');
  controls.directAttack();
  flush();
  controls.tick(500, 0.5, true);
  flush();
  expect(controls.hud().attacking).toBe(true);
  const primary = battle.lock;
  controls.nextTarget();
  flush();
  expect(battle.lock).not.toBe(primary);
  expect(battle.commands!.tasks.get(battle.flag.id)).toMatchObject({ kind: 'Attack', target: battle.lock });
  controls.lock(primary);
  flush();
  expect(battle.commands!.tasks.get(battle.flag.id)).toMatchObject({ kind: 'Attack', target: primary });
  expect(controls.hud().ammo.Missiles).toBe(11);
  controls.leaveCommand();
  flush();
  expect(controls.canResume(order)).toBe(true);
  expect(controls.game()).toBe(local);
  expect(controls.patrol()).toBe(true);
  expect(controls.speed()).toBe(10);
  expect(local.ammo.Torpedoes).toBe(2);
  expect(local.ammo.Missiles).toBe(3);
  expect(local.time).toBe(0);
  expect(spend).not.toHaveBeenCalled();
  controls.takeCommand(mission, field);
  flush();
  expect(controls.running()).toBe(false);
  expect(controls.game()).toBe(battle);
  expect(controls.hud().time).toBeCloseTo(0.5);
  expect(controls.hud().ammo.Missiles).toBe(11);
  controls.directAttack();
  flush();
  expect(controls.hud().attacking).toBe(false);
});

it('keeps orders and ammunition independent when switching between two engagements', () => {
  const { session, here, order } = intercept();
  const second = threatWorlds(here).find((w) => w.id === 'saturn')!.ships[0];
  expect(dispatchIntercept(here, 'saturn', second.id, 'intrepid')).toBe(true);
  const other = fleetBook.intercept('intrepid', order.arrive)!;
  session.advance(other.arrive - order.arrive);
  const now = session.snapshot(true);
  const controls = createBattleControls(vi.fn(), vi.fn(), () => 'eagle', vi.fn(), openSpace);
  function join(deployment: typeof order) {
    const mission = interceptCommand(now, deployment)!;
    controls.takeCommand(mission, spaceAt(session, mission.observer.status));
    flush();
  }
  join(order);
  closeContact(controls.game()!);
  controls.order('Missiles');
  controls.directAttack();
  flush();
  controls.leaveCommand();
  flush();
  join(other);
  expect(controls.hud().flagship).toBe('Intrepid');
  expect(controls.hud().ammo.Missiles).toBe(12);
  expect(controls.hud().attacking).toBe(false);
  controls.leaveCommand();
  flush();
  expect(fleetBook.finishIntercept(other, other.arrive, 'escaped')).toBe(true);
  join(order);
  expect(controls.hud().flagship).toBe('Defender');
  expect(controls.hud().ammo.Missiles).toBe(11);
  expect(controls.hud().attacking).toBe(true);
  expect(controls.running()).toBe(false);
});

it.each(['cleared', 'disabled', 'escaped'] as const)(
  'records %s once and returns the ship to its home fleet',
  (result) => {
    const { order, mission, field, session } = intercept();
    const battle = new VesselBattle('eagle', field, false, mission);
    const enemy = battle.get(battle.lock)!;
    if (result === 'cleared') enemy.hp = 0;
    if (result === 'disabled') battle.flag.hp = 0;
    if (result === 'escaped') {
      // Far off, going away, and on her way out.
      park(battle, enemy, [2e9, 0, 0], [30_000, 0, 0]);
      enemy.mind!.stance = 'Break off';
    }
    battle.advance(result === 'escaped' ? 3 * 3600 : 90);
    expect(battle.outcome).toBe(result);
    expect(fleetBook.finishIntercept(order, order.arrive, result)).toBe(true);
    expect(fleetBook.finishIntercept(order, order.arrive, result)).toBe(false);
    const returning = session.snapshot(true);
    const patrol = returning.patrols[0];
    expect(patrol.phase).toBe('returning');
    expect(interceptCommand(returning, patrol.order)).toBeUndefined();
    const restored = new OrderBook();
    restored.restore(fleetBook.save());
    expect(restored.intercepts(order.arrive)[0].returnLeg?.outcome).toBe(result);
    const layer = operationsLayer(returning, 'threats', order.world, order.target);
    if (result === 'cleared') expect(layer.mode === 'threats' && layer.contact?.detail).toBe('Neutralized');
    session.advance(patrol.remaining);
    expect(session.snapshot(true).patrols).toEqual([]);
  },
);
