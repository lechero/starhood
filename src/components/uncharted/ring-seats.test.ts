import { expect, it } from 'vitest';
import { leafOf, REACH, SEATS, seatsFor, sideSeat, steady } from './ring-seats';

const away = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

it('keeps every pod clear of its neighbors, and the round keys clear of the pods and the ship’s key', () => {
  const keys = (['left', 'right'] as const).flatMap((side) => [0, 1].map((i) => sideSeat(side, i).turn));
  for (let count = 1; count <= SEATS; count++) {
    const turns = seatsFor(count).map((seat) => seat.turn);
    expect(turns).toHaveLength(count);
    // Left to right over the top, as many on either side.
    expect(turns).toEqual(turns.toSorted((a, b) => a - b));
    expect(turns[0] + turns.at(-1)!).toBeCloseTo(0);
    expect(Math.max(...turns)).toBeLessThanOrEqual(REACH);
    // A pod is at most .22 of the ring across, the line it stands on .84.
    for (const [i, turn] of turns.slice(1).entries()) expect(turn - turns[i]).toBeGreaterThan(count < 6 ? 30 : 25);
    for (const turn of turns) for (const key of keys) expect(away(turn, key)).toBeGreaterThan(20);
  }
  for (const key of keys) expect(away(key, 180)).toBeGreaterThan(20);
});

it('brings each pod out of the ship’s key by the short way round', () => {
  for (const seat of [...seatsFor(8), ...seatsFor(3), sideSeat('left', 0), sideSeat('right', 1)]) {
    expect(Math.abs(seat.sweep)).toBeLessThanOrEqual(180);
    expect(away(180 + seat.sweep, seat.turn)).toBeCloseTo(0);
    if (seat.turn) expect(Math.sign(seat.sweep)).toBe(-Math.sign(seat.turn));
  }
});

it('gives everything a turn when there is more than the ring holds', () => {
  const many = Array.from({ length: 24 }, (_, i) => i);
  const first = leafOf(many, 0);
  expect(first).toMatchObject({ leaves: 4, rest: 17 });
  const all = Array.from({ length: first.leaves }, (_, leaf) => leafOf(many, leaf));
  expect(all.flatMap((leaf) => leaf.items)).toEqual(many);
  expect(all.at(-1)!.rest).toBe(0);
  expect(leafOf(many, first.leaves)).toEqual(first);
  expect(leafOf(many.slice(0, SEATS), 3)).toMatchObject({ leaves: 1, rest: 0, items: many.slice(0, SEATS) });
});

it('leaves a pod where it stands while the others change round it', () => {
  const row = (...keys: string[]) => keys.map((key) => ({ key }));
  expect(steady(row('a', 'b', 'c'), row('c', 'x', 'a', 'y', 'b'))).toEqual(row('a', 'b', 'c', 'x', 'y'));
  expect(steady(row('a', 'b', 'c'), row('c', 'a'))).toEqual(row('a', 'c'));
});
