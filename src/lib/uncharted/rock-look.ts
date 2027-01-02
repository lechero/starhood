import type { Rock, RockClass } from './rocks';
import { roll, type GoodsId, type RoomId } from './types';

// What a rock looks like on paper: an outline as uneven as the real ones, the
// same every time it is drawn, and where the rooms of a base lie in the cut.

/** Rock, its lit edge and its inside, by class. */
export const rockInks: Record<RockClass, { rock: string; edge: string; inside: string }> = {
  C: { rock: '#3d4b58', edge: '#8fa6b8', inside: '#1c2833' },
  S: { rock: '#6b6358', edge: '#c9b9a2', inside: '#2c2824' },
  M: { rock: '#566a7c', edge: '#c4dcf0', inside: '#1f2d3a' },
  V: { rock: '#6a4f4c', edge: '#d0a59b', inside: '#2d2120' },
  D: { rock: '#40302f', edge: '#a97a68', inside: '#1e1617' },
  A: { rock: '#67704a', edge: '#d3dc9c', inside: '#282c1c' },
  R: { rock: '#5f2a24', edge: '#f0886c', inside: '#331416' },
  F: { rock: '#a9bccb', edge: '#f4fbff', inside: '#3b4c5c' },
  K: { rock: '#2b2a2e', edge: '#9fe8ff', inside: '#1c3a44' },
};
/** What a vein of each ore is drawn in, on the map of what lies under the ground. */
export const oreInks: Partial<Record<GoodsId, string>> = { hydrate: '#48e0c2', ice: '#c3c8ff', 'iron-nickel': '#ff9c50', basalt: '#f58fb0', pgm: '#ffd861',
  ammonia: '#dff08a', tar: '#b08cff', cobalt: '#5d9bff', pallasite: '#8fe05a', deuterium: '#ff8df0',
  nitrogen: '#e6eeff', tholin: '#ff5a4a', 'comet-ice': '#63f5e4', ilmenite: '#8a86a6', sulfur: '#ffe04a', methane: '#ffa64d',
};
export const oreInk = (ore: GoodsId) => oreInks[ore] ?? '#9fd8ff';
export type Point = [number, number];
const round = (v: number) => Math.round(v * 10) / 10;

/** The outline round a middle, as points. `rx` and `ry` are what it would be were it an egg. */
export function outline(rock: Pick<Rock, 'id'>, cx: number, cy: number, rx: number, ry: number, points = 26): Point[] {
  const wave = [2, 3, 5, 7].map((n) => ({ n, a: (0.09 / Math.sqrt(n)) * (0.5 + roll(rock.id, 'wave', n)), at: roll(rock.id, 'phase', n) * 2 * Math.PI }));
  return Array.from({ length: points }, (_, i) => {
    const t = (i / points) * 2 * Math.PI;
    const r = 1 + wave.reduce((sum, w) => sum + w.a * Math.sin(w.n * t + w.at), 0);
    return [round(cx + Math.cos(t) * rx * r), round(cy + Math.sin(t) * ry * r)];
  });
}
/** A closed line through points, with the corners taken off. */
export function smooth(points: Point[]) {
  const mid = (a: Point, b: Point): Point => [round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2)];
  const start = mid(points[points.length - 1], points[0]);
  return 'M' + start.join(' ') + points.map((p, i) => 'Q' + p.join(' ') + ' ' + mid(p, points[(i + 1) % points.length]).join(' ')).join('') + 'Z';
}
/** Craters for the outside, each inside the outline. */
export const pits = (rock: Pick<Rock, 'id'>, cx: number, cy: number, rx: number, ry: number, n = 5) =>
  Array.from({ length: n }, (_, i) => {
    const t = roll(rock.id, 'pit', i) * 2 * Math.PI;
    const far = 0.18 + roll(rock.id, 'far', i) * 0.46;
    return { x: round(cx + Math.cos(t) * rx * far), y: round(cy + Math.sin(t) * ry * far), r: round((0.09 + roll(rock.id, 'size', i) * 0.12) * Math.min(rx, ry)) };
  });
/** Where the surface is, straight up from a point across the cut. */
export function surfaceAt(points: Point[], x: number) {
  let top = Infinity;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) return;
    top = Math.min(top, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
  });
  return round(top);
}
/** The cut of a base, 340 by 210: the shaft down the middle and a room on every landing. */
export const CUT = { w: 340, h: 210, cx: 170, cy: 122, rx: 150, ry: 78, foot: 170 };
export const chambers: Record<Exclude<RoomId, 'shaft'>, { x: number; y: number; w: number; h: number }> = {
  dock: { x: 74, y: 84, w: 78, h: 28 },
  watch: { x: 188, y: 84, w: 78, h: 28 },
  quarters: { x: 56, y: 126, w: 96, h: 30 },
  vault: { x: 188, y: 126, w: 96, h: 30 },
};
