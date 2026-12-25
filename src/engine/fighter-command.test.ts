import { expect, it } from 'vitest';
import { FIGHTER_RANGE } from '../lib/flight/ranges';
import { bearing, scopeRadius } from './battle-bearing';
import { battlePicture } from './battle-scope';
import { arena, gather, park, patrol } from './battle-trials';
import { fighterGroups, stationDistance } from './fighter-command';
import { battleGridFit } from './local-plot';
import type { Vec3 } from '../lib/astro/kepler';
import { battleStep, ratedG, VesselBattle, type Unit } from './vessel-battle';

const carrier = () => patrol().game;
const fightersOf = (game: VesselBattle) => game.units.filter((u) => u.friendly && u.kind === 'Fighter');
const apart = (a: Unit, b: Unit) => Math.hypot(...a.position.map((x, i) => x - b.position[i]));
const km = 1000;

/** Aurora and one fighter with two raiders in sight, and only the fighter's
 * guns working. */
function quiet() {
  const game = arena();
  game.readiness.pointDefense = false;
  const [pilot] = fightersOf(game);
  game.units = [game.flag, pilot, ...game.hostiles];
  park(game, pilot, [1000, 0, 0]);
  return { game, pilot, fleet: game.commands };
}
/** A round out of fuel that both sides hold. */
function stray(game: VesselBattle, name: string, offset: Vec3, target: Unit, velocity: Vec3 = [0, 0, 0]) {
  const round = game.create(name, 'Missiles', 'Missile', false, [0, 0, 0], [0, 0, 0], 1);
  park(game, round, offset, velocity);
  round.deltaV = 0;
  round.ignition = 0;
  round.target = target.id;
  game.tracks.acquire(round, ratedG);
  return round;
}

it('holds a missile-only screen through launch instead of assigning the nearest fighter', () => {
  const game = carrier();
  game.engage('Close pass');
  const lead = game.order('Wing')!;
  const fleet = game.commands;
  fleet.select([lead.id]);
  expect(fleet.issue({ kind: 'Defend', target: game.flag.id, priority: 'Ordnance' })).toBe(true);
  let clear = false;
  for (let i = 0; i < 10 / battleStep; i++) {
    game.advance(battleStep);
    if (lead.deck?.stage === 'Clear bow' && !lead.deck.mechanical) {
      clear = true;
      expect(lead.target).toBe(0);
    }
    if (lead.deck?.stage === 'Under orders') break;
  }
  expect(clear).toBe(true);
  expect(lead.deck?.stage).toBe('Under orders');
  expect(fleet.tasks.get(lead.id)).toMatchObject({ kind: 'Defend', priority: 'Ordnance' });
});

it('defends against a round in gun range before a distant missile aimed at Aurora', () => {
  const { game, pilot, fleet } = quiet();
  stray(game, 'M01', [400 * km, 0, 0], game.flag);
  const crossing = stray(game, 'M02', [50 * km, 0, 0], pilot);
  fleet.select([pilot.id]);
  fleet.issue({ kind: 'Defend', target: game.flag.id, priority: 'Ordnance' });
  fleet.pilot(pilot, battleStep);
  expect(pilot.target).toBe(crossing.id);
});

it('pairs deck seats across the same lane and keeps the remaining squadron distinct after recall', () => {
  const game = carrier();
  game.engage();
  const lead = game.order('Wing')!;
  const squad = game.deck!.squadron(0);
  expect(fighterGroups(game, lead.id)?.squadron).toHaveLength(12);
  for (const pilot of squad) {
    const [, mate] = fighterGroups(game, pilot.id)!.pair;
    expect(mate.deck!.seat!.lane).toBe(pilot.deck!.seat!.lane);
    expect(mate.deck!.seat!.flight).toBe(pilot.deck!.seat!.flight);
    expect(mate.deck!.seat!.side).toBe(-pilot.deck!.seat!.side);
  }
  const mate = fighterGroups(game, lead.id)!.pair[1];
  game.deck!.recall([mate]);
  expect(fighterGroups(game, mate.id)).toBeUndefined();
  expect(fighterGroups(game, lead.id)?.pair).toEqual([]);
  expect(fighterGroups(game, lead.id)?.squadron).toHaveLength(11);
});

it('keeps distinct moving stations and mission priorities through a raid save and prunes a lost anchor', () => {
  const game = carrier();
  game.scenario = { pickets: 2 };
  game.engage();
  const [one, two, three] = fightersOf(game);
  const groups = fighterGroups(game, two.id)!;
  expect(groups.pair).toEqual([two, one]);
  expect(groups.squadron).toHaveLength(4);
  const fleet = game.commands;
  fleet.select([one.id, two.id]);
  const order = { kind: 'Patrol', target: game.flag.id, priority: 'Fighters' } as const;
  expect(fleet.issue({ ...order, target: two.id })).toBe(false);
  expect(fleet.issue({ ...order, target: game.hostiles[0].id })).toBe(false);
  expect(fleet.issue(order)).toBe(true);
  expect(fleet.pilot(one, battleStep)).not.toEqual(fleet.pilot(two, battleStep));
  fleet.select([three.id]);
  const vigil = game.units.find((u) => u.name === 'Vigil')!;
  fleet.issue({ kind: 'Defend', target: vigil.id, priority: 'Ordnance' });
  const restored = carrier();
  const save = structuredClone(game.checkpoint());
  for (const unit of save.units) delete unit.wingNumber;
  restored.resume(save);
  expect(fighterGroups(restored, two.id)?.pair[1].id).toBe(one.id);
  expect(restored.commands.tasks).toEqual(fleet.tasks);
  restored.commit();
  restored.get(vigil.id)!.hp = 0;
  restored.advance(60);
  expect(restored.commands.tasks.has(three.id)).toBe(false);
  expect(restored.commands.tasks.get(one.id)).toMatchObject(order);
});

it.each(['Attack', 'Defend', 'Patrol'] as const)(
  '%s shoots a hostile round with fighter guns and leaves the flagship lock intact',
  (kind) => {
    const { game, pilot, fleet } = quiet();
    const round = stray(game, 'M01', [120 * km, 0, 0], game.flag, [-300, 0, 0]);
    const { lock } = game;
    const { Missiles } = game.ammo;
    fleet.select([pilot.id]);
    expect(
      fleet.issue(
        kind === 'Attack' ? { kind, target: round.id } : { kind, priority: 'Ordnance', target: game.flag.id },
      ),
    ).toBe(true);
    for (let i = 0; i < 90 && game.get(round.id); i++) game.advance(1);
    expect(game.get(round.id)).toBeUndefined();
    expect(pilot.defenseReady).toBeGreaterThan(0);
    expect(game.lock).toBe(lock);
    expect(fleet.tasks.has(pilot.id)).toBe(kind !== 'Attack');
    expect(game.ammo.Missiles).toBe(Missiles);
  },
);

it('leaves rounds alone when a mission is for ships only', () => {
  const { game, pilot, fleet } = quiet();
  const round = stray(game, 'M01', [120 * km, 0, 0], game.flag, [-300, 0, 0]);
  fleet.select([pilot.id]);
  expect(fleet.issue({ kind: 'Defend', priority: 'Ships', target: game.flag.id })).toBe(true);
  for (let i = 0; i < 60; i++) game.advance(1);
  expect(game.get(round.id)?.hp).toBe(1);
  expect(game.get(pilot.target)?.kind).toBe('Ship');
});

it('sends fighters after the ship they are given, past a nearer fighter', () => {
  const { game, pilot, fleet } = quiet();
  const [rook] = game.hostiles;
  rook.docked = 0;
  park(game, rook, [900 * km, 0, 0]);
  const viper = game.create('Viper 1', 'takaran', 'Fighter', false, [0, 0, 0], [0, 0, 0], 24);
  park(game, viper, [0, 700 * km, 0]);
  game.tracks.acquire(viper, ratedG);
  fleet.select([pilot.id]);
  expect(fleet.issue({ kind: 'Attack', target: rook.id })).toBe(true);
  for (let i = 0; i < 120; i++) game.advance(1);
  expect(pilot.target).toBe(rook.id);
  // She is on her way to the frigate, not to the Viper abeam.
  const speed = pilot.velocity.map((v, i) => v - game.flag.velocity[i]);
  expect(speed[0]).toBeGreaterThan(300);
  expect(Math.abs(speed[1])).toBeLessThan(0.2 * speed[0]);
});

it('does not send a fighter to a round that will pass out of her reach', () => {
  const { game, pilot, fleet } = quiet();
  const wide = stray(game, 'M01', [20_000 * km, 5000 * km, 0], game.flag, [-60_000, 0, 0]);
  const near = stray(game, 'M02', [20_000 * km, 90 * km, 0], game.flag, [-60_000, 0, 0]);
  fleet.select([pilot.id]);
  expect(fleet.issue({ kind: 'Attack', target: wide.id })).toBe(false);
  expect(fleet.warning).toContain('will not pass');
  expect(fleet.issue({ kind: 'Attack', target: near.id })).toBe(true);
  // A round is for fighters. No ship can catch one.
  fleet.select([game.flag.id]);
  expect(fleet.issue({ kind: 'Attack', target: near.id })).toBe(false);
  expect(fleet.warning).toBe('Select only fighters to intercept a round');
});

it('circles inside the reach of its guns for hours on little Δv, and a screen keeps to the hull', () => {
  const game = carrier();
  game.engage('High orbit');
  // Nobody comes near: this is about the flying alone.
  for (const foe of game.hostiles) {
    foe.mind = undefined;
    foe.docked = 0;
    park(game, foe, [60_000 * km, 0, 0]);
  }
  game.scenario = undefined;
  const place = (name: string, at: Vec3) => {
    const unit = game.create(name, game.wing, 'Fighter', true, [0, 0, 0], [0, 0, 0], 24);
    park(game, unit, at);
    return unit;
  };
  const sweep = place('Sweep', [3000, 0, 0]);
  const screen = place('Screen', [-3000, 0, 0]);
  const fleet = game.commands;
  fleet.select([sweep.id]);
  expect(fleet.issue({ kind: 'Patrol', target: game.flag.id, priority: 'Any' })).toBe(true);
  fleet.select([screen.id]);
  expect(fleet.issue({ kind: 'Defend', target: game.flag.id, priority: 'Any' })).toBe(true);
  for (let i = 0; i < 90; i++) game.advance(10);
  const before = [sweep.deltaV, screen.deltaV];
  const ring = game.flag.length / 2 + stationDistance.Patrol;
  expect(ring).toBeLessThan(1000 * FIGHTER_RANGE);
  const start = sweep.position.map((x, i) => x - game.flag.position[i]);
  for (let i = 0; i < 360; i++) {
    game.advance(10);
    expect(Math.abs(apart(sweep, game.flag) - ring)).toBeLessThan(0.05 * ring);
    expect(Math.abs(apart(screen, game.flag) - game.flag.length / 2 - stationDistance.Defend)).toBeLessThan(100);
  }
  // Half a lap in an hour.
  const end = sweep.position.map((x, i) => x - game.flag.position[i]);
  expect(start[0] * end[0] + start[1] * end[1]).toBeLessThan(-0.9 * ring * ring);
  expect(before[0] - sweep.deltaV).toBeLessThan(600);
  expect(before[1] - screen.deltaV).toBeLessThan(100);
});

it('reports clockwise bearings, true range and signed relative speeds from a moving centre', () => {
  const fix: Parameters<typeof bearing>[0] = { position: [0, 0, 0], velocity: [0, -100, 0] };
  const track = bearing(fix, { position: [0, -3000, 4000], velocity: [0, 0, -50] });
  expect(track.azimuth).toBe(270);
  expect(track.range).toBe(5000);
  expect(track.elevation).toBeCloseTo(53.13);
  expect(track.closure).toBe(100);
  expect(scopeRadius([track.range])).toBeGreaterThan(track.range);
  expect(bearing(fix, fix).closure).toBe(0);
});

it('frames the fight without losing a detached escort or exposing the true position of a lost track', () => {
  const game = carrier();
  game.engage();
  game.commit();
  const { talon } = gather(game);
  const vigil = game.units.find((u) => u.name === 'Vigil')!;
  park(game, vigil, [2400 * km, 0, 0]);
  const [enemy] = game.targets;
  game.tracks.of(enemy)!.source = 'Lost';
  const picture = battlePicture(game, game.flag.id);
  enemy.position = [-55000, 8000, 1400];
  expect(battlePicture(game, game.flag.id)).toEqual(picture);
  expect(picture.radius).toBeLessThan(50 * km);
  expect(picture.tracks.some((t) => t.id === vigil.id)).toBe(true);
  expect(battleGridFit(game).radius).toBeLessThan(50);
  expect(battleGridFit(game, vigil.id).center).toEqual(vigil.position);
  expect(battlePicture(game, vigil.id).radius).toBeGreaterThan(2400 * km);
  // What nobody has found is not on it at all.
  game.tracks.of(talon)!.seen = false;
  expect(battlePicture(game, game.flag.id).tracks.some((t) => t.id === talon.id)).toBe(false);
});
