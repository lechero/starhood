import { describe, expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { instruments } from '../lib/uncharted/equipment';
import { lying } from '../lib/uncharted/test-kit';
import type { Game } from '../lib/uncharted/types';
import { ShipSession } from './ship-session';

function windfall() {
  return new ShipSession(() => {}, J2000, Date.now(), {
    hull: 'magpie', navy: false, name: 'Windfall', open: () => lying(),
    instruments: (g, now) => instruments(g as Game, now),
  });
}

describe('the merchant flight deck', () => {
  it('uses the berth as a relay and shares one picture between helm and chart', () => {
    const session = windfall();
    const s = session.snapshot(true);
    expect(s.watch?.link).toMatchObject({ name: 'Meridian Yard', network: 'Meridian' });
    expect(s.watch?.masks.some(m => m.name === 'Earth')).toBe(true);
    expect([...s.watch!.tracks.keys()]).toEqual(session.navContacts().map(c => c.to));
    const ships = [...s.watch!.tracks.values()].filter(t => t.kind === 'ship');
    expect(ships.some(t => t.source === 'IFF')).toBe(true);
    for (const t of ships) expect(session.helmTarget(t.key)?.name).toBe(t.name);
    expect(session.snapshot().watch).toBe(s.watch);
    session.extra = { ...lying(), radar: true };
    expect(session.snapshot().watch?.fit.radar).toBe(true);
  });
  it('drops the link and targets outside the horizon after moving into deep space', () => {
    const session = windfall();
    const first = session.navContacts().find(c => c.kind === 'ship')!;
    const { state, fuel } = session.ship;
    session.ship.setFlight({ ...state, position: [state.position[0], state.position[1], state.position[2] + 2000000] }, fuel);
    expect(session.snapshot().watch?.link).toBeUndefined();
    expect(session.helmTarget(first.to)).toBeUndefined();
    expect(session.passageOffers().some(o => o.kind === 'ship')).toBe(false);
    expect(session.quotePassage(first.to)).toMatchObject({ ok: false, reason: 'Ship contact lost' });
    expect(new ShipSession(() => {}, J2000).snapshot(true).watch).toBeUndefined();
  });
});
