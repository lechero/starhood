import type { Vec3 } from '../../lib/astro/kepler';
import { gauge } from './docking';
import { collar, fillet, slab, spot, tube, turned, U, type HullBuilder, type P2, type P3 } from './parts';
import { panel, type Skin } from './kit-bosphuraq';

// The first yard humanity ever built for warships. The shapes are those of a
// navy at sea: flat plate, straight edges, a number on the bow. White above,
// United Nations blue below, haze grey under foot.
export const white = 0xd3dade,
  chalk = 0xb0bac3,
  haze = 0x7c8995,
  deck = 0x55626e,
  steel = 0x47525d,
  shade = 0x2a323b,
  void_ = 0x0b0e13,
  blue = 0x3f82d2,
  royal = 0x2a5688,
  navy = 0x26384c,
  signal = 0xd8452e,
  daylight = 0xffe9c4,
  screen = 0x9fd4ff,
  slateBlue = 0x3a4a5c,
  drive = 0x6db8ff,
  core = 0xf2faff;

// ---- Letters, as raised strokes on the plating.

const c = 0.24;
const box: P2[] = [[c, 0], [1 - c, 0], [1, c], [1, 1 - c], [1 - c, 1], [c, 1], [0, 1 - c], [0, c], [c, 0]];
const glyphs: Record<string, P2[][]> = {
  '0': [box],
  '1': [[[0.15, 0.78], [0.5, 1], [0.5, 0]], [[0.12, 0], [0.88, 0]]],
  '3': [[[0, 1 - c], [c, 1], [1 - c, 1], [1, 1 - c], [1, 0.68], [0.8, 0.52], [1, 0.36], [1, c], [1 - c, 0], [c, 0], [0, c]], [[0.3, 0.52], [0.8, 0.52]]],
  A: [[[0, 0], [0, 0.66], [0.32, 1], [0.68, 1], [1, 0.66], [1, 0]], [[0, 0.4], [1, 0.4]]],
  C: [[[1, 1 - c], [1 - c, 1], [c, 1], [0, 1 - c], [0, c], [c, 0], [1 - c, 0], [1, c]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.76, 0.52]]],
  G: [[[1, 1 - c], [1 - c, 1], [c, 1], [0, 1 - c], [0, c], [c, 0], [1 - c, 0], [1, c], [1, 0.46], [0.56, 0.46]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  O: [box],
  R: [[[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, 0.62], [0.82, 0.44], [0, 0.44]], [[0.56, 0.44], [1, 0]]],
  S: [[[1, 1 - c], [1 - c, 1], [c, 1], [0, 1 - c], [0, 0.66], [c, 0.52], [1 - c, 0.52], [1, 0.38], [1, c], [1 - c, 0], [c, 0], [0, c]]],
  U: [[[0, 1], [0, c], [c, 0], [1 - c, 0], [1, c], [1, 1]]],
};
export type Lettering = { width: number; height: number; gap?: number; weight?: number; lift?: number };
// Set a line of text through a function that takes a distance along the line,
// a height above its foot and a lift off the plating.
export function strokes(b: HullBuilder, text: string, place: (x: number, h: number, lift: number) => Vec3, paint: number, o: Lettering) {
  const { width, height, gap = width * 0.42, weight = height * 0.17, lift = 0.9 } = o;
  [...text].forEach((letter, n) => {
    const x0 = n * (width + gap);
    for (const line of glyphs[letter] ?? []) {
      const points = line.map(([x, h]): P2 => [x0 + weight / 2 + x * (width - weight), weight / 2 + h * (height - weight)]);
      const closed = line[0].every((v, i) => v === line.at(-1)![i]);
      // One ribbon with mitred corners, a top and two walls.
      const edge = points.map((p, i) => {
        const a = points[i - 1] ?? (closed ? points.at(-2) : undefined),
          d = points[i + 1] ?? (closed ? points[1] : undefined);
        const u = a && [p[0] - a[0], p[1] - a[1]],
          v = d && [d[0] - p[0], d[1] - p[1]];
        const [p1, q1] = [u ?? v!, v ?? u!].map((w) => w.map((k) => k / Math.hypot(...w)));
        const nx = -(p1[1] + q1[1]),
          ny = p1[0] + q1[0],
          l = Math.hypot(nx, ny) || 1;
        const reach = Math.min(1.6, 1 / Math.max(0.3, (nx * -p1[1] + ny * p1[0]) / l));
        return [1, -1].map((side): P2 => [p[0] + (side * nx * reach * weight) / 2 / l, p[1] + (side * ny * reach * weight) / 2 / l]);
      });
      b.patch(edge.map(([l, r]) => [place(...l, lift), place(...r, lift)]), paint);
      for (const k of [0, 1]) b.patch(edge.map((e) => [place(...e[k], lift), place(...e[k], -0.3)]), paint);
    }
  });
}
// The same on both sides of a hull. It reads from the bow to port, and
// towards the bow to starboard. Rise is addresses for one thousandth up.
export function inscribe(b: HullBuilder, skin: Skin, text: string, [s0, s1]: [number, number], u: number, rise: number, paint: number, o: Omit<Lettering, 'width'>) {
  const n = text.length,
    width = (s1 - s0) / (n + (n - 1) * 0.42);
  for (const side of [1, -1])
    strokes(b, text, (x, h, lift) => skin(side > 0 ? s0 + x : s1 - x, u + h * rise, side, lift), paint, { ...o, width });
}

// ---- Deckhouses and towers: eight flat faces, with the corners cut off.

export type Storey = { z: number; s0: number; s1: number; w: number; bow?: number; rake?: number; stern?: number };
// Corners run from the starboard end of the front face round by port.
const corners = ({ z, s0, s1, w, bow = 8, rake = bow, stern = 4 }: Storey): P3[] => [
  [s0, -w / 2 + bow, z],
  [s0, w / 2 - bow, z],
  [s0 + rake, w / 2, z],
  [s1 - stern, w / 2, z],
  [s1, w / 2 - stern, z],
  [s1, -w / 2 + stern, z],
  [s1 - stern, -w / 2, z],
  [s0 + rake, -w / 2, z],
];
export function tower(b: HullBuilder, storeys: Storey[], paint: number, roof = paint) {
  const rings = storeys.map((l) => corners(l).map(spot));
  for (let i = 0; i < 8; i++) b.patch(rings.length > 2 ? rings.map((r) => [r[i], r[(i + 1) % 8]]) : [[rings[0][i], rings[0][(i + 1) % 8]], [rings[1][i], rings[1][(i + 1) % 8]]], paint);
  const top = rings.at(-1)!;
  for (let i = 1; i < 7; i += 2) b.quad(top[0], top[i], top[i + 1], top[(i + 2) % 8], roof);
}
// A place on a flat face with four corners, given as its foot and its head from
// left to right: how far across, how far up, and a lift away from `middle`.
export type Wall = (across: number, up: number, lift?: number) => Vec3;
export function facet(p0: Vec3, p1: Vec3, q0: Vec3, q1: Vec3, middle: Vec3): Wall {
  const mix = (p: Vec3, q: Vec3, f: number) => p.map((v, i) => v + (q[i] - v) * f) as Vec3;
  const [e, f] = [p1.map((v, i) => v - p0[i]), q0.map((v, i) => v - p0[i])];
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
    l = Math.hypot(...n) || 1,
    sign = Math.sign(n.reduce((sum, v, i) => sum + v * (p0[i] + e[i] / 2 - middle[i]), 0)) || 1;
  return (across, up, lift = 0) => mix(mix(p0, p1, across), mix(q0, q1, across), up).map((v, i) => v + ((sign * n[i]) / l) * lift * U) as Vec3;
}
// A place on one face of a storey: 0 the front, 2 port, 4 aft, 6 starboard.
export function wall(low: Storey, high: Storey, face: number): Wall {
  const [a, d] = [corners(low).map(spot), corners(high).map(spot)],
    k = (face + 1) % 8;
  return facet(a[face], a[k], d[face], d[k], spot([(low.s0 + low.s1) / 2, 0, low.z]));
}
// A raised rectangle on a wall, and a row of lit panes in a dark band.
export function slate(b: HullBuilder, on: Wall, [x0, x1]: P2, [h0, h1]: P2, lift: number, paint: number, o: { rim?: number; glow?: number } = {}) {
  const ring = (l: number) => [on(x0, h0, l), on(x1, h0, l), on(x1, h1, l), on(x0, h1, l)];
  const [foot, top] = [ring(-0.3), ring(lift)];
  b.quad(top[0], top[1], top[2], top[3], paint, o.glow);
  for (let i = 0; i < 4; i++) b.quad(foot[i], foot[(i + 1) % 4], top[(i + 1) % 4], top[i], o.rim ?? paint);
}
export function panes(b: HullBuilder, on: Wall, [x0, x1]: P2, [h0, h1]: P2, n: number, tint: number, o: { band?: number; fill?: number; skip?: number; glow?: number } = {}) {
  const pitch = (x1 - x0) / n,
    fill = o.fill ?? 0.8,
    high = h1 - h0;
  if (o.band !== undefined) b.quad(on(x0, h0 - high * 0.25, 0.25), on(x1, h0 - high * 0.25, 0.25), on(x1, h1 + high * 0.25, 0.25), on(x0, h1 + high * 0.25, 0.25), o.band);
  for (let i = 0; i < n; i++) {
    if (o.skip && i % o.skip === o.skip - 2) continue;
    const a = x0 + pitch * (i + (1 - fill) / 2),
      d = a + pitch * fill;
    b.quad(on(a, h0, 0.5), on(d, h0, 0.5), on(d, h1, 0.5), on(a, h1, 0.5), tint, o.glow ?? 1.6);
  }
}
// The flat face of a search radar: an eight-sided plate in a frame.
export function array(b: HullBuilder, on: Wall, x: number, h: number, w: number, high: number, paint: number, frame: number) {
  const ring = (grow: number, lift: number) =>
    Array.from({ length: 8 }, (_, i): Vec3 => {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      return on(x + (w * grow * Math.cos(a)) / 1.85, h + (high * grow * Math.sin(a)) / 1.85, lift);
    });
  b.skin([ring(1.14, -0.3), ring(1.14, 1.4), ring(1, 1.4), ring(1, 0.9)], frame, paint);
  // The face is made of small tiles, five by five without the corners.
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      if (Math.abs(i) + Math.abs(j) > 3) continue;
      const at = (u: number, v: number) => on(x + ((i + u) * w * 0.98) / 5.6, h + ((j + v) * high * 0.98) / 5.6, 1.1);
      b.quad(at(-0.43, -0.43), at(0.43, -0.43), at(0.43, 0.43), at(-0.43, 0.43), (i * 2 + j * 3) % 4 ? slateBlue : paint);
    }
}
// Doors, rungs and a rail: the things that tell how large the rest is. `m` is
// a metre on this ship in the units of the wall, across and up.
export function door(b: HullBuilder, on: Wall, x: number, h: number, [mx, mh]: P2, paint = chalk) {
  slate(b, on, [x - 0.7 * mx, x + 0.7 * mx], [h, h + 2.4 * mh], 0.7, paint, { rim: shade });
  slate(b, on, [x - 0.45 * mx, x + 0.45 * mx], [h + 0.2 * mh, h + 2.1 * mh], 1, haze, { rim: steel });
  b.quad(on(x - 0.3 * mx, h + 2.6 * mh, 0.8), on(x + 0.3 * mx, h + 2.6 * mh, 0.8), on(x + 0.3 * mx, h + 2.9 * mh, 0.8), on(x - 0.3 * mx, h + 2.9 * mh, 0.8), daylight, 1.7);
}
export function rungs(b: HullBuilder, on: Wall, x: number, [h0, h1]: P2, wide: number, n: number, paint = steel) {
  for (let i = 0; i < n; i++) {
    const h = h0 + ((i + 0.5) * (h1 - h0)) / n,
      d = ((h1 - h0) / n) * 0.22;
    b.quad(on(x - wide / 2, h - d, 0.6), on(x + wide / 2, h - d, 0.6), on(x + wide / 2, h + d, 0.6), on(x - wide / 2, h + d, 0.6), paint);
  }
}
export function rail(b: HullBuilder, path: Vec3[], high: number, paint = chalk) {
  const up = (p: Vec3, h: number, d: number[] = [0, 0]): Vec3 => [p[0] + d[0], p[1] + d[1], p[2] + h * U];
  path.forEach((p, i) => {
    const q = path[i + 1] ?? path[i - 1],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      d = [((q[0] - p[0]) / l) * 0.1, ((q[1] - p[1]) / l) * 0.1],
      e = d.map((v) => -v);
    b.quad(up(p, 0, e), up(p, 0, d), up(p, high, d), up(p, high, e), paint);
    if (path[i + 1]) for (const h of [0.5, 0.94]) b.quad(up(p, h * high - 0.14), up(q, h * high - 0.14), up(q, h * high + 0.14), up(p, h * high + 0.14), paint);
  });
}

// ---- Fittings.

// A twin turret: a low gunhouse of flat plates, long in the back, with a
// rangefinder across it, and two railguns. Each gun is a pair of rails with a
// slot between them, held together by yokes. Size is half the width and aim is
// 1 for the bow. Returns the two muzzles.
export function gunhouse(b: HullBuilder, s: number, z: number, size: number, aim: number, reach: number): Vec3[] {
  const f = (d: number) => s - aim * d * size;
  const circle = (r: number, h: number) =>
    Array.from({ length: 24 }, (_, i): Vec3 => {
      const a = (i * Math.PI) / 12;
      return spot([s + r * size * Math.cos(a), r * size * Math.sin(a), z + h * size]);
    });
  // The barbette: a foot, a ring of plates, and the dark race it turns on.
  b.shell([circle(1.14, -0.1), circle(1.14, 0.04), circle(1.08, 0.08), circle(1.02, 0.08), circle(1.02, 0.17), circle(0.94, 0.2), circle(0.94, 0.27)], (j) => [chalk, chalk, steel, haze, haze, shade][j]);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + 0.1,
      p = (r: number, t: number, h: number) => spot([s + r * size * Math.cos(a + t), r * size * Math.sin(a + t), z + h * size]);
    b.quad(p(1.1, -0.05, 0.085), p(1.1, 0.05, 0.085), p(1.05, 0.05, 0.085), p(1.05, -0.05, 0.085), i % 4 ? shade : blue);
  }
  // Plan of the house at a height: nose, cheeks and the overhang behind.
  const plan = (h: number, nose: number, half: number, back: number, cheek: number): Vec3[] =>
    [[nose, -half * 0.56], [nose, half * 0.56], [cheek, half], [-back * 0.8, half], [-back, half * 0.72], [-back, -half * 0.72], [-back * 0.8, -half], [cheek, -half]].map(([d, y]) => spot([f(d), y * size, z + h * size]));
  const levels = [plan(0.24, 1.2, 0.9, 1.45, 0.5), plan(0.34, 1.26, 1, 1.52, 0.52), plan(0.66, 0.92, 0.98, 1.5, 0.36), plan(0.9, 0.44, 0.76, 1.3, 0.06)];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) b.quad(levels[j][i], levels[j][(i + 1) % 8], levels[j + 1][(i + 1) % 8], levels[j + 1][i], j ? chalk : steel);
  const top = levels[3];
  for (let i = 1; i < 7; i += 2) b.quad(top[0], top[i], top[i + 1], top[(i + 2) % 8], haze);
  // Armour on every face, with a seam between the plates.
  const middle = spot([f(-0.2), 0, z + 0.3 * size]);
  const face = (i: number, j: number) => facet(levels[j][i], levels[j][(i + 1) % 8], levels[j + 1][i], levels[j + 1][(i + 1) % 8], middle);
  for (const i of [1, 7]) {
    slate(b, face(i, 1), [0.05, 0.95], [0.06, 0.94], 0.9, white, { rim: shade });
    slate(b, face(i, 2), [0.06, 0.94], [0.06, 0.94], 0.9, white, { rim: shade });
  }
  for (const i of [2, 6]) {
    const [low, high] = [face(i, 1), face(i, 2)],
      at = (x: number) => (i === 2 ? x : 1 - x);
    for (const [x0, x1, paint] of [[0.02, 0.3, white], [0.33, 0.6, white], [0.63, 0.98, chalk]] as const) {
      slate(b, low, [Math.min(at(x0), at(x1)), Math.max(at(x0), at(x1))], [0.08, 0.92], 0.9, paint, { rim: shade });
      slate(b, high, [Math.min(at(x0), at(x1)), Math.max(at(x0), at(x1))], [0.08, 0.92], 0.9, white, { rim: shade });
    }
    // Rungs to the roof, and a rack of decoy tubes.
    rungs(b, (x, h, l = 0) => low(x, h, l + 0.8), at(0.46), [0.1, 0.94], 0.05, 5);
    for (let k = 0; k < 5; k++) slate(b, (x, h, l = 0) => low(x, h, l + 0.8), [at(0.7 + k * 0.05) - 0.016, at(0.7 + k * 0.05) + 0.016], [0.34, 0.74], 0.8, shade);
  }
  for (const i of [3, 5]) slate(b, face(i, 1), [0.08, 0.92], [0.08, 0.92], 0.9, chalk, { rim: shade });
  // The back: two ammunition doors and a grille.
  const back = face(4, 1);
  for (const x of [0.06, 0.66]) slate(b, back, [x, x + 0.28], [0.1, 0.9], 0.9, white, { rim: shade });
  for (let k = 0; k < 4; k++) slate(b, back, [0.4, 0.6], [0.14 + k * 0.2, 0.26 + k * 0.2], 0.9, steel, { rim: shade });
  // The roof: plates, a blue band to know her by, hatches, a sight and the
  // rangefinder.
  const lid = (d0: number, d1: number, y0: number, y1: number, h0: number, h1: number, paint: number, glow = 0) => {
    const [p, q] = [spot([f(d0), y0 * size, z + h0 * size]), spot([f(d1), y1 * size, z + h1 * size])];
    b.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2]), paint, glow);
  };
  lid(-0.4, -0.62, -0.72, 0.72, 0.88, 0.925, blue);
  lid(-0.65, -1.2, -0.5, 0.5, 0.88, 0.915, chalk);
  lid(-0.7, -0.98, -1.24, 1.24, 0.6, 0.78, haze);
  for (const side of [-1, 1]) {
    lid(-0.66, -1.02, side * 1.16, side * 1.32, 0.55, 0.83, steel);
    lid(-0.62, -0.66, side * 1.19, side * 1.29, 0.62, 0.76, screen, 1.3);
    lid(-1.02, -1.06, side * 1.19, side * 1.29, 0.6, 0.78, chalk);
    lid(0.3, -0.36, side * 0.18, side * 0.62, 0.88, 0.918, chalk);
    lid(0.12, -0.12, side * 0.28, side * 0.5, 0.91, 0.97, haze);
    lid(0.02, -0.02, side * 0.3, side * 0.48, 0.965, 0.985, steel);
    lid(-1.02, -1.16, side * 0.18, side * 0.4, 0.91, 0.96, steel);
    lid(-0.44, -0.58, side * 0.6, side * 0.66, 0.92, 1.0, daylight, 1.2);
  }
  lid(0.26, -0.02, -0.12, 0.12, 0.88, 1.04, steel);
  lid(0.27, 0.255, -0.08, 0.08, 0.94, 1.01, screen, 1.4);
  tube(b, [[f(-1.1), 0.56 * size, z + 0.9 * size], [f(-1.16), 0.58 * size, z + 1.34 * size]], [0.5, 0.2], steel, { n: 4 });

  return [-1, 1].map((side) => {
    const y = side * 0.4 * size,
      h = z + 0.53 * size,
      r = 0.15 * size;
    const gun = (runs: number[][], paint: number, o = {}) => turned(b, y, h, runs.map(([d, k]) => [f(d), k * r]), paint, { n: 12, ...o });
    // A collar in the front plate and a boot of folded canvas.
    gun([[0.72, 1.9], [1.1, 1.9], [1.16, 1.7]], haze);
    gun([[1.1, 1.5], [1.16, 1.62], [1.22, 1.38], [1.28, 1.5], [1.34, 1.24], [1.4, 1.3], [1.42, 0.9]], shade, { n: 10 });
    // The two rails, a dark slot with a line of light, and the yokes.
    const bar = (d0: number, d1: number, dy: number, dz: number, w: number, tall: number, paint: number, glow = 0) => {
      const [p, q] = [spot([f(d0), y + dy * r, h + dz * r]), spot([f(d1), y, h])];
      b.box((p[0] + q[0]) / 2, p[1], p[2], Math.abs(p[0] - q[0]), w * r * U, tall * r * U, paint, glow);
    };
    const end = 1.2 + reach;
    for (const v of [-1, 1]) {
      bar(1.34, end - 0.2, 0, v * 0.52, 1.1, 0.5, chalk);
      bar(1.34, 1.34 + reach * 0.42, 0, v * 0.9, 0.7, 0.34, white);
    }
    bar(1.34, end - 0.2, 0, 0, 0.72, 0.62, shade);
    bar(1.5, end - 0.3, 0, 0, 0.76, 0.12, drive, 0.7);
    const yokes = 6;
    for (let k = 0; k < yokes; k++) {
      const d = 1.5 + ((k + 0.3) * (reach - 0.55)) / yokes;
      bar(d, d + 0.085, 0, 0, 1.56, k < 3 ? 2.3 : 1.86, k === 4 ? blue : steel);
    }
    gun([[end - 0.22, 0.6], [end - 0.2, 1.06], [end - 0.02, 1.06], [end, 0.94], [end, 0.6], [end - 0.1, 0.52]], steel, { cap: void_ });
    const [x, my, mz] = spot([f(end), y, h]);
    return [x + aim * 0.1, my, mz];
  });
}

// A block of vertical launch cells. Shut, each has a lid. Open, the lids
// stand up and the missiles show.
export function cells(b: HullBuilder, [s0, s1]: P2, w: number, z: number, long: number, wide: number, open = false) {
  slab(b, s0, s1, 0, w, z - 3, z + 2.4, haze, { round: 1.2, bevel: 1.4 });
  const [ds, dy] = [(s1 - s0 - 6) / long, (w - 5) / wide];
  for (let i = 0; i < long; i++)
    for (let j = 0; j < wide; j++) {
      const s = s0 + 3 + (i + 0.5) * ds,
        // A gangway down the middle.
        y = -w / 2 + 2.5 + (j + 0.5) * dy + (j < wide / 2 ? -0.7 : 0.7);
      const [x, cy, cz] = spot([s, y, z + 2.4]);
      if (!open) {
        b.box(x, cy, cz + 0.2, ds * 0.8 * U, dy * 0.8 * U, 0.7, (i + j) % 5 ? white : chalk);
        const [e, h, top] = [x + ds * 0.28 * U, dy * 0.26 * U, cz + 0.62];
        b.quad([e, cy - h, top], [e + ds * 0.12 * U, cy - h, top], [e + ds * 0.12 * U, cy + h, top], [e, cy + h, top], blue);
        continue;
      }
      b.box(x, cy, cz + 0.1, ds * 0.8 * U, dy * 0.8 * U, 0.3, void_);
      b.box(x - ds * 0.42 * U, cy, cz + dy * 0.4 * U, 0.4, dy * 0.8 * U, dy * 0.8 * U, white);
      b.lathe(x, cy, cz, [[ds * 0.26 * U, 0], [ds * 0.25 * U, 0.8], [ds * 0.15 * U, 1.7], [0, 2.1]], (i + j) % 3 ? chalk : signal, 0, 'z', 8);
    }
}

// A close-in gun: a drum on a stand, a white dome and a short cluster of
// barrels. Everyone who ever served at sea knows this one. `up` is -1 for a gun
// that hangs from the bottom.
export function ciws(b: HullBuilder, s: number, y: number, z: number, r: number, aim = 1, up = 1) {
  const [x, cy, cz] = spot([s, y, z]),
    k = r * U,
    h = (v: number) => cz + up * k * v;
  const dome = (runs: number[][], paint: number, n = 10) => b.lathe(x, cy, cz, runs.map(([q, v]) => [q * k, up * v * k]), paint, 0, 'z', n);
  dome([[1.3, -0.6], [1.3, 0.3], [1.1, 0.42], [1.1, 0.56], [0.7, 0.62]], haze);
  for (const side of [-1, 1]) b.box(x, cy + side * k * 0.78, h(1.1), k * 1.1, k * 0.26, k * 1.3, chalk);
  b.box(x - aim * k * 0.1, cy, h(1.12), k * 1.3, k * 1.2, k * 0.8, steel);
  dome([[0.62, 1.5], [0.66, 1.7], [0.66, 2.6], [0.52, 3.1], [0.26, 3.36], [0, 3.42]], white);
  b.box(x + aim * k * 0.62, cy, h(2.1), k * 0.1, k * 0.7, k * 0.5, shade);
  tube(b, [[s - aim * r * 0.4, y, z + up * r * 1.1], [s - aim * r * 1.5, y, z + up * r * 1.22]], r * 0.36, steel, { n: 7 });
  tube(b, [[s - aim * r * 1.4, y, z + up * r * 1.21], [s - aim * r * 2.6, y, z + up * r * 1.36]], [r * 0.24, r * 0.2], shade, { n: 6, cap: void_ });
}

// A row of life capsules in cradles, as liferafts hang along a ship's rail.
export function capsules(b: HullBuilder, s0: number, n: number, pitch: number, y: number, z: number, r: number) {
  for (let i = 0; i < n; i++) {
    const s = s0 + i * pitch;
    turned(b, y, z + r, [[s, r * 0.5], [s + r * 0.5, r], [s + pitch * 0.72 - r * 0.5, r], [s + pitch * 0.72, r * 0.5]], i % 4 === 3 ? signal : white, { n: 8 });
  }
}

// Straight plates along a hull with a gap at every joint.
export function strakes(b: HullBuilder, skin: Skin, joints: number[], [u0, u1]: P2, paint: number | ((i: number) => number), o: { lift?: number; rim?: number; gap?: number; lean?: number; step?: number; cols?: number } = {}) {
  const gap = o.gap ?? 2,
    lean = (v: number) => (o.lean ?? 0) * v;
  for (const side of [-1, 1])
    for (let i = 0; i + 1 < joints.length; i++)
      panel(b, skin, [joints[i] + gap / 2, joints[i + 1] - gap / 2], [u0, u1], side, typeof paint === 'number' ? paint : paint(i), { lift: o.lift ?? 1.4, rim: o.rim ?? shade, fore: lean, aft: lean, step: o.step ?? 30, cols: o.cols ?? 1 });
}

// A box with its corners cut off, seen from astern, and a skin of flat plate
// through a row of them. Every bend stays a hard edge.
export const block = (half: number, high: number, cut: number): P2[] =>
  fillet([[-half, -high], [half, -high], [half, high], [-half, high]], cut, 1);
export function clad(b: HullBuilder, rings: Vec3[][], paint: number, cap?: number) {
  for (let j = 0; j + 1 < rings.length; j++)
    rings[j].forEach((p, i) => {
      const k = (i + 1) % rings[j].length;
      b.quad(p, rings[j][k], rings[j + 1][k], rings[j + 1][i], paint);
    });
  const end = rings.at(-1)!;
  if (cap !== undefined) for (let i = 1; i < end.length - 1; i += 2) b.quad(end[0], end[i], end[i + 1], end[(i + 2) % end.length], cap);
}

// ---- The place where a carrier takes hold of her: a stout deck with the
// collar in the middle, seats for four claws, hoses and lamps to steer by. It
// lies on the keel line at height `z`, and `up` is -1 under the belly.
export function cradle(b: HullBuilder, s: number, z: number, metres: number, up = -1) {
  const r = gauge(metres),
    p = (q: number, y: number, h: number) => spot([s + q * r, y * r, z + up * h * r]);
  const plan = (l: number, w: number, c: number, h: number) => [[-l, c - w], [-l, w - c], [c - l, w], [l - c, w], [l, w - c], [l, c - w], [l - c, -w], [c - l, -w]].map(([q, y]) => p(q, y, h));
  b.shell([plan(3.6, 2.45, 0.8, -0.5), plan(3.6, 2.45, 0.8, 0.02), plan(3.46, 2.31, 0.74, 0.14), plan(3.2, 2.05, 0.64, 0.14), plan(3.2, 2.05, 0.64, 0.02)], (j) => [haze, white, white, steel][j]);
  const lid = plan(3.2, 2.05, 0.64, 0.02);
  for (let i = 1; i < 7; i += 2) b.quad(lid[0], lid[i], lid[i + 1], lid[(i + 2) % 8], deck);
  const flat = (q0: number, q1: number, y0: number, y1: number, h: number, paint: number, glow = 0) => b.quad(p(q0, y0, h), p(q1, y0, h), p(q1, y1, h), p(q0, y1, h), paint, glow);
  // A blue ring to aim at, broken by four white arrows.
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      at = (q: number, t: number) => p(q * Math.cos(a + t), q * Math.sin(a + t), 0.05);
    if (i % 6) b.quad(at(1.42, -0.11), at(1.42, 0.11), at(1.68, 0.11), at(1.68, -0.11), i % 2 ? blue : white);
  }
  for (const d of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const q = d * (3 - i * 0.42);
      b.quad(p(q, 0, 0.05), p(q + d * 0.16, 0, 0.05), p(q + d * 0.4, 0.42, 0.05), p(q + d * 0.24, 0.42, 0.05), white);
      b.quad(p(q, 0, 0.05), p(q + d * 0.16, 0, 0.05), p(q + d * 0.4, -0.42, 0.05), p(q + d * 0.24, -0.42, 0.05), white);
    }
    for (const e of [-1, 1]) {
      // A seat for a claw, with a stop at its outer end.
      const box = (q0: number, q1: number, y0: number, y1: number, h: number, paint: number) => {
        const [low, high] = [-0.1, h].map((v) => [p(d * q0, e * y0, v), p(d * q1, e * y0, v), p(d * q1, e * y1, v), p(d * q0, e * y1, v)]);
        b.quad(high[0], high[1], high[2], high[3], paint);
        for (let i = 0; i < 4; i++) b.quad(low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i], shade);
      };
      box(1.3, 2.05, 1.12, 1.84, 0.12, chalk);
      box(1.46, 1.9, 1.28, 1.68, 0.18, haze);
      box(2.14, 2.3, 1.2, 1.76, 0.26, signal);
      // Fuel, water and power, each behind a round cover.
      const [q, y] = [d * 2.72, e * 1.1];
      const disc = (o: number, h: number) => Array.from({ length: 10 }, (_, i) => p(q + o * Math.cos((i * Math.PI) / 5), y + o * Math.sin((i * Math.PI) / 5), h));
      b.shell([disc(0.3, 0), disc(0.3, 0.12), disc(0.2, 0.14), disc(0.2, 0.06), disc(0, 0.06)], (j) => (j < 2 ? chalk : j < 3 ? steel : d * e > 0 ? blue : signal));
      for (let i = 0; i < 4; i++) flat(d * (0.5 + i * 0.75) - 0.06, d * (0.5 + i * 0.75) + 0.06, e * 2.14, e * 2.24, 0.16, i % 2 ? daylight : screen, 1.8);
    }
  }
  collar(b, s, 0, z, r, [0, up], chalk, screen);
}
