import type { Vec3 } from '../../lib/astro/kepler';
import { block, pipe, spread } from '../fitting/shapes';
import { sides, type P2 } from '../hull-kit';
import { moved, panel, upon, upright, yard } from '../new-species/craft-kit';
import { limb } from './civil-kit';
import {
  belt,
  cayston,
  crest,
  engines,
  foot,
  hull,
  lamp,
  lay,
  navy,
  paint,
  plate,
  plating,
  rounded,
  windows,
  type Coat,
} from './navy-kit';

// The patrol gunship, 120 m: the police ship of the Principality. She looks
// like a beetle, with two domed wing cases, a collar, a pointed snout and two
// horns that listen. Seven small engines burn orange, because the cheap fuel
// does. Her crew of sixty lives behind the windows. Everything is in metres.
const { pale, gray, shade, blue, recess } = paint;
export const fresh: Coat = { ...navy, plates: [0xb4b9b7, pale, pale, 0xd2d4d0, pale, 0xbfc4c2] };
/** House Cayston flies a few old ones at Gint Trax, out of date and due for repair. */
export const old = cayston;

// The wing cases: station, half beam, half the gap between them, crown, rim,
// and the floor of the gap. They close at the collar and part toward the stern.
const cases = [
  [27, 17, 0.5, 9.4, 1.6, 6.4],
  [30, 23.4, 0.7, 12.2, 0.8, 7.6],
  [38, 31, 1.1, 15, -0.4, 9],
  [50, 36, 1.7, 16.4, -1.4, 9.4],
  [64, 37.7, 2.5, 16.6, -1.8, 9.4],
  [80, 36, 3.5, 15.4, -1.4, 8.8],
  [94, 30.6, 4.5, 12.6, -0.4, 7.4],
  [104, 23.6, 5.3, 9.4, 0.8, 5.6],
  [109, 17.6, 5.7, 7, 1.6, 4.4],
];
const TURN = (128 * Math.PI) / 180;
const pair = ([, half, gap, crown, rim, floor]: number[]): P2[] => {
  const ridge = gap + (half - gap) * 0.42;
  const over = [0, 15, 30, 45, 60, 75, 90, 103, 116, 128].map((degrees): P2 => {
    const a = (degrees * Math.PI) / 180,
      c = Math.cos(a);
    return [
      c > 0 ? ridge + (half - ridge) * c ** 0.84 : ridge - ((ridge - gap) * c) / Math.cos(TURN),
      rim + (crown - rim) * Math.sin(a) ** 0.8,
    ];
  });
  return [[0, rim - 1.4], [half * 0.92, rim - 1.4], ...over, [gap * 0.94, floor], [0, floor]];
};
/** Where the faces of a case lie: its crest line, its inner edge and the floor of the gap. */
const INNER = 11,
  FLOOR = 13;

const under = [
  [0, 0.7, -0.9, -2.5, -1.7, 2],
  [1.4, 2, 0.4, -3.7, -1.6, 2.1],
  [6, 5.2, 2.7, -5.8, -1.4, 2.3],
  [14, 9, 5, -8, -1.2, 2.6],
  [24, 13.4, 7.2, -9.6, -1, 3],
  [36, 20, 7.6, -11, -1.6, 3.6],
  [56, 24.6, 7.6, -11.4, -2, 4.2],
  [84, 24, 7.4, -11.4, -2, 4.2],
  [102, 19.6, 6.4, -9.8, -1.6, 3.6],
  [111, 16.4, 5.6, -8.2, -1.4, 3.4],
];
const collar = [
  [15.4, 9.8, 5.6, -0.4, 1.4, 2.6],
  [17, 11.4, 8, -1, 1.6, 2.7],
  [22, 15.4, 10.8, -1.8, 1.8, 2.8],
  [28, 19, 12.4, -2, 1.8, 2.8],
  [31.6, 20, 12.4, -2, 1.8, 2.8],
];

export function geometry(coat: Coat = fresh) {
  const y = yard(120),
    { m, pen, x } = y;
  const at = (s: number, v: number, z: number, out: Vec3 = [0, 0, 1]) => upright(y, s, v, z, out);
  const low = (s: number, v: number, z = -11.5) => at(s, v, z, [0, 0, -1]);
  const steelwork: Coat = coat.wear ? coat : { ...navy, plates: [shade, gray, gray, shade, gray, blue] };

  // ── The body ──
  const hold = hull(y, under, rounded(10));
  lay(hold, shade, { step: 4, bow: gray, tail: recess });
  plating(hold, steelwork, {
    seed: 'gunship hold',
    courses: [[-1.95, 1.95], [2.05, 3.95], [4.05, 5.95], [6.05, 7.95], [8.05, 11.95]], // prettier-ignore
    from: 1.6,
    to: 110,
    long: 8.4,
    lift: [0.12, 0.34],
    gap: 0.22,
    corner: 0.7,
    step: 4,
    bare: [belt(hold, 40, 100, -10, -2.8), belt(hold, 7, 15, -3.6, 0.6)],
    bands: [[2, 6]],
  });
  for (const z of [-7.8, -4.8]) windows(hold, coat, { s: [41, 99], z, lift: 0.36, step: 6 });
  windows(hold, coat, { s: [7.6, 14.6], z: -1.6, lift: 0.3, step: 2 });

  // ── The collar ──
  // Its front edge is the bridge: one row of glass over the snout.
  const shield = hull(y, collar, rounded(10));
  lay(shield, coat.plates[0], { step: 2.5, bow: recess, tail: shade });
  plate(shield, { a: [16.1, 18], t: [5.4, 14.6], lift: [0.2, 0.45], tint: recess, step: 1, corner: 0.4 });
  for (const [i, t] of spread(10, 5.9, 10).entries())
    for (const side of t < 10 ? sides : [1])
      if (!coat.wear || i % 4 !== 1) panel(y, shield.spot(17.1, t, 0.32, side), 1.2, 0.9, [-0.2, 0.12], paint.window, { glow: 1.5 }); // prettier-ignore
  plating(shield, coat, { seed: 'gunship collar', courses: [[4.05, 5.95], [6.05, 7.95], [8.05, 11.95]], from: 18.3, to: 31, long: [24.6], lift: [0.14, 0.4], gap: 0.3, corner: 1.2, step: 3 }); // prettier-ignore
  plate(shield, { a: [18, 18.5], t: [4.4, 15.6], lift: [0.45, 0.45], tint: coat.trim, step: 1 });

  // ── The wing cases ──
  const wings = hull(y, cases, pair);
  lay(wings, (_, face) => (face < 2 ? shade : face >= INNER ? recess : coat.plates[0]), { step: 4, bow: shade, tail: shade }); // prettier-ignore
  const joints = [38, 48.4, 58.8, 69.2, 79.6, 90, 99];
  plating(wings, coat, {
    seed: 'gunship cases',
    courses: [[2.05, 3.95], [4.05, 5.95], [6.05, 7.95], [8.05, 10.95]], // prettier-ignore
    from: 28,
    to: 108,
    long: joints,
    lift: [0.16, 0.42],
    gap: 0.3,
    corner: 0.8,
    step: 4,
    bands: coat.wear ? [[59, 79]] : [[99, 108]],
  });
  // Thin gold lines run the length of a case, and one goes round its edge.
  for (const t of [4, 6, 8]) plate(wings, { a: [31, 106], t: [t - 0.028, t + 0.028], lift: [0.3, 0.3], tint: coat.trim, step: 4 }); // prettier-ignore
  plate(wings, { a: [28, 108.4], t: [1.86, 2.04], lift: [0.3, 0.3], tint: coat.trim, step: 4 });
  plate(wings, { a: [28, 108.4], t: [10.93, 11.05], lift: [0.3, 0.3], tint: coat.trim, step: 4 });
  for (const side of sides) {
    for (const [i, s] of joints.entries()) lamp(y, wings.spot(s + 1, 3, 0.4, side), 0.7, paint.engine, coat, i);
    if (!coat.wear) crest(y, wings.spot(64, 5, 0.46, side), 6.4, coat);
  }
  // Between them lies the long trench of the back, with its ducts and lamps.
  for (const [i, s] of spread(9, 42, 104).entries()) {
    const deck = wings.point(s, FLOOR)[2];
    m.box(x(s), 0, deck + 0.3, 2.6, wings.point(s, INNER)[1] * 1.5, 0.9, i % 3 === 1 ? coat.band : gray);
    lamp(y, at(s + 3, 0, deck), 0.8, paint.window, coat, i);
  }

  // ── The horns ──
  for (const side of sides) {
    const path: [Vec3, number, number][] = [
      [[x(31), side * 13.4, 10.6], 2.5, 2.2],
      [[x(26), side * 14.6, 13.8], 1.8, 1.6],
      [[x(20), side * 16.4, 16.4], 1.2, 1.1],
      [[x(13), side * 18.8, 18.8], 0.8, 0.7],
      [[x(5), side * 21.6, 21.2], 0.2, 0.2],
    ];
    limb(y, path, [0, 0.96, -0.28 * side], gray, coat.trim);
    foot(y, at(31.4, side * 13.2, 12), 'XS', coat, 3);
    for (const [s, v, z, r] of [
      [24, 15.1, 14.8, 1.05],
      [17, 17.4, 17.5, 0.8],
      [10.4, 19.7, 19.6, 0.6],
    ])
      block(pen, [x(s) - 0.35, x(s) + 0.35], [side * v - r, side * v + r], [z - r * 0.9, z + r * 0.9], coat.trim, { cut: r * 0.5 }); // prettier-ignore
  }

  // ── The guns stand on ──
  for (const side of sides) {
    foot(y, at(45, side * 16, 16.9), 'S', coat, 2.4);
    foot(y, at(80, side * 17.2, 16.3), 'S', coat, 2.4);
    foot(y, low(33.4, side * 8, -11.7), 'S', steelwork, 1.8);
    foot(y, low(93.4, side * 8.4, -11.9), 'S', steelwork, 2);
  }
  foot(y, at(27, 0, 13.1), 'S', coat, 1.6);

  // ── The belly ──
  panel(y, low(75, 0, -11.75), 17, 10.4, [-0.6, 0.02], shade, { round: 0.5 });
  for (const s of [67, 83]) panel(y, low(s, 0, -11.75), 0.5, 9.6, [0, 0.14], coat.trim);
  for (const [i, side] of [...sides, ...sides].entries()) lamp(y, low(i < 2 ? 65.6 : 84.4, side * 4.6, -11.7), 0.7, paint.window, coat, i); // prettier-ignore
  for (const side of sides) {
    panel(y, low(52, side * 9.8, -11.75), 13.4, 8.4, [-0.6, 0.02], shade, { round: 0.6 });
    // Pipes from the tanks to the engines, with a valve box on each.
    for (const [v, r, tint] of [
      [15.2, 0.42, gray],
      [16.3, 0.3, coat.trim],
      [17.1, 0.34, shade],
    ])
      pipe(pen, [[x(38), side * v, -11.2], [x(39), side * v, -12], [x(86), side * v, -12], [x(92), side * (v - 3), -11.6], [x(104), side * (v - 4), -9.4]], r, tint, { n: 7 }); // prettier-ignore
    for (const s of [45.4, 60, 70, 82]) block(pen, [x(s) - 1.1, x(s) + 1.1], [side * 16.2 - 1.8, side * 16.2 + 1.8], [-12.8, -11], s === 60 ? coat.band : gray, { cut: 0.3 }); // prettier-ignore
    // Six feet, folded: she can stand on a moon.
    for (const s of [24.6, 62, 100]) {
      const [v, z] = [s < 30 ? 2.6 : s > 90 ? 13.4 : 20, s < 30 ? -9.4 : s > 90 ? -9.2 : -10.4];
      limb(y, [[[x(s - 3), side * v, z], 2, 1.6], [[x(s + 1), side * (v + 0.6), z - 2.4], 1.4, 1.2], [[x(s + 3), side * (v + 0.8), z - 3.2], 1.2, 1]], [0, 1, 0], gray, shade); // prettier-ignore
      panel(y, low(s + 3, side * (v + 0.8), z - 3.4), 4.4, 3, [-0.4, 0.5], shade, { round: 1, bevel: 0.14 });
    }
    // The airlock behind the collar, with a lamp on each side of the door.
    const lock = hold.spot(33, 4.7, 0.3, side);
    panel(y, lock, 3, 3, [-0.3, 0.2], coat.trim, { round: 0.6 });
    panel(y, lock, 2.4, 2.4, [0, 0.3], recess, { round: 0.4 });
    for (const e of sides) lamp(y, moved(y, lock, e * 2.3, 0), 0.6, paint.window, coat, e + 1);
  }

  // ── The engines ──
  block(pen, [x(113), x(106)], [-16, 16], [-7.4, 6.6], shade, { cut: 2 });
  const list = [-12, -4, 4, 12]
    .map((v) => [v, -3.1])
    .concat([
      [-8, 3.9],
      [0, 3.9],
      [8, 3.9],
    ]) // prettier-ignore
    .map(([v, z]) => ({ s: 120, y: v, z, r: 3.3, long: 8.5 }));
  engines(y, list, coat.wear ? coat : steelwork, { glow: 0xff8a2e });
  for (const side of sides) lamp(y, upon(y, 113, side * 14.4, 3.4, [-1, 0, 0]), 0.9, paint.warn, coat, side + 1);
  return y.done();
}
