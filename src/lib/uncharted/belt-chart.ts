import { beltReach, beltReaches, type Arm, type ReachId } from '../flight/belt-reaches';
import type { SkyPart } from '../flight/comets';
import { farReaches } from '../flight/far-reaches';
import { clustersAt, covered, type ClusterState } from './belt-scout';
import { AU_KM } from '../astro/constants';
import { placeAu } from './legs';
import { roll, type FarTownId, type Game } from './types';

// The belt as the Belt view draws it. Tens of thousands of rocks, every one on
// an orbit of its own, spread the way the real ones are: thick between 2.1 and
// 3.3 times as far out as Earth, with the gaps Jupiter keeps clear, the families
// that were one body once, the Hildas in their triangle and the Trojans on both
// sides of Jupiter. What the game adds is the shoals in the plane of the
// planets. Nobody has counted those, and a stretch shows them as it is surveyed.

/** The day the mean places of the rocks are given for. */
export const BELT_EPOCH = 2_461_400.5;
/** Radians a day for a rock one AU from the Sun. */
export const GAUSS = 0.01720209895;
const TAU = 2 * Math.PI, DEG = Math.PI / 180;

/** Where a round takes a simple share of Jupiter's, the pull adds up and the rocks are gone. */
export const gaps: { at: number; wide: number; deep: number; name: string }[] = [
  { at: 2.065, wide: 0.02, deep: 1, name: '4:1' },
  { at: 2.502, wide: 0.022, deep: 0.97, name: '3:1' },
  { at: 2.825, wide: 0.017, deep: 0.93, name: '5:2' },
  { at: 2.958, wide: 0.014, deep: 0.85, name: '7:3' },
  { at: 3.279, wide: 0.035, deep: 0.96, name: '2:1' },
];
/** What the gaps leave at this distance, from nought to one. */
export const gapAt = (a: number) => gaps.reduce((left, g) => left * (1 - g.deep * Math.exp(-(((a - g.at) / g.wide) ** 2))), 1);

const families = [
  { a: 2.22, e: 0.14, i: 5.5, wide: 0.05, tone: 0, share: 0.16 },
  { a: 2.36, e: 0.1, i: 6.6, wide: 0.05, tone: 4, share: 0.14 },
  { a: 2.63, e: 0.15, i: 13.2, wide: 0.05, tone: 0, share: 0.14 },
  { a: 2.875, e: 0.05, i: 2.1, wide: 0.035, tone: 0, share: 0.15 },
  { a: 3.02, e: 0.07, i: 10.2, wide: 0.035, tone: 1, share: 0.19 },
  { a: 3.135, e: 0.15, i: 1.5, wide: 0.05, tone: 1, share: 0.22 },
];
/** The colour a rock is drawn in: stone, carbon, metal, the dark ones from outside and the chips of Vesta. */
export const beltTones = ['#f0a560', '#a19ea6', '#f4f1ea', '#c2604a', '#f08c86'] as const;

export interface Swarm {
  count: number;
  /** For each rock: distance, eccentricity, tilt and the turn of the tilt, in AU and radians. */
  shape: Float32Array;
  /** For each rock: the turn of the ellipse, the mean place on `BELT_EPOCH`, how large it is drawn, and its tone. Hidden rocks have ten added to the tone. */
  place: Float32Array;
}
/** Rocks for the picture. The same ones every time, for the same number. */
export function beltSwarm(count: number, jupiterLongitude: number): Swarm {
  const shape = new Float32Array(count * 4), place = new Float32Array(count * 4);
  let seed = 0x2f6e2b1;
  const r = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const spread = (sigma: number) => sigma * Math.sqrt(-2 * Math.log(1 - r() * 0.9999));
  const bell = (sigma: number) => spread(sigma) * Math.cos(TAU * r());
  for (let n = 0; n < count; n++) {
    const kind = r();
    let a = 0, e = 0, i = 0, peri = TAU * r(), mean = TAU * r(), tone = 1, hidden = 0;
    const node = TAU * r();
    if (kind < 0.5) {
      // The belt itself. More of it the farther out, and then it ends.
      do a = 2.08 + 1.24 * Math.sqrt(r()); while (r() > gapAt(a) * Math.min(1, (a - 2.05) * 9) * Math.min(1, (3.34 - a) * 12));
      e = Math.min(0.32, spread(0.1));
      i = Math.min(30, spread(6.4));
      const warm = Math.max(0.06, Math.min(0.86, 1.05 - (a - 2.1) * 0.95));
      const t = r();
      tone = t < warm ? 0 : t < warm + 0.06 ? 2 : a > 3 && t > 0.9 ? 3 : 1;
    } else if (kind < 0.68) {
      let pick = r(), f = 0;
      while (f < families.length - 1 && pick > families[f].share) pick -= families[f++].share;
      const family = families[f];
      do a = family.a + bell(family.wide); while (r() > gapAt(a));
      e = Math.abs(family.e + bell(0.025));
      i = Math.abs(family.i + bell(0.5));
      tone = family.tone;
    } else if (kind < 0.88) {
      // The shoals: flat in the plane, where nobody at a port can tell them from the glow.
      do a = 2.3 + 0.95 * r(); while (r() > gapAt(a));
      e = spread(0.05);
      i = spread(0.7);
      const t = r();
      tone = t < 0.45 ? 1 : t < 0.7 ? 3 : t < 0.86 ? 2 : 0;
      hidden = 10;
    } else if (kind < 0.925) {
      // Hildas go round three times while Jupiter does it twice. Each is far out only where Jupiter is not.
      a = 3.965 + bell(0.012);
      e = 0.1 + 0.16 * r();
      i = spread(5);
      const longitude = TAU * r();
      peri = 3 * jupiterLongitude - 2 * longitude + bell(0.25);
      mean = longitude - peri;
      peri -= node;
      tone = 3;
    } else if (kind < 0.985) {
      a = 5.2 + bell(0.05);
      e = Math.min(0.15, spread(0.045));
      i = Math.min(32, spread(9));
      const side = r() < 0.56 ? 1 : -1;
      const longitude = jupiterLongitude + side * (60 + bell(9) + 6 * r()) * DEG;
      mean = longitude - node - peri;
      tone = 3;
    } else {
      a = 1.9 + bell(0.04);
      e = spread(0.05);
      i = 22 + bell(2);
      tone = 2;
    }
    shape.set([a, e, i * DEG, node], n * 4);
    place.set([peri % TAU, mean % TAU, 0.55 + 1.5 * r() ** 5, tone + hidden], n * 4);
  }
  return { count, shape, place };
}
/** The colours past Neptune: the red ones nothing ever touched, the grey ones that were thrown about, and clean ice. */
export const farTones = ['#d8634a', '#9db6cb', '#f2f6f8', '#8a6a66', '#b58ae0'] as const;
/** The Kuiper belt and what was flung out of it. Neptune holds a part of it in step: those go round twice while it goes
 * round three times, and come in only a quarter of the way ahead of it or behind it. Past 48 AU the large ones stop. */
export function farSwarm(count: number, neptuneLongitude: number): Swarm {
  const shape = new Float32Array(count * 4), place = new Float32Array(count * 4);
  let seed = 0x51ab37;
  const r = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const spread = (sigma: number) => sigma * Math.sqrt(-2 * Math.log(1 - r() * 0.9999)), bell = (sigma: number) => spread(sigma) * Math.cos(TAU * r());
  for (let n = 0; n < count; n++) {
    const kind = r(), node = TAU * r();
    let a: number, e: number, i: number, peri = TAU * r(), mean = TAU * r(), tone: number;
    if (kind < 0.4) [a, e, i, tone] = [42.4 + 5 * r() ** 1.3, Math.min(0.12, spread(0.035)), spread(1.7), r() < 0.86 ? 0 : 3];
    else if (kind < 0.66) [a, e, i, tone] = [40.2 + 7.6 * r(), Math.min(0.22, spread(0.08)), Math.min(38, spread(12)), r() < 0.55 ? 1 : 3];
    else if (kind < 0.84) {
      [a, e, i, tone] = [39.45 + bell(0.12), 0.08 + 0.22 * r(), Math.min(34, spread(9)), r() < 0.6 ? 3 : 0];
      // Three rounds for Neptune and two for them, and never near it.
      peri = Math.PI / 2 + neptuneLongitude - 1.5 * mean + (r() < 0.5 ? Math.PI : 0) + bell(0.3) - node;
    } else if (kind < 0.89) [a, e, i, tone] = [43.1 + bell(0.5), 0.11 + bell(0.025), 27 + bell(1.6), 2];
    else {
      // Thrown out by Neptune, and still tied to it by the nearest part of the way.
      const q = 31 + 8 * r();
      a = 46 + 62 * r() ** 2;
      [e, i, tone] = [1 - q / a, Math.min(40, spread(13)), r() < 0.5 ? 1 : 4];
    }
    shape.set([a, Math.abs(e), i * DEG, node], n * 4);
    place.set([peri % TAU, mean % TAU, 0.55 + 1.5 * r() ** 5, tone], n * 4);
  }
  return { count, shape, place };
}
/** Where one of them is on a day: the sum the graphics card does, for a test to hold on to. */
export function swarmAt(swarm: Swarm, n: number, jd: number): [number, number, number] {
  const [a, e, i, node] = swarm.shape.subarray(n * 4), [peri, mean] = swarm.place.subarray(n * 4);
  const m = mean + (GAUSS * (jd - BELT_EPOCH)) / a ** 1.5;
  let E = m + e * Math.sin(m);
  for (let k = 0; k < 4; k++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(peri), sw = Math.sin(peri), ci = Math.cos(i), si = Math.sin(i), cn = Math.cos(node), sn = Math.sin(node);
  const u = x * cw - y * sw, v = x * sw + y * cw;
  return [u * cn - v * sn * ci, u * sn + v * cn * ci, v * si];
}

/** How much of the belt is known, for twelve stretches of thirty degrees, the first one round Ceres and then ahead of her. */
export function surveyed(game: Game): number[] {
  return Array.from({ length: 12 }, (_, i) => {
    if (!i) return 1;
    const turn = i * 30 > 180 ? i * 30 - 360 : i * 30;
    const reach = beltReaches.find((r) => ((r.turn - turn + 540) % 360) - 180 === 0)!;
    return covered(game, reach.id);
  });
}
/** What a captain calls how well a stretch is known. */
export const coverWord = (share: number) =>
  share >= 0.99 ? 'Charted' : share >= 0.45 ? 'Partly charted' : share > 0.02 ? 'Hardly charted' : 'Uncharted';

export interface ClusterMark {
  id: string;
  name: string;
  state: ClusterState;
  sure: number;
  rocks: number;
  /** Where it lies from the buoys, in AU. */
  off: [number, number, number];
}
/** The clusters of a reach as the picture shows them: the ones on her chart, and a smudge for every contact. */
export function clusterMarks(game: Game, reach: ReachId, jd: number): ClusterMark[] {
  const [x, y] = placeAu(reach, jd), out = Math.atan2(y, x);
  return clustersAt(game, reach).filter((c) => c.state === 'chart' || c.state === 'contact').map(({ id, region, state, sure }) => {
    const far = (region.far * 1_000) / AU_KM, turn = out - region.bearing * DEG;
    return { id, name: region.name, state, sure, rocks: region.rocks, off: [far * Math.cos(turn), far * Math.sin(turn), far * 0.24 * (roll(id, 'tilt') - 0.5)] };
  });
}
/** How close the picture of the belt is: beside the buoys, along one way round, all of it, or out past Neptune. */
export type BeltLevel = 'reach' | 'arm' | 'belt' | 'far';
/** The ports past the belt, each with the world whose light it shares: out there a moon and its planet are one dot. */
export const farPorts: Record<FarTownId, string> = { callisto: 'jupiter', titan: 'saturn', titania: 'uranus', triton: 'neptune', pluto: 'pluto' };
export const isFarPort = (id: string | undefined): id is FarTownId => !!id && Object.hasOwn(farPorts, id);
/** The part of the whole that a place belongs to. A world of the belt belongs to none of them. */
export type Part = Arm | 'port';
export const partOf = (id: string | undefined): Part | undefined => (isFarPort(id) ? 'port' : beltReach(id)?.arm);
/** What is picked, as far as the picture minds: which part of the whole it belongs to, and how far from the Sun it is, in AU. */
export interface Spot { arm?: Part; au: number }
/** The levels there are for what is picked. A comet has no buoys worth coming down to, and past Neptune the belt is a small ring by the Sun. */
export function levelsFor(arm: Part | undefined, far: boolean): BeltLevel[] {
  if (arm === 'port') return ['belt', ...(far ? ['far' as const] : [])];
  if (arm === 'kuiper') return ['reach', 'arm', 'far'];
  if (arm === 'comet') return ['arm', far ? 'far' : 'belt'];
  return [...(arm ? ['reach' as const] : []), 'arm', 'belt', ...(far ? ['far' as const] : [])];
}
/** What the eye sees from the middle of the picture to its edge, as a share of how far off it is. */
const SEEN = 0.375;
/** How far the clusters of a reach lie from its buoys at most, in AU. */
export const reachSpan = (marks: readonly ClusterMark[]) => Math.max(0.00012, ...marks.map((c) => Math.hypot(...c.off) * 1.3));
/** How far off the eye stands at each level, in AU. */
export function standAt(level: BeltLevel, marks: readonly ClusterMark[], spot?: Spot) {
  if (level === 'far') return 150;
  if (level === 'belt') return 9.6;
  if (level === 'reach') return reachSpan(marks) * 3.5;
  // The way to it, and the Sun at the end of it.
  return spot?.arm === 'kuiper' ? 62 : spot?.arm === 'comet' ? Math.max(2.2, Math.min(62, spot.au * 1.1)) : 4.5;
}
/** The level a distance belongs to: the one that stands nearest to it. */
export const levelAt = (stand: number, marks: readonly ClusterMark[], far: boolean, spot?: Spot) =>
  levelsFor(spot?.arm, far).map((level) => ({ level, gap: Math.abs(Math.log(stand / standAt(level, marks, spot))) })).reduce((a, b) => (b.gap < a.gap ? b : a)).level;
/** The same as the zoom rail counts it: the kilometres from the middle to the edge, and back again. */
export const seenKm = (stand: number) => stand * SEEN * AU_KM;
export const standFor = (km: number) => km / (SEEN * AU_KM);
/** The places the Belt view names, sunward worlds first. */
export const beltWorlds = ['ceres', 'vesta', 'pallas', 'psyche'] as const;
export const beltPlaces: readonly string[] = [...beltWorlds, ...beltReaches.map((r) => r.id)];
/** What it can be asked about: those, and every reach past Neptune and comet as well. */
export const isBeltPlace = (id: string | undefined): id is string => !!id && (beltPlaces.includes(id) || !!beltReach(id));
/** The worlds from Saturn on, which only show when the picture goes that far. */
export const farWorlds = ['saturn', 'uranus', 'neptune', 'pluto', 'haumea', 'makemake', 'eris', 'sedna', 'halley'] as const;
/** What is only worth a name out there. */
export const isFarPlace = (id: string) => (farWorlds as readonly string[]).includes(id) || (isFarPort(id) && id !== 'callisto') || farReaches.some((r) => r.id === id) || id.startsWith('post/');
/** Where a listening post keeps, in AU: out where it is quiet, in the part of the sky it listens to. */
export const postSpots: Record<SkyPart, [number, number, number]> = { hunter: [2.2, 25.6, -3], archer: [0, -25.8, 2], dragon: [0, 2, 24], swordfish: [-2, 0, -24] };
export { beltReach };
