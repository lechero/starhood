import { battlePicture } from './battle-scope';
import { battleGridFit } from './local-plot';
import { expect, it } from 'vitest';
import { BattleField } from './battle-field';
import { bearing, scopeRadius } from './battle-bearing';
import { fighterGroups } from './fighter-command';
import { VesselBattle, battleStep, isRound } from './vessel-battle';

const carrier = () => new VesselBattle('eagle', new BattleField(), true);

it('holds a missile-only screen through launch instead of assigning the nearest fighter', () => {
  const game = carrier();
  game.engage();
  const lead = game.order('Wing')!;
  const fleet = game.commands!;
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
  const game = new VesselBattle('eagle', new BattleField());
  const pilot = game.units.find((u) => u.friendly && u.kind === 'Fighter')!;
  const incoming = game.units.find((u) => !u.friendly && isRound(u))!;
  const [x, y, z] = game.flag.position;
  pilot.position = [x + 1000, y, z];
  incoming.position = [x + 3200, y, z];
  incoming.target = game.flag.id;
  const crossing = game.create('M02', 'Missiles', 'Missile', false, [x + 2050, y, z], [-450, 0, 0], 1);
  crossing.target = pilot.id;
  const fleet = game.commands!;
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
  const [one, two, three] = game.units.filter((u) => u.kind === 'Fighter' && u.friendly);
  const groups = fighterGroups(game, two.id)!;
  expect(groups.pair).toEqual([two, one]);
  expect(groups.squadron).toHaveLength(4);
  const fleet = game.commands!;
  fleet.select([one.id, two.id]);
  const order = { kind: 'Patrol', target: game.flag.id, priority: 'Fighters' } as const;
  expect(fleet.issue({ ...order, target: two.id })).toBe(false);
  expect(fleet.issue({ ...order, target: game.lock })).toBe(false);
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
  expect(restored.commands!.tasks).toEqual(fleet.tasks);
  restored.get(vigil.id)!.hp = 0;
  restored.advance(battleStep);
  expect(restored.commands!.tasks.has(three.id)).toBe(false);
  expect(restored.commands!.tasks.get(one.id)).toMatchObject(order);
});

it.each(['Attack', 'Defend', 'Patrol'] as const)(
  '%s shoots a hostile round with fighter guns and leaves the flagship lock intact',
  (kind) => {
    const game = new VesselBattle('eagle', new BattleField());
    const pilot = game.units.find((u) => u.friendly && u.kind === 'Fighter')!;
    const round = game.units.find((u) => !u.friendly && isRound(u))!;
    const lock = game.lock;
    pilot.position = [game.flag.position[0] + 1000, game.flag.position[1], game.flag.position[2]];
    round.position = [game.flag.position[0] + 2100, game.flag.position[1], game.flag.position[2]];
    const fleet = game.commands!;
    fleet.select([pilot.id]);
    expect(
      fleet.issue(
        kind === 'Attack' ? { kind, target: round.id } : { kind, priority: 'Ordnance', target: game.flag.id },
      ),
    ).toBe(true);
    game.advance(2 * battleStep);
    expect(game.get(round.id)).toBeUndefined();
    expect(pilot.nextFire).toBeGreaterThan(game.time);
    expect(game.lock).toBe(lock);
    expect(fleet.tasks.has(pilot.id)).toBe(kind !== 'Attack');
    expect(game.ammo.Missiles).toBe(12);
  },
);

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
  const vigil = game.units.find((u) => u.name === 'Vigil')!;
  vigil.position = [2400000, 0, 0];
  const enemy = game.targets[0];
  game.tracks.observe(game.units, 0, () => 1);
  game.tracks.of(enemy)!.source = 'Lost';
  const picture = battlePicture(game, game.flag.id);
  enemy.position = [-55000, 8000, 1400];
  expect(battlePicture(game, game.flag.id)).toEqual(picture);
  expect(picture.radius).toBeLessThan(50000);
  expect(picture.tracks.some((t) => t.id === vigil.id)).toBe(true);
  expect(battleGridFit(game).radius).toBeLessThan(50);
  expect(battleGridFit(game, vigil.id).center).toEqual(vigil.position);
  expect(battlePicture(game, vigil.id).radius).toBeGreaterThan(2400000);
});
