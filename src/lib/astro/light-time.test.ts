import { describe, expect, it } from 'vitest';

import { sol } from '../../data/sol';
import { AU_KM, J2000, LIGHT_SECOND_AU, LY_AU } from './constants';
import { formatDistance, formatLightDuration, formatLightRange, formatLightTime } from './format';
import { SystemLayout } from './layout';
import { LIGHT_MONTH_AU, lightRingName, lightRings, lightScaleStep } from './light-time';

describe('Light travel distance', () => {
  it('switches units at physical light distances', () => {
    expect(formatLightTime(6371 / AU_KM)).toBe('21.3 light-ms');
    expect(formatLightTime(LIGHT_SECOND_AU)).toBe('1 light-second');
    expect(formatLightTime(384400 / AU_KM)).toBe('1.28 light-seconds');
    expect(formatLightTime(LIGHT_SECOND_AU * 60)).toBe('1 light-minute');
    expect(formatLightTime(1)).toBe('8.32 light-minutes');
    expect(formatLightTime(LIGHT_SECOND_AU * 3600)).toBe('1 light-hour');
    expect(formatDistance(120, true)).toBe('16.6 light-hours');
    expect(formatDistance(120)).toBe('120 AU');
    expect(formatLightRange(30, 50)).toBe('4.16–6.93 light-hours');
    expect(formatLightRange(2000, 100000)).toBe('11.6 light-days–1.58 ly');
    expect(formatLightTime(LY_AU)).toBe('1 ly');
  });

  it('draws round intervals in light units and fits the available scale bar width', () => {
    expect(lightRings(120).filter((au) => au >= LIGHT_SECOND_AU).map((au) => formatLightTime(au))).toEqual([
      '1 light-second', '10 light-seconds', '1 light-minute', '10 light-minutes', '1 light-hour', '10 light-hours',
    ]);
    expect(formatLightTime(lightScaleStep(1))).toBe('5 light-minutes');
    expect(formatLightTime(lightScaleStep(120))).toBe('10 light-hours');
    for (const au of [0.00001, 0.001, 0.01, 1, 120, 2000, 5 * LY_AU]) {
      expect(lightScaleStep(au)).toBeLessThanOrEqual(au);
      expect(lightScaleStep(au)).toBeGreaterThan(au / 3);
    }
  });

  it('steps from seconds to a year, with a month in place of a hundred days', () => {
    const rings = lightRings(LY_AU).filter((au) => au >= LIGHT_SECOND_AU);
    expect(rings.map(lightRingName)).toEqual([
      '1 light-second', '10 light-seconds', '1 light-minute', '10 light-minutes', '1 light-hour', '10 light-hours',
      '1 light-day', '10 light-days', '1 light-month', '1 light-year',
    ]);
    expect(rings).toEqual([...rings].sort((a, b) => a - b));
    expect(LIGHT_MONTH_AU * 12).toBeCloseTo(LY_AU);
    expect(lightRingName(10 * LY_AU)).toBe('10 light-years');
  });

  it('uses the moving parent, even for an enlarged moon in a compressed system', () => {
    const layout = new SystemLayout(sol);
    layout.update(J2000, { distance: 0, size: 0 });
    const real = layout.parentDistancesAu();
    expect(real.sun).toBeUndefined();
    expect(real.earth).toBeCloseTo(0.9833, 3);
    expect(formatLightDuration(real.earth)).toBe('8.18 min');
    expect(real.moon / LIGHT_SECOND_AU).toBeGreaterThan(1.1);
    expect(real.moon / LIGHT_SECOND_AU).toBeLessThan(1.4);
    layout.update(J2000, { distance: 1, size: 1 });
    expect(layout.parentDistancesAu()).toEqual(real);
    layout.update(J2000 + 180, { distance: 1, size: 1 });
    expect(layout.parentDistancesAu().earth).toBeGreaterThan(1);
  });
});
