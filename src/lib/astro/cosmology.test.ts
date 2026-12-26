import { describe, expect, it } from 'vitest';

import {
  AGE_GYR,
  HORIZON_MPC,
  LAST_SCATTERING_MPC,
  LAST_SCATTERING_Z,
  MPC_GLY,
  MPC_LY,
  comovingMpc,
  distanceOfLight,
  lightYearsAgo,
  localGroupVelocity,
  lookbackGyr,
  redshiftAt,
} from './cosmology';

describe('distance and light time across the universe', () => {
  it('gives the age and the size Planck’s parameters do', () => {
    // Planck 2018, table 2: 13.787 ± 0.020 billion years.
    expect(AGE_GYR).toBeGreaterThan(13.767);
    expect(AGE_GYR).toBeLessThan(13.807);
    // The background's comoving distance follows from its sound horizon, 144.57 Mpc, over θ* = 0.0104101.
    expect(LAST_SCATTERING_MPC).toBeGreaterThan(13_800);
    expect(LAST_SCATTERING_MPC).toBeLessThan(13_950);
    expect(HORIZON_MPC * MPC_GLY).toBeGreaterThan(46);
    expect(HORIZON_MPC * MPC_GLY).toBeLessThan(46.6);
    // The background was let go some 370,000 years after the beginning.
    const age = (AGE_GYR - lookbackGyr(LAST_SCATTERING_Z)) * 1e9;
    expect(age).toBeGreaterThan(350_000);
    expect(age).toBeLessThan(390_000);
  });

  it('agrees with a plain sum over redshift', () => {
    for (const z of [0.01, 0.158, 1, 3, 7.54]) {
      const n = 20_000;
      let mpc = 0;
      let gyr = 0;
      for (let i = 0; i < n; i++) {
        const at = ((i + 0.5) / n) * z;
        const e = Math.sqrt(9.131e-5 * (1 + at) ** 4 + 0.3111 * (1 + at) ** 3 + 0.688809);
        mpc += z / n / e;
        gyr += z / n / e / (1 + at);
      }
      expect(comovingMpc(z) / (mpc * (299_792.458 / 67.66))).toBeCloseTo(1, 5);
      expect(lookbackGyr(z) / (gyr * (299_792.458 / 67.66) * MPC_GLY)).toBeCloseTo(1, 5);
    }
  });

  it('goes from distance to redshift and to light time and back', () => {
    for (const z of [1e-4, 0.02, 0.5, 2, 14.44, 1000]) expect(redshiftAt(comovingMpc(z)) / z).toBeCloseTo(1, 6);
    for (const ly of [1, 4.2, 999_999, 1_000_001, 2.5e6, 3e8, 5e9, 3e10, 4.5e10]) {
      expect(distanceOfLight(lightYearsAgo(ly)) / ly).toBeCloseTo(1, 4);
    }
  });

  it('is plain light time nearby, and falls behind the distance far away', () => {
    expect(lightYearsAgo(4.2)).toBe(4.2);
    expect(lightYearsAgo(2.5e6) / 2.5e6).toBeCloseTo(1, 3);
    let last = 1;
    for (let ly = 1e6; ly < 4.6e10; ly *= 1.3) {
      const share = lightYearsAgo(ly) / ly;
      expect(share).toBeLessThanOrEqual(last);
      last = share;
    }
    expect(lightYearsAgo(HORIZON_MPC * MPC_LY) / 1e9).toBeCloseTo(AGE_GYR, 3);
    // Nothing is seen from before the beginning, however far the ruler is pulled out.
    expect(lightYearsAgo(1e12) / 1e9).toBeCloseTo(AGE_GYR, 6);
  });

  it('takes the Sun’s own motion off a galaxy’s speed', () => {
    // The catalogue lists Andromeda at −296 km/s from the Sun and −29 from the Local Group.
    expect(Math.abs(localGroupVelocity(-296, 121.17, -21.57) + 29)).toBeLessThan(8);
  });
});
