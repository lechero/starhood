import { expect, it } from 'vitest';
import { FIGHTER_RANGE, SORTIE_RANGE } from '../lib/flight/ranges';
import { AdmiralClock } from './admiral-clock';
import { AdmiralOrbit } from './admiral-orbit';
import { bearing, scopeRadius } from './battle-bearing';
import { battlePicture, fighterReach } from './battle-scope';
import { castOf, exerciseById } from './battle-scenarios';
import { arena, gather, park, patrol, practice } from './battle-trials';
import {
  fighterGroups,
  fighterGuns,
  fighterViews,
  flightTargets,
  press,
  pursue,
  selectedFlight,
  shareOut,
  sortieView,
  stationDistance,
  type Priority,
} from './fighter-command';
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

it('hands an exact group and common guard mission to air control, including after a raid reload', () => {
  const game = carrier();
  game.engage('Close pass');
  game.order('Wing');
  const [first, second, third] = game.deck!.squadron(0);
  const vigil = game.units.find((u) => u.name === 'Vigil')!;
  const order = { kind: 'Patrol', target: vigil.id, priority: 'Fighters' } as const;
  const fleet = game.commands;
  fleet.select([second.id, first.id]);
  expect(fleet.issue(order)).toBe(true);
  expect(selectedFlight(game)).toMatchObject({ lead: { id: second.id }, size: 'pair', guard: order });
  const restored = carrier();
  restored.resume(structuredClone(game.checkpoint()));
  expect(selectedFlight(restored)).toMatchObject({ lead: { id: second.id }, size: 'pair', guard: order });
  fleet.select([first.id, third.id]);
  expect(selectedFlight(game)).toBeUndefined();
  fleet.select([first.id, vigil.id]);
  expect(selectedFlight(game)).toBeUndefined();
  fleet.select([first.id]);
  expect(selectedFlight(game)).toMatchObject({ size: 'solo', guard: order });
  fleet.select(fighterGroups(game, third.id)!.squadron.map((u) => u.id));
  expect(selectedFlight(game)).toMatchObject({ lead: { id: third.id }, size: 'squadron', guard: undefined });
  game.deck!.recall([first]);
  expect(selectedFlight(game)).toBeUndefined();
});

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

it('gives flights sent to screen or circle the same hull stations of their own', () => {
  const game = carrier();
  game.scenario = { pickets: 1 };
  game.engage();
  const picket = game.units.find((u) => u.name === 'Picket 1')!;
  const lead = game.order('Wing')!;
  const fleet = game.commands;
  const flights = [picket, lead].map((u) => fighterGroups(game, u.id)!.squadron.map((s) => s.id));
  const phases = () => [...fleet.tasks.values()].flatMap((t) => ('phase' in t ? [t.phase] : []));
  const gap = (list: number[]) => {
    const sorted = [...list].sort((a, b) => a - b);
    return Math.min(...sorted.map((p, i) => (sorted[i + 1] ?? sorted[0] + 2 * Math.PI) - p));
  };
  for (const kind of ['Defend', 'Patrol'] as const) {
    for (const ids of flights) {
      fleet.select(ids);
      expect(fleet.issue({ kind, target: game.flag.id, priority: 'Ordnance' })).toBe(true);
    }
    expect(phases()).toHaveLength(14);
    // No two of them within a ship's length of each other on the ring.
    expect(gap(phases())).toBeGreaterThan(0.15);
  }
  // Asked for the same again, a flight counts its own places as free.
  const before = phases();
  fleet.select(flights[1]);
  fleet.quote({ kind: 'Patrol', target: game.flag.id, priority: 'Any' });
  expect(phases()).toEqual(before);
  fleet.issue({ kind: 'Patrol', target: game.flag.id, priority: 'Any' });
  expect(phases()).toHaveLength(14);
  expect(gap(phases())).toBeGreaterThan(0.15);
  // Another ally is another ring.
  const vigil = game.units.find((u) => u.name === 'Vigil')!;
  fleet.select(flights[0]);
  fleet.issue({ kind: 'Patrol', target: vigil.id, priority: 'Any' });
  expect(fleet.tasks.get(flights[0][0])).toMatchObject({ target: vigil.id, phase: 0 });
});

it.each(['Grid', 'Line'] as const)(
  'keeps a %s order given on the catapults on one arrival, through a reload before the bow is clear',
  (by) => {
    const { session, game } = patrol();
    game.engage();
    game.deck!.launch('eagles', true);
    const squad = game.deck!.squadron(0);
    const flight = (from: number, to: number) => squad.slice(from, to).map((u) => u.id);
    // Seats that leave the tubes several cycles apart.
    const [pair, others] = [[squad[0].id, squad[11].id], flight(4, 6)];
    const [x, y, z] = game.flag.position;
    const fleet = game.commands;
    const send = (ids: number[], high: number, shape: 'Column' | 'Line') => {
      fleet.select(ids);
      fleet.formation = by === 'Line' ? 'Line' : 'Screen';
      const layout = by === 'Grid' ? { shape, spacing: 300 } : undefined;
      expect(fleet.issue({ kind: 'Move', point: [x, y, z + high], beside: true, layout })).toBe(true);
    };
    send(pair, 1800, 'Column');
    send(others, -8000, 'Line');
    // The next order is for a loose formation. It is not theirs.
    fleet.formation = 'Screen';
    game.advance(3);
    new AdmiralClock().step(session, game.time);
    const restored = new VesselBattle('eagle', new AdmiralOrbit(session.snapshot(), session.ship), true);
    restored.resume(JSON.parse(JSON.stringify(game.checkpoint())));
    const row = (ids: number[]) => restored.commands.summary.roster.filter((u) => ids.includes(u.id));
    const same = (ids: number[]) => {
      const [a, b] = row(ids);
      expect(a.eta).toBeGreaterThan(0);
      expect(b.eta).toBeCloseTo(a.eta!, 6);
      return a.eta!;
    };
    same(pair);
    for (let i = 0; i < 120 && restored.deck!.squadron(0).some((u) => u.deck!.launching); i++) restored.advance(0.5);
    expect(restored.deck!.squadron(0).some((u) => u.deck!.launching)).toBe(false);
    const eta = same(pair);
    for (const id of pair) {
      const task = restored.commands.tasks.get(id);
      if (task?.kind !== 'Move' || !task.plan) throw Error('Missing formation order');
      expect(task.plan.start + task.plan.duration).toBeCloseTo(restored.time + eta, 6);
    }
    expect(Math.abs(same(others) - eta)).toBeGreaterThan(1);
    restored.advance(eta - 1);
    expect(row(pair).map((u) => u.action)).toEqual(['Move', 'Move']);
    restored.advance(3);
    expect(row(pair).map((u) => u.action)).toEqual(['Holding', 'Holding']);
    expect(row(others).map((u) => u.action)).toEqual(['Move', 'Move']);
  },
);

it('shows a fighter on her own judgement once the contact she was sent after is gone', () => {
  const game = carrier();
  game.engage('Close pass');
  const { rook } = gather(game);
  const pilot = game.order('Wing')!;
  const fleet = game.commands;
  const action = () => fleet.summary.roster.find((u) => u.id === pilot.id)?.action;
  fleet.select([pilot.id]);
  expect(fleet.issue({ kind: 'Attack', target: rook.id })).toBe(true);
  for (let i = 0; i < 20 && pilot.deck!.stage !== 'Under orders'; i++) game.advance(1);
  expect(pilot.deck!.stage).toBe('Under orders');
  expect(action()).toBe('Attack ' + rook.name);
  rook.hp = 0;
  game.advance(battleStep);
  expect(action()).toBe('Auto');
});

it('keeps the ally picked for a flight as it is resized, and asks again if she joins it', () => {
  const game = carrier();
  game.engage();
  const pilot = game.order('Wing')!;
  const group = fighterGroups(game, pilot.id)!;
  const vigil = game.units.find((u) => u.name === 'Vigil')!;
  const { tracks } = battlePicture(game, pilot.id);
  const choose = (size: keyof typeof group, chosen?: number, mission: 'Patrol' | 'Defend' = 'Patrol') =>
    flightTargets(
      tracks,
      group[size].map((u) => u.id),
      mission,
      'Fighters',
      chosen,
      game.flag.id,
    ).marked?.id;
  expect(choose('solo')).toBe(game.flag.id);
  for (const size of ['solo', 'pair', 'squadron'] as const)
    for (const mission of ['Patrol', 'Defend'] as const) expect(choose(size, vigil.id, mission)).toBe(vigil.id);
  const mate = group.pair[1].id;
  expect(choose('solo', mate)).toBe(mate);
  // Quietly guarding the flagship instead is not what was asked for.
  expect(choose('pair', mate)).toBeUndefined();
  expect(choose('squadron', mate)).toBeUndefined();
});

it('offers a flight the hostiles of one class, and the locked one first', () => {
  const { game, pilot } = quiet();
  const [rook, talon] = game.hostiles;
  game.lock = talon.id;
  const round = stray(game, 'M01', [400 * km, 0, 0], game.flag);
  const aims = (priority: Priority, chosen?: number) =>
    flightTargets(battlePicture(game, pilot.id).tracks, [pilot.id], 'Attack', priority, chosen, game.lock);
  expect(aims('Any').marked?.id).toBe(talon.id);
  expect(aims('Any', rook.id).marked?.id).toBe(rook.id);
  expect(aims('Ordnance', rook.id).options.map((t) => t.id)).toEqual([round.id]);
  expect(aims('Ordnance', rook.id).marked?.id).toBe(round.id);
  round.hp = 0;
  expect(aims('Ordnance', rook.id).marked).toBeUndefined();
});

it('shows gun, pursuit and distant contacts from the pilot without revealing a lost track', () => {
  const { game, pilot } = quiet();
  const [enemy] = game.hostiles;
  const picture = () => battlePicture(game, pilot.id);
  const target = () => picture().tracks.find((t) => t.id === enemy.id)!;
  const at = (distance: number) => {
    park(game, enemy, [1000 + distance * km, 0, 0]);
    game.tracks.acquire(enemy, ratedG);
    return fighterReach(target());
  };
  expect(picture().center).toMatchObject({ id: pilot.id, fighter: true });
  expect(at(FIGHTER_RANGE - 1)).toBe('Gun range');
  expect(at(FIGHTER_RANGE)).toBe('In reach');
  expect(at(SORTIE_RANGE + 1)).toBe('Distant');
  expect(fighterReach({ ...target(), rough: true })).toBe('Estimate');
  expect(fighterReach({ ...target(), lost: true, range: 1 })).toBe('Estimate');
  game.space.occluded = () => true;
  expect(at(FIGHTER_RANGE - 1)).toBe('Masked');
  expect(fighterViews[2].km).toBeGreaterThan(FIGHTER_RANGE);
  expect(sortieView.km).toBeGreaterThan(SORTIE_RANGE);
});

it('keeps ballistic slugs visible but excludes them from fighter orders', () => {
  const { game, pilot } = quiet();
  const round = stray(game, 'M01', [100 * km, 0, 0], game.flag);
  const slug = game.launch(game.hostiles[0], game.flag, 'Slugs');
  game.tracks.acquire(slug, ratedG);
  const { tracks } = battlePicture(game, pilot.id);
  expect(fighterReach(tracks.find((t) => t.id === slug.id)!)).toBe('Ballistic');
  const orders = flightTargets(tracks, [pilot.id], 'Attack', 'Ordnance', slug.id, slug.id);
  expect(orders.options.map((t) => t.id)).toEqual([round.id]);
  expect(orders.marked?.id).toBe(round.id);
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

it('shares a group out by pairs, and takes on two at a time', () => {
  const at = (x: number, y = 0) => ({ position: [x, y, 0] as Vec3 });
  const foes = [1, 2, 3, 4].map((id) => ({ id, ...at(100 + id) }));
  const ids = (members: number, taken?: Map<number, number>) =>
    shareOut(
      Array.from({ length: members }, () => at(0)),
      foes,
      taken,
    ).map((h) => h.id);
  expect(ids(2)).toEqual([1, 1]);
  expect(ids(4)).toEqual([1, 1, 2, 2]);
  expect(ids(8)).toEqual([1, 1, 2, 2, 1, 1, 2, 2]);
  // Somebody is after the first one already, so these take the next.
  expect(ids(2, new Map([[1, 2]]))).toEqual([2, 2]);
});

it('attacks without a burn while the contact comes to her guns or stays under them', () => {
  const us = { position: [0, 0, 0] as Vec3, velocity: [0, 0, 0] as Vec3, deltaV: 5000, friendly: true };
  const foe = (x: number, closing: number, y = 0) => ({
    position: [x * km, y * km, 0] as Vec3,
    velocity: [-closing, 0, 0] as Vec3,
  });
  const coasts = [us.velocity, 0];
  expect(press(us, foe(450, 1600))).toEqual(coasts);
  // Any other fighter would race her backwards here.
  expect(pursue(us, foe(450, 1400))).not.toEqual(coasts);
  expect(press(us, foe(450, 1400))).toEqual(coasts);
  expect(press(us, foe(200, -500))).toEqual(coasts);
  // Too slow, going away, or about to leave the ring: now she burns.
  expect(press(us, foe(450, 300))).toEqual(pursue(us, foe(450, 300)));
  expect(press(us, foe(450, -300))).toEqual(pursue(us, foe(450, -300)));
  expect(press(us, foe(290, -900))).toEqual(pursue(us, foe(290, -900)));
  expect(press(us, foe(450, 1400, 400))).toEqual(pursue(us, foe(450, 1400, 400)));
});

it('flies no faster to an attack far out than she can pay for on the way home', () => {
  const at = (km: number, v: number) => ({ position: [km * 1000, 0, 0] as Vec3, velocity: [v, 0, 0] as Vec3 });
  const home = { ...at(0, 0), cost: () => 3600 };
  const fly = (u: ReturnType<typeof at>, deltaV: number, berth?: typeof home) =>
    press({ ...u, deltaV, friendly: true }, at(900, 0), berth)[0][0];
  // She wants the same on the way out, once she has it, and for the way back.
  expect(fly(at(0, 0), 5000)).toBeGreaterThan(900);
  expect(fly(at(0, 0), 5000, home)).toBeCloseTo((5000 - 3600 - 200) / 2, -1);
  // Under way and a little short, she lets it run.
  expect(fly(at(200, 550), 4300, home)).toBe(550);
  // With fuel in plenty it makes no difference.
  expect(fly(at(0, 0), 9000, home)).toBe(fly(at(0, 0), 9000));
});

it.each(['Ship', 'Fighter'] as const)('knows what the guns of a fighter do to a %s', (kind) => {
  const exercise = exerciseById('scramble')!;
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  const pilot = fightersOf(game)[0];
  const ship = game.hostiles.find((u) => u.kind === 'Ship')!;
  const foe = game.hostiles.find((u) => u.kind === kind)!;
  game.units = [...new Set([game.flag, pilot, foe, ship])];
  for (const u of [game.flag, ship, foe]) u.mind = undefined;
  ship.docked = 0;
  // The fight goes on for as long as one of their ships is about.
  park(game, ship, [1000 * km, 0, 3000 * km]);
  park(game, pilot, [1000 * km, 0, 0]);
  park(game, foe, [1000 * km, 50 * km, 0]);
  for (const u of [foe, ship]) game.tracks.acquire(u, ratedG);
  for (const u of [foe, pilot]) u.hp = u.maxHp = 1e6;
  game.commands.select([pilot.id]);
  expect(game.commands.issue({ kind: 'Attack', target: foe.id })).toBe(true);
  const start = game.time;
  for (let i = 0; i < 560; i++) game.advance(0.5);
  const { cycle, odds, craft, ship: hull } = fighterGuns;
  const expected = ((game.time - start) / cycle) * odds * (kind === 'Ship' ? hull : craft);
  expect((1e6 - foe.hp) / expected).toBeGreaterThan(0.8);
  expect((1e6 - foe.hp) / expected).toBeLessThan(1.2);
});
