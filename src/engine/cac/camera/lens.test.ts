import { expect, it } from 'vitest';
import { aboutDeck, DEPTH, drawnAt, ease, lensFor, placeOf, shortened, unit, type Lens } from './lens';

const lens: Lens = { near: 60, pull: 0.34 };

it('keeps what is near where it is, and the order of all the rest', () => {
  expect(drawnAt(lens, 12)).toBe(12);
  expect(drawnAt(lens, 60)).toBe(60);
  let last = 0;
  for (let metres = 1; metres < 2e6; metres *= 1.2) {
    const drawn = drawnAt(lens, metres);
    expect(drawn).toBeGreaterThan(last);
    expect(drawn).toBeLessThanOrEqual(metres);
    last = drawn;
  }
});

it('brings a fighter at fifty kilometres near enough to be seen, and says so', () => {
  const drawn = drawnAt(lens, 50_000);
  expect(drawn).toBeLessThan(300);
  expect(shortened(lens, 50_000)).toBe(true);
  expect(shortened(lens, 60)).toBe(false);
});

it('never pulls a ship closer than a few of her own lengths', () => {
  expect(lensFor(lens, 20)).toBe(lens);
  for (const length of [150, 620, 1400])
    for (const metres of [3 * length, 20_000, 400_000])
      if (metres >= 3 * length) expect(drawnAt(lensFor(lens, length), metres)).toBeGreaterThanOrEqual(3 * length);
});

it('shows everything at its true place about the carrier, and lets go of it smoothly', () => {
  const length = 620;
  expect(shortened(aboutDeck(lens, 300, length), 1200)).toBe(false);
  expect(aboutDeck(lens, 10_000, length)).toBe(lens);
  let last = Infinity;
  for (let away = 0; away < 4 * length; away += 20) {
    const { near } = aboutDeck(lens, away, length);
    expect(near).toBeLessThanOrEqual(last);
    if (last < Infinity) expect(last / near).toBeLessThan(1.25);
    last = near;
  }
});

it('has a way also where there is none', () => {
  expect(unit([0, 0, 0])).toEqual([1, 0, 0]);
  expect([ease(-1), ease(0.5), ease(2)]).toEqual([0, 0.5, 1]);
});

it('keeps a base of sixty kilometres as large on the sky as she is, and inside the stage', () => {
  for (const metres of [60_000, 96_000, 180_000]) {
    const { metres: drawn, size } = placeOf(lens, metres, 60_000);
    expect(drawn).toBeLessThanOrEqual(DEPTH);
    expect((size * 60_000) / drawn).toBeCloseTo(60_000 / metres, 6);
  }
  // Whoever flies close by her does not look out of her rock.
  const { metres, size } = placeOf(lens, 5_000, 60_000);
  expect(metres).toBeGreaterThan(size * 30_000);
  // A fighter and a ship of the line have room enough, and keep their size.
  for (const length of [20, 720, 1900]) expect(placeOf(lens, 300_000, length).size).toBe(1);
});
