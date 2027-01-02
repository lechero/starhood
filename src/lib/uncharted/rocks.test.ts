import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { siteOf, sites } from './claims';
import { listPrice, ores, wantsHere } from './goods';
import { classRows, regionRows } from './guide';
import { farClusterIds } from './far-clusters';
import { townIds } from './types';
import { bearingAt, beltKey, regionIds, regions, regionsOf, rockId, rockOf, rocksIn, roundOf, shareOf, SPIN_LIMIT, spinWords } from './rocks';

const seeds = Array.from({ length: 60 }, (_, i) => i * 7919 + 3);
/** Past Neptune the rocks are of another size, and have a test of their own. */
const isFar = (id: string) => (farClusterIds as readonly string[]).includes(id);
const every = seeds.flatMap((seed) => regionIds.flatMap((id) => rocksIn({ seed }, id).map((rock) => rockOf(rock)!)));
const all = every.filter((rock) => !isFar(rock.region));

describe('the rocks nobody has filed', () => {
  it('are the tables in the guide', () => {
    const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
    for (const row of [...regionRows(), ...classRows()]) expect(guide, row).toContain(row);
  });
  it('are the same for a save every time, and other rocks in another save', () => {
    expect(rocksIn({ seed: 7 }, 'shallows')).toEqual(rocksIn({ seed: 7 }, 'shallows'));
    expect(rocksIn({ seed: 7 }, 'shallows')).not.toEqual(rocksIn({ seed: 8 }, 'shallows'));
    const id = rocksIn({ seed: 7 }, 'shallows')[0];
    expect(rockOf(id)).toBe(rockOf(id));
    expect(id.length).toBeLessThan(80);
  });
  it('can be read from the id alone, and an id that is no rock reads as nothing', () => {
    const key = beltKey({ seed: 7 });
    for (const bad of ['haulani-rim', 'rock/shallows', 'rock/nowhere/' + key + '/1', 'rock/shallows/' + key + '/0', 'rock/shallows/' + key + '/7', 'rock/shallows/' + key + '/1x', 'rock/shallows/../1'])
      expect(rockOf(bad), bad).toBeUndefined();
    expect(siteOf('rock/nowhere/' + key + '/1')).toBeUndefined();
    const rock = rockOf(rockId(key, 'shallows', 1))!;
    expect(siteOf(rock.id)).toBe(rock.site);
  });
  it('gives every rock of a save a name of its own, and none that the cabinet uses', () => {
    for (const seed of seeds) {
      const names = regionIds.flatMap((id) => rocksIn({ seed }, id).map((rock) => rockOf(rock)!.name));
      expect(new Set(names).size).toBe(names.length);
      for (const site of sites) expect(names).not.toContain(site.name);
    }
  });
  it('hides one rock worth a base among the first three of every region', () => {
    for (const seed of seeds)
      for (const id of regionIds) {
        const first = rocksIn({ seed }, id).slice(0, 3).map((rock) => rockOf(rock)!);
        const keeper = first.find((rock) => rock.n === 1)!;
        expect(keeper, id).toBeDefined();
        expect(keeper.solid).toBe(true);
        // A rock of kilometres of ice holds a room however slowly it turns.
        if (!isFar(id)) expect(keeper.spin).toBeLessThan(SPIN_LIMIT);
        expect(keeper.metres).toBeGreaterThanOrEqual(isFar(id) ? 1_000 : 240);
        expect([keeper.cls, keeper.site!.ore, keeper.site!.grade]).toEqual(regions[id].keeper);
      }
  });
  it('keeps to what is known of real ones: nothing that turns faster than the limit is a rubble pile', () => {
    for (const rock of all) {
      if (rock.spin < SPIN_LIMIT) expect(rock.solid, rock.name).toBe(true);
      expect(rock.metres).toBeGreaterThanOrEqual(90);
      expect(rock.metres).toBeLessThanOrEqual(900);
    }
    const rubble = all.filter((rock) => !rock.solid).length / all.length;
    expect(rubble).toBeGreaterThan(0.15);
    expect(rubble).toBeLessThan(0.45);
    // Small ones are common and big ones rare.
    expect(all.filter((rock) => rock.metres < 300).length).toBeGreaterThan(all.filter((rock) => rock.metres > 600).length * 2);
  });
  it('makes the rocks past Neptune kilometres across, and none of them as large as a world', () => {
    const far = every.filter((rock) => isFar(rock.region)), largest = Math.max(...far.map((rock) => rock.metres));
    for (const rock of far) {
      if (rock.spin < SPIN_LIMIT) expect(rock.solid, rock.name).toBe(true);
      expect(rock.metres).toBeGreaterThanOrEqual(900);
      expect(rock.metres).toBeLessThanOrEqual(40_000);
    }
    expect(largest).toBeGreaterThan(20_000);
    expect(far.filter((rock) => rock.metres < 6_000).length).toBeGreaterThan(far.filter((rock) => rock.metres > 15_000).length);
  });
  it('fills a region with the classes it is known for, and leaves some rocks empty', () => {
    const share = (id: string, cls: string) => {
      const here = all.filter((rock) => rock.region === id && rock.n > 1);
      return here.filter((rock) => rock.cls === cls).length / here.length;
    };
    expect(share('shallows', 'C')).toBeGreaterThan(0.7);
    expect(share('splinters', 'V')).toBeGreaterThan(0.7);
    expect(share('filings', 'M')).toBeGreaterThan(0.75);
    const empty = all.filter((rock) => !rock.site).length / all.length;
    expect(empty).toBeGreaterThan(0.08);
    expect(empty).toBeLessThan(0.35);
  });
  it('writes a claim the office can file: a range, a price, and an ore Occator buys', () => {
    for (const { site, region } of all) {
      if (!site) continue;
      expect(site.near).toBe(regions[region].near);
      expect(site.ring).toBe(site.near === 'ceres' ? 'drift' : 'deep');
      expect(site.reserve[0]).toBeGreaterThan(0);
      expect(site.reserve[1]).toBeGreaterThan(site.reserve[0]);
      expect(site.price).toBeGreaterThanOrEqual(1_000);
      expect(listPrice('occator', site.ore)).toBeGreaterThan(0);
      if (site.near === 'ceres') expect(site.grade).not.toBe('A');
    }
  });
  it('goes round its world as fast as that world pulls', () => {
    expect(regionsOf('ceres').map((r) => r.id)).toEqual(['shallows', 'long-drift', 'kettle-dark']);
    expect(regionsOf('earth')).toEqual([]);
    // 2,000 km from the middle of Ceres: a little under 20 hours.
    expect(roundOf(regions.shallows) / 3_600).toBeCloseTo(19.7, 0);
    const lane = regions.shallows;
    expect(bearingAt(lane, 0)).toBe(lane.bearing);
    expect(bearingAt(lane, roundOf(lane) / 2)).toBeCloseTo((lane.bearing + 180) % 360, 6);
    expect(bearingAt(lane, roundOf(lane) * 40)).toBeCloseTo(lane.bearing, 4);
    expect(spinWords(0.5)).toBe('30m');
    expect(spinWords(2.6)).toBe('2h 36m');
  });
});

describe('what deep ground earns', () => {
  it('no ore pays far more than the others: what is dear is thin in the ground', () => {
    // One deep drill for a year, sold where it is dearest.
    for (const ore of ores) {
      // Deeds, tugs and what a gang brings in are all reckoned by it.
      expect(wantsHere('occator', ore), ore).toBe(true);
      const best = Math.max(...townIds.map((town) => listPrice(town, ore) ?? 0)), year = 2 * 365 * shareOf(ore) * best;
      expect(year, ore).toBeGreaterThan(60_000);
      expect(year, ore).toBeLessThan(500_000);
    }
  });
});
