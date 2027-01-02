import { sol } from '../../data/sol';
import { DEG, TAU } from '../astro/constants';
import { raDecToEcliptic } from '../astro/frames';
import { elementsAt, perifocalBasis, pointAtE, solveKepler, type Elements, type Vec3 } from '../astro/kepler';
import type { Body, Orbit } from '../astro/types';

// What there is to see past Sol, where it stands on the day: the far worlds,
// four comets, and the five probes that will never come back. Everything is
// measured from the Sun, in AU, on the plane of the planets.

/** A comet that is not among the bodies of Sol. Published elements for the return it is known for. */
const comet = (id: string, name: string, q: number, a: number, i: number, node: number, peri: number, passed: number, note: string): Body => ({
  id, name, kind: 'comet', parentId: 'sun', radiusKm: 5, look: 'icy', color: '#9fe8dc', note,
  orbit: { epochJd: passed, a, e: 1 - q / a, i, node, peri, m0: 0, n: 360 / (365.25 * a ** 1.5), plane: 'system', quality: 'elements', source: 'Published elements, rounded' },
});
const comets: Body[] = [
  comet('swift-tuttle', 'Swift–Tuttle', 0.9595, 26.09, 113.45, 139.38, 152.98, 2_448_968.5, 'The Perseids are its dust. Back in 2126.'),
  comet('hale-bopp', 'Hale–Bopp', 0.9141, 186, 89.43, 282.47, 130.59, 2_450_539.6, 'Anybody could see it for eighteen months, in 1996 and 1997. Back in about 2,400 years.'),
  comet('hyakutake', 'Hyakutake', 0.2302, 1_700, 124.92, 188.05, 130.17, 2_450_204.9, 'Passed Earth at a tenth of an AU in 1996. It will not be back for some 70,000 years.'),
];
const notes: Record<string, string> = {
  jupiter: 'Heavier than all the other planets together, twice and a half over.',
  saturn: 'The rings are ice, mostly. They are as wide as the way to our Moon, and some ten metres thick.',
  uranus: 'Lies on its side. Each pole has forty years of day, and then forty of night.',
  neptune: 'The last planet. One year here is 165 of ours.',
  pluto: 'New Horizons passed it in 2015 and found a heart of nitrogen ice.',
  haumea: 'Spins in four hours, which has pulled it long like an egg. It has a ring.',
  makemake: 'Red, cold and bright with methane ice.',
  eris: 'Nearly as large as Pluto, and heavier. Finding it cost Pluto its rank.',
  sedna: 'Never comes closer than 76 AU. Nobody knows who put it there.',
  halley: 'Back in 2061. It was at its farthest at the end of 2023.',
};
const inks: Record<string, string> = { jupiter: '#f3c99a', saturn: '#f4deb0', uranus: '#a8ecec', neptune: '#7f9dff', pluto: '#e2c7ac', haumea: '#dfe6ee', makemake: '#e0a684', eris: '#eef0f4', sedna: '#e07a58', halley: '#9fe8dc' };
const inner = ['mercury', 'venus', 'earth', 'mars'] as const;
const far = ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'haumea', 'makemake', 'eris', 'sedna', 'halley'] as const;
const solBody = (id: string) => sol.bodies.find((b) => b.id === id)!;

export interface FarBody {
  id: string;
  name: string;
  kind: 'inner' | 'planet' | 'dwarf' | 'comet';
  ink: string;
  note?: string;
  body: Body & { orbit: Orbit };
}
export const farBodies: readonly FarBody[] = [
  ...inner.map((id) => solBody(id)),
  ...far.map((id) => solBody(id)),
  ...comets,
].map((b) => ({
  id: b.id,
  name: b.id === 'halley' ? 'Halley' : b.name,
  kind: (inner as readonly string[]).includes(b.id) ? 'inner' : b.kind === 'planet' ? 'planet' : b.kind === 'comet' ? 'comet' : 'dwarf',
  ink: inks[b.id] ?? b.color,
  note: notes[b.id] ?? b.note,
  body: b as Body & { orbit: Orbit },
}));
export const farBody = (id: string) => farBodies.find((b) => b.id === id);

const P: Vec3 = [0, 0, 0], Q: Vec3 = [0, 0, 0];
function shape(orbit: Orbit, jd: number): Elements {
  const el = elementsAt(orbit, jd);
  // A comet can be nearer to a parabola than the common helper allows.
  el.e = orbit.e > 0.99 ? orbit.e : el.e;
  perifocalBasis(el, P, Q);
  return el;
}
/** Where one of them is on a date. */
export function farAt(body: FarBody, jd: number): Vec3 {
  const el = shape(body.body.orbit, jd), out: Vec3 = [0, 0, 0];
  pointAtE(el, P, Q, solveKepler(el.M, el.e), out);
  return out;
}
/** Its whole way round as so many points, beginning where it is now and going back the way it came. */
export function farPath(body: FarBody, jd: number, steps: number): Float32Array {
  const el = shape(body.body.orbit, jd), out = new Float32Array(steps * 3), now = solveKepler(el.M, el.e);
  for (let i = 0; i < steps; i++) pointAtE(el, P, Q, now - (TAU * i) / (steps - 1), out, i * 3);
  return out;
}
/** The moons of a far world that are worth drawing, from the inside out. */
export const moonsOf = (id: string) => sol.bodies.filter((b) => b.parentId === id && b.orbit).sort((a, b) => a.orbit!.a - b.orbit!.a);

// ── The probes ──

/** From the Sun on the first of January 2027, to about one AU, and how fast they still go. */
const PROBES_JD = 2_461_406.5;
export interface FarProbe {
  id: string;
  name: string;
  /** AU from the Sun on that day, and AU in a year. */
  au: number;
  pace: number;
  /** The direction from the Sun, along the plane of the planets and above it. */
  way: Vec3;
  /** The last world it passed, in AU from the Sun: its way out is drawn from there. */
  from: number;
  launched: number;
  /** Whether anybody still hears it. */
  heard: boolean;
  note: string;
}
const probe = (id: string, name: string, au: number, pace: number, ra: number, dec: number, from: number, launched: number, heard: boolean, note: string): FarProbe =>
  ({ id, name, au, pace, way: raDecToEcliptic(ra, dec), from, launched, heard, note });
export const farProbes: readonly FarProbe[] = [
  probe('voyager-1', 'Voyager 1', 172.6, 3.57, 259, 12.2, 9.5, 1977, true, 'The farthest thing that anybody ever made. It carries a gold record with a greeting in 55 languages, and a needle.'),
  probe('voyager-2', 'Voyager 2', 144.6, 3.22, 303, -59.6, 30, 1977, true, 'The only one that ever called at Uranus and Neptune.'),
  probe('pioneer-10', 'Pioneer 10', 142.4, 2.51, 78, 26, 5.2, 1972, false, 'First past Jupiter. Silent since 2003.'),
  probe('pioneer-11', 'Pioneer 11', 119.7, 2.34, 283.8, -8.9, 9.4, 1973, false, 'First past Saturn. Silent since 1995.'),
  probe('new-horizons', 'New Horizons', 66, 2.87, 290.5, -20.2, 33, 2006, true, 'Passed Pluto in 2015 and is still going.'),
];
export const probeAu = (p: FarProbe, jd: number) => p.au + (p.pace * (jd - PROBES_JD)) / 365.25;
export const probeAt = (p: FarProbe, jd: number): Vec3 => {
  const r = probeAu(p, jd);
  return [p.way[0] * r, p.way[1] * r, p.way[2] * r];
};

// ── Where the wind of the Sun ends ──

/** The Sun flies this way through the gas between the stars, and the bubble of its wind is blunt there. */
const noseLon = 255.4 * DEG, noseLat = 5.2 * DEG;
export const bubbleNose: Vec3 = [Math.cos(noseLat) * Math.cos(noseLon), Math.cos(noseLat) * Math.sin(noseLon), Math.sin(noseLat)];
/** How far the bubble reaches in a direction. The nose is measured, by both Voyagers. The length of the tail is a guess. */
export function bubbleAu(way: Vec3): number {
  const c = way[0] * bubbleNose[0] + way[1] * bubbleNose[1] + way[2] * bubbleNose[2];
  return 120 * (c >= 0 ? 1 + 0.22 * (1 - c) ** 1.5 : 1.22 + 0.95 * c * c);
}
