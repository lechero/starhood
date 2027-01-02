import { expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { castOf, exerciseById } from '../battle-scenarios';
import { practice } from '../battle-trials';
import { ratedG } from '../vessel-battle';
import { readyFlight } from './intercept';
import { airPicture } from './picture';
import {
  able,
  arcOf,
  axesOf,
  barrage,
  coverOf,
  fanned,
  groupOf,
  guardFor,
  offersFor,
  opensIn,
  postOn,
  prospect,
  stateOf,
  swing,
} from './tasking';
import type { AirGroup } from './types';

function fight(id: string) {
  const exercise = exerciseById(id)!;
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  return game;
}
const size = (v: readonly number[]) => Math.hypot(...v);

it('offers every open group somebody, and nobody twice', () => {
  const game = fight('scramble');
  game.deck!.launch('eagles', true, 1);
  const air = airPicture(game);
  const offers = offersFor(air);
  expect(offers.length).toBeGreaterThan(0);
  const who = offers.map((o) => o.flight ?? 'deck' + o.squadron);
  expect(new Set(who).size).toBe(who.length);
  expect(new Set(offers.map((o) => o.group)).size).toBe(offers.length);
  for (const offer of offers) {
    expect(offer.seconds).toBeGreaterThanOrEqual(0);
    expect(offer.why || offer.warning).toBeTruthy();
  }
});

it('offers a whole squadron where a flight of four would lose', () => {
  const air = airPicture(fight('falcon-screen'));
  const crowd = air.groups.find((g) => g.kind === 'Craft' && g.members.length > 4)!;
  expect(offersFor(air).find((o) => o.group === crowd.id)).toMatchObject({ all: true, warning: undefined });
});

it('sends the squadron with the fuel for it at the one that is hard to catch', () => {
  const game = fight('falcon-screen');
  // Only Delta has full tanks. The others could still fight close by.
  for (const slot of game.deck!.available('eagles')) if (slot.seat!.squadron !== 3) slot.fuel = 2950;
  const air = airPicture(game);
  const ship = air.groups.find((g) => g.kind === 'Ships')!;
  const at: Vec3 = [400_000, 0, 0];
  const far = {
    ...ship,
    id: 'far',
    members: [{ ...ship.members[0], at }],
    at,
    velocity: [30, 0, 0] as Vec3,
    range: 400_000,
  };
  const alone = { ...air, flights: [], groups: [...air.groups.filter((g) => g.kind === 'Craft'), far] };
  expect(offersFor(alone).find((o) => o.group === 'far')).toMatchObject({ squadron: 3 });
  expect(offersFor(alone)).toHaveLength(alone.groups.length);
});

it('counts the tanks as they are and the flights that are before her', () => {
  const game = fight('scramble');
  expect(airPicture(game).next).toEqual([0, 1, 2, 3].map(() => ({ wait: 8, deltaV: 5000 })));
  for (const slot of game.deck!.available('eagles')) if (slot.seat!.squadron === 1) slot.fuel = 3900;
  game.deck!.launch('eagles', true, 0);
  const before = airPicture(game).next[1];
  expect(before.deltaV).toBe(3900);
  game.deck!.launch('eagles', false, 1);
  const bravo = airPicture(game).flights.find((f) => f.squadron === 1)!;
  expect(Math.abs(before.wait - bravo.lead.wait!)).toBeLessThan(3);
});

it('takes a group off the list once somebody is on it', () => {
  const game = fight('scramble');
  const before = airPicture(game);
  const offer = offersFor(before).find(
    (o) => o.flight && groupOf(before, before.groups.find((g) => g.id === o.group)!.members[0].id)!.kind !== 'Ordnance',
  )!;
  const group = before.groups.find((g) => g.id === offer.group)!;
  const flight = before.flights.find((f) => f.id === offer.flight)!;
  game.commands.select(able(flight).map((t) => t.id));
  game.commands.issue({ kind: 'Attack', target: group.members[0].id, among: group.members.map((t) => t.id) });
  const air = airPicture(game);
  const cover = coverOf(air);
  const now = groupOf(air, group.members[0].id)!;
  expect(cover.get(now.id)!.on.map((f) => f.id)).toContain(flight.id);
  expect(offersFor(air, cover).some((o) => o.group === now.id || o.flight === flight.id)).toBe(false);
  expect(
    stateOf(
      air.flights.find((f) => f.id === flight.id)!,
      air,
    ),
  ).toMatchObject({ duty: 'Attack' });
});

it('does not offer anybody against a group that is out of reach, but says when it will be in reach', () => {
  const game = fight('carrier-strike');
  for (const u of game.hostiles) game.tracks.acquire(u, ratedG);
  const air = airPicture(game);
  const far = air.groups.filter((g) => g.range > 3_500_000);
  expect(far.length).toBeGreaterThan(0);
  const offers = offersFor(air);
  for (const g of far) {
    expect(offers.some((o) => o.group === g.id)).toBe(false);
    expect(opensIn(g, air)).not.toBe(0);
  }
});

it('warns when there are too few, or when the fuel is short', () => {
  const air = airPicture(fight('scramble'));
  const craft = air.groups.find((g) => g.kind === 'Craft')!;
  const crowd: AirGroup = { ...craft, members: Array.from({ length: 9 }, () => craft.members[0]) };
  const ready = readyFlight(air, 0);
  expect(prospect(ready, 2, crowd, air).warning).toMatch(/2 fighters against 9/);
  expect(prospect(ready, 12, { ...craft, members: [craft.members[0]] }, air).warning).toBeUndefined();
  const gone = {
    ...craft.members[0],
    kind: 'Ship' as const,
    at: [900_000, 0, 0] as Vec3,
    velocity: [500, 0, 0] as Vec3,
  };
  const far: AirGroup = { ...craft, kind: 'Ships', members: [gone], at: gone.at, velocity: gone.velocity };
  expect(prospect(ready, 4, far, air).warning).toMatch(/A long way/);
  const fast = { ...far, members: [{ ...gone, velocity: [900, 0, 0] as Vec3 }], velocity: [900, 0, 0] as Vec3 };
  expect(prospect(ready, 4, fast, air).warning).toMatch(/Turns for home at/);
});

it('puts a screen on the axis of the threat and fans others out from it', () => {
  const game = fight('scramble');
  const air = airPicture(game);
  const axes = axesOf(air);
  expect(axes.flatMap((x) => x.groups).length).toBe(air.groups.filter((g) => g.range > 1000).length);
  const [first] = axes;
  const post = postOn(first);
  expect(size(post)).toBeGreaterThanOrEqual(40_000);
  expect(size(post)).toBeLessThanOrEqual(150_000);
  const cos = post.reduce((sum, x, i) => sum + x * first.at[i], 0) / size(post) / size(first.at);
  expect(cos).toBeCloseTo(1, 6);
  expect([0, 1, 2, 3].map(fanned).map((a) => Math.round((a * 180) / Math.PI))).toEqual([-0, 50, -50, 100]);
  expect(size(swing(post, 1))).toBeCloseTo(size(post), 3);
  // Farther out she sees farther, but to a smaller side.
  expect(arcOf([100_000, 0, 0]).half).toBeGreaterThan(arcOf([250_000, 0, 0]).half);
  const guard = guardFor(air, post)!;
  game.commands.select(able(guard.flight).map((t) => t.id));
  expect(game.commands.issue({ kind: 'Patrol', target: air.carrier.id, priority: 'Any', post })).toBe(true);
  const after = airPicture(game);
  const flight = after.flights.find((f) => f.id === guard.flight.id)!;
  expect(flight.order?.at?.map(Math.round)).toEqual(post.map(Math.round));
  expect(axesOf(after)[0].held?.id).toBe(flight.id);
  expect(stateOf(flight, after)).toMatchObject({ duty: 'Station' });
  expect(guardFor(after, post)?.flight.id).not.toBe(flight.id);
});

it('says of a flight on her way home that she is', () => {
  const game = fight('scramble');
  game.deck!.launch('eagles', false, 0);
  for (let i = 0; i < 12; i++) game.advance(2);
  const wing = () => airPicture(game).flights.find((f) => f.squadron === 0)!;
  game.deck!.recall(wing().members.map((t) => game.get(t.id)!));
  expect(stateOf(wing(), airPicture(game)).duty).toBe('Home');
  expect(offersFor(airPicture(game)).some((o) => o.flight === wing().id)).toBe(false);
});

/** A salvo at the flagship, with nobody but so many squadrons in its way. */
function salvoAt(squadrons: number, rounds: number, speed: number, gap = 15_000) {
  const game = fight('scramble');
  const ship = game.units.find((u) => !u.friendly && u.kind === 'Ship')!;
  game.units = [game.flag, ship];
  Object.assign(ship, {
    docked: 0,
    load: 0,
    mind: undefined,
    position: [0, 0, 3e6],
    velocity: [...game.flag.velocity],
  });
  game.flag.mind = undefined;
  for (let s = 0; s < squadrons; s++) game.deck!.launch('eagles', true, s);
  const ids = game.units.filter((u) => u.friendly && u.kind === 'Fighter').map((u) => u.id);
  game.commands.select(ids);
  if (ids.length) game.commands.issue({ kind: 'Defend', target: game.flag.id, priority: 'Ordnance' });
  for (let t = 0; t < 90; t += 3) game.advance(3);
  game.units = game.units.filter((u) => u.friendly || u === ship);
  const [x, y, z] = game.flag.position;
  const [vx, vy, vz] = game.flag.velocity;
  for (let i = 0; i < rounds; i++) {
    const far = (1e6 + i * gap) * Math.max(1, speed / 20_000);
    const round = game.create(
      'Round ' + i,
      'Missiles',
      'Missile',
      false,
      [x + far, y + i * 300, z],
      [vx - speed, vy, vz],
      1,
    );
    Object.assign(round, { target: game.flag.id, deltaV: 0, ignition: 0 });
    game.tracks.acquire(round, ratedG);
  }
  return game;
}

it.each([
  [1, 8, 8000, 15_000],
  [1, 16, 80_000, 15_000],
  [2, 24, 80_000, 15_000],
  [4, 48, 80_000, 15_000],
  [1, 8, 80_000, 150_000],
  [1, 6, 40_000, 200_000],
])('knows how much of a salvo %i squadrons stop: %i rounds at %i m/s, %i m apart', (squadrons, rounds, speed, gap) => {
  const game = salvoAt(squadrons, rounds, speed, gap);
  const air = airPicture(game);
  const cover = coverOf(air);
  let said = 0;
  for (const g of air.groups) if (g.kind === 'Ordnance') said += cover.get(g.id)!.stops;
  // Count what the fighters stop. The guns of the ship stay silent.
  const gone = new Set<number>();
  const { defense } = game as unknown as {
    defense: { step: (...args: unknown[]) => { round: { id: number }; hit: boolean }[] };
  };
  const step = defense.step.bind(defense);
  defense.step = (units, time, roll, allowed, sees) => {
    const may = allowed as (u: { kind: string }) => boolean;
    const shots = step(units, time, roll, (u: { kind: string }) => u.kind === 'Fighter' && may(u), sees);
    for (const { round, hit } of shots) if (hit) gone.add(round.id);
    return shots;
  };
  for (let t = 0; t < 250 && game.units.some((u) => !u.friendly && u.kind === 'Missile'); t += 0.5) {
    game.flag.hp = game.flag.maxHp;
    game.advance(0.5);
  }
  // Not more than comes true, and not less than two thirds of it.
  expect(said).toBeLessThanOrEqual(gone.size * 1.1);
  expect(said).toBeGreaterThan(gone.size * 0.66);
});

it('asks for a squadron when a pair stands in the way of a whole salvo', () => {
  const game = salvoAt(1, 24, 8000);
  const air = airPicture(game);
  const group = air.groups.find((g) => g.kind === 'Ordnance')!;
  const pair = air.flights.map((f) => ({ ...f, members: f.members.slice(0, 1), size: 1 }));
  const thin = coverOf({ ...air, flights: pair.slice(0, 1) }).get(group.id)!;
  expect(thin.watching).toHaveLength(1);
  expect(thin.open).toBe(true);
  expect(barrage(group, air, thin)).toMatchObject({ seconds: expect.any(Number) });
  expect(barrage(group, air, thin)!.more).toBeGreaterThan(thin.stops);
  // Once they are on the catapult, nobody asks for another squadron.
  game.deck!.launch('eagles', true, 1);
  const soon = airPicture(game);
  const ready = soon.flights.filter((f) => f.squadron === 1);
  expect(ready.every((f) => f.status === 'Launching')).toBe(true);
  expect(coverOf({ ...soon, flights: [pair[0], ...ready] }).get(group.id)!.open).toBe(false);
  // Eight are enough for this one, and nobody is launched for them.
  const eight = coverOf(air).get(group.id)!;
  expect(eight.open).toBe(false);
  expect(barrage(group, air, eight)).toBeUndefined();
});

it('promises nothing against a slug', () => {
  const game = salvoAt(1, 1, 80_000);
  game.units.find((u) => !u.friendly && u.kind === 'Missile')!.kind = 'Slug';
  const air = airPicture(game);
  const group = air.groups.find((g) => g.kind === 'Ordnance')!;
  expect(coverOf(air).get(group.id)).toMatchObject({ on: [], watching: [], open: false });
  expect(offersFor(air).some((o) => o.group === group.id)).toBe(false);
});
