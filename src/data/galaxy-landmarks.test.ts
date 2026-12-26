import { describe, expect, it } from 'vitest';

import { PC_LY } from '../lib/astro/constants';
import { galacticLonLat, toDisc } from '../lib/astro/galaxy';
import { MILKY_WAY } from './galaxy-arms';
import {
  KIND_COLOR,
  KIND_LABEL,
  LANDMARKS,
  type LandmarkTier,
  RADCLIFFE_WAVE,
  TIER_LABEL,
  TIER_WINDOW,
  landmarkById,
  sourceName,
} from './galaxy-landmarks';

const disc = (id: string) => {
  const place = landmarkById(id)!;
  return toDisc(MILKY_WAY, galacticLonLat(place.l, place.b, place.pc));
};

describe('landmarks of the Galaxy', () => {
  it('gives each one an id of its own and a place on the sky', () => {
    expect(new Set(LANDMARKS.map((landmark) => landmark.id)).size).toBe(LANDMARKS.length);
    for (const landmark of LANDMARKS) {
      expect(landmark.name.length, landmark.id).toBeGreaterThan(1);
      expect(landmark.l, landmark.id).toBeGreaterThanOrEqual(0);
      expect(landmark.l, landmark.id).toBeLessThan(360);
      expect(Math.abs(landmark.b), landmark.id).toBeLessThanOrEqual(90);
      expect(landmark.pc, landmark.id).toBeGreaterThan(0);
      expect(landmark.note.length, landmark.id).toBeGreaterThan(10);
      expect(KIND_LABEL[landmark.kind], landmark.id).toBeTruthy();
      expect(KIND_COLOR[landmark.kind], landmark.id).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('says where every distance comes from', () => {
    for (const landmark of LANDMARKS) expect(sourceName(landmark).length, landmark.id).toBeGreaterThan(4);
    // The short names used in the table are spelled out for the reader.
    expect(sourceName(landmarkById('pleiades')!)).not.toBe(landmarkById('pleiades')!.source);
  });

  it('fills every range of the zoom, each farther out than the last', () => {
    const tiers = Object.keys(TIER_WINDOW) as LandmarkTier[];
    for (const tier of tiers) {
      expect(
        LANDMARKS.some((landmark) => landmark.tier === tier),
        tier,
      ).toBe(true);
      expect(TIER_LABEL[tier], tier).toBeTruthy();
      expect(TIER_WINDOW[tier][0], tier).toBeLessThan(TIER_WINDOW[tier][1]);
    }
    for (let k = 1; k < tiers.length; k++) {
      expect(TIER_WINDOW[tiers[k]][0], tiers[k]).toBeGreaterThanOrEqual(TIER_WINDOW[tiers[k - 1]][0]);
    }
  });

  it('keeps what is near the Sun in views of the Sun’s surroundings', () => {
    for (const landmark of LANDMARKS) {
      if (landmark.tier === 'near') expect(landmark.pc * PC_LY, landmark.id).toBeLessThan(3500);
      if (landmark.tier === 'satellite') expect(landmark.pc * PC_LY, landmark.id).toBeGreaterThan(50_000);
    }
  });

  it('puts the black hole at the centre of the disc', () => {
    const hole = disc('sagittarius-a');
    expect(hole.r).toBeLessThan(0.001);
    expect(Math.abs(hole.z)).toBeLessThan(1);
  });

  it('puts well-known places on the right side of the Sun', () => {
    // Orion lies outward of the Sun, behind it in the disc's rotation; Carina inward and behind; Cygnus ahead.
    expect(disc('orion-nebula').r).toBeGreaterThan(MILKY_WAY.r0Kpc);
    expect(disc('orion-nebula').beta).toBeLessThan(0);
    expect(disc('carina').r).toBeLessThan(MILKY_WAY.r0Kpc);
    expect(disc('carina').beta).toBeLessThan(0);
    expect(disc('cygnus-x').beta).toBeGreaterThan(0);
    // Globular clusters and satellites stand well off the plane.
    expect(Math.abs(disc('47-tucanae').z)).toBeGreaterThan(2000);
    expect(disc('lmc').z).toBeLessThan(-20_000);
  });

  it('draws the Radcliffe Wave about 2.7 kpc long, passing the Sun at a few hundred parsecs', () => {
    const spine = RADCLIFFE_WAVE.map(([l, b, pc]) => galacticLonLat(l, b, pc));
    let length = 0;
    for (let k = 1; k < spine.length; k++) {
      length += Math.hypot(spine[k][0] - spine[k - 1][0], spine[k][1] - spine[k - 1][1], spine[k][2] - spine[k - 1][2]);
    }
    expect(length).toBeGreaterThan(2200);
    expect(length).toBeLessThan(3600);
    expect(Math.min(...spine.map((p) => Math.hypot(p[0], p[1], p[2])))).toBeLessThan(500);
  });
});
