import type { Body, Orbit } from '../astro/types';

// The Kuiper belt: a second belt past Neptune, twenty times as wide as the one
// between Mars and Jupiter and made of ice. The real one is known well enough
// to have districts. Some of its rocks go round twice while Neptune does it
// three times, and are safe from it for that. Some have never been touched by
// anything since the Sun was lit. A few hundred are the pieces of one world
// that broke, and white with clean ice. And at about 48 times as far out as
// Earth the large ones stop, and nobody knows why.
//
// Each has a ring of buoys, which a probe carried out. They go round the Sun
// by themselves, so where they lie follows from the date and not from Ceres.

export const farIds = ['kuiper-step', 'kuiper-quiet', 'kuiper-snow', 'kuiper-ledge'] as const;
export type FarId = (typeof farIds)[number];

interface Row {
  id: FarId;
  name: string;
  family: string;
  designation: string;
  a: number;
  e: number;
  i: number;
  node: number;
  /** Degrees along the plane of the planets on the day the game begins. */
  at: number;
  color: string;
  note: string;
}
const rows: Row[] = [
  {
    id: 'kuiper-step', name: 'Slow Step', family: 'Step', designation: 'Kuiper belt · two rounds for Neptune’s three', a: 39.45, e: 0.05, i: 3.4, node: 101, at: 318, color: '#e0977f',
    note: 'Everything here goes round the Sun twice while Neptune does it three times. Pluto keeps the same step, and has never been run over either.',
  },
  {
    id: 'kuiper-quiet', name: 'The Undisturbed', family: 'Quiet', designation: 'Kuiper belt · the cold part', a: 44.2, e: 0.03, i: 1.6, node: 74, at: 20, color: '#c8505a',
    note: 'Nothing has happened here for four and a half billion years. Lumps drifted together at walking pace and stuck, and that was all the excitement.',
  },
  {
    id: 'kuiper-snow', name: 'Snowbank', family: 'Snow', designation: 'Kuiper belt · pieces of one world', a: 43.1, e: 0.09, i: 27, node: 122, at: 214, color: '#eef6ff',
    note: 'Something hit Haumea once, and the pieces have gone about in a crowd ever since. They are water ice, white and very clean.',
  },
  {
    id: 'kuiper-ledge', name: 'The Ledge', family: 'Ledge', designation: 'Kuiper belt · its outer edge', a: 48.1, e: 0.02, i: 2.3, node: 190, at: 74, color: '#b98cff',
    note: 'Here the large ones stop, all at once. The telescopes have said so for thirty years. Nobody has been to see what stopped them.',
  },
];
const BEGIN = 2_461_400.5;
const GAUSS_DEG = 0.9856076686;
const HALO_KM = 24;
const HOLDING_KG = 2.4e16;
const orbitOf = ({ a, e, i, node, at }: Row): Orbit => ({
  epochJd: BEGIN, a, e, i, node, peri: (at - node + 360) % 360, m0: 0, n: GAUSS_DEG / a ** 1.5, plane: 'system', quality: 'estimated',
});

export const farReaches = rows.map((row) => ({
  id: row.id,
  name: row.name,
  family: row.family,
  color: row.color,
  note: row.note,
  designation: row.designation,
  bearing: Math.round(row.a) + ' AU from the Sun',
  /** How far out it goes round the Sun, in AU. */
  au: row.a,
  turn: 0,
  camp: false,
  world: 'sun',
  point: undefined,
  arm: 'kuiper' as const,
  body: {
    id: row.id, name: row.name, kind: 'lagrange', parentId: 'sun', radiusKm: 0.2, massKg: HOLDING_KG, haloKm: HALO_KM,
    orbit: orbitOf(row), look: 'rocky', color: row.color, note: row.note,
  } as Body,
}));
export type FarReach = (typeof farReaches)[number];
const byId = new Map<string, FarReach>(farReaches.map((reach) => [reach.id, reach]));
export const farReach = (id: string | undefined) => (id === undefined ? undefined : byId.get(id));
