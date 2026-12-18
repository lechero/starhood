import * as v from 'valibot';

import { starColor } from '../../lib/astro/color';
import { PC_LY, SUN_RADIUS_KM } from '../../lib/astro/constants';
import { absMagFromParallax, radiusFromMagTemp, sameSightline, slugify, tempFromGRp } from '../../lib/astro/stars';
import type { Body, StarSystem } from '../../lib/astro/types';
import type { SourceAdapter } from './source';

/**
 * The Fifth Catalogue of Nearby Stars (CNS5; Golovin et al. 2023): every
 * known star and brown dwarf within 25 parsecs, built on ESA's Gaia EDR3
 * and Hipparcos astrometry. Served over TAP by the GAVO data centre at the
 * Astronomisches Rechen-Institut in Heidelberg, which compiles it.
 *
 * It fills in the neighbourhood: the exoplanet archive only lists stars
 * with known planets, and most of the Sun's neighbours have none.
 */
const HOST = 'dc.g-vo.org';

const COLUMNS = [
  'gj_id',
  'component_id',
  'n_components',
  'primary_flag',
  'gj_system_primary',
  'ra',
  'dec',
  'parallax',
  'g_mag_resulting',
  'g_rp_resulting',
] as const;

const num = v.nullish(v.number());
const str = v.nullish(v.string());
const Row = v.object({
  gj_id: v.string(),
  component_id: str,
  n_components: num,
  primary_flag: num,
  gj_system_primary: str,
  ra: v.number(),
  dec: v.number(),
  parallax: v.number(),
  g_mag_resulting: num,
  g_rp_resulting: num,
});
type Row = v.InferOutput<typeof Row>;

/**
 * Names people know a few famous neighbours by, keyed by Gliese–Jahreiß
 * number, each with the distance (light years) it is expected at. A name is
 * used only when the catalogue's own distance agrees, so a wrong key here
 * cannot rename a different star.
 */
const COMMON_NAMES: Record<string, [name: string, lightYears: number]> = {
  '559': ['Alpha Centauri', 4.37],
  '699': ["Barnard's Star", 5.96],
  '11551': ['Luhman 16', 6.5],
  '11286': ['WISE 0855−0714', 7.4],
  '406': ['Wolf 359', 7.86],
  '411': ['Lalande 21185', 8.31],
  '244': ['Sirius', 8.6],
  '65': ['Luyten 726-8', 8.73],
  '729': ['Ross 154', 9.7],
  '905': ['Ross 248', 10.3],
  '144': ['Epsilon Eridani', 10.5],
  '887': ['Lacaille 9352', 10.72],
  '447': ['Ross 128', 11.0],
  '866': ['EZ Aquarii', 11.1],
  '820': ['61 Cygni', 11.4],
  '280': ['Procyon', 11.46],
  '725': ['Struve 2398', 11.5],
  '15': ['Groombridge 34', 11.6],
  '1111': ['DX Cancri', 11.7],
  '845': ['Epsilon Indi', 11.9],
  '71': ['Tau Ceti', 11.9],
  '54.1': ['YZ Ceti', 12.1],
  '273': ["Luyten's Star", 12.35],
  '191': ["Kapteyn's Star", 12.83],
  '825': ['Lacaille 8760', 12.95],
  '860': ['Kruger 60', 13.1],
  '234': ['Ross 614', 13.4],
  '628': ['Wolf 1061', 14.0],
  '35': ["Van Maanen's Star", 14.07],
  '473': ['Wolf 424', 14.3],
  '83.1': ['TZ Arietis', 14.6],
  '380': ['Groombridge 1618', 15.9],
  '388': ['AD Leonis', 16.2],
  '166': ['40 Eridani', 16.3],
  '702': ['70 Ophiuchi', 16.6],
  '768': ['Altair', 16.73],
  '764': ['Sigma Draconis', 18.8],
  '34': ['Eta Cassiopeiae', 19.4],
  '663': ['36 Ophiuchi', 19.5],
  '139': ['82 Eridani', 19.7],
  '780': ['Delta Pavonis', 19.9],
  '566': ['Xi Boötis', 21.9],
  '19': ['Beta Hydri', 24.3],
  '53': ['Mu Cassiopeiae', 24.6],
  '721': ['Vega', 25.04],
  '881': ['Fomalhaut', 25.13],
  '695': ['Mu Herculis', 27.1],
  '475': ['Beta Canum Venaticorum', 27.6],
  '17': ['Zeta Tucanae', 28.0],
  '222': ['Chi¹ Orionis', 28.3],
  '502': ['Beta Comae Berenices', 29.9],
  '286': ['Pollux', 33.8],
  '541': ['Arcturus', 36.7],
  '194': ['Capella', 42.9],
  '278': ['Castor', 51],
};
const NAME_TOLERANCE = 0.04;

/** "144.0" and "144" are the same Gliese–Jahreiß number. */
const gj = (id: string | null | undefined) => (id ?? '').trim().replace(/\.0$/, '');

/** The star that stands for a group: its flagged primary, else its brightest member. */
const primaryOf = (rows: Row[]) =>
  rows.find((r) => r.primary_flag === 1) ??
  [...rows].sort((a, b) => (a.g_mag_resulting ?? 99) - (b.g_mag_resulting ?? 99))[0];

/** "AB" is two stars the catalogue could not separate. */
const starsIn = (row: Row) => Math.max(1, (row.component_id ?? '').replace(/[^A-Za-z]/g, '').length);

/**
 * Split a catalogue system into the points it makes on a map. Close pairs
 * stay together; a companion far out on the sky (Proxima, a fifth of a light
 * year from Alpha Centauri) is a neighbour in its own right.
 */
function clusters(rows: Row[]): Row[][] {
  const out: Row[][] = [];
  let rest = rows;
  while (rest.length > 0) {
    const primary = primaryOf(rest);
    const near = rest.filter((r) => r === primary || sameSightline(r.ra, r.dec, primary.ra, primary.dec));
    out.push(near);
    rest = rest.filter((r) => !near.includes(r));
  }
  return out;
}

function buildSystem(rows: Row[], whole: boolean): StarSystem | null {
  const primary = primaryOf(rows);
  if (!(primary.parallax > 0)) return null;

  const distancePc = 1000 / primary.parallax;
  const key = gj(primary.gj_id);
  const common = COMMON_NAMES[key];
  const lightYears = distancePc * PC_LY;
  const name =
    common && Math.abs(lightYears - common[1]) <= NAME_TOLERANCE * common[1] ? common[0] : `GJ ${key}`;

  const estimated: string[] = [];
  let tempK: number | undefined;
  if (typeof primary.g_rp_resulting === 'number') {
    tempK = tempFromGRp(primary.g_rp_resulting);
    estimated.push('temperature');
  }
  // Without photometry the object is almost always a brown dwarf or a faint companion: about Jupiter's size.
  let radiusKm = 0.1 * SUN_RADIUS_KM;
  if (tempK && typeof primary.g_mag_resulting === 'number') {
    const size = radiusFromMagTemp(absMagFromParallax(primary.g_mag_resulting, primary.parallax), tempK);
    if (Number.isFinite(size) && size > 0) radiusKm = size;
  }
  estimated.push('radius');

  const star: Body = {
    id: 'star',
    name,
    kind: 'star',
    parentId: null,
    radiusKm,
    look: 'star',
    color: starColor(tempK ?? 2400),
    tempK,
    estimated,
  };

  const counted = rows.reduce((sum, r) => sum + starsIn(r), 0);
  const stars = whole ? Math.max(counted, ...rows.map((r) => r.n_components ?? 1)) : counted;
  return {
    id: slugify(name),
    name,
    bodies: [star],
    regions: [],
    raDeg: primary.ra,
    decDeg: primary.dec,
    distancePc,
    starCount: stars,
    source: {
      id: 'cns5',
      name: 'Fifth Catalogue of Nearby Stars (CNS5)',
      url: `https://${HOST}/tableinfo/cns5.main`,
    },
    note:
      stars > 1
        ? `${stars} stars in this system; only the brightest is drawn. No planets are known here.`
        : 'No planets are known here.',
  };
}

export const cns5: SourceAdapter = {
  id: 'cns5',
  name: 'Catalogue of Nearby Stars (CNS5)',
  host: HOST,
  homepage: `https://${HOST}/tableinfo/cns5.main`,
  // A published catalogue; it changes only when a new edition comes out.
  refreshHours: 24 * 30,

  async load(fetchJson) {
    const query = `SELECT ${COLUMNS.join(', ')} FROM cns5.main WHERE parallax IS NOT NULL`;
    const url = `https://${HOST}/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=json&QUERY=${encodeURIComponent(query)}`;
    const raw = v.parse(
      v.object({ columns: v.array(v.object({ name: v.string() })), data: v.array(v.array(v.unknown())) }),
      await fetchJson(url),
    );
    const names = raw.columns.map((c) => c.name);

    // Members of one system share a Gliese–Jahreiß number, or point at their primary's.
    const bySystem = new Map<string, Row[]>();
    let rejected = 0;
    for (const values of raw.data) {
      const parsed = v.safeParse(Row, Object.fromEntries(names.map((name, k) => [name, values[k]])));
      if (!parsed.success) {
        rejected++;
        continue;
      }
      const key = gj(parsed.output.gj_system_primary) || gj(parsed.output.gj_id);
      const list = bySystem.get(key);
      if (list) list.push(parsed.output);
      else bySystem.set(key, [parsed.output]);
    }
    if (rejected > raw.data.length * 0.05) throw new Error(`${rejected} of ${raw.data.length} rows failed validation`);

    const systems: StarSystem[] = [];
    const seen = new Set<string>(['sol']);
    for (const rows of bySystem.values()) {
      const parts = clusters(rows);
      for (const part of parts) {
        const system = buildSystem(part, parts.length === 1);
        if (!system || !system.id || seen.has(system.id)) continue;
        seen.add(system.id);
        systems.push(system);
      }
    }
    return { rows: raw.data.length, systems };
  },
};
