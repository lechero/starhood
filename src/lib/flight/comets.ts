import type { Body, Orbit } from '../astro/types';

// Comets one can fly to. Three are real, with their orbits from JPL's Horizons
// for 26 December 2026, the day the game begins: two that come back every few
// years, and the largest anybody has seen fall in from the Oort cloud. The
// twelve others are made up, and so are the people they are called after, but
// they fall as real ones do: from so far out that the speed of the fall is the
// same for all of them, and the distance from the Sun on a day gives the days
// that are left.
//
// Like a reach of the belt a comet is a place with buoys and no harbour. The
// Comet Watch drops them, and they fall along with it.

/** The part of the sky a comet comes out of, by what stands there behind it. The poles of the planets' plane lie in Draco and in Dorado. */
export const skyParts = ['hunter', 'archer', 'dragon', 'swordfish'] as const;
export type SkyPart = (typeof skyParts)[number];

export const cometIds = [
  'comet-1', 'comet-2', 'comet-3', 'comet-4', 'comet-5', 'comet-6', 'comet-7', 'comet-8', 'comet-9', 'comet-10', 'comet-11', 'comet-12',
  'encke', 'churyumov', 'bernardinelli',
] as const;
export type CometId = (typeof cometIds)[number];

/** 26 December 2026, 0h. */
const BEGIN = 2_461_400.5;
/** As near to a parabola as the solver of Kepler's equation goes. At the distances that count the two are the same. */
const OPEN = 0.999;
const GAUSS_DEG = 0.9856076686;

interface Row {
  id: CometId;
  name: string;
  family: string;
  /** Nearest to the Sun: how many days after the game begins, and how far out, in AU. */
  near: number;
  q: number;
  i: number;
  node: number;
  peri: number;
  /** Left out: it comes from the Oort cloud, once. */
  e?: number;
  real?: boolean;
  color: string;
  note: string;
}
const fresh = (n: number, name: string, near: number, q: number, i: number, node: number, peri: number, note: string): Row =>
  ({ id: ('comet-' + n) as CometId, name: 'Comet ' + name, family: name, near, q, i, node, peri, color: '#9fe8ff', note });
const rows: Row[] = [
  fresh(1, 'Adeyemi', 560, 2.1, 14, 40, 218, 'It fell for three million years to get here, and will be gone again in two.'),
  fresh(2, 'Achterberg', 985, 0.9, 74, 118, 262, 'It comes down on the planets from above and goes close by the Sun.'),
  fresh(3, 'Farrugia', 1_390, 2.6, 31, 331, 128, 'It never comes nearer than the belt, and keeps most of what it has.'),
  fresh(4, 'Petrosyan', 1_855, 1.6, 118, 205, 81, 'It goes round the wrong way, and everything about it is a little too fast.'),
  fresh(5, 'Oduya', 2_265, 3.1, 9, 77, 12, 'It comes in along the plane of the planets, as if somebody had shown it the way.'),
  fresh(6, 'Halvorsen', 2_700, 0.5, 48, 152, 96, 'It goes inside the orbit of Mercury. What comes out again is anybody’s guess.'),
  fresh(7, 'Ibarra', 3_130, 2.4, 62, 9, 271, 'It drops through the belt from above and is out on the other side within a year.'),
  fresh(8, 'Tanaka–Ruiz', 3_560, 1.9, 24, 196, 74, 'Two people saw it in the same hour and have not spoken since.'),
  fresh(9, 'Drummond', 4_010, 2.8, 84, 63, 99, 'It comes up from below, straight as a lift.'),
  fresh(10, 'Ngata', 4_430, 1.2, 151, 288, 166, 'It meets everybody head on.'),
  fresh(11, 'Vermeulen', 4_885, 2.9, 19, 242, 37, 'Slow, wide and in the plane. Every company has a plan for it.'),
  fresh(12, 'Solberg', 5_310, 2.2, 57, 174, 264, 'The last one on the list of the Comet Watch. The list will grow.'),
  {
    id: 'encke', name: 'Comet Encke', family: 'Encke', near: 46.227, q: 0.3385814646, e: 0.8473320630, i: 11.34782252, node: 334.019494094, peri: 187.2889678305, real: true, color: '#c9b49a',
    note: 'It comes back every three years and four months. It has done so for so long that there is more dust on it than ice in it.',
  },
  {
    id: 'churyumov', name: 'Comet 67P', family: 'Churyumov', near: 470.5841, q: 1.2126057166, e: 0.6494323951, i: 3.8658552713, node: 36.2826104541, peri: 22.2415426444, real: true, color: '#d3c2a6',
    note: 'Churyumov–Gerasimenko: two lumps that met slowly and stuck. A probe lived with it for two years and came down on it in 2016.',
  },
  {
    id: 'bernardinelli', name: 'Bernardinelli–Bernstein', family: 'Bernstein', near: 1_482.8509, q: 10.9588831377, i: 95.4451580789, node: 190.0136490849, peri: 326.1016620033, real: true, color: '#b9d6ff',
    note: 'Comet C/2014 UN271, straight from the Oort cloud and about 120 km across. It turns back at the distance of Saturn in January 2031, and is never warmed through.',
  },
];
/** Buoys keep this far off the middle of the nucleus. */
const HALO_KM = 24;
const HOLDING_KG = 2.4e16;

const orbitOf = (row: Row): Orbit => {
  const e = row.e ?? OPEN, a = row.q / (1 - e);
  return {
    epochJd: BEGIN + row.near, a, e, i: row.i, node: row.node, peri: row.peri, m0: 0, n: GAUSS_DEG / a ** 1.5, plane: 'system',
    quality: row.real ? 'elements' : 'estimated', ...(row.real && { source: 'JPL Horizons, osculating elements for 2026-12-26' }),
  };
};
const DEG = Math.PI / 180;
/** The way to where it comes from, as the Sun sees it. */
function outward({ i, node, peri }: Row): [number, number, number] {
  const [co, so, cw, sw] = [Math.cos(node * DEG), Math.sin(node * DEG), Math.cos(peri * DEG), Math.sin(peri * DEG)];
  return [-(co * cw - so * sw * Math.cos(i * DEG)), -(so * cw + co * sw * Math.cos(i * DEG)), -(sw * Math.sin(i * DEG))];
}
function partOf(row: Row): SkyPart {
  const [, y, z] = outward(row);
  if (Math.abs(z) > 0.55) return z > 0 ? 'dragon' : 'swordfish';
  // Orion stands at 85° along the plane of the planets, and the Archer across from it.
  return y > 0 ? 'hunter' : 'archer';
}
/** Which way round it goes, in the words of somebody who would like to catch it. */
const wayWord = (i: number) => (i < 35 ? 'Falls with the planets' : i < 70 ? 'Falls at a slant' : i < 110 ? 'Falls across the planets' : 'Falls against the planets');

export const comets = rows.map((row) => ({
  id: row.id,
  name: row.name,
  /** What its buoys are called. */
  family: row.family,
  color: row.color,
  note: row.note,
  real: !!row.real,
  /** It has never been here before, and has all its ice. */
  fresh: row.e === undefined,
  /** The Julian date it is nearest to the Sun, and how near, in AU. */
  nearest: BEGIN + row.near,
  q: row.q,
  tilt: row.i,
  way: wayWord(row.i),
  part: partOf(row),
  // The rest is what every buoyed place has.
  turn: 0,
  camp: false,
  world: 'sun',
  point: undefined,
  arm: 'comet' as const,
  designation: 'Comet · ' + wayWord(row.i).toLowerCase(),
  bearing: wayWord(row.i),
  body: {
    id: row.id, name: row.name, kind: 'lagrange', parentId: 'sun', radiusKm: 0.2, massKg: HOLDING_KG, haloKm: HALO_KM,
    orbit: orbitOf(row), look: 'rocky', color: row.color, note: row.note,
  } as Body,
}));
export type Comet = (typeof comets)[number];
/** A comet as the chart of the system draws it: where it is from the Sun, and which way it goes, in km. */
export interface ChartComet { id: string; name: string; color: string; fresh: boolean; position: [number, number, number]; going: [number, number, number] }
const byId = new Map<string, Comet>(comets.map((comet) => [comet.id, comet]));
export const cometOf = (id: string | undefined) => (id === undefined ? undefined : byId.get(id));
/** How long a comet of this kind falls from a distance to its nearest place, in days: Barker's equation. */
export function fallDays(au: number, q: number) {
  if (au <= q) return 0;
  const s = Math.sqrt(au / q - 1);
  return (Math.SQRT2 * q ** 1.5 * (s + s ** 3 / 3)) / 0.01720209895;
}
