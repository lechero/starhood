import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { block, drum, hoop, pipe, rod, spread } from '../fitting/shapes';
import { sides, type P2 } from '../hull-kit';
import { panel, upon, upright, yard } from '../new-species/craft-kit';
import { flat, round, stripes } from './civil-kit';
import { panes, skirt } from './craft-kit';
import { cayston, foot, lamp, paint } from './navy-kit';

// The jamming outpost of House Cayston, 160 m: a ball that is nothing but
// antennas, on a small block for the few people who keep it. It has the seats
// of two guns and no gun. Whoever comes near hears only noise. It is as old
// as the rest of the house: plates of three ages, dead lamps, and one of its
// four great antennas was replaced by another type. In metres.
const { recess, window, warn, rust } = paint,
  { plates, trim } = cayston,
  IRON = plates[0],
  BONE = 0x8a887e;
/** The ball in the middle, the reach of the long booms, and the crown on top. */
const BALL = 19,
  REACH = 80,
  CROWN = 22;
const BOX: P2[] = [
  [23.4, -14.4],
  [23.4, 14.4],
  [-23.4, 14.4],
  [-23.4, -14.4],
];
/** The way that a bearing from the bow and a height over the horizon point. */
const toward = (turn: number, rise: number): Vec3 => [
  Math.cos(rise) * Math.cos(turn),
  Math.cos(rise) * Math.sin(turn),
  Math.sin(rise),
];
const along = (way: Vec3, r: number, from: Vec3 = [0, 0, 0]) => way.map((v, i) => from[i] + v * r) as Vec3;

export function geometry() {
  const y = yard(160),
    { pen, m } = y,
    roll = random('jammer post');
  const plate = () => pick(roll, plates);
  const bar = (from: Vec3, to: Vec3, r: number, tint: number, n = 6) => rod(pen, from, to, r, tint, { n });
  let lamps = 0;
  /** One lamp in four is dead. */
  const light = (at: Vec3, way: Vec3, tint = warn) =>
    lamp(y, (Math.abs(way[2]) > 0.8 ? upright : upon)(y, REACH - at[0], at[1], at[2], way), 1.9, tint, cayston, lamps++); // prettier-ignore

  // ── The ball ──
  const core = [-80, -62, -44, -26, -8, 10, 28, 46, 60].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [BALL * Math.sin(a), BALL * Math.cos(a)];
  });
  drum(pen, core, recess, { n: 24 });
  for (const [deg, n] of [
    [-44, 9],
    [-15, 13],
    [14, 13],
    [40, 10],
  ])
    for (let i = 0; i < n; i++) {
      if (roll() < 0.14) continue;
      const way = toward(((i + (deg > 0 ? 0.5 : 0)) / n) * Math.PI * 2, (deg * Math.PI) / 180),
        p = along(way, BALL);
      panel(y, upon(y, REACH - p[0], p[1], p[2], way), 7.8, 8.2, [-1.4, 0.5], plate(), { bevel: 0.2 });
    }
  hoop(pen, 'z', [0, 0, -0.4], BALL + 0.6, 1.6, 2.6, rust, { n: 32 });
  // The crown: a flat seat for the largest antenna of them all.
  drum(pen, [[11, 13], [15.6, 19.2], [21.2, 19.2], [CROWN, 18.4]], [IRON, plates[1], trim], { n: 32, cap: plates[3] }); // prettier-ignore
  for (const t of spread(8, 0.2, 0.2 + Math.PI * 1.75)) {
    const way = toward(t, 0);
    light([19 * way[0], 19 * way[1], 18.4], way, window);
  }

  // ── Four long booms, with a great antenna at the end of each ──
  for (const [i, turn] of [0, 1, 2, 3].entries()) {
    const c = Math.round(Math.cos((turn * Math.PI) / 2)),
      s = Math.round(Math.sin((turn * Math.PI) / 2));
    /** So far out, so far to the left of that, and so high. */
    const at = (out: number, left: number, z: number): Vec3 => [c * out - s * left, s * out + c * left, z];
    const box = (out: number, left: number, z: number, deep: number, wide: number, high: number, tint: number) =>
      m.box(...at(out, left, z), c ? deep : wide, c ? wide : deep, high, tint);
    // Three rails, and rungs between them.
    const rails = [
      [-2, -1.4],
      [2, -1.4],
      [0, 2.2],
    ];
    for (const [v, z] of rails) bar(at(17, v, z), at(78, v * 0.6, z * 0.6), 0.55, IRON);
    for (const out of spread(8, 23, 72)) {
      const k = 1 - (0.4 * (out - 17)) / 61;
      rails.forEach(([v, z], j) => {
        const [w, h] = rails[(j + 1) % 3];
        bar(at(out, v * k, z * k), at(out + 3, w * k, h * k), 0.26, trim, 4);
      });
    }
    // Wires hold it from the crown and from below.
    for (const v of sides) bar(at(17, v * 6, 19), at(73, v * 0.8, 1.6), 0.16, BONE, 4);
    bar(at(12, 0, -14.6), at(70, 0, -0.8), 0.16, BONE, 4);
    if (i === 1) {
      // This one came from somewhere else: a ring with a net of wires.
      hoop(pen, 'y', at(78.8, 0, 0), 15, 1.8, 2.4, rust, { n: 28 });
      hoop(pen, 'y', at(78.8, 0, 0), 7.4, 0.8, 1, BONE, { n: 20 });
      for (const a of spread(6, 0, (Math.PI * 5) / 6))
        bar(at(78.8, 15 * Math.cos(a), 15 * Math.sin(a)), at(78.8, -15 * Math.cos(a), -15 * Math.sin(a)), 0.3, BONE, 4); // prettier-ignore
      drum(pen, [[-2.2, 2], [2.2, 2]], IRON, { x: 0, y: 77.6, n: 10 }); // prettier-ignore
    } else {
      // A wall of cells that all shout at once.
      box(78.5, 0, 0, 1.4, 38, 23, IRON);
      for (const v of spread(6, -15.6, 15.6))
        for (const z of [-7.4, 0, 7.4])
          if (roll() > 0.1) box(79.4, v, z, 1.2, 5.6, 6.6, z ? pick(roll, [plates[2], plates[3], plates[4]]) : rust);
      for (const v of [-12, 0, 12]) box(77.2, v, 0, 1.6, 1, 22, trim);
      for (const e of sides) bar(at(64, 0, e), at(77.6, e * 12, e * 8), 0.45, IRON);
    }
    light(at(77.6, 0, 12.2), [0, 0, 1]);
  }

  // ── Between them, everything that was ever found to hum ──
  /** A bowl that looks along a way, and the thin leg with its eye. */
  const dish = (end: Vec3, way: Vec3, r: number, tint: number) => {
    const n = 14,
      u: Vec3 = [-way[1], way[0], 0],
      size = Math.hypot(...u),
      [a, b] = [u[0] / size, u[1] / size],
      v: Vec3 = [-way[2] * b, way[2] * a, way[0] * b - way[1] * a];
    const ring = (radius: number, out: number) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const [c, s] = [radius * Math.cos((i * 2 * Math.PI) / n), radius * Math.sin((i * 2 * Math.PI) / n)],
          p = along(way, out, end);
        return [p[0] + c * a + s * v[0], p[1] + c * b + s * v[1], p[2] + s * v[2]];
      });
    pen.b.shell([ring(r * 0.12, -r * 0.42), ring(r * 0.62, -r * 0.24), ring(r, 0)], tint);
    pen.b.shell([ring(r, 0), ring(r * 0.93, 0)], trim);
    pen.b.shell([ring(r * 0.93, 0), ring(r * 0.6, -r * 0.18), ring(0.01, -r * 0.3)], IRON);
    bar(along(way, -r * 0.3, end), along(way, r * 0.55, end), 0.22, BONE, 4);
    light(along(way, r * 0.55, end), way);
  };
  for (let i = 0; i < 4; i++) {
    // A long comb on each corner. Its teeth grow shorter on the way out.
    const turn = Math.PI / 4 + (i * Math.PI) / 2,
      way = toward(turn, i % 2 ? 0.16 : 0.1),
      left: Vec3 = [-Math.sin(turn), Math.cos(turn), 0];
    bar(along(way, 17), along(way, 84), 0.75, IRON, 8);
    for (const [j, r] of spread(9, 30, 82).entries()) {
      const p = along(way, r),
        half = 13 - j;
      if (roll() < 0.08) continue;
      bar(along(left, half, p), along(left, -half, p), 0.34, j % 3 ? BONE : rust, 4);
      if (j % 2) bar([p[0], p[1], p[2] - half * 0.5], [p[0], p[1], p[2] + half * 0.5], 0.28, BONE, 4);
    }
    light(along(way, 84), way);
  }
  for (let i = 0; i < 8; i++) {
    const turn = Math.PI / 8 + (i * Math.PI) / 4,
      high = toward(turn, 0.52),
      low = toward(turn, -0.42);
    if (i % 2) {
      const end = along(high, 44 + (i % 3) * 5);
      bar(along(high, 17), end, 0.6, IRON);
      dish(end, high, 8 - (i % 3), plate());
    } else {
      // Two whips, as long as a hut, that sing in a slightly different key.
      for (const e of sides) bar(along(high, 17), along(toward(turn + e * 0.07, 0.5), 66 + e * 5), 0.36, e > 0 ? BONE : IRON); // prettier-ignore
      light(along(toward(turn + 0.07, 0.5), 71), high);
    }
    const end = along(low, i % 2 ? 58 : 38);
    bar(along(low, 17), end, i % 2 ? 0.4 : 0.6, IRON);
    if (i % 2)
      for (const r of [40, 47, 54]) bar(along([-low[1], low[0], 0], 5, along(low, r)), along([-low[1], low[0], 0], -5, along(low, r)), 0.3, BONE, 4); // prettier-ignore
    else dish(end, low, 6, plate());
  }
  // Four masts beside the crown, the highest things here.
  for (const a of [1, 2, 4, 5]) {
    const way = toward((a * Math.PI) / 3, 0),
      [v, w] = [way[0] * 36, way[1] * 36];
    pipe(pen, [[way[0] * 16, way[1] * 16, 12], [v, w, 24], [v, w, 44.5]], 0.6, IRON, { n: 6 }); // prettier-ignore
    for (const [z, half] of [
      [32, 6],
      [36, 4.6],
      [40, 3.2],
    ])
      bar([v - half, w, z], [v + half, w, z], 0.3, z === 36 ? rust : BONE, 4);
    light([v, w, 44.4], [0, 0, 1]);
  }

  // ── The block for the crew ──
  drum(pen, [[-28, 9], [-26, 7], [-17, 7], [-14, 10]], [IRON, plates[3], IRON], { n: 16 }); // prettier-ignore
  block(pen, [-23.4, 23.4], [-14.4, 14.4], [-45, -27], IRON, { cut: 0.3 });
  skirt(y, BOX, [-44.7, -39.2], 7.6, 0.6, () => (roll() < 0.06 ? undefined : plate()));
  skirt(y, BOX, [-39, -35], 12, 0.7, () => rust);
  for (const side of sides) {
    panes(y, upon(y, REACH, side * 14.4, -31.6, [0, side, 0]), [13, 2], { tint: window, lit: 0.55, seed: `watch ${side}` }); // prettier-ignore
    panes(y, upon(y, REACH - side * 23.4, 0, -31.6, [side, 0, 0]), [7, 2], { tint: window, lit: 0.55, seed: `ends ${side}` }); // prettier-ignore
    // The seat of a gun that never came.
    block(pen, [-5, 5], side > 0 ? [13, 23.6] : [-23.6, -13], [-39.6, -36], plates[3], { cut: 0.4 });
    foot(y, upright(y, REACH, side * 19, -35.6, [0, 0, 1]), 'S', cayston);
    stripes(y, 8, 0.8, flat(y, upon(y, REACH - side * 4, side * 23.6, -38.2, [0, side, 0]), 0.05), trim);
    for (const e of sides) bar([e * 19, side * 11, -27.6], [e * 11, side * 8, -11], 0.9, plates[1], 8);
    for (const a of [-7, 7]) pipe(pen, [[a, side * 6, -27.4], [a, side * 6, -20], [a * 0.8, side * 5, -14]], 0.5, trim, { n: 6 }); // prettier-ignore
  }
  // A scrambler sits on the porch in front, and a shuttle docks behind.
  block(pen, [22, 34], [-5.4, 5.4], [-39.6, -36], plates[3], { cut: 0.4 });
  foot(y, upright(y, REACH - 28.6, 0, -35.6, [0, 0, 1]), 'S', cayston);
  round(y, [0, -37.2], [[REACH + 23, 4.6], [REACH + 27, 4.6], [REACH + 28.4, 3.6]], [plates[1], trim], { n: 20, cap: recess }); // prettier-ignore
  for (const e of sides) light([-24.1, e * 7, -34], [-1, 0, 0], window);
  // The roof has a hatch, two coolers, and more wire than it should.
  for (const a of [-15, 15]) {
    block(pen, [a - 4, a + 4], [-5, 5], [-27.2, -25], plates[2], { cut: 0.4 });
    for (const v of spread(5, -3.6, 3.6)) m.box(a, v, -24.9, 6.6, 0.6, 0.5, recess);
  }
  return y.done();
}
