import { expect, it } from 'vitest';
import { GroupNames } from './names';

const named = (book: GroupNames, ...groups: number[][]) => book.call(groups).map((g) => g.name);

it('names groups by how near they are when they are first seen', () => {
  const book = new GroupNames();
  expect(
    book.call([
      [7, 8],
      [3, 4],
    ]),
  ).toEqual([
    { id: 'C1', name: 'Lead group' },
    { id: 'C2', name: 'Second group' },
  ]);
});
it('keeps every name when the order changes, and gives the next one to somebody new', () => {
  const book = new GroupNames();
  named(book, [1, 2], [3, 4]);
  expect(named(book, [3, 4], [1, 2])).toEqual(['Second group', 'Lead group']);
  expect(named(book, [9], [3, 4], [1, 2])).toEqual(['Third group', 'Second group', 'Lead group']);
  // The first is shot down. Nobody is promoted in the middle of a fight.
  expect(named(book, [9], [3, 4])).toEqual(['Third group', 'Second group']);
});
it('leaves the name with the larger part of a group that comes apart', () => {
  const book = new GroupNames();
  named(book, [1, 2, 3, 4, 5]);
  expect(named(book, [1, 2], [3, 4, 5])).toEqual(['Second group', 'Lead group']);
  expect(named(book, [3, 4, 5], [1, 2])).toEqual(['Lead group', 'Second group']);
});
it('gives both their names back when two groups have joined and part again', () => {
  const book = new GroupNames();
  named(book, [1, 2], [3, 4]);
  expect(named(book, [1, 2, 3, 4])).toEqual(['Lead group']);
  expect(named(book, [1, 2, 3, 4])).toEqual(['Lead group']);
  expect(named(book, [3, 4], [1, 2])).toEqual(['Second group', 'Lead group']);
});
it('never runs out of names', () => {
  const book = new GroupNames();
  const all = named(book, ...Array.from({ length: 12 }, (_, i) => [i]));
  expect(new Set(all).size).toBe(12);
});
