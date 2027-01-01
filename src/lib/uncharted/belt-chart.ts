import { beltReach, beltReaches, type ReachId } from '../flight/belt-reaches';
import { clustersAt, covered, type ClusterState } from './belt-scout';
import { AU_KM } from '../astro/constants';
import { placeAu } from './legs';
import { roll, type Game } from './types';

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
/** How close the picture of the belt is: beside the buoys, along one way round, or all of it. */
export type BeltLevel = 'reach' | 'arm' | 'belt';
/** What the eye sees from the middle of the picture to its edge, as a share of how far off it is. */
const SEEN = 0.375;
/** How far the clusters of a reach lie from its buoys at most, in AU. */
export const reachSpan = (marks: readonly ClusterMark[]) => Math.max(0.00012, ...marks.map((c) => Math.hypot(...c.off) * 1.3));
/** How far off the eye stands at each level, in AU. */
export const standAt = (level: BeltLevel, marks: readonly ClusterMark[]) => (level === 'belt' ? 9.6 : level === 'arm' ? 4.5 : reachSpan(marks) * 3.5);
/** The same as the zoom rail counts it: the kilometres from the middle to the edge, and back again. */
export const seenKm = (stand: number) => stand * SEEN * AU_KM;
export const standFor = (km: number) => km / (SEEN * AU_KM);
/** The places the Belt view names, sunward worlds first. */
export const beltWorlds = ['ceres', 'vesta', 'pallas', 'psyche'] as const;
export const beltPlaces: readonly string[] = [...beltWorlds, ...beltReaches.map((r) => r.id)];
export const isBeltPlace = (id: string | undefined): id is string => !!id && beltPlaces.includes(id);
export { beltReach };
