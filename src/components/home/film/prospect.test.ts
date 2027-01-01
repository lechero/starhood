import { describe, expect, it } from 'vitest';

import { windfallHull } from '~/engine/uncharted/windfall';
import { magpieMetresPerUnit } from '~/engine/classes/magpie';
import { HALF_BEAM } from '../windfall/points';
import { CLAIM, filmAt, length, type V3 } from './flight-plan';
import { CANDIDATES, ground, POSTS, prospectAt, SAW, SIGNS, VEINS } from './prospect';
import { rockShape, strewn } from './rock-shapes';

const beats = Array.from({ length: 801 }, (_, i) => 9 + i / 133);
const way = (from: V3, to: V3) => {
  const d = to.map((v, i) => v - from[i]) as unknown as V3,
    far = length(d);
  return { far, d: d.map((v) => v / far) as unknown as V3 };
};
const along = (a: readonly number[], b: readonly number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);

describe('prospecting in the film', () => {
  it('does one thing after the other', () => {
    // Nothing of it is left when the logo goes on, or there before she listens.
    for (const beat of [9.5, 14, 14.5, 16]) {
      const { listening, marked, scouts, scan, signs, strikes, glass } = prospectAt(beat);
      expect([listening, ...marked, scouts, scan, ...signs, ...strikes, glass], `at ${beat}`).toEqual(
        Array(13).fill(0),
      );
    }
    for (const beat of beats) {
      const now = prospectAt(beat);
      // A drone strikes when it is down, and it is the blows that turn the stone to glass.
      now.strikes.forEach((on, i) => on && expect(now.down[i], `drone ${i} at ${beat}`).toBe(1));
      if (now.glass) expect(Math.max(...now.down), `glass at ${beat}`).toBe(1);
      // The saw waits until the stone is stone again and the drones are off.
      if (now.saw < SAW) expect([now.glass, now.off, now.scan], `saw at ${beat}`).toEqual([0, 1, 0]);
    }
    expect(prospectAt(13.3).saw).toBe(SAW);
    expect(prospectAt(13.95).saw).toBeLessThan(-SAW - 1.5);
  });

  it('saws off all there is before the face, and no more than that', () => {
    const cut = rockShape(77, 18, CLAIM.r, CLAIM.face).getAttribute('position'),
      rough = rockShape(77, 18, CLAIM.r).getAttribute('position');
    expect(cut.count).toBe(rough.count);
    let sawn = 0;
    for (let i = 0; i < cut.count; i++) {
      const off = Math.hypot(cut.getX(i) - rough.getX(i), cut.getY(i) - rough.getY(i), cut.getZ(i) - rough.getZ(i));
      if (off < 1e-4) continue;
      sawn++;
      expect(Math.abs(rough.getY(i))).toBeLessThan(SAW);
    }
    expect(sawn).toBeGreaterThan(200);
  });

  it('puts the signs where the camera sees them', () => {
    for (const beat of [12.2, 12.5, 12.9])
      for (const { at, up } of POSTS) {
        const place = at.map((v, i) => v + CLAIM.at[i]) as unknown as V3;
        expect(along(way(place, filmAt(beat).eye).d, up), `at ${beat}`).toBeGreaterThan(0.25);
      }
    for (const [i, sign] of SIGNS.entries()) expect(length(POSTS[i].at)).toBeCloseTo(length(ground(sign)), 9);
  });

  it('has a vein under two of them, and none under the third', () => {
    expect(VEINS.map(({ sign }) => sign)).toEqual([0, 2]);
    for (const { sign, path, thick } of VEINS) {
      expect(path.some(({ way }) => along(way, SIGNS[sign]) / (length(way) * length(SIGNS[sign])) > 0.999)).toBe(true);
      for (const { way, k } of path) {
        // All of it stays in the rock, and away from where there is nothing.
        expect(length(ground(way)) * (1 - k), `${way}`).toBeGreaterThan(thick * 0.7);
        const off = along(way, SIGNS[1]) / (length(way) * length(SIGNS[1]));
        expect(Math.acos(off), `${way}`).toBeGreaterThan(0.6);
      }
    }
  });

  it('shows all three rocks that answer, with nothing before them', () => {
    const rocks = strewn(300, CANDIDATES.slice(1));
    expect(rocks.slice(0, 2)).toEqual(CANDIDATES.slice(1));
    for (const beat of [10.2, 10.5, 10.9]) {
      const { eye, aim, ship } = filmAt(beat);
      for (const { at } of CANDIDATES) {
        const to = way(eye, at);
        expect(along(to.d, way(eye, aim).d), `in the picture at ${beat}`).toBeGreaterThan(0.8);
        for (const rock of rocks) {
          const other = way(eye, rock.at);
          if (rock.at === at || other.far > to.far) continue;
          const off = Math.acos(Math.min(1, along(to.d, other.d)));
          expect(Math.sin(off) * other.far, `at ${beat}`).toBeGreaterThan(rock.r);
        }
        expect(way(ship, at).far).toBeGreaterThan(60);
      }
    }
  });

  it('knows how wide she is, so that the arm of the station ends at her side', () => {
    expect(windfallHull.halfBeam / magpieMetresPerUnit).toBeCloseTo(HALF_BEAM, 4);
  });
});
