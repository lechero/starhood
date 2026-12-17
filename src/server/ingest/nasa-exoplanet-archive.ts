import * as v from 'valibot';

import { starColor } from '../../lib/astro/color';
import {
  EARTH_MASS_KG,
  EARTH_RADIUS_KM,
  J2000,
  SUN_MASS_KG,
  SUN_RADIUS_KM,
} from '../../lib/astro/constants';
import type { Body, StarSystem } from '../../lib/astro/types';
import type { SourceAdapter } from './source';

/**
 * NASA Exoplanet Archive, Planetary Systems Composite Parameters table
 * (`pscomppars`): one row per confirmed planet with the archive's preferred
 * value for each parameter. Queried over TAP; no key required.
 * https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html
 */
const HOST = 'exoplanetarchive.ipac.caltech.edu';

const COLUMNS = [
  'pl_name',
  'hostname',
  'pl_letter',
  'sy_snum',
  'cb_flag',
  'discoverymethod',
  'disc_year',
  'disc_facility',
  'pl_orbper',
  'pl_orbsmax',
  'pl_orbeccen',
  'pl_orblper',
  'pl_rade',
  'pl_bmasse',
  'pl_eqt',
  'st_spectype',
  'st_teff',
  'st_rad',
  'st_mass',
  'ra',
  'dec',
  'sy_dist',
] as const;

const num = v.nullish(v.number());
const str = v.nullish(v.string());

/** The archive is trusted, but every row is still checked before it reaches the database. */
const Row = v.object({
  pl_name: v.string(),
  hostname: v.string(),
  pl_letter: str,
  sy_snum: num,
  cb_flag: num,
  discoverymethod: str,
  disc_year: num,
  disc_facility: str,
  pl_orbper: num,
  pl_orbsmax: num,
  pl_orbeccen: num,
  pl_orblper: num,
  pl_rade: num,
  pl_bmasse: num,
  pl_eqt: num,
  st_spectype: str,
  st_teff: num,
  st_rad: num,
  st_mass: num,
  ra: num,
  dec: num,
  sy_dist: num,
});
type Row = v.InferOutput<typeof Row>;

const slug = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** A repeatable angle in degrees from a name, for orbital phases nobody has measured. */
function angleFor(text: string): number {
  let h = 2166136261;
  for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 16777619);
  return ((h >>> 0) / 4294967296) * 360;
}

const positive = (x: number | null | undefined): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0;

/** Rough mass–radius relation in Earth units, for planets with a mass but no measured radius. */
function radiusFromMass(mEarth: number): number {
  if (mEarth < 2) return Math.pow(mEarth, 0.28);
  if (mEarth < 130) return 0.8 * Math.pow(mEarth, 0.59);
  return 12;
}

/** How a planet is drawn. Colours are illustrative: nobody has seen these surfaces. */
function appearance(radiusEarth: number, tempK: number | null | undefined): Pick<Body, 'look' | 'color' | 'color2'> {
  const t = tempK ?? 300;
  if (radiusEarth < 1.7) {
    if (t > 1000) return { look: 'rocky', color: '#8f5340', color2: '#3b2521' };
    if (t < 180) return { look: 'icy', color: '#c5ced6', color2: '#8f9aa6' };
    return { look: 'rocky', color: '#a39281', color2: '#6f6257' };
  }
  if (radiusEarth < 4.5) {
    return t > 800
      ? { look: 'cloudy', color: '#b8a5c7', color2: '#86729a' }
      : { look: 'cloudy', color: '#86b6cb', color2: '#5b8ba3' };
  }
  if (t > 1400) return { look: 'banded', color: '#4a5d92', color2: '#232f55' };
  if (t > 500) return { look: 'banded', color: '#bd906a', color2: '#7f5b42' };
  return { look: 'banded', color: '#d6bb94', color2: '#9a6b4b' };
}

function buildSystem(hostname: string, rows: Row[]): StarSystem | null {
  const first = rows[0];
  const estimatedStar: string[] = [];

  let starMass = first.st_mass;
  if (!positive(starMass)) {
    starMass = 1;
    estimatedStar.push('mass');
  }
  let starRadius = first.st_rad;
  if (!positive(starRadius)) {
    // Main-sequence scaling; good enough to draw a disc.
    starRadius = Math.pow(starMass, 0.8);
    estimatedStar.push('radius');
  }

  const star: Body = {
    id: 'star',
    name: hostname,
    kind: 'star',
    parentId: null,
    radiusKm: starRadius * SUN_RADIUS_KM,
    massKg: starMass * SUN_MASS_KG,
    look: 'star',
    color: starColor(first.st_teff),
    tempK: first.st_teff ?? undefined,
    spectralType: first.st_spectype ?? undefined,
    estimated: estimatedStar.length ? estimatedStar : undefined,
  };

  const planets: Body[] = [];
  const used = new Set<string>(['star']);
  for (const row of rows) {
    const estimated: string[] = [];

    // Kepler's third law fills in whichever of orbit size and period is missing.
    let a = row.pl_orbsmax;
    let period = row.pl_orbper;
    if (!positive(a) && !positive(period)) continue; // nothing to draw an orbit from
    if (!positive(a)) {
      a = Math.cbrt(starMass * Math.pow(period! / 365.25, 2));
      estimated.push('orbit radius');
    }
    if (!positive(period)) {
      period = 365.25 * Math.sqrt(Math.pow(a, 3) / starMass);
      estimated.push('period');
    }

    let radiusEarth = row.pl_rade;
    if (!positive(radiusEarth)) {
      radiusEarth = positive(row.pl_bmasse) ? radiusFromMass(row.pl_bmasse) : 2;
      estimated.push('radius');
    }

    let e = row.pl_orbeccen;
    if (typeof e !== 'number' || !(e >= 0 && e < 1)) {
      e = 0;
      estimated.push('eccentricity');
    }
    // Catalogue inclinations are relative to our line of sight, not to the
    // system's own plane, so planets are drawn coplanar.
    estimated.push('orbital plane');

    let id = slug(row.pl_letter || row.pl_name.replace(hostname, '')) || slug(row.pl_name);
    while (used.has(id)) id += '-2';
    used.add(id);

    planets.push({
      id,
      name: row.pl_name,
      kind: 'planet',
      parentId: 'star',
      radiusKm: radiusEarth * EARTH_RADIUS_KM,
      massKg: positive(row.pl_bmasse) ? row.pl_bmasse * EARTH_MASS_KG : undefined,
      orbit: {
        epochJd: J2000,
        a,
        e: Math.min(e, 0.97),
        i: 0,
        node: 0,
        peri: typeof row.pl_orblper === 'number' ? row.pl_orblper : angleFor(`${row.pl_name}:peri`),
        m0: angleFor(row.pl_name),
        n: 360 / period,
        plane: 'system',
        quality: 'phase-illustrative',
      },
      ...appearance(radiusEarth, row.pl_eqt),
      tempK: row.pl_eqt ?? undefined,
      estimated,
      discovery: {
        year: row.disc_year ?? undefined,
        method: row.discoverymethod ?? undefined,
        facility: row.disc_facility ?? undefined,
      },
    });
  }
  if (planets.length === 0) return null;
  planets.sort((x, y) => x.orbit!.a - y.orbit!.a);

  const stars = first.sy_snum ?? 1;
  const notes: string[] = [];
  if (stars > 1) notes.push(`${stars} stars in this system; only the planet-hosting star is drawn.`);
  if (rows.some((r) => r.cb_flag === 1)) notes.push('Includes a circumbinary planet, drawn here around a single star.');

  return {
    id: slug(hostname),
    name: hostname,
    bodies: [star, ...planets],
    regions: [],
    raDeg: first.ra ?? undefined,
    decDeg: first.dec ?? undefined,
    distancePc: first.sy_dist ?? undefined,
    starCount: stars,
    source: {
      id: 'nasa-exoplanet-archive',
      name: 'NASA Exoplanet Archive',
      url: `https://${HOST}/overview/${encodeURIComponent(hostname)}`,
    },
    note: notes.join(' ') || undefined,
  };
}

export const nasaExoplanetArchive: SourceAdapter = {
  id: 'nasa-exoplanet-archive',
  name: 'NASA Exoplanet Archive',
  host: HOST,
  homepage: `https://${HOST}/`,
  // The composite table changes about weekly.
  refreshHours: 24 * 7,

  async load(fetchJson) {
    const query = `select ${COLUMNS.join(',')} from pscomppars where pl_controv_flag=0`;
    const url = `https://${HOST}/TAP/sync?query=${encodeURIComponent(query)}&format=json`;
    const raw = await fetchJson(url);
    if (!Array.isArray(raw)) throw new Error('Unexpected response: not a list of rows');

    const byHost = new Map<string, Row[]>();
    let rejected = 0;
    for (const item of raw) {
      const parsed = v.safeParse(Row, item);
      if (!parsed.success) {
        rejected++;
        continue;
      }
      const list = byHost.get(parsed.output.hostname);
      if (list) list.push(parsed.output);
      else byHost.set(parsed.output.hostname, [parsed.output]);
    }
    // A few bad rows are tolerable; a schema change upstream is not.
    if (rejected > raw.length * 0.05) throw new Error(`${rejected} of ${raw.length} rows failed validation`);

    const systems: StarSystem[] = [];
    const seen = new Set<string>(['sol']);
    for (const [hostname, rows] of byHost) {
      const system = buildSystem(hostname, rows);
      if (!system || !system.id || seen.has(system.id)) continue;
      seen.add(system.id);
      systems.push(system);
    }
    return { rows: raw.length, systems };
  },
};
