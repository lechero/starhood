import { battlePicture } from './battle-scope';
import { battleGridFit } from './local-plot';
import { expect, it } from 'vitest';
import { BattleField } from './battle-field';
import { bearing, scopeRadius } from './battle-bearing';
import { fighterGroups, flightTargets } from './fighter-command';
import { VesselBattle, battleStep, isRound } from './vessel-battle';

const carrier = () => new VesselBattle('eagle', new BattleField(), true);

it('preserves a chosen ally across flight edits and requires a new anchor if it joins the group', () => {
  const game = carrier();
  game.engage();
  const pilot = game.order('Wing')!;
  const group = fighterGroups(game, pilot.id)!;
  const vigil = game.units.find((u) => u.name === 'Vigil')!;
  const { tracks } = battlePicture(game, pilot.id);
  const choose = (size: keyof typeof group, id?: number) =>
    flightTargets(
      tracks,
      group[size].map((u) => u.id),
      'Patrol',
      'Fighters',
      id,
      game.flag.id,
    ).marked?.id;
  expect(choose('solo')).toBe(game.flag.id);
  expect(choose('pair', vigil.id)).toBe(vigil.id);
  expect(choose('squadron', vigil.id)).toBe(vigil.id);
  const mate = group.pair[1].id;
  expect(choose('solo', mate)).toBe(mate);
  expect(choose('pair', mate)).toBeUndefined();
  expect(choose('squadron', mate)).toBeUndefined();
  const rounds = flightTargets(tracks, [pilot.id], 'Attack', 'Ordnance', game.lock, game.lock);
  expect(rounds.marked?.kind).toBe('Missile');
  const clear = tracks.filter((t) => !isRound(t));
  expect(flightTargets(clear, [pilot.id], 'Attack', 'Ordnance', game.lock, game.lock).marked).toBeUndefined();
});

it('keeps a Grid pair on a common arrival through staggered launches and a mid-launch save', () => {
  const game = carrier();
  game.engage();
  game.deck!.launch('eagles', true);
  const pair = game.deck!.squadron(0).slice(6, 8);
  const ids = pair.map((u) => u.id);
  const [x, y, z] = game.flag.position;
  const fleet = game.commands!;
  fleet.select(ids);
  expect(fleet.issue({ kind: 'Move', point: [x, y, z + 1800], layout: { shape: 'Column', spacing: 300 } })).toBe(true);
  const second = game
    .deck!.squadron(0)
    .slice(0, 2)
    .map((u) => u.id);
  fleet.select(second);
  expect(fleet.issue({ kind: 'Move', point: [x, y, z - 8000], layout: { shape: 'Line', spacing: 450 } })).toBe(true);
  game.advance(3);
  const restored = carrier();
  restored.resume(structuredClone(game.checkpoint()));
  const members = () => restored.commands!.summary.roster.filter((u) => ids.includes(u.id));
  restored.advance(17);
  expect(members()).toHaveLength(2);
  const [a, b] = members();
  expect(a.eta).toBeGreaterThan(0);
  expect(a.eta).toBeCloseTo(b.eta!);
  for (const id of ids) {
    const task = restored.commands!.tasks.get(id);
    if (task?.kind !== 'Move') throw Error('Missing formation order');
    expect(task.plan.start + task.plan.duration).toBeCloseTo(restored.time + a.eta!);
  }
  restored.advance(a.eta! + battleStep);
  expect(members().map((u) => u.action)).toEqual(['Holding', 'Holding']);
  const other = restored.commands!.summary.roster.filter((u) => second.includes(u.id));
  expect(other.map((u) => u.action)).toEqual(['Move', 'Move']);
});

it('shows automatic flight after a fighter loses its attack target', () => {
  const game = carrier();
  game.engage();
  const pilot = game.order('Wing')!;
  const fleet = game.commands!;
  fleet.select([pilot.id]);
  fleet.issue({ kind: 'Attack', target: game.lock });
  game.advance(8);
  expect(pilot.deck!.stage).toBe('Under orders');
  game.get(game.lock)!.hp = 0;
  game.advance(battleStep);
  expect(fleet.summary.roster.find((u) => u.id === pilot.id)?.action).toBe('Auto');
});

it('separates pickets and deck fighters ordered to defend the same ship independently', () => {
  const game = carrier();
  game.scenario = { pickets: 1 };
  game.engage();
  const pilot = game.units.find((u) => u.friendly && u.kind === 'Fighter')!;
  const lead = game.order('Wing')!;
  const fleet = game.commands!;
  for (const id of [pilot.id, lead.id]) {
    fleet.select(fighterGroups(game, id)!.squadron.map((u) => u.id));
    expect(fleet.issue({ kind: 'Defend', target: game.flag.id, priority: 'Ordnance' })).toBe(true);
  }
  const stations = [...fleet.tasks.values()].flatMap((t) => (t.kind === 'Defend' ? [t.phase] : []));
  expect(new Set(stations).size).toBe(14);
});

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
