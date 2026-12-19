import { describe, expect, it } from 'vitest';

import { sol } from '../data/sol';
import { SUN_MASS_KG, SUN_RADIUS_KM } from '../lib/astro/constants';
import { mapMass } from './stellar-mass';

describe('Stellar masses for the map', () => {
  const primary = { ...sol.bodies[0], massKg: 0.125 * SUN_MASS_KG };
  const entry = { primary, starCount: 1, source: 'nasa-exoplanet-archive', absMag: 13 };
  const dwarf = { ...primary, massKg: undefined, tempK: 2960, radiusKm: 82144 };
  const nearby = { ...entry, primary: dwarf, source: 'cns5', absMag: 14.13 };

  it('uses single-star catalogue masses and rejects placeholders and unresolved multiples', () => {
    expect(mapMass(entry)).toEqual({ solar: 0.125, derived: false });
    expect(mapMass({ ...entry, starCount: 2 })).toBeNull();
    expect(mapMass({ ...entry, primary: { ...primary, estimated: ['mass'] } })).toBeNull();
    expect(mapMass({ ...entry, primary: null })).toBeNull();
  });

  it('flags photometric estimates and skips missing or inconsistent photometry', () => {
    expect(mapMass(nearby)).toEqual({ solar: 0.11, derived: true });
    expect(mapMass({ ...nearby, absMag: null })).toBeNull();
    expect(mapMass({ ...nearby, absMag: 17 })).toBeNull();
    expect(mapMass({ ...nearby, primary: { ...dwarf, tempK: 9500 } })).toBeNull();
    expect(mapMass({ ...nearby, primary: { ...dwarf, radiusKm: 0.1 * SUN_RADIUS_KM } })).toBeNull();
  });
});
