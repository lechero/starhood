/**
 * Stars as points among other stars: where they are relative to Sol, how
 * bright they are, and rough physical properties from catalogue photometry.
 * Pure functions, shared by the ingest and the viewer.
 */
import { DEG, SUN_RADIUS_KM } from './constants';
import { raDecToEcliptic } from './frames';
import type { Vec3 } from './kepler';

/** Effective temperature of the Sun, K. */
export const SUN_TEMP_K = 5772;
/** Absolute bolometric magnitude of the Sun (IAU 2015). */
const SUN_MBOL = 4.74;

/**
 * Position relative to Sol in parsecs, in the J2000 ecliptic frame: the same
 * frame Sol's planets are drawn in, so every system shares one orientation.
 */
export function starPositionPc(raDeg: number, decDeg: number, distancePc: number): Vec3 {
  return raDecToEcliptic(raDeg, decDeg, distancePc);
}

/** Angle between two sky positions, degrees. */
export function angularSeparationDeg(ra1: number, dec1: number, ra2: number, dec2: number): number {
  const a = raDecToEcliptic(ra1, dec1);
  const b = raDecToEcliptic(ra2, dec2);
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
  return Math.atan2(cross, dot) / DEG;
}

function interpolate(table: readonly (readonly [number, number])[], x: number): number {
  if (x <= table[0][0]) return table[0][1];
  for (let k = 1; k < table.length; k++) {
    if (x <= table[k][0]) {
      const [x0, y0] = table[k - 1];
      const [x1, y1] = table[k];
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return table[table.length - 1][1];
}

// Gaia G−RP colour to effective temperature for dwarfs. A coarse reading of
// the standard colour–temperature sequence; good to a few percent, which is
// plenty for choosing a colour and drawing a disc.
const TEMP_BY_G_RP = [
  [-0.15, 20000],
  [-0.05, 12000],
  [0.0, 9900],
  [0.1, 8600],
  [0.2, 7700],
  [0.3, 6950],
  [0.4, 6300],
  [0.49, 5772],
  [0.56, 5300],
  [0.65, 4900],
  [0.75, 4450],
  [0.87, 4050],
  [0.95, 3850],
  [1.05, 3650],
  [1.15, 3480],
  [1.25, 3300],
  [1.35, 3150],
  [1.45, 2950],
  [1.55, 2750],
  [1.65, 2500],
  [1.8, 2200],
  [2.0, 1800],
] as const;

/** Effective temperature (K) from a Gaia G−RP colour. An estimate, not a measurement. */
export function tempFromGRp(gRp: number): number {
  return Math.round(interpolate(TEMP_BY_G_RP, gRp) / 10) * 10;
}

// Bolometric correction for the Gaia G band: M_bol = M_G + BC_G(T).
const BC_G_BY_TEMP = [
  [2300, -3.4],
  [2700, -2.5],
  [3000, -1.75],
  [3300, -1.06],
  [3600, -0.75],
  [4000, -0.5],
  [4500, -0.27],
  [5000, -0.12],
  [5772, 0.06],
  [6500, 0.08],
  [8000, 0.02],
  [10000, -0.25],
  [15000, -1.0],
  [25000, -2.3],
] as const;

const bcG = (tempK: number) => interpolate(BC_G_BY_TEMP, tempK);

/** Absolute magnitude from an apparent magnitude and a parallax in milliarcseconds. */
export function absMagFromParallax(mag: number, parallaxMas: number): number {
  return mag + 5 + 5 * Math.log10(parallaxMas / 1000);
}

/** Radius (km) of a star with absolute G magnitude `absMagG` and temperature `tempK`. An estimate. */
export function radiusFromMagTemp(absMagG: number, tempK: number): number {
  const luminosity = Math.pow(10, -0.4 * (absMagG + bcG(tempK) - SUN_MBOL));
  return Math.sqrt(luminosity) * Math.pow(SUN_TEMP_K / tempK, 2) * SUN_RADIUS_KM;
}

/** Absolute G magnitude of a star from its radius and temperature: the inverse of the above. */
export function absMagFromRadiusTemp(radiusKm: number, tempK: number): number {
  const luminosity = Math.pow(radiusKm / SUN_RADIUS_KM, 2) * Math.pow(tempK / SUN_TEMP_K, 4);
  return SUN_MBOL - 2.5 * Math.log10(luminosity) - bcG(tempK);
}

// Absolute G magnitude along the main sequence, by effective temperature.
const MAIN_SEQUENCE_ABS_MAG = [
  [2300, 17],
  [2700, 15.2],
  [3000, 13.4],
  [3300, 11.6],
  [3600, 9.8],
  [4000, 8.3],
  [4500, 6.9],
  [5000, 5.9],
  [5772, 4.67],
  [6500, 3.4],
  [7500, 2.4],
  [9000, 1.5],
  [12000, 0.2],
  [20000, -1.6],
] as const;

/**
 * Absolute magnitude of a main-sequence star of a given temperature: what to
 * assume for a star whose size was never measured. Giants are far brighter
 * than this, so it is only a floor for how prominently to draw one.
 */
export function absMagFromTemp(tempK: number): number {
  return interpolate(MAIN_SEQUENCE_ABS_MAG, tempK);
}

/** How bright a star of absolute magnitude `absMag` looks from `distancePc` away. */
export function apparentMag(absMag: number, distancePc: number): number {
  return absMag + 5 * Math.log10(Math.max(distancePc, 1e-6) / 10);
}

/** A URL-safe id from a name: "Barnard's star" → "barnard-s-star", "Xi Boötis" → "xi-bootis". */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // accents, split off their letters by the line above
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface SkyPoint {
  id: string;
  raDeg: number;
  decDeg: number;
  distancePc: number;
}

// Two catalogue entries are the same star system when they are this close on
// the sky and in distance. Five arcminutes absorbs the proper motion of the
// fastest nearby stars between catalogue epochs, and wide binary companions.
const SAME_SYSTEM_ARCMIN = 5;
const SAME_SYSTEM_DISTANCE = 0.12;

/** Whether two sky positions are close enough to be one system (or one wide pair drawn as one point). */
export function sameSightline(ra1: number, dec1: number, ra2: number, dec2: number): boolean {
  return angularSeparationDeg(ra1, dec1, ra2, dec2) * 60 <= SAME_SYSTEM_ARCMIN;
}

/**
 * Which of `candidates` coincide with one of `anchors`: the same system,
 * catalogued twice. Maps each such candidate's id to the anchor's id.
 */
export function shadowed(candidates: readonly SkyPoint[], anchors: readonly SkyPoint[]): Map<string, string> {
  const minDot = Math.cos((SAME_SYSTEM_ARCMIN / 60) * DEG);
  const units = anchors.map((a) => raDecToEcliptic(a.raDeg, a.decDeg));
  const out = new Map<string, string>();
  for (const c of candidates) {
    const u = raDecToEcliptic(c.raDeg, c.decDeg);
    for (let k = 0; k < anchors.length; k++) {
      const a = units[k];
      if (anchors[k].id === c.id || u[0] * a[0] + u[1] * a[1] + u[2] * a[2] < minDot) continue;
      const far = Math.max(c.distancePc, anchors[k].distancePc);
      if (Math.abs(c.distancePc - anchors[k].distancePc) <= SAME_SYSTEM_DISTANCE * far) {
        out.set(c.id, anchors[k].id);
        break;
      }
    }
  }
  return out;
}
