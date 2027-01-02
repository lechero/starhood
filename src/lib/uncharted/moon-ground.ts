import { groundAt, plots, terraced, type Plot } from './base-ground';
import { moonBed, type MoonSite } from './moon-sites';
import { horizon, moons } from './moons';
import { PAD, type RockForm, type V3 } from './rock-form';
import { roll, type RoomId } from './types';

// The country round a claim on a moon, in metres. Beside the rig it is as on a
// rock: level ground, and the edge of something before it with the rooms in its
// wall. Beyond that the ground goes on to the horizon and falls away over it as
// it does on a ball of that size, so the horizon stands as near as it really
// is: one kilometre off on Deimos, and ten times as far on the Moon.
//
// What kind of country it is follows from what is known of the place. The lie
// of each stone in it is ours.

const TAU = 2 * Math.PI;
/** How far over the middle of its own ball the level ground is counted to be. So large that “out of the rock” is straight up everywhere near the rig. */
const TOP = 4_000;
/** The edge before the rig: how far off it is, how wide the bay in it, how deep its wall goes, and how thick the wall is. */
export const EDGE = { rim: PAD + 66, wide: 200, deep: 94, wall: 29 };
/** The rooms in that wall: how far to the side, and how far under the edge. */
const inWall: Partial<Record<RoomId, [x: number, down: number]>> = { dock: [-52, 24], watch: [52, 23], quarters: [-50, 66], vault: [50, 67] };
/** How far under the level ground a lake lies, of whatever it is. */
export const LAKE = 82;

/** What the edge before the rig is the edge of. */
type Front = 'pit' | 'hole' | 'coast' | 'crack';
interface Land {
  front: Front;
  /** How much the ground goes up and down, and how many craters are in reach. */
  swell: number;
  craters: number;
  /** Mountains: how high, how far off, how wide, which way (degrees from ahead, to the right) and how much of the way round. */
  far?: { high: number; off: number; wide: number; way: number; span: number }[];
  /** Long ridges side by side: how high, and how far from one to the next. */
  furrows?: [high: number, apart: number];
  /** Towers of ice that the frost left standing. */
  spires?: number;
  lake?: 'lava' | 'sea';
}
const ring = (high: number, off: number, wide: number) => [{ high, off, wide, way: 0, span: 360 }];
/** By the last part of the id of a claim. */
const lands: Record<string, Land> = {
  // At the pole: one stands on an edge, or under one.
  gerlache: { front: 'hole', swell: 8, craters: 34, far: [{ high: 1_900, off: 11_000, wide: 3_200, way: -34, span: 46 }, { high: 1_300, off: 15_000, wide: 3_600, way: 42, span: 60 }, { high: 900, off: 8_000, wide: 2_400, way: 150, span: 70 }] },
  cabeus: { front: 'pit', swell: 5, craters: 46, far: ring(2_500, 12_500, 4_600) },
  haworth: { front: 'pit', swell: 6, craters: 40, far: ring(2_700, 10_400, 3_900) },
  // The seas are flat as far as one can see, and peppered.
  tranquillity: { front: 'pit', swell: 3, craters: 60, far: [{ high: 90, off: 4_400, wide: 1_400, way: 24, span: 50 }] },
  littrow: { front: 'pit', swell: 5, craters: 48, far: [{ high: 2_000, off: 6_400, wide: 2_500, way: -26, span: 58 }, { high: 1_500, off: 8_400, wide: 2_600, way: 48, span: 44 }] },
  procellarum: { front: 'pit', swell: 2.4, craters: 56, far: [{ high: 120, off: 2_600, wide: 700, way: 10, span: 90 }] },
  stickney: { front: 'hole', swell: 7, craters: 30, furrows: [9, 130] },
  limtoc: { front: 'pit', swell: 6, craters: 24, far: ring(150, 560, 230) },
  'kepler-ridge': { front: 'hole', swell: 9, craters: 34, furrows: [7, 150], far: [{ high: 90, off: 520, wide: 240, way: -20, span: 80 }] },
  swift: { front: 'pit', swell: 6, craters: 12 },
  lofn: { front: 'pit', swell: 8, craters: 30, spires: 7 },
  asgard: { front: 'pit', swell: 7, craters: 36, spires: 26, furrows: [60, 1_900] },
  'galileo-regio': { front: 'hole', swell: 9, craters: 54, far: [{ high: 260, off: 3_600, wide: 1_300, way: -18, span: 110 }] },
  uruk: { front: 'crack', swell: 5, craters: 12, furrows: [95, 620] },
  pele: { front: 'pit', swell: 5, craters: 0, far: [{ high: 2_200, off: 17_000, wide: 2_300, way: 30, span: 22 }] },
  loki: { front: 'coast', swell: 4, craters: 0, lake: 'lava', far: [{ high: 3_400, off: 19_000, wide: 2_600, way: -28, span: 20 }] },
  narrows: { front: 'coast', swell: 7, craters: 0, lake: 'sea', far: [{ high: 120, off: 1_900, wide: 900, way: 180, span: 70 }] },
  ligeia: { front: 'coast', swell: 5, craters: 0, lake: 'sea', furrows: [14, 260] },
  cairo: { front: 'crack', swell: 5, craters: 4, furrows: [26, 420] },
  damascus: { front: 'crack', swell: 7, craters: 3, furrows: [38, 360] },
};
export const landOf = (s: Pick<MoonSite, 'id'>): Land => lands[s.id.slice(s.id.indexOf('/') + 1)];
/** Soil heaped against the back and the sides of every building, in metres: the more comes through the sky, the more of it. */
export const bankOf = (s: Pick<MoonSite, 'moon' | 'calm'>) => { const m = moons[s.moon]; return m.air ? 0 : m.belts ? (s.calm ? 5.5 : 9) : m.people > 6 ? 3.5 : 5.5; };

export interface MoonForm extends RockForm {
  /** How high the ground is over the level ground, this far to the right and this far ahead. */
  high(x: number, y: number): number;
  /** How far inside the edge before the rig a place is. Outside it is below nought. */
  into(x: number, y: number): number;
  land: Land;
  /** How far out it has to be drawn, so that its end is under the horizon. */
  reach: number;
  plots: Plot[];
  /** Say which places have a building, so that soil is heaped round it. */
  bank(built: readonly number[]): void;
}
const smooth = (from: number, to: number, x: number) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
/** How high one may look from, in metres, with the end of the ground still hidden. */
export const EYE = 420;
/** Hills and hollows without an edge in them. */
function noiseOf(id: string) {
  const a = roll(id, 'noise', 'a') * 97, b = roll(id, 'noise', 'b') * 89;
  const dice = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7 + a) * 43758.5453; return s - Math.floor(s); };
  return (x: number, y: number) => {
    const px = x + b, py = y - a, i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    const p = dice(i, j), q = dice(i + 1, j), r = dice(i, j + 1);
    return p + (q - p) * s + (r - p) * t + (p - q - r + dice(i + 1, j + 1)) * s * t;
  };
}

export function moonForm(s: MoonSite): MoonForm {
  const moon = moons[s.moon], land = landOf(s), R = moon.km * 1_000, r = (...part: (string | number)[]) => roll(s.id, 'ground', ...part);
  const rail = railLong(s), noise = noiseOf(s.id), reach = moon.air ? 14_000 : Math.min(38_000, horizon(moon, EYE) * 1.12 + (land.far ? 0 : 200));
  const edge = -(EDGE.rim + EDGE.wide), lean = (r('lean') - 0.5) * 0.9, a = TAU * r('a'), b = TAU * r('b');
  const driven = ROUTE.flatMap(([x, y], i) => { const [u, v] = ROUTE[(i + 1) % ROUTE.length]; return [0, 1 / 3, 2 / 3].map((k) => [x + (u - x) * k, y + (v - y) * k] as const); });
  // The smaller, the more of them, as it is everywhere that nothing wears them down.
  const pits = Array.from({ length: land.craters }, (_, i) => {
    const way = TAU * r('way', i), out = 130 + Math.min(reach * 0.5, 5_200) * r('far', i) ** 2.1;
    return { x: out * Math.cos(way), y: out * Math.sin(way), size: 9 + out * (0.05 + 0.16 * r('size', i) ** 2) };
    // The way of the rover goes round the holes, and so does nothing else here.
  }).filter((p) => !driven.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < p.size * 1.35 + 5) && Math.hypot(PADS.hopper[0] - p.x, PADS.hopper[1] - p.y) > p.size * 1.3 + 16);
  const spires = Array.from({ length: land.spires ?? 0 }, (_, i) => {
    const way = TAU * r('spire', i), out = 360 + 2_600 * r('spire', 'far', i) ** 1.3;
    return { x: out * Math.cos(way), y: out * Math.sin(way), high: 22 + 70 * r('spire', 'high', i) ** 1.5, wide: 40 + 60 * r('spire', 'wide', i) };
  }).filter((p) => p.y > -60 || Math.abs(p.x) > 330);
  const hole = land.front === 'hole' ? Math.min(2_600, R * 0.16) : 0;
  const into = (x: number, y: number) => {
    const bay = EDGE.wide - Math.hypot(x, y - edge);
    if (land.front === 'coast') return Math.max(bay, -(y + EDGE.rim + 72) + 34 * Math.sin(x * 0.0052 + a) + 15 * Math.sin(x * 0.017 + b) - 30);
    if (land.front === 'crack') return Math.max(bay, 126 - Math.abs(y - edge - 0.06 * x + 30 * Math.sin(x * 0.0031 + a)));
    if (hole) return Math.max(bay, hole - Math.hypot(x - 0.2 * hole, y + EDGE.rim + hole * 0.98 + 60));
    return bay;
  };
  /** What lies deeper than the wall with the rooms: the middle of a crack, and the floor of a hole that has no business being so large. */
  const deeper = (gone: number, x: number, y: number) =>
    land.front === 'crack' ? 190 * smooth(EDGE.wall + 20, 112, gone) : hole ? 0.34 * hole * smooth(EDGE.wall, hole * 0.8, gone) * (0.9 + 0.2 * noise(x / 90, y / 90)) : land.front === 'pit' ? -14 * smooth(120, 200, gone) : 0;
  const bare = (x: number, y: number) => {
    const out = Math.hypot(x, y), open = smooth(PAD + 2, PAD + 90, out), wide = smooth(200, 900, out);
    let h = open * land.swell * (1.5 * Math.sin(x * 0.019 + a) * Math.cos(y * 0.016 + b) + 0.6 * Math.sin(x * 0.057 + b) * Math.cos(y * 0.049 + a) + 5 * wide * (noise(x / 420, y / 420) - 0.5));
    for (const p of pits) {
      const q = Math.hypot(x - p.x, y - p.y) / p.size;
      if (q < 1.8) h += open * p.size * ((q < 1 ? 0.24 * (q * q - 1) : 0) + 0.06 * Math.exp(-18 * (q - 1.05) ** 2));
    }
    for (const p of spires) {
      // The frost left a spine standing and ate into its sides: no cone, and never the same from two sides.
      const dx = x - p.x, dy = y - p.y, turn = p.high, along = dx * Math.cos(turn) + dy * Math.sin(turn), over = dy * Math.cos(turn) - dx * Math.sin(turn), q = Math.hypot(along * 0.6, over * 1.25) / p.wide + 0.5 * (noise(x / 26 + turn, y / 26) - 0.5);
      if (q < 1) h += p.high * (1 - Math.max(0, q)) ** 1.25 * (0.45 + 0.85 * noise(x / 17, y / 17 + turn));
    }
    if (land.furrows) {
      const [high, apart] = land.furrows, across = (y * Math.cos(lean) + x * Math.sin(lean)) / apart + 0.7 * noise(x / (apart * 3), y / (apart * 3));
      h += smooth(150, 420, out) * high * ((0.5 + 0.5 * Math.sin(TAU * across)) ** 1.6 * (0.6 + 0.8 * noise(x / (apart * 1.4), y / (apart * 1.4))) - 0.25);
    }
    for (const f of land.far ?? []) {
      if (out < 250) break;
      const off = Math.abs(((((Math.atan2(x, y) * 360) / TAU - f.way) % 360) + 540) % 360 - 180), side = f.span >= 360 ? 1 : 1 - smooth(f.span * 0.28, f.span * 0.62, off);
      if (!side) continue;
      const bent = f.off * (0.86 + 0.28 * noise(Math.atan2(x, y) * 2.2 + 9, 3.7)), q = (out - bent) / f.wide;
      // Steep on the near side, and a long way down behind.
      const crest = q < 0 ? Math.exp(-3.4 * q * q) : Math.exp(-0.9 * q * q), rough = 0.55 + 0.5 * noise(x / (f.wide * 0.5), y / (f.wide * 0.5)) + 0.16 * noise(x / (f.wide * 0.3), y / (f.wide * 0.3));
      h += f.high * side * crest * rough;
    }
    // Whoever lays a rail lays it where it is level, and levels the rest.
    if (rail) {
      const dx = x - RAIL.at[0], dy = y - RAIL.at[1], t = dx * RAIL.way[0] + dy * RAIL.way[1];
      const beside = Math.max(smooth(40, 380, Math.abs(dy * RAIL.way[0] - dx * RAIL.way[1])), 1 - smooth(-150, -20, t), smooth(rail + 60, rail + 500, t));
      h *= 0.16 + 0.84 * beside;
    }
    const gone = into(x, y);
    if (gone > -40) h = h * (1 - 0.94 * smooth(-40, 18, gone)) - (gone > 0 ? EDGE.deep * smooth(0, 1, gone / EDGE.wall) + deeper(gone, x, y) : 0);
    return h;
  };
  const half: V3 = [TOP, TOP, TOP];
  const flat = { half, top: TOP, at: (x: number, y: number, z: number): V3 => { const px = z > 0 ? x / z : x * 1e6, py = z > 0 ? y / z : y * 1e6, X = px * TOP, Y = py * TOP; return [X, Y, TOP + bare(X, Y)]; } };
  const metres = moonBed(s.id)!.metres;
  const door = (room: RoomId): { at: V3; out: V3 } => {
    const wall = inWall[room];
    if (!wall) return { at: [PAD * 0.62, -PAD * 0.4, TOP], out: [0, 0, 1] };
    const [x, down] = wall, deep = EDGE.wide - EDGE.wall * sunk(down / EDGE.deep), y = edge + Math.sqrt(deep * deep - x * x), n = Math.hypot(x * 0.5, edge - y);
    return { at: [x, y, TOP - down], out: [(-x * 0.5) / n, (edge - y) / n, 0] };
  };
  const on = plots(flat, metres), level = terraced({ ...flat, door, stones: [] }, on), heap = bankOf(s);
  let banks: Plot[] = [];
  const at = (x: number, y: number, z: number): V3 => {
    const p = level.at(x, y, z);
    if (!heap || Math.hypot(p[0], p[1]) > 190) return p;
    // Two heaps that meet are one heap, and hardly higher than the larger of them.
    let over = 0;
    for (const plot of banks) {
      const dx = p[0] - plot.at[0], dy = p[1] - plot.at[1], q = Math.hypot(dx, dy) / plot.r;
      if (q < 0.9 || q > 2.2) continue;
      const before = (dx * plot.front[0] + dy * plot.front[1]) / (q * plot.r || 1);
      over += (heap * (1 - smooth(0.15, 0.62, before)) * smooth(0.9, 1.22, q) * (1 - smooth(1.34, 2.2, q))) ** 4;
    }
    if (over) p[2] += over ** 0.25 * (0.86 + 0.28 * noise(p[0] / 7, p[1] / 7));
    return p;
  };
  const form = { half, at }, high = (x: number, y: number) => groundAt(form, [x, y, TOP])[2] - TOP - (x * x + y * y) / (2 * R);
  const stones: RockForm['stones'] = [];
  for (let i = 0; i < (moon.loose ? 260 : 170); i++) {
    const way = TAU * r('stone', i), out = PAD + 14 + 560 * r('stone', 'far', i) ** 1.8, size = 0.4 + (moon.loose ? 7 : 4) * r('stone', 'size', i) ** 3.4, x = out * Math.cos(way), y = out * Math.sin(way);
    const near = on.some((plot) => Math.hypot(x - plot.at[0], y - plot.at[1]) < plot.r * 2.1 + size), gone = into(x, y);
    if (near || (gone > -3 && gone < 70) || (land.lake && gone > 0)) continue;
    stones.push({ at: [x, y, TOP + high(x, y)], r: size });
  }
  return { half, top: TOP, at, door, stones, high, into, land, reach, plots: on, bank: (built) => { banks = built.flatMap((i) => on[i] ?? []); } };
}
/** How far into the wall one is at a depth, as a share of both. */
function sunk(share: number) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (smooth(0, 1, mid) < share) lo = mid; else hi = mid; }
  return lo;
}

// ── Ways over the ground ───────────────────────────────────────────────

/** Where the rail of a mass driver begins, and which way it goes: out past the last building, to the left and ahead. */
export const RAIL = { at: [-150, 46] as const, way: [-0.93, 0.367] as const };
/** Kilometres of rail in the words of `moons.ts`, in metres. */
export const railLong = (s: Pick<MoonSite, 'moon'>) => { const { driver } = moons[s.moon]; return 'power' in driver ? (driver.rail.startsWith('three') ? 3_000 : 4_000) : 0; };
/** Where whoever comes by hopper lands. */
export const PADS = { hopper: [146, -76] as const };
/** The round the rover makes: from the landing place by the rig and out to the left, and back. Its wheels stay on the level. */
export const ROUTE: readonly (readonly [number, number])[] = [[128, -66], [96, -74], [58, -78], [16, -80], [-20, -78], [-64, -72], [-104, -46], [-126, 4], [-132, 40], [-118, 8], [-92, -60], [-48, -84], [0, -86], [46, -84], [92, -82], [124, -74]];
