import { describe, expect, it } from 'vitest';

import { PC_LY, SUN_RADIUS_KM } from './constants';
import {
  absMagFromParallax,
  absMagFromRadiusTemp,
  absMagFromTemp,
  angularSeparationDeg,
  apparentMag,
  radiusFromMagTemp,
  sameSightline,
  shadowed,
  slugify,
  starPositionPc,
  tempFromGRp,
} from './stars';

const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('star positions', () => {
  it('puts the vernal equinox on +x and the ecliptic pole on +z', () => {
    const equinox = starPositionPc(0, 0, 2);
    expect(equinox[0]).toBeCloseTo(2, 9);
    expect(Math.hypot(equinox[1], equinox[2])).toBeLessThan(1e-9);

    // North ecliptic pole: RA 18h, Dec 90° minus the obliquity.
    const pole = starPositionPc(270, 90 - 23.4392911, 3);
    expect(pole[2]).toBeCloseTo(3, 6);
    expect(Math.hypot(pole[0], pole[1])).toBeLessThan(1e-6);
  });

  it('keeps distance from Sol', () => {
    const p = starPositionPc(101.287, -16.716, 2.637);
    expect(Math.hypot(p[0], p[1], p[2])).toBeCloseTo(2.637, 9);
  });

  it('reproduces known distances between neighbours', () => {
    const sirius = starPositionPc(101.287, -16.716, 2.637);
    const procyon = starPositionPc(114.825, 5.225, 3.51);
    // Sirius and Procyon are about 5.2 light years apart.
    expect(distance(sirius, procyon) * PC_LY).toBeGreaterThan(5.1);
    expect(distance(sirius, procyon) * PC_LY).toBeLessThan(5.35);

    // Proxima is about 13,000 AU, a fifth of a light year, from Alpha Centauri AB.
    const alphaCen = starPositionPc(219.902, -60.834, 1.3325);
    const proxima = starPositionPc(217.429, -62.68, 1.3012);
    expect(distance(alphaCen, proxima) * PC_LY).toBeGreaterThan(0.15);
    expect(distance(alphaCen, proxima) * PC_LY).toBeLessThan(0.26);
  });

  it('measures angles on the sky', () => {
    expect(angularSeparationDeg(10, 0, 40, 0)).toBeCloseTo(30, 9);
    expect(angularSeparationDeg(0, 89, 180, 89)).toBeCloseTo(2, 9);
    expect(angularSeparationDeg(123, -45, 123, -45)).toBeCloseTo(0, 9);
  });
});

describe('star brightness and size', () => {
  it('converts between apparent and absolute magnitude', () => {
    expect(apparentMag(4.83, 10)).toBeCloseTo(4.83, 9);
    expect(apparentMag(4.83, 100)).toBeCloseTo(9.83, 9);
    // Sirius: V = -1.46 at a parallax of 379.21 mas.
    expect(absMagFromParallax(-1.46, 379.21)).toBeCloseTo(1.43, 1);
  });

  it('reads a temperature from colour, hotter for bluer', () => {
    expect(tempFromGRp(0.49)).toBeCloseTo(5770, -1);
    expect(tempFromGRp(1.2)).toBeLessThan(3600);
    expect(tempFromGRp(0)).toBeGreaterThan(9000);
    let last = Infinity;
    for (let colour = -0.2; colour <= 2.1; colour += 0.05) {
      const t = tempFromGRp(colour);
      expect(t).toBeLessThanOrEqual(last);
      last = t;
    }
  });

  it('gives the Sun its own radius', () => {
    const radius = radiusFromMagTemp(4.67, 5772);
    expect(radius / SUN_RADIUS_KM).toBeGreaterThan(0.95);
    expect(radius / SUN_RADIUS_KM).toBeLessThan(1.05);
  });

  it('goes from magnitude to radius and back', () => {
    for (const [mag, temp] of [
      [1.8, 9800],
      [4.67, 5772],
      [12.3, 3200],
      [15.5, 2700],
    ]) {
      expect(absMagFromRadiusTemp(radiusFromMagTemp(mag, temp), temp)).toBeCloseTo(mag, 6);
    }
  });

  it('assumes a dwarf where only a temperature is known', () => {
    expect(absMagFromTemp(5772)).toBeCloseTo(4.67, 2);
    expect(absMagFromTemp(3000)).toBeGreaterThan(12);
    expect(absMagFromTemp(9000)).toBeLessThan(2);
  });
});

describe('matching one star across two catalogues', () => {
  const host = { id: 'eps-eri', raDeg: 53.2327, decDeg: -9.4583, distancePc: 3.212 };

  it('finds the same star under another name', () => {
    // A couple of arcminutes off, as proper motion between catalogue epochs leaves it.
    const same = { id: 'epsilon-eridani', raDeg: 53.2285, decDeg: -9.4581, distancePc: 3.203 };
    expect(shadowed([same], [host])).toEqual(new Map([['epsilon-eridani', 'eps-eri']]));
  });

  it('leaves a star in the same direction but farther away alone', () => {
    const behind = { id: 'background', raDeg: 53.2327, decDeg: -9.4583, distancePc: 4.4 };
    expect(shadowed([behind], [host]).size).toBe(0);
  });

  it('leaves a neighbour at the same distance alone', () => {
    const beside = { id: 'beside', raDeg: 53.6, decDeg: -9.4583, distancePc: 3.212 };
    expect(shadowed([beside], [host]).size).toBe(0);
  });

  it('never matches a system with itself', () => {
    expect(shadowed([host], [host]).size).toBe(0);
  });

  it('treats a close pair as one point and a wide one as two', () => {
    // Sirius A and B are arcseconds apart; Proxima is two degrees from Alpha Centauri.
    expect(sameSightline(101.2872, -16.7161, 101.2885, -16.7175)).toBe(true);
    expect(sameSightline(219.902, -60.834, 217.429, -62.68)).toBe(false);
  });
});

describe('slugs', () => {
  it('makes URL-safe ids from names', () => {
    expect(slugify("Barnard's Star")).toBe('barnard-s-star');
    expect(slugify('GJ 876')).toBe('gj-876');
    expect(slugify('Xi Boötis')).toBe('xi-bootis');
    expect(slugify('WISE 0855−0714')).toBe('wise-0855-0714');
  });
});
