import { expect, it } from 'vitest';
import { castOf, exerciseById } from '../battle-scenarios';
import { duel, openSpace, park, practice } from '../battle-trials';
import { ratedG } from '../vessel-battle';
import { airPicture } from './picture';

function fight(id: string) {
  const exercise = exerciseById(id)!;
  const { game } = practice(exercise.location);
  game.scenario = castOf(exercise);
  game.assemble();
  game.engage(exercise.start, 3);
  return game;
}

it('puts the carrier in the middle and everybody else about her', () => {
  const game = fight('scramble');
  const air = airPicture(game);
  expect(air.carrier.id).toBe(game.flag.id);
  expect(air.tracks.some((t) => t.id === game.flag.id)).toBe(false);
  const picket = air.tracks.find((t) => t.name === 'Picket 1')!;
  const real = game.get(picket.id)!;
  picket.at.forEach((x, i) => expect(x).toBeCloseTo(real.position[i] - game.flag.position[i], 3));
  expect(picket.range).toBeCloseTo(Math.hypot(...picket.at), 3);
});

it('flies pickets in pairs and the wing in flights of four', () => {
  const game = fight('scramble');
  expect(airPicture(game).flights.map((f) => [f.name, f.members.length])).toEqual([
    ['Picket pair 1', 2],
    ['Picket pair 2', 2],
  ]);
  game.deck!.launch('eagles', true, 1);
  const bravo = airPicture(game).flights.filter((f) => f.squadron === 1);
  expect(bravo.map((f) => [f.name, f.members.length, f.status])).toEqual([
    ['Bravo 1', 4, 'Launching'],
    ['Bravo 2', 4, 'Launching'],
    ['Bravo 3', 4, 'Launching'],
  ]);
});

it('says what a flight was ordered and when it is called home', () => {
  const game = fight('scramble');
  const [first] = airPicture(game).flights;
  const foe = airPicture(game).groups.find((g) => g.kind === 'Craft')!.members[0];
  const ids = first.members.map((t) => t.id);
  game.commands.select(ids);
  game.commands.issue({ kind: 'Attack', target: foe.id });
  const after = airPicture(game).flights[0];
  expect(after).toMatchObject({ status: 'Ordered', order: { kind: 'Attack', target: foe.id } });
  expect(after.action).toBe('Attack ' + foe.name);
});

it('calls a flight home to the deck it came from', () => {
  const game = fight('scramble');
  game.deck!.launch('eagles', false, 0);
  for (let i = 0; i < 12; i++) game.advance(5);
  const alpha = () => airPicture(game).flights.find((f) => f.squadron === 0)!;
  expect(alpha()).toMatchObject({ name: 'Alpha 1', berth: true });
  // A picket belongs to the exercise and has no berth to go to.
  expect(airPicture(game).flights.find((f) => f.name === 'Picket pair 1')!.berth).toBe(false);
  game.deck!.recall(alpha().members.map((t) => game.get(t.id)!));
  expect(alpha().status).toBe('Returning');
});

it('knows no more of a hostile than our sensors do', () => {
  const { game, rook } = duel(openSpace(), [40_000_000, 0, 0]);
  const held = airPicture(game).tracks.find((t) => t.id === rook.id)!;
  expect(held.target).toBeUndefined();
  // She goes dark and steps aside. The plot keeps her where she was last seen.
  const track = game.tracks.of(rook)!;
  track.source = 'Lost';
  track.held = 0;
  park(game, rook, [40_000_000, 9_000_000, 0]);
  const lost = airPicture(game).tracks.find((t) => t.id === rook.id)!;
  expect(lost).toMatchObject({ lost: true, model: 'unknown', hull: undefined });
  expect(Math.abs(lost.at[1])).toBeLessThan(1_000_000);
});

it('sorts hostiles into groups by how near they are for their distance', () => {
  const { game, rook, talon } = duel(openSpace(), [900_000, 0, 0]);
  game.units.push(talon);
  const groups = (gap: number, off: number) => {
    park(game, rook, [off, 0, 0]);
    park(game, talon, [off, gap, 0]);
    for (const u of [rook, talon]) game.tracks.acquire(u, ratedG);
    return airPicture(game).groups.map((g) => [g.kind, g.members.length]);
  };
  expect(groups(50_000, 900_000)).toEqual([['Ships', 2]]);
  expect(groups(200_000, 900_000)).toEqual([
    ['Ships', 1],
    ['Ships', 1],
  ]);
  expect(groups(200_000, 9_000_000)).toEqual([['Ships', 2]]);
});

it('keeps the newest end of a trail and never more than was asked for', () => {
  const game = fight('scramble');
  for (let i = 0; i < 4; i++) game.advance(5);
  for (const track of airPicture(game).tracks) {
    const path = track.trail(10);
    expect(path.length).toBeLessThanOrEqual(10);
  }
  const ours = airPicture(game).flights[0].lead;
  const path = ours.trail();
  const gap = Math.hypot(...path[path.length - 1].map((x, i) => x - ours.at[i]));
  expect(gap).toBeLessThan(2_000);
});

it('gives the deck one answer about the fuel for the way home', () => {
  const game = fight('scramble');
  game.deck!.launch('eagles', false, 0);
  for (let i = 0; i < 12; i++) game.advance(5);
  const craft = game.units.find((u) => u.deck && !u.deck.mechanical && !game.deck!.returning(u));
  expect(craft).toBeDefined();
  const track = airPicture(game).tracks.find((t) => t.id === craft!.id)!;
  expect(track.spare).toBeCloseTo(craft!.deltaV - game.deck!.bingo(craft!), 6);
  expect(track.fuel).toBeGreaterThan(0);
  expect(track.fuel).toBeLessThanOrEqual(1);
});

it('says how long ago a contact was seen, and when a round is there', () => {
  const game = fight('scramble');
  const inbound = () => airPicture(game).tracks.find((t) => !t.friendly && t.kind === 'Missile' && t.target);
  for (let i = 0; i < 200 && !inbound(); i++) game.advance(0.1);
  const round = inbound()!;
  expect(round.due).toBeGreaterThan(0);
  expect(round.due).toBeLessThan(120);
  const { tracks } = airPicture(game);
  for (const t of tracks) {
    expect(t.age).toBeGreaterThanOrEqual(0);
    expect(t.burn).toBeGreaterThanOrEqual(0);
    expect(t.burn).toBeLessThanOrEqual(1);
    if (t.friendly && !t.target) expect(t.due).toBeUndefined();
  }
});
it('tells the loss of ours and of those who were on the plot, and of nobody else', () => {
  const lose = (seen: boolean) => {
    const { game, rook } = duel(openSpace(), [900_000, 0, 0]);
    if (!seen) game.tracks.known = (u) => u.friendly;
    airPicture(game);
    game.wrecks.push({ unit: rook, time: game.now } as (typeof game.wrecks)[number]);
    return airPicture(game).kills.map((k) => k.name);
  };
  expect(lose(true)).toHaveLength(1);
  expect(lose(false)).toHaveLength(0);
});
it('does not say where cannon fire comes from when nobody holds the one who fires', () => {
  const { game, rook } = duel(openSpace(), [900_000, 0, 0]);
  const fire = () => {
    game.effects.push({
      time: game.now,
      struck: game.flag.id,
      weapon: 'Guns',
      friendly: false,
      position: [...game.flag.position],
      from: [...rook.position],
    } as unknown as (typeof game.effects)[number]);
    return airPicture(game).hits.at(-1)!;
  };
  expect(fire().from).toBeDefined();
  game.tracks.holds = () => false;
  expect(fire().from).toBeUndefined();
});
