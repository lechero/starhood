import { SUN_MASS_KG, SUN_RADIUS_KM } from '../lib/astro/constants';
import type { Body, StarMass } from '../lib/astro/types';

// Coarse samples of the dwarf sequence (absolute Gaia G, kelvin, solar masses).
// Pecaut & Mamajek, https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt
const DWARFS = [
  [2.51, 7220, 1.61], [3.26, 6550, 1.33], [4.635, 5770, 1], [5.553, 5270, 0.88],
  [6.83, 4440, 0.7], [8.16, 3850, 0.57], [9.29, 3560, 0.44], [10.05, 3430, 0.37],
  [11.21, 3210, 0.23], [12.45, 3060, 0.162], [14.26, 2810, 0.102], [15.2, 2570, 0.085],
  [16.2, 2380, 0.079],
] as const;

/** For the map only. Never feed an inferred mass back into an orbit. */
export function mapMass(row: {
  starCount: number;
  primary: Body | null;
  source: string;
  absMag: number | null;
}): StarMass | null {
  const { primary, absMag } = row;
  if (row.starCount !== 1 || primary?.kind !== 'star') return null;
  const kg = primary.massKg;
  if (kg && kg > 0 && Number.isFinite(kg) && !primary.estimated?.includes('mass')) {
    return { solar: Number((kg / SUN_MASS_KG).toPrecision(4)), derived: false };
  }
  // CNS5 preserves G via radius and temperature. Skip its placeholder radius,
  // missing photometry and stars far off the sequence (e.g. white dwarfs).
  if (row.source !== 'cns5' || !primary.tempK || primary.radiusKm === 0.1 * SUN_RADIUS_KM ||
      absMag == null || !Number.isFinite(absMag) || absMag < DWARFS[0][0]) return null;
  for (let i = 1; i < DWARFS.length; i++) {
    const [g, temp, mass] = DWARFS[i];
    if (absMag > g) continue;
    const [g0, temp0, mass0] = DWARFS[i - 1];
    const t = (absMag - g0) / (g - g0);
    if (Math.abs(primary.tempK / (temp0 + t * (temp - temp0)) - 1) > 0.15) return null;
    return { solar: Number((mass0 + t * (mass - mass0)).toPrecision(2)), derived: true };
  }
  return null;
}
