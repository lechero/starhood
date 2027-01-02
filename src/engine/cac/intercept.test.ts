import { expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { FIGHTER_RANGE } from '../../lib/flight/ranges';
import { subtract } from '../../lib/flight/propagator';
import { castOf, exerciseById } from '../battle-scenarios';
import { park, practice } from '../battle-trials';
import { ratedG } from '../vessel-battle';
import { downIn, flyerOf, inReach, intercept, melee, preyOf, readyFlight, watchAt } from './intercept';
import { airPicture } from './picture';

// What the desk promises is held against what the battle then does. Times have
// to be right within 5% or 4 s, and fuel within 130 m/s: that is what the three
// wingmen differ by, and the 83 m/s the catapult leaves to the drive.
const late = (real: number) => Math.max(4, 0.05 * real);
const spill = 130;

const size = (v: readonly number[]) => Math.hypot(...v);
const guns = 1000 * FIGHTER_RANGE;
function scene(from: 'deck' | 'picket', kind: 'Fighter' | 'Ship' | undefined, km = 0, closing = 0) {
  const exercise = exerciseById('scramble')!;
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  const foes = game.units.filter((u) => !u.friendly);
  const ship = foes.find((u) => u.kind === 'Ship')!;
  const foe = kind ? foes.find((u) => u.kind === kind)! : ship;
  const pickets = game.units.filter((u) => u.friendly && u.kind === 'Fighter').slice(0, 2);
  game.units = [...new Set([game.flag, ...(from === 'deck' ? [] : pickets), foe, ship])];
  game.flag.mind = ship.mind = undefined;
  ship.docked = 0;
  game.readiness.pointDefense = false;
  // The fight goes on for as long as one of their ships is about.
  if (foe !== ship || !kind) park(game, ship, [0, 0, 3_000_000]);
  if (kind) park(game, foe, [km * 1000, 0, 0], [-closing, 0, 0]);
  for (const u of [foe, ship]) game.tracks.acquire(u, ratedG);
  if (from === 'deck') game.deck!.launch('eagles', false, 0);
  const air = airPicture(game);
  return { game, foe, air, flight: air.flights[0], ids: air.flights[0].members.map((t) => t.id) };
}

it.each([
  ['picket', 'Fighter', 450, 0],
  ['picket', 'Fighter', 350, 1500],
  ['picket', 'Ship', 450, 600],
  ['picket', 'Ship', 600, 4000],
  ['deck', 'Fighter', 350, 600],
  ['deck', 'Fighter', 450, -300],
  ['deck', 'Ship', 350, 0],
  ['deck', 'Ship', 450, 1500],
  ['deck', 'Ship', 450, -300],
  // Far out she must not hurry, or she has to turn back half-way.
  ['deck', 'Ship', 700, 0],
] as const)('a %s flight meets a %s at %i km that closes at %i m/s when it was promised', (from, kind, km, closing) => {
  const { game, foe, air, flight, ids } = scene(from, kind, km, closing);
  const said = intercept(flyerOf(flight, air), preyOf(air.tracks.find((t) => t.id === foe.id)!), air);
  game.commands.select(ids);
  expect(game.commands.issue({ kind: 'Attack', target: foe.id })).toBe(true);
  const lead = game.get(flight.lead.id)!;
  const start = game.time;
  const tank = lead.deltaV;
  let met = false;
  while (!met && !game.deck!.returning(lead) && game.time - start < 900) {
    game.advance(0.5);
    met = !lead.deck?.mechanical && size(subtract(lead.position, foe.position)) < guns;
  }
  const real = game.time - start;
  if (!met) {
    // Her tank sent her home first, and that was to be known as well.
    expect(said.seconds).toBeUndefined();
    expect(Math.abs(said.turns! - real)).toBeLessThan(late(real));
    return;
  }
  expect(Math.abs(said.seconds! - real)).toBeLessThan(late(real));
  expect(Math.abs(said.cost - (tank - lead.deltaV))).toBeLessThan(spill);
  expect(size(subtract(said.meet!, said.foe!))).toBeLessThan(guns);
});

it('takes a flight of four 900 km out, where they sink a ship and still have the fuel for home', () => {
  const { game, foe, flight, ids } = scene('deck', 'Ship', 900, 0);
  game.commands.select(ids);
  game.commands.issue({ kind: 'Attack', target: foe.id });
  const lead = game.get(flight.lead.id)!;
  const start = game.time;
  while (foe.hp > 0 && !game.deck!.returning(lead) && game.time - start < 1800) game.advance(3);
  expect(foe.hp).toBeLessThanOrEqual(0);
  expect(lead.deltaV).toBeGreaterThan(game.deck!.bingo(lead));
});

it('says from when on the way home would be too long', () => {
  const { air, flight } = scene('deck', 'Ship', 2500, 0);
  // She goes away at a speed that nobody can match and still come home.
  const said = intercept(flyerOf(flight, air), { at: [900_000, 0, 0], velocity: [900, 0, 0] }, air);
  expect(said.seconds).toBeUndefined();
  expect(said.turns).toBeGreaterThan(60);
  expect(said.nearest).toBeGreaterThan(guns);
});

it('draws the course from where both are now to where they meet', () => {
  const { air } = scene('deck', 'Ship', 450, 600);
  const said = intercept(readyFlight(air, 0), { at: [450_000, 0, 0], velocity: [-600, 0, 0] }, air);
  expect(size(said.path[0])).toBeLessThan(2000);
  expect(said.foePath[0]).toEqual([450_000, 0, 0]);
  expect(said.path).toContainEqual(said.meet);
  expect(said.foePath).toContainEqual(said.foe);
  expect(said.path.length).toBeLessThan(120);
});

it('knows when a contact that coasts comes within reach of an order', () => {
  const calm = { pull: (): Vec3 => [0, 0, 0], home: () => 0 };
  expect(inReach({ at: [7_500_000, 0, 0], velocity: [-2000, 0, 0] }, calm)).toBeCloseTo(2000, -2);
  expect(inReach({ at: [7_500_000, 0, 0], velocity: [2000, 0, 0] }, calm)).toBeUndefined();
  expect(inReach({ at: [100_000, 0, 0], velocity: [0, 0, 0] }, calm)).toBe(0);
});

it('brings a flight to her station when it was promised, for the fuel that was promised', () => {
  const { game, air, flight, ids } = scene('picket', undefined);
  const post: Vec3 = [90_000, 60_000, 10_000];
  const said = watchAt(flyerOf(flight, air), post, air);
  game.commands.select(ids);
  expect(game.commands.issue({ kind: 'Patrol', target: game.flag.id, priority: 'Any', post })).toBe(true);
  const lead = game.get(ids[0])!;
  const tank = lead.deltaV;
  const start = game.time;
  const off = () => size(subtract(subtract(lead.position, game.flag.position), post));
  while (off() > 9000 && game.time - start < 1200) game.advance(1);
  const real = game.time - start;
  // The last kilometres go slowly, so that the promise is a little looser here.
  expect(Math.abs(said.seconds - real)).toBeLessThan(Math.max(10, 0.12 * real));
  while (game.time - start < said.seconds + 60) game.advance(1);
  expect(off()).toBeLessThan(9000);
  expect(Math.abs(said.cost - (tank - lead.deltaV))).toBeLessThan(200);
  // She stays there, and for about as long as was said.
  const there = lead.deltaV;
  const since = game.time;
  while (game.time - since < 400) game.advance(2);
  expect(off()).toBeLessThan(9000);
  const perSecond = (there - lead.deltaV) / (game.time - since);
  expect(said.spare / perSecond / said.hold).toBeGreaterThan(0.6);
  expect(said.spare / perSecond / said.hold).toBeLessThan(1.7);
});

it('counts numbers twice over in a fight between fighters', () => {
  expect(melee(8, 4)).toMatchObject({ theirs: 0 });
  expect(melee(8, 4).ours).toBeCloseTo(Math.sqrt(48), 6);
  expect(melee(4, 8).ours).toBe(0);
  expect(melee(8, 4).seconds).toBeLessThan(melee(5, 4).seconds);
  expect(downIn(8, 100)).toBeCloseTo(downIn(4, 100) / 2, 6);
});

it('says for how long a flight on station can hold it, until the deck calls her home', () => {
  const { game, flight, ids } = scene('deck', undefined);
  const post: Vec3 = [120_000, 0, 0];
  game.commands.select(ids);
  game.commands.issue({ kind: 'Patrol', target: game.flag.id, priority: 'Any', post });
  const mine = ids.map((id) => game.get(id)!);
  const off = (u: (typeof mine)[number]) =>
    Math.hypot(...post.map((x, i) => x - (u.position[i] - game.flag.position[i])));
  for (let t = 0; t < 1500 && mine.some((u) => off(u) > 7000); t += 10) game.advance(10);
  game.advance(120);
  // Little is left, so that the test does not last for hours.
  game.commit();
  for (const u of mine) u.deltaV = game.deck!.bingo(u) + 150;
  const air = airPicture(game);
  const now = air.flights.find((f) => f.id === flight.id)!;
  const said = watchAt(flyerOf(now, air), post, air);
  expect(said.seconds).toBe(0);
  let held = 0;
  while (held < 4 * 3600 && !mine.some((u) => game.deck!.returning(u))) {
    game.advance(20);
    held += 20;
  }
  // The pull changes as the carrier goes round. Over a whole orbit it evens out.
  expect(Math.abs(said.hold - held) / held).toBeLessThan(0.35);
});
