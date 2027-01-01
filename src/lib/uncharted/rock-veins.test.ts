import { describe, expect, it } from 'vitest';
import { groundOf } from './rock-veins';
import { rockForm } from './rock-form';
import { regionIds, rockOf, rocksIn } from './rocks';

const rocks = Array.from({ length: 30 }, (_, seed) => regionIds.flatMap((region) => rocksIn({ seed: seed + 1 }, region))).flat().map((id) => rockOf(id)!);

describe('the ground of a rock', () => {
  it('is the same each time, and shows four to six signs with the strongest first', () => {
    for (const rock of rocks) {
      const { signs } = groundOf(rock);
      expect(groundOf({ ...rock })).toEqual({ signs, veins: groundOf(rock).veins });
      expect(signs.length).toBeGreaterThanOrEqual(4);
      expect(signs.length).toBeLessThanOrEqual(6);
      expect(signs.map((s) => s.strength)).toEqual(signs.map((s) => s.strength).sort((a, b) => b - a));
    }
  });
  it('has veins where there is ore and only there, and they hold all of it', () => {
    for (const rock of rocks) {
      const { signs, veins } = groundOf(rock);
      expect(!!veins.length, rock.id).toBe(!!rock.site);
      if (!rock.site) continue;
      expect(veins.reduce((sum, v) => sum + v.share, 0)).toBeCloseTo(1);
      for (const vein of veins) {
        expect(vein.ore).toBe(rock.site.ore);
        if (vein.sign !== undefined) expect(signs[vein.sign]).toBeDefined();
      }
      // No two veins under one sign, and never only a hidden one.
      const over = veins.flatMap((v) => (v.sign === undefined ? [] : [v.sign]));
      expect(new Set(over).size).toBe(over.length);
      expect(over.length).toBeGreaterThan(0);
      expect(veins.length - over.length).toBeLessThanOrEqual(1);
    }
  });
  it('misleads now and then, and never about the rock that is worth the trip', () => {
    const strong = rocks.flatMap((rock) => groundOf(rock).signs.map((sign, n) => ({ sign, real: groundOf(rock).veins.some((v) => v.sign === n) })).filter(({ sign }) => sign.strength === 3));
    const honest = strong.filter((s) => s.real).length / strong.length;
    expect(honest).toBeGreaterThan(0.5);
    expect(honest).toBeLessThan(0.8);
    for (const rock of rocks.filter((r) => r.n === 1)) expect(groundOf(rock).veins.some((v) => v.sign !== undefined && v.sign < 3), rock.id).toBe(true);
    // Three empty posts are a bad omen and no proof.
    expect(rocks.some((rock) => rock.site && !groundOf(rock).veins.some((v) => v.sign === undefined || v.sign < 3))).toBe(true);
  });
  it('keeps every sign off the level ground for a rig, and every vein under the ground', () => {
    for (const rock of rocks.slice(0, 120)) {
      const form = rockForm(rock);
      for (const { way } of groundOf(rock).signs) {
        const at = form.at(...way);
        if (at[2] > 0) expect(Math.hypot(at[0], at[1]), rock.id).toBeGreaterThan(16);
      }
      for (const vein of groundOf(rock).veins) {
        expect(vein.depth).toBeGreaterThan(0);
        for (const { k, way } of vein.path) {
          expect(k).toBeGreaterThan(0.1);
          expect(k).toBeLessThan(1);
          expect(Math.hypot(...way)).toBeCloseTo(1);
        }
      }
    }
  });
});
