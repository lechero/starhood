import { describe, expect, it } from 'vitest';
import { draftOf } from './slip';
import { baseDay, firstOut } from './company-moments';
import type { Line } from './company-types';
import { lying } from './test-kit';
import { DAY, type Deed, type Game } from './types';

const SITE = 'occator-1', AT = 400 * DAY;
function based(people: number, more: Partial<NonNullable<Deed['gallery']>> = {}): Game {
  const game = lying('occator'), bays = Array.from({ length: people / 6 }, () => ({ id: 'habitat' as const, since: 0, ready: 1 }));
  const deed = { site: SITE, gallery: { bays, store: {}, name: 'Anvil Row', ...more } } as unknown as Deed;
  return { ...game, at: AT, inPort: true, world: 'ceres', deeds: [deed] };
}
const line = (ship: string, more: Partial<Line> = {}): Line => ({ ship, stops: [], next: 0, to: 'occator', due: AT + DAY, from: 'occator', left: AT, cargo: [], since: AT, loops: 0, sum: 0, began: AT, ...more });
const flying = (...lines: Line[]): Game => ({ ...based(0), company: { name: 'Us', since: 0, account: 0, day: 0, lines, weeks: [], news: [], made: 0 } });

describe('the great days of a company', () => {
  it('has one when a hull leaves the slip, and only then', () => {
    const before = based(6, { hull: { name: 'Anvil', ready: AT } }), ship = { id: 'own-1', hull: 'ox', name: 'Anvil', sound: 100 } as never;
    const now = { ...based(6), at: AT + 60, oldShips: [ship] };
    expect(baseDay(before, now)).toMatchObject({ kind: 'hull', site: SITE, name: 'Anvil', hull: 'ox', at: AT + 60 });
    expect(baseDay(now, { ...now, at: AT + 120 })).toBeUndefined();
    // Still on it, or only laid down.
    expect(baseDay(before, { ...before, at: AT + 60 })).toBeUndefined();
    expect(baseDay(based(6), before)).toBeUndefined();
    expect(draftOf('ox').days).toBeGreaterThan(1);
  });
  it('has one when twelve live at a base', () => {
    expect(baseDay(based(6), { ...based(12), at: AT + 1 })).toMatchObject({ kind: 'town', name: 'Anvil Row' });
    expect(baseDay(based(12), { ...based(18), at: AT + 1 })).toBeUndefined();
  });
  it('has none when a game is loaded', () => {
    expect(baseDay(undefined, based(12))).toBeUndefined();
    expect(baseDay({ ...based(6), seed: 1 }, { ...based(12), seed: 2, at: AT + 1 })).toBeUndefined();
    expect(baseDay({ ...based(6), at: AT + DAY }, based(12))).toBeUndefined();
  });
  it('sees off the very first ship, on her very first trip', () => {
    expect(firstOut(flying(line('a')), 'a')).toBe(true);
    expect(firstOut(flying(line('a')), 'b')).toBe(false);
    expect(firstOut(flying(line('a', { left: AT + 3 * DAY })), 'a')).toBe(false);
    expect(firstOut(flying(line('a', { loops: 1 })), 'a')).toBe(false);
    expect(firstOut(flying(line('a'), line('b')), 'b')).toBe(false);
    expect(firstOut(based(0), 'a')).toBe(false);
  });
});
