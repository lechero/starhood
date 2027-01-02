import { describe, expect, it } from 'vitest';
import { callersAt, callersOff } from './company-callers';
import type { Line } from './company-types';
import { newGame } from './game';
import type { OldShip } from './old-hulls';
import type { Game } from './types';

const ship = (id: string, more: Partial<OldShip> = {}): OldShip => ({ id, hull: 'mule', name: id, sound: 80, cost: 1, works: 'earth-moon-l5', due: 0, use: 'freighter', ready: 0, ...more });
const line = (id: string, more: Partial<Line>): Line => ({ ship: id, stops: [], next: 0, from: 'highport', to: 'occator', left: 100, due: 900, cargo: [], since: 0, loops: 0, sum: 0, began: 0, ...more });
const site = 'rock/long-drift/20gxqw/6';
const game = (oldShips: OldShip[], lines: Line[] = []): Game => ({ ...newGame(3), at: 500, oldShips, company: { lines } as never });
const names = (list: readonly { id: string }[]) => list.map((c) => c.id);

describe('who of ours is at a place', () => {
  it('is whoever loads there and whoever is bound for it, with the second of each', () => {
    const g = game([ship('a'), ship('b'), ship('c')], [line('a', {}), line('b', { from: site, to: 'highport', due: 700 }), line('c', { from: 'occator', to: site, laid: true })]);
    expect(callersAt(g, 'earth')).toMatchObject([{ id: 'a', left: 100 }, { id: 'b', due: 700 }]);
    expect(callersAt(g, 'ceres')).toMatchObject([{ id: 'a', due: 900 }]);
    expect(callersAt(g, 'mars')).toEqual([]);
    // At the rock itself, and not at the port of the world it goes round with.
    expect(callersOff(g, site)).toMatchObject([{ id: 'b', left: 100 }, { id: 'c' }]);
    expect(callersOff(g, site)[1]).not.toHaveProperty('due');
  });
  it('is whoever waits for a line, and a hull in the yard once the tug has brought her', () => {
    const g = game([ship('a'), ship('b', { berth: 'ceres' }), ship('c', { ready: 9000 }), ship('d', { use: undefined, ready: undefined, due: 800 })]);
    expect(names(callersAt(g, 'earth-moon-l5'))).toEqual(['a', 'c', 'd']);
    expect(callersAt(g, 'earth-moon-l5')).toMatchObject([{}, { works: true, tow: true }, { works: false, tow: true, due: 800 }]);
    expect(names(callersAt(g, 'ceres'))).toEqual(['b']);
  });
  it('is the same list until the game changes, and nobody before there is a company', () => {
    const g = game([ship('a')]);
    expect(callersAt(g, 'earth-moon-l5')).toBe(callersAt(g, 'earth-moon-l5'));
    expect(callersAt(newGame(3), 'earth')).toEqual([]);
  });
});
