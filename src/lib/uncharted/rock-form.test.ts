import { describe, expect, it } from 'vitest';
import { PAD, rockForm, type V3 } from './rock-form';
import { cometIds } from '../flight/comets';
import { farClusterIds } from './far-clusters';
import { regionIds, rockId, rockOf } from './rocks';

const pick = (regions: readonly Parameters<typeof rockId>[1][], keys: string[], ns: number[]) => regions.flatMap((region) => keys.flatMap((key) => ns.map((n) => rockOf(rockId(key, region, n))))).filter((r) => !!r);
/** Those of kilometres, past Neptune and falling in. */
const large = [...pick(farClusterIds, ['aa'], [1, 2, 3]), ...pick(cometIds, ['aa'], [1])];
const rocks = [...pick(regionIds.filter((id) => !(farClusterIds as readonly string[]).includes(id)), ['aa', 'k7'], [0, 1, 2, 3, 4, 5]), ...large];
const around = (n: number): V3[] =>
  Array.from({ length: n }, (_, i) => {
    const z = 1 - (2 * i + 1) / n, a = i * 2.399963;
    return [Math.cos(a) * Math.sqrt(1 - z * z), Math.sin(a) * Math.sqrt(1 - z * z), z];
  });

describe('the body of a rock', () => {
  it('is as wide as the survey says, and never the same as its neighbour', () => {
    expect(rocks.length).toBeGreaterThan(40);
    const seen = new Set<string>();
    for (const rock of rocks) {
      const form = rockForm(rock);
      const points = around(1500).map((d) => form.at(...d));
      const reach = Math.max(...points.map((p) => Math.abs(p[0])));
      expect(reach / (rock.metres / 2), rock.name).toBeGreaterThan(0.93);
      expect(reach / (rock.metres / 2), rock.name).toBeLessThan(1.04);
      for (const p of points) expect(p.every(Number.isFinite), rock.name).toBe(true);
      expect(rockForm(rock).at(0.3, -0.8, 0.2)).toEqual(form.at(0.3, -0.8, 0.2));
      seen.add(points.slice(0, 9).map((p) => (p[1] / rock.metres).toFixed(5)).join());
    }
    expect(seen.size).toBe(rocks.length);
  });
  it('has level ground on top for the rig', () => {
    for (const rock of rocks) {
      const form = rockForm(rock);
      for (const d of around(4000)) {
        const p = form.at(...d);
        if (p[2] > 0 && Math.hypot(p[0], p[1]) < PAD) expect(p[2], rock.name).toBeCloseTo(form.top, 5);
      }
    }
  });
  it('has its rooms within a walk of the rig, however large it is', () => {
    expect(large.length).toBeGreaterThan(20);
    for (const rock of large) {
      const form = rockForm(rock);
      for (const room of ['dock', 'watch', 'quarters', 'vault'] as const) {
        const { at, out } = form.door(room);
        expect(Math.hypot(at[0], at[1], at[2] - form.top), rock.name).toBeLessThan(150);
        // It opens in the wall: the ground is there, and before it there is room.
        const before = at.map((v, i) => v + 60 * out[i]) as V3, on = form.at(before[0] / form.half[0], before[1] / form.half[1], before[2] / form.half[2]);
        expect(on[2], rock.name + ' ' + room).toBeLessThan(at[2] + 2);
      }
    }
  });
  it('opens every room on the side one looks at, clear of each other and of the stones', () => {
    for (const rock of rocks) {
      const form = rockForm(rock);
      const doors = (['dock', 'watch', 'quarters', 'vault'] as const).map((id) => form.door(id));
      for (const { at, out } of doors) {
        expect(at[1], rock.name).toBeLessThan(0);
        expect(out[1], rock.name).toBeLessThan(-0.3);
        expect(Math.hypot(...out)).toBeCloseTo(1, 6);
        for (const other of doors) if (other.at !== at) expect(Math.hypot(at[0] - other.at[0], at[1] - other.at[1], at[2] - other.at[2]), rock.name).toBeGreaterThan(Math.min(20, 0.15 * rock.metres));
        for (const s of form.stones) expect(Math.hypot(at[0] - s.at[0], at[1] - s.at[1], at[2] - s.at[2])).toBeGreaterThan(s.r + 20);
      }
      expect(form.door('shaft').at[2]).toBeCloseTo(form.top, 5);
    }
  });
});
