import { describe, expect, it } from 'vitest';
import { DEG, TAU } from './constants';
import { fillSheetProfile, firstSolarJd, lastSolarJd, solarConditions } from './solar-history';
import { jdFromIso } from './time';

const minimum = jdFromIso('2019-12-15T12:00Z');
const maximum = jdFromIso('2024-05-15T12:00Z');
const gap = jdFromIso('1983-01-15');
const omega = TAU / 25.38;

describe('Rotation-averaged solar history', () => {
  it('reproduces the Cycle 25 comparison and flags high-latitude lower limits', () => {
    expect(solarConditions(minimum)?.tilt).toBeCloseTo(13.9, 1);
    expect(solarConditions(minimum)?.wind).toBeCloseTo(375, 0);
    expect(solarConditions(maximum)?.tilt).toBeCloseTo(69.2, 1);
    expect(solarConditions(maximum)?.wind).toBeCloseTo(410, 0);
    expect(solarConditions(jdFromIso('2024-03-19'))).toMatchObject({ tilt: 70, limited: true });
  });

  it('does not extrapolate or interpolate through missing plasma records', () => {
    expect(solarConditions(firstSolarJd)).not.toBeNull();
    expect(solarConditions(lastSolarJd)).not.toBeNull();
    for (const date of [firstSolarJd - 1, lastSolarJd + 1, gap]) expect(solarConditions(date)).toBeNull();
  });

  it('retains the manual pitch of 5.86 AU per turn in gaps and outside coverage', () => {
    const profile = new Float32Array(8);
    for (const date of [null, gap, lastSolarJd + 100]) {
      fillSheetProfile(profile, new Float64Array([0, 5.86]), omega, date, 37);
      expect(profile[4]).toBeCloseTo(TAU, 2);
      expect(Math.atan(profile[5]) / DEG).toBeCloseTo(37);
    }
  });

  it('delays the outer tilt and truncates the sheet where older observations are missing', () => {
    const profile = new Float32Array(12);
    const radii = new Float64Array([0, 1, 2]);
    fillSheetProfile(profile, radii, omega, maximum, 20);
    const days = profile[4] / omega;
    expect(days).toBeCloseTo(4.22, 2);
    expect(Math.atan(profile[5]) / DEG).toBeCloseTo(solarConditions(maximum - days)!.tilt);
    expect(profile[8]).toBeGreaterThan(profile[4]);
    expect(fillSheetProfile(profile, radii, omega, firstSolarJd + 1, 20)).toBeNull();
    expect([profile[2], profile[6], profile[10]]).toEqual([1, 0, 0]);
  });

  it('compresses turns beyond the termination shock without changing the inner wind', () => {
    const profile = new Float32Array(16);
    const days = fillSheetProfile(profile, new Float64Array([0, 89, 91, 120]), omega, null, 20);
    const dayPerAu = profile[4] / omega / 89;
    expect(dayPerAu).toBeCloseTo(4.33, 2);
    // The step straddling the shock spends 1 AU upstream and 1 AU at 40% speed.
    expect((profile[8] - profile[4]) / omega).toBeCloseTo(3.5 * dayPerAu, 3);
    expect(days).toBeCloseTo((90 + 30 / 0.4) * dayPerAu, 3);
    expect(profile[12] / omega).toBeCloseTo(days!, 3);
  });
});
