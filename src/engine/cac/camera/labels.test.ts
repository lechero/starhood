import { expect, it } from 'vitest';
import { placed, wordsOf, type Spot } from './labels';

const spot = (x: number, y: number, name = 'Jung fighter 1', size = 0.05): Spot => ({ x, y, size, name });

it('never writes one name over another', () => {
  const crowd = Array.from({ length: 30 }, (_, i) => spot(0.1 + 0.8 * ((i * 0.37) % 1), 0.1 + 0.8 * ((i * 0.61) % 1)));
  for (const [width, height] of [
    [480, 300],
    [390, 600],
    [1440, 750],
  ]) {
    const kept = placed(crowd, width, height, 6).map((s) => s.words);
    expect(kept.length).toBeGreaterThan(1);
    for (const a of kept)
      for (const b of kept)
        if (a !== b)
          expect(a.from >= b.from + b.wide || b.from >= a.from + a.wide || Math.abs(a.top - b.top) >= 15).toBe(true);
  }
});

it('keeps the first of two that are in one place', () => {
  const [first, second] = [spot(0.4, 0.5, 'Nightfall'), spot(0.42, 0.51)];
  expect(placed([first, second], 480, 300, 6).map((s) => s.name)).toEqual([first.name]);
});

it('writes to the left of whoever is at the right edge, and under her when there is no room at all', () => {
  const at = (x: number, width: number) => wordsOf(spot(x, 0.5), width, 300);
  expect(at(0.2, 480).from).toBeGreaterThan(0.2 * 480);
  expect(at(0.95, 480).from).toBeLessThan(0.95 * 480 - at(0.95, 480).wide);
  expect(at(0.5, 300).top).toBeGreaterThan(155);
  for (const width of [300, 390, 480])
    for (const x of [0.03, 0.3, 0.5, 0.8, 0.97]) {
      const { from, wide } = at(x, width);
      expect(from).toBeGreaterThanOrEqual(4);
      expect(from + wide).toBeLessThanOrEqual(width);
    }
});

it('keeps a name beside its own craft, however large she is', () => {
  const big = spot(0.5, 0.5, 'Nightfall', 0.4);
  // A little off her middle, and more in a larger picture, where she is larger too.
  for (const [wide, high] of [
    [480, 300],
    [1440, 755],
  ])
    expect((wordsOf(big, wide, high).from - wide / 2) / high).toBeLessThan(0.08);
  // The target has corners round her, and her name stands outside of them.
  expect(wordsOf({ ...big, target: true }, 480, 300).from - 240).toBeGreaterThan(70);
});

it('writes no name on the craft in the middle that is not hers', () => {
  const hull = { left: 200, right: 400, top: 100, bottom: 200 };
  // Ahead of her nose there is room on the other side.
  const [ahead] = placed([spot(0.38, 0.5, 'Falcon 2')], 480, 300, 6, hull);
  expect(ahead.words.from + ahead.words.wide).toBeLessThan(0.38 * 480);
  // Behind her there is none, unless it is the one they are after: she has corners round her.
  expect(placed([spot(0.6, 0.5, 'Falcon 2')], 480, 300, 6, hull)).toEqual([]);
  expect(placed([{ ...spot(0.6, 0.5), target: true }], 480, 300, 6, hull)).toHaveLength(1);
});

it('writes no other name between the corners of the target', () => {
  const target = { ...spot(0.5, 0.5, 'Jung fighter 2', 0.2), target: true },
    near = spot(0.24, 0.52, 'Jung fighter 3');
  const kept = placed([target, near], 390, 600, 6);
  const half = (1.25 * 0.2 * 600) / 2;
  expect(kept[0].name).toBe('Jung fighter 2');
  for (const { name, words } of kept.slice(1)) {
    const clear = words.from + words.wide <= 195 - half || words.top >= 300 + half || words.top + 15 <= 300 - half;
    expect(clear, name).toBe(true);
  }
});

it('leaves a fighter about the deck her name, and takes it from a ship behind it', () => {
  const ship = { left: 60, right: 420, top: 100, bottom: 200 };
  expect(placed([{ ...spot(0.5, 0.5, 'Eagle 1'), about: true }], 480, 300, 6, ship)).toHaveLength(1);
  expect(placed([spot(0.5, 0.5, 'Vigil')], 480, 300, 6, ship)).toEqual([]);
});
