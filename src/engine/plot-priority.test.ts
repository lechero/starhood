import { expect, test } from 'vitest';
import { gather, standingOf, strongest, strongRoom, weight, type Weighed } from './plot-priority';

const contact = (key: string, km: number, more: Partial<Weighed> = {}): Weighed => ({ key, km, closing: 0, standing: 'neutral', ...more });

test('a ship stands as her flag says, and is unknown where only her heat is seen', () => {
  expect(standingOf('command')).toBe('friend');
  expect(standingOf('allied', { source: 'IFF' })).toBe('neutral');
  expect(standingOf('command', { source: 'Infrared', via: 'Atlas Exchange' })).toBe('friend');
  expect(standingOf('command', { source: 'Infrared' })).toBe('unknown');
  // A raider is a raider by whatever she was found.
  expect(standingOf('hostile', { source: 'Infrared' })).toBe('hostile');
});

test('the one picked comes first, then a raider, then who comes near soon', () => {
  const near = contact('near', 2000);
  const passing = contact('passing', 9000, { closing: 2, pass: { km: 300, seconds: 600 } });
  const later = contact('later', 9000, { closing: 2, pass: { km: 300, seconds: 3 * 3600 } });
  const raider = contact('raider', 12_000, { standing: 'hostile' });
  const far = contact('far', 80_000, { picked: true });
  const order = [near, later, raider, passing, far].toSorted((a, b) => weight(b) - weight(a)).map((p) => p.key);
  expect(order.slice(0, 3)).toEqual(['far', 'raider', 'passing']);
  expect(weight(passing)).toBeGreaterThan(weight(later));
  expect(weight(near)).toBeGreaterThan(weight(contact('off', 20_000)));
});

test('two that are worth about the same do not take turns', () => {
  const at = (a: number, b: number) => [contact('a', a), contact('b', b)];
  const first = strongest(at(5000, 5100), 1);
  expect([...first]).toEqual(['a']);
  expect([...strongest(at(5200, 5000), 1, first)]).toEqual(['a']);
  // One that is clearly nearer does take the place.
  expect([...strongest(at(12_000, 5000), 1, first)]).toEqual(['b']);
});

test('a small screen writes fewer of them out', () => {
  expect([strongRoom(375, 812), strongRoom(812, 375), strongRoom(1440, 900)]).toEqual([2, 2, 4]);
});

test('who stands together goes under the first, and stays there until there is room', () => {
  const marks = (x: number) => [{ key: 'a', x: 0, y: 0 }, { key: 'b', x, y: 0 }, { key: 'c', x: 300, y: 0 }];
  const names = (groups: { members: { key: string }[] }[]) => groups.map(({ members }) => members.map((p) => p.key).join());
  expect(names(gather(marks(40), 58))).toEqual(['a,b', 'c']);
  const held = new Map([['b', 'a']]);
  expect(names(gather(marks(70), 58, held))).toEqual(['a,b', 'c']);
  expect(names(gather(marks(70), 58))).toEqual(['a', 'b', 'c']);
  expect(names(gather(marks(90), 58, held))).toEqual(['a', 'b', 'c']);
});
