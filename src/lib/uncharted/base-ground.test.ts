import { describe, expect, it } from 'vitest';
import { PLOT, plots, plotsFor, terraced, groundAt, type Plot } from './base-ground';
import { bayIds } from './company-types';
import { galleryFor } from './bays';
import { PAD, rockForm, roomScale, VAST, type V3 } from './rock-form';
import { cometIds } from '../flight/comets';
import { farClusterIds } from './far-clusters';
import { regionIds, rockOf, rocksIn } from './rocks';

const rocks = [3, 7].flatMap((seed) => [...regionIds.slice(0, 4), ...farClusterIds, ...cometIds].flatMap((region) => rocksIn({ seed }, region))).map((id) => rockOf(id)!).filter((rock) => rock.solid);
const apart = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const over = (p: V3, plot: Plot) => p.reduce((sum, v, i) => sum + (v - plot.at[i]) * plot.up[i], 0);

describe('the ground of a base', () => {
  it('has a place for every bay a rock can have, each on ground of its own', () => {
    expect(rocks.length).toBeGreaterThan(12);
    for (const rock of rocks) {
      const form = rockForm(rock), on = plots(form, rock.metres), name = rock.name + ' ' + rock.metres;
      expect(on.length, name).toBe(galleryFor(rock.metres));
      for (const [i, plot] of on.entries()) {
        expect(Math.hypot(...plot.up), name).toBeCloseTo(1);
        expect(plot.up.reduce((sum, v, k) => sum + v * plot.front[k], 0), name).toBeCloseTo(0);
        expect(plot.up[2], name + ' ' + i + ' lies on its side').toBeGreaterThan(0.12);
        // Clear of the rig, its power pack and its stays.
        expect(Math.hypot(plot.at[0], plot.at[1]), name + ' ' + i).toBeGreaterThan(PAD + (rock.metres < 180 ? -6 : 0.6 * plot.r));
        for (const other of on.slice(i + 1)) expect(apart(plot.at, other.at), name + ' ' + i).toBeGreaterThan(1.9 * plot.r);
      }
    }
  });
  it('is level under the works, and as it was under the rig', () => {
    // The smallest have no room for level ground beside the rig: what stands there hangs over the edge on its own floor.
    for (const rock of rocks.filter((rock) => rock.metres >= 180)) {
      const form = rockForm(rock), on = plots(form, rock.metres), ground = terraced(form, on), name = rock.name + ' ' + rock.metres;
      for (const plot of on)
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4, side: V3 = [plot.up[1] * plot.front[2] - plot.up[2] * plot.front[1], plot.up[2] * plot.front[0] - plot.up[0] * plot.front[2], plot.up[0] * plot.front[1] - plot.up[1] * plot.front[0]];
          const p = plot.at.map((v, k) => v + 0.7 * plot.r * (Math.cos(a) * side[k] + Math.sin(a) * plot.front[k])) as V3;
          expect(Math.abs(over(groundAt(ground, p), plot)), name + ' ' + i).toBeLessThan(rock.metres < VAST ? 1.5 : 2);
        }
      expect(ground.at(0, 0, 1)).toEqual(form.at(0, 0, 1));
      const by = 2 / form.half[0];
      expect(ground.at(by, -by, 1)).toEqual(form.at(by, -by, 1));
      expect(ground.stones.length).toBeLessThanOrEqual(form.stones.length);
      expect(on[0].r).toBeCloseTo(PLOT * roomScale(rock.metres));
    }
  });
});

describe('the place of a bay', () => {
  const cut = (ids: readonly string[]) => ids.map((id, i) => ({ id, ready: i + 1 }));
  it('is its own, and stays where it is when more are cut', () => {
    for (const of of [3, 5, 8, 12, 16])
      for (let first = 0; first < bayIds.length; first++) {
        // Different ones, as no rock has two slips.
        const ids = Array.from({ length: of }, (_, i) => bayIds[(first + i * 5) % bayIds.length] === 'slip' && i > bayIds.length ? 'sun' : bayIds[(first + i * 5) % bayIds.length]);
        let before: (number | undefined)[] = [];
        for (let n = 1; n <= of; n++) {
          const now = plotsFor(cut(ids.slice(0, n)), of);
          expect(new Set(now).size).toBe(n);
          expect(now.slice(0, n - 1)).toEqual(before);
          before = now;
        }
      }
  });
  it('is behind the rig for the slip, and anywhere for a bay nobody here knows', () => {
    expect(plotsFor(cut(['sun', 'slip']), 3)).toEqual([0, 2]);
    expect(plotsFor(cut(['perfumery', 'sun', 'perfumery']), 3)).toEqual([1, 0, 2]);
    // The sun stands left, and who comes to look comes from the front.
    expect(plotsFor(cut(['sun', 'habitat', 'greenhouse']), 8)).toEqual([2, 6, 0]);
  });
  it('is not taken from a bay by an order that waits', () => {
    const waits = [{ id: 'sun' }, { id: 'sun', ready: 5 }];
    expect(plotsFor(waits, 8)[1]).toBe(plotsFor([waits[1]], 8)[0]);
  });
});
