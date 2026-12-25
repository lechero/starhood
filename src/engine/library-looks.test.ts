import { expect, it } from 'vitest';
import { libraryHull } from './library-hulls';
import { chosen, looksOf } from './library-looks';

it('gives every look of a ship one button, and finds it again by its name', () => {
  const raptor = libraryHull('tbs-raptor')!;
  const row = looksOf(raptor);
  expect(row.length).toBe(1 + (raptor.hurt ? 1 : 0) + raptor.looks!.length + raptor.company!.length);
  expect(new Set(row.map((look) => look.id)).size).toBe(row.length);
  expect(chosen('own')).toEqual({ hurt: false, look: 0, company: 0 });
  expect(chosen('')).toEqual({ hurt: false, look: 0, company: 0 });
  raptor.looks!.forEach((look, i) => {
    const button = row.find((b) => b.label === look.label)!;
    expect(button.text).toBe(look.text);
    expect(chosen(button.id)).toEqual({ hurt: false, look: i + 1, company: 0 });
  });
  raptor.company!.forEach((group, i) =>
    expect(chosen(row.find((b) => b.label === group.label)!.id)).toEqual({ hurt: false, look: 0, company: i + 1 }),
  );
});

it('gives a ship with one look no row at all', () => {
  expect(looksOf(libraryHull('tns-valor')!)).toEqual([]);
});
