import { describe, expect, it } from 'vitest';

import { AU_KM, LY_AU } from '../lib/astro/constants';
import { LAST_SCATTERING_MPC, MPC_LY, lightYearsAgo } from '../lib/astro/cosmology';
import { displayDistance } from '../lib/astro/scale';
import {
  GALAXY_VIEW_LY,
  UNIVERSE_VIEW_LY,
  WIDE_VIEWS,
  distanceMarks,
  galaxyBlend,
  ringStrength,
  universeBlend,
  zoomPosition,
  zoomProgress,
  zoomRadius,
} from './explorer-scale';

describe('Explorer zoom', () => {
  it('scrubs the same true radii in either direction across the whole ruler', () => {
    const bounds = { minAu: 20 / AU_KM, maxAu: UNIVERSE_VIEW_LY * LY_AU };
    const wide = Object.values(WIDE_VIEWS).map((ly) => ly * LY_AU);
    for (const au of [bounds.minAu, 0.1, 14, 110_000, 12 * LY_AU, ...wide, bounds.maxAu]) {
      expect(zoomRadius(zoomPosition(au, bounds), bounds) / au).toBeCloseTo(1, 10);
    }
    expect(zoomPosition(1, { ...bounds, minAu: 40 * LY_AU })).toBe(0);
    expect(zoomPosition(bounds.maxAu * 2, bounds)).toBe(1);
  });

  it('cruises at a bounded speed with symmetric acceleration and no overshoot', () => {
    expect(zoomProgress(-1)).toBe(0);
    expect(zoomProgress(2)).toBe(1);
    expect(zoomProgress(0.01)).toBeLessThan(0.0001);
    for (let i = 1; i <= 100; i++) {
      const t = i / 100;
      const speed = 100 * (zoomProgress(t) - zoomProgress(t - 0.01));
      expect(speed).toBeGreaterThan(0);
      expect(speed).toBeLessThan(1.34);
      expect(zoomProgress(t) + zoomProgress(1 - t)).toBeCloseTo(1, 10);
    }
  });

  it('overlaps both layers and keeps Sol in frame as the disc comes to centre', () => {
    expect(galaxyBlend(10)).toEqual({ level: 0, wide: 0, tilt: 0, catalogueFade: 0, centre: 0 });
    expect(galaxyBlend(62_000)).toEqual({ level: 1, wide: 1, tilt: 1, catalogueFade: 1, centre: 1 });
    let last = galaxyBlend(10);
    for (let ly = 11; ly < GALAXY_VIEW_LY; ly *= 1.03) {
      const current = galaxyBlend(ly);
      expect(current.level).toBeGreaterThanOrEqual(current.catalogueFade);
      expect(current.centre * 26_600).toBeLessThan(ly * 0.65);
      for (const key of Object.keys(current) as (keyof typeof current)[]) {
        expect(current[key] - last[key]).toBeGreaterThanOrEqual(0);
        expect(current[key] - last[key]).toBeLessThan(0.04);
      }
      last = current;
    }
  });

  it.each([false, true])('keeps readable rings from moons to the edge of the universe (light time %s)', (light) => {
    const marks = distanceMarks(light);
    for (const blend of [0, 1]) {
      const draw = (au: number) => displayDistance(au, 0.08, blend, 115_000);
      for (let reach = 20 / AU_KM; reach <= UNIVERSE_VIEW_LY * LY_AU; reach *= 1.12) {
        const half = draw(reach);
        let last = 0;
        let labelled = 0;
        for (const mark of marks) {
          const r = draw(mark.au);
          if (r <= last) throw new Error('Unordered distance marks');
          if (ringStrength(r / half, (r - last) / half, mark.major) > 0.35) labelled++;
          last = r;
        }
        expect(labelled, 'radius ' + reach + ' AU').toBeGreaterThan(0);
        expect(labelled).toBeLessThan(10);
      }
    }
  });

  it('hands the Galaxy over to the others smoothly, and only once it is small', () => {
    expect(universeBlend(62_000)).toEqual({ level: 0, names: 0, disc: 0, turn: 0 });
    expect(universeBlend(WIDE_VIEWS.virgo)).toEqual({ level: 1, names: 1, disc: 1, turn: 1 });
    let last = universeBlend(62_000);
    for (let ly = 62_000; ly < UNIVERSE_VIEW_LY; ly *= 1.03) {
      const current = universeBlend(ly);
      for (const key of Object.keys(current) as (keyof typeof current)[]) {
        expect(current[key] - last[key]).toBeGreaterThanOrEqual(0);
        expect(current[key] - last[key]).toBeLessThan(0.06);
      }
      last = current;
    }
  });

  it('spaces the far light rings by time, out to the oldest light there is', () => {
    const edge = LAST_SCATTERING_MPC * MPC_LY;
    const timed = distanceMarks(true).filter((mark) => mark.years);
    for (const mark of timed) expect(lightYearsAgo(mark.au / LY_AU) / mark.years!).toBeCloseTo(1, 3);
    for (const light of [false, true]) expect(distanceMarks(light).at(-1)!.au / LY_AU).toBeCloseTo(edge, -3);
    // Space has stretched on the way: ten billion years of travel spans far more than that in light years.
    expect(timed.find((mark) => mark.years === 1e10)!.au / LY_AU).toBeGreaterThan(1.5e10);
    expect(timed.find((mark) => mark.years === 1e6)!.au / LY_AU / 1e6).toBeCloseTo(1, 3);
  });
});
