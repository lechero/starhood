import { describe, expect, it } from 'vitest';
import { craftAlong, haulAlong } from '../flight/chart-field';
import { beltField, rockPlace } from './belt-field';
import { payBerth } from './harbour';
import { tugName } from './outposts';
import { survey } from './prospecting';
import { regionIds, regions, regionsOf, rockId, rocksIn, roundOf } from './rocks';
import { lying, ok } from './test-kit';
import { DAY, type Game } from './types';

const at = (seed = 7): Game => ({ ...ok(payBerth({ ...lying('occator', seed), purse: 9_000 })) });

describe('the field on the orbital chart', () => {
  it('draws the regions of a belt world, and nothing round a world without loose rock', () => {
    const game = at();
    expect(beltField(game, 'mars')).toBeUndefined();
    const field = beltField(game, 'ceres')!;
    expect(field.regions.map((r) => r.name)).toEqual(regionsOf('ceres').map((r) => r.name));
    expect(field.regions.every((r) => r.tag === 'NEW')).toBe(true);
    expect(field.rocks).toEqual([]);
    for (const region of field.regions) expect(region.turn).toBeCloseTo((2 * Math.PI) / roundOf(regions[region.id.slice(7) as 'shallows']), 12);
  });
  it('keeps every rock inside its own region, and turns it with the region', () => {
    for (const id of regionIds) {
      const region = regions[id];
      for (const rock of rocksIn({ seed: 31 }, id)) {
        const place = rockPlace(rock);
        const off = Math.abs(place.angle - (region.bearing * Math.PI) / 180);
        expect(off).toBeLessThan(((region.span / 2) * Math.PI) / 180);
        expect(Math.abs(place.km / (region.far * 1_000) - 1)).toBeLessThan(0.05);
        expect(place.turn).toBeCloseTo((2 * Math.PI) / roundOf(region), 12);
      }
    }
  });
  it('leaves room between two rocks of one region', () => {
    for (let seed = 1; seed < 40; seed++)
      for (const id of regionIds) {
        const angles = rocksIn({ seed }, id).map((rock) => rockPlace(rock).angle).sort((x, y) => x - y);
        const least = (regions[id].span * 0.9 * 0.39 * Math.PI) / 180 / regions[id].rocks;
        for (let i = 1; i < angles.length; i++) expect(angles[i] - angles[i - 1]).toBeGreaterThan(least);
      }
  });
  it('marks a rock by what is known of it, and a claim by what stands on it', () => {
    const game = at();
    const [a, b, c, d] = rocksIn(game, 'shallows');
    const keeper = [a, b, c].find((id) => id.endsWith('/1'))!;
    const others = [a, b, c, d].filter((id) => id !== keeper);
    const deed = { site: keeper, day: 1, price: 800, taken: 0, state: 'held' as const };
    const marked: Game = {
      ...game,
      prospects: { seen: { shallows: 4 }, finds: [keeper, ...others].map((id, i) => ({ id, day: 1, cored: i !== 1 })) },
      deeds: [deed],
    } as Game;
    const states = Object.fromEntries(beltField(marked, 'ceres')!.rocks.map((r) => [r.id, r.state]));
    expect(states[keeper]).toBe('held');
    expect(states[others[0]]).toBe('seen');
    expect(['cored', 'plain']).toContain(states[others[1]]);
    expect(beltField(marked, 'ceres')!.regions[0].tag).toBe('4 OF 6');
    const rig = { ...marked, deeds: [{ ...deed, outpost: { ready: 0, pods: 0, at: 0, works: [], seen: 0 } }] } as Game;
    expect(beltField(rig, 'ceres')!.rocks.find((r) => r.id === keeper)!.state).toBe('rig');
    // Each rock is on the chart once: a filed find is the claim.
    expect(beltField(rig, 'ceres')!.rocks.filter((r) => r.id === keeper)).toHaveLength(1);
  });
  it('draws a drift claim from the cabinet but not ground on Ceres herself', () => {
    const [drift, ground] = ['piazzis-crumb', 'kerwan-shelf'];
    const game = { ...at(), deeds: [drift, ground].map((site) => ({ site, day: 1, price: 1, taken: 0, state: 'held' as const })) } as Game;
    expect(beltField(game, 'ceres')!.rocks.map((r) => r.id)).toEqual([drift]);
  });
  it('shows a craft on her way out, at work and on her way home', () => {
    const out = ok(survey(at(), 'shallows'));
    const [craft] = beltField(out, 'ceres')!.craft;
    expect(craft.name).toBe('Lark One');
    const { since, until } = craft;
    const when = (share: number) => craftAlong(craft, since + (until - since) * share);
    expect(when(0)).toEqual({ share: 0, home: false });
    expect(when(0.1).share).toBeCloseTo(0.5, 6);
    expect(when(0.5)).toEqual({ share: 1, home: false });
    expect(when(0.9).share).toBeCloseTo(0.5, 6);
    expect(when(0.9).home).toBe(true);
    expect(when(1.4)).toMatchObject({ share: 0 });
    expect(beltField(out, 'vesta')!.craft).toEqual([]);
  });
  it('shows a tug on her run from the rock to the port and back, and only from that port', () => {
    const rock = rocksIn(at(), 'shallows').find((id) => id.endsWith('/1'))!;
    const tug = { since: 0, next: 10 * DAY, pods: 0, cr: 0 };
    const game = (over = {}): Game => ({ ...at(), at: 8 * DAY, deeds: [{ site: rock, day: 0, price: 800, taken: 0, state: 'held', outpost: { ready: 0, pods: 9, at: 0, works: ['tug'], seen: 0, tug: { ...tug, ...over } } }] });
    const [run] = beltField(game(), 'ceres')!.craft;
    expect(run).toMatchObject({ name: tugName(rock), haul: rock, since: 10 * DAY, until: 12 * DAY, km: rockPlace(rock).km });
    // She is on the run of this week until she is back from it.
    expect(beltField(game({ next: 14 * DAY }), 'ceres')!.craft[0].since).toBe(7 * DAY);
    expect(haulAlong(run, 9 * DAY)).toBeUndefined();
    expect(haulAlong(run, 10 * DAY)).toEqual({ share: 1, home: true });
    expect(haulAlong(run, 11 * DAY)).toEqual({ share: 0, home: true });
    expect(haulAlong(run, 11.9 * DAY)).toMatchObject({ home: false });
    expect(haulAlong(run, 12.1 * DAY)).toBeUndefined();
    expect(beltField(game({ rest: true }), 'ceres')!.craft).toEqual([]);
    expect(beltField({ ...game(), call: undefined, inPort: false }, 'ceres')!.craft).toEqual([]);
  });
  it('knows no rock that is not there', () => {
    expect(() => rockPlace(rockId('abc', 'shallows', 99))).toThrow();
  });
});
