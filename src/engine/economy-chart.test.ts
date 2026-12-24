import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { CONTROL, noHolding, type Holdings } from '../lib/flight/ship-holdings';
import { facilitiesFor, facilityKey } from '../lib/flight/ship-stations';
import { economyInks, holdingTag, lane } from './economy-chart';

const yard = facilityKey(facilitiesFor('earth')[0]);
const basis: [Vec3, Vec3] = [
  [7000, 0, 0],
  [0, 7000, 0],
];
const radius = (p: Vec3) => Math.hypot(p[0], p[1], p[2]);
const holding = (share: number): Holdings => ({ [yard]: { ...noHolding, share } });

describe('holdingTag', () => {
  it('writes nothing beside a station she holds no part of', () => {
    expect(holdingTag({}, yard)).toBeUndefined();
  });

  it('names a minority share in the held ink', () => {
    const tag = holdingTag(holding(10), yard)!;
    expect(tag.text.startsWith('10%')).toBe(true);
    expect(tag.control).toBe(false);
    expect(tag.color).toBe(economyInks.held);
  });

  it('marks control and what the station pays her a shift', () => {
    const tag = holdingTag(holding(CONTROL), yard)!;
    expect(tag.control).toBe(true);
    expect(tag.color).toBe(economyInks.control);
    expect(tag.text).toMatch(new RegExp('^' + CONTROL + '% · \\+[\\d,]+$'));
  });
});

describe('lane', () => {
  it('starts and ends at the two berths', () => {
    const from: Vec3 = [7000, 0, 0];
    const to: Vec3 = [0, 7000, 0];
    const way = lane(from, to, basis);
    way.at(0).forEach((n, i) => expect(n).toBeCloseTo(from[i], 6));
    way.at(1).forEach((n, i) => expect(n).toBeCloseTo(to[i], 6));
    expect(way.points).toHaveLength(37);
  });

  it('goes round the world, never through it', () => {
    // Opposite berths: a straight line would pass through the centre.
    const way = lane([7000, 0, 0], [-7000, 1, 0], basis);
    for (const point of way.points) expect(radius(point)).toBeGreaterThan(6999);
  });

  it('takes the shorter turn', () => {
    // From 350 degrees to 10 degrees is 20 degrees, not 340.
    const at = (deg: number): Vec3 => [
      7000 * Math.cos((deg * Math.PI) / 180),
      7000 * Math.sin((deg * Math.PI) / 180),
      0,
    ];
    const mid = lane(at(350), at(10), basis).at(0.5);
    expect(mid[0]).toBeCloseTo(7000, 3);
    expect(mid[1]).toBeCloseTo(0, 3);
  });

  it('eases from one height to the other', () => {
    const way = lane([7000, 0, 0], [0, 14000, 0], basis);
    expect(radius(way.at(0.5))).toBeCloseTo(10500, 3);
  });
});
