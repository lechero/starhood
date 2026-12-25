import type { Vec3 } from '../../lib/astro/kepler';
import { ball, door, extrude, hoop, pipe, railing, rod, spread, tube, windows, type Span } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, lay, moved, panel, thousandths, upon, upright, yard, type Yard } from './craft-kit';
import { hatch, hullNumber, jet, paint, turretPad, type Place } from './us-kit';

// The MAC defense platform, 400 m: a gun with a station bolted round it. She
// is made of six kinds of module, and each one is small enough for the hold
// of a freighter: five barrel sections, eight power blocks, eight radiators,
// one breech, four thruster arms and one control pod. Every module carries
// its kind and its number, and every joint shows its bolts. One metre is one
// hull unit. The gun is a part, so the barrel sections are open frames.
const COIL = 0x6fc8ff;
/** Radius of the barrel frames, which clears the cradle of the gun. */
const FRAME = 17;
const RING: Span = [124, 196],
  BREECH: Span = [242, 330],
  ARMS = 342;

/** Out from the axis of the gun, at an angle from port. */
const ray = (a: number): Vec3 => [0, Math.cos(a), Math.sin(a)];
const quarter = (i: number) => (i * Math.PI) / 2;
const spot = (y: Yard, s: number, r: number, a: number): Vec3 => [y.x(s), r * Math.cos(a), r * Math.sin(a)];
const facing = (y: Yard, s: number, r: number, a: number) => upright(y, s, r * Math.cos(a), r * Math.sin(a), ray(a));
/** The sign of a module: its kind and its number, upright from either side. */
const label = (y: Yard, s: number, r: number, a: number, text: string, size: number) =>
  hullNumber(y.b, upon(y, s, r * Math.cos(a), r * Math.sin(a), ray(a)), text, thousandths(y, size));
const octagon = (r: number) =>
  [
    [1, 0.5],
    [0.5, 1],
    [-0.5, 1],
    [-1, 0.5],
    [-1, -0.5],
    [-0.5, -1],
    [0.5, -1],
    [1, -0.5],
  ].map(([v, w]) => [v * r, w * r]);

/** Two flanges face to face, with their bolts and four clamps. */
function joint(y: Yard, s: number, r: number, bolts = 16) {
  for (const side of sides)
    hoop(y.pen, 'x', [y.x(s) + side * 0.8, 0, 0], r, 3.8, 1.3, side > 0 ? paint.pale : paint.weathered, { n: 32 });
  for (let i = 0; i < bolts; i++) {
    const p = spot(y, s, r + 0.9, ((i + 0.5) * Math.PI * 2) / bolts);
    y.m.box(p[0], p[1], p[2], 4, 0.9, 0.9, paint.deep);
  }
  for (let i = 0; i < 4; i++)
    panel(y, facing(y, s, r + 1.6, quarter(i)), 5.4, 4.6, [-1.5, 1.3], paint.weathered, { round: 0.5, bevel: 0.4 });
}

/** 1. The barrel section, 40 m: four braced beams between two flanges, with coolant lines. */
function barrel(y: Yard, s0: number, number: number) {
  const { pen, x } = y;
  joint(y, s0 + 2.7, FRAME);
  for (let i = 0; i < 4; i++) {
    const a = quarter(i + 0.5);
    panel(y, facing(y, s0 + 20, FRAME, a), 38, 4.4, [-1.7, 1.9], paint.plate, { round: 0.6, bevel: 0.7 });
    const cover = i % 2 ? paint.weathered : paint.pale;
    panel(y, facing(y, s0 + 20, FRAME + 1.9, a), 17, 2.8, [-0.2, 0.7], cover, { round: 0.5, bevel: 0.3 });
    // A brace across each bay, one way and then the other.
    for (const j of [0, 1, 2]) {
      const [from, to] = (i + j) % 2 ? [a, a + quarter(1)] : [a + quarter(1), a],
        s = s0 + 2 + j * 12.4;
      rod(pen, spot(y, s, FRAME, from), spot(y, s + 12, FRAME, to), 0.55, paint.weathered, { n: 6, open: true });
    }
  }
  for (const s of [14.2, 26.6]) hoop(pen, 'x', [x(s0 + s), 0, 0], FRAME, 1.6, 1.4, paint.deep, { n: 32 });
  for (const side of sides) {
    for (const v of sides) {
      const at = (s: number): Vec3 => [x(s), v * 3, side * (FRAME + 1)];
      rod(pen, at(s0), at(s0 + 40), 0.7, v > 0 ? paint.pale : paint.weathered, { n: 8 });
    }
    const a = side > 0 ? 0 : Math.PI;
    panel(y, facing(y, s0 + 20.4, FRAME, a), 10.6, 7, [-0.4, 0.9], paint.deep, { round: 0.8, bevel: 0.3 });
    label(y, s0 + 20.4, FRAME + 0.9, a, `1-${number}`, 4);
  }
}

/** 2. The power block, one of eight in a ring. */
function power(y: Yard, i: number) {
  const a = (i * Math.PI) / 4,
    [c, d] = [Math.cos(a), Math.sin(a)],
    [s0, s1] = RING;
  // From along the ray and across it to y and z.
  const turned = (r: number, w: number) => [r * c - w * d, r * d + w * c];
  const wedge = [
    [30, -11.4],
    [51, -20],
    [57, -14],
    [57, 14],
    [51, 20],
    [30, 11.4],
  ].map(([r, w]) => turned(r, w));
  extrude(y.pen, 'x', wedge, [y.x(s1), y.x(s0)], i % 2 ? paint.plate : paint.weathered, { cut: 2.4, cap: paint.deep });
  // The bands of the crate it came in, and its lids.
  for (const s of [132, 160, 188])
    panel(y, facing(y, s, 57, a), 4, 30, [-1, 1.2], paint.pale, { round: 0.6, bevel: 0.5 });
  // Charge shows through slots in both ends.
  for (const side of sides)
    for (const w of [-8, 0, 8]) {
      const [v, z] = turned(42, w);
      const slot: Place = {
        ...upright(y, side > 0 ? s0 : s1, v, z, [side, 0, 0]),
        f: ray(a),
        l: [0, -d * side, c * side],
      };
      panel(y, slot, 18, 4.4, [-0.5, 0.35], paint.recess, { round: 0.7 });
      panel(y, slot, 14.5, 1.5, [-0.5, 0.5], COIL, { round: 0.6, glow: 0.9 });
    }
  // Bolted plates join it to the next block, and spokes to the barrel.
  const next = a + Math.PI / 8;
  for (const s of [136, 184]) {
    const tie = facing(y, s, 47.5, next);
    panel(y, tie, 9, 9, [-3, 1.4], paint.pale, { round: 1, bevel: 0.6 });
    for (const f of sides) for (const l of sides) panel(y, moved(y, tie, 3 * f, 3 * l), 1, 1, [1, 2], paint.deep);
    rod(y.pen, spot(y, s, FRAME + 1, next), spot(y, s, 34, next), 1.5, paint.deep, { n: 8 });
  }
}

/** 3. The radiator: four leaves on a pipe, one of a pair on every other power block. */
function radiator(y: Yard, i: number, side: number) {
  const { b, pen, x } = y,
    [c, d] = [Math.cos(quarter(i)), Math.sin(quarter(i))];
  const to = (at: number, r: number, off = 0): Vec3 => {
    const w = side * 8 + off;
    return [at, r * c - w * d, r * d + w * c];
  };
  for (const s of [139, 160, 181]) rod(pen, to(x(s), 56), to(x(s), 63), 1.1, paint.weathered, { n: 8 });
  rod(pen, to(x(129), 63), to(x(191), 63), 1.7, paint.pale, { n: 10 });
  for (const s of [136.4, 152.1, 167.9, 183.6]) {
    const leaf = (off: number) =>
      [
        [-7.3, 63],
        [7.3, 63],
        [7.3, 87.5],
        [4.8, 90],
        [-4.8, 90],
        [-7.3, 87.5],
      ].map(([f, r]) => to(x(s) + f, r, off));
    b.loft([leaf(-0.5), leaf(0.5)], paint.plate, paint.deep);
    for (const off of [-0.55, 0.55])
      for (const f of [-4.4, 0, 4.4])
        rod(pen, to(x(s) + f, 64, off), to(x(s) + f, 87, off), 0.32, paint.pale, { n: 4, open: true });
  }
}

/** 4. The breech, with the slugs that wait to be loaded and the cables from the ring. */
function breech(y: Yard) {
  const { b, m, pen, x } = y,
    [s0, s1] = BREECH;
  extrude(pen, 'x', octagon(27), [x(s1), x(s0)], paint.deep, { cut: 3 });
  for (const s of [246, 286, 326]) extrude(pen, 'x', octagon(29.4), [x(s + 3), x(s - 3)], paint.pale, { cut: 1 });
  for (const s of [266, 306])
    for (let i = 0; i < 8; i++)
      // The corners of the octagon lie nearer the axis than its sides.
      panel(
        y,
        facing(y, s, i % 2 ? 28.6 : 27, (i * Math.PI) / 4),
        30,
        i % 2 ? 16 : 23,
        [-1, 1.3],
        (i + s) % 3 ? paint.plate : paint.weathered,
        { round: 2, bevel: 0.7 },
      );
  for (const side of sides) {
    label(y, 266, 28.3, side > 0 ? 0 : Math.PI, '4-1', 9);
    for (const z of [-7, 0, 7]) {
      const slug = [
        [x(318), 2.4],
        [x(301), 2.4],
        [x(296), 1.2],
      ];
      tube(pen, slug, [paint.weathered, paint.pale], { y: side * 31.4, z, n: 14 });
      for (const s of [302, 315]) hoop(pen, 'x', [x(s), side * 31.4, z], 2.9, 0.9, 1.4, paint.deep, { n: 14 });
    }
    for (const s of [302, 315]) m.box(x(s), side * 29.4, 0, 1.4, 2.6, 19, paint.deep);
    for (const [z, r] of [
      [14, 1.5],
      [-14, 1.5],
      [18, 0.9],
      [-18, 0.9],
    ]) {
      const cable: Vec3[] = [
        [x(194), side * 34, z * 1.3],
        [x(214), side * 34, z * 1.3],
        [x(228), side * 21, z],
        [x(245), side * 21, z],
      ];
      pipe(pen, cable, r, r > 1 ? paint.deep : paint.weathered, { n: 8 });
    }
  }
  // Two free beds, below.
  for (const s of [266, 306])
    turretPad(b, upright(y, s, 0, -30, [0, 0, -1]), 'M', y.metres, { drop: thousandths(y, 3) });
}

/** 5. The thruster arm. Four of them turn the whole platform to aim. */
function arm(y: Yard, i: number) {
  const { b, pen, x } = y,
    pod = facing(y, ARMS, 74, quarter(i + 0.5)),
    { l, u } = pod;
  // A section across the arm, so far out, half as long and half as wide.
  const cut = (r: number, long: number, wide: number) =>
    [
      [-long, -wide],
      [long, -wide],
      [long, wide],
      [-long, wide],
    ].map(([f, w]): Vec3 => [x(ARMS) + f, r * u[1] + w * l[1], r * u[2] + w * l[2]]);
  b.loft([cut(24, 9, 6), cut(52, 7, 4.4), cut(76, 6, 3.6)], paint.plate, paint.deep);
  b.loft([cut(30, 9.3, 6.4), cut(32.6, 9.3, 6.4)], paint.pale);
  b.loft([cut(52, 7.7, 5.1), cut(54.6, 7.7, 5.1)], paint.pale);
  for (const side of sides) {
    const run = (r: number): Vec3 => [x(ARMS) + side * (10 - r * 0.045), r * u[1], r * u[2]];
    rod(pen, run(27), run(78), 0.8, paint.weathered, { n: 8 });
  }
  // The pod: jets fore, aft and to both sides.
  panel(y, pod, 36, 19, [0, 21], paint.plate, { round: 4, bevel: 3 });
  panel(y, pod, 39, 21.4, [6, 10], paint.deep, { round: 4.6, bevel: 0.6 });
  panel(y, moved(y, pod, 0, 0, 20), 20, 11, [-0.5, 2], paint.weathered, { round: 2, bevel: 0.6 });
  const back = (v: Vec3, side: number) => v.map((n) => n * side) as Vec3;
  for (const side of sides) {
    for (const w of [-4.7, 4.7]) {
      const { o } = moved(y, pod, side * 18.4, w, 14.6);
      jet(b, { o, f: u, l: back(l, side), u: [side, 0, 0] }, thousandths(y, 3), { n: 12 });
    }
    for (const f of [-9, 9]) {
      const { o } = moved(y, pod, f, side * 9.8, 14.6);
      jet(b, { o, f: [1, 0, 0], l: back(u, -side), u: back(l, side) }, thousandths(y, 2.8), { n: 12 });
    }
  }
  // Her number reads outward along the arm, on both of its faces.
  for (const side of sides) {
    const { o } = moved(y, pod, 0, side * 4.1, -11);
    hullNumber(b, { o, f: u, l: [side, 0, 0], u: back(l, side) }, `5-${i + 1}`, thousandths(y, 6));
  }
}

/** 6. The control pod: a cabin for six on a short trunk. Nobody lives here. */
function control(y: Yard) {
  const { b, m, pen, x } = y,
    Z = 41;
  panel(y, upright(y, 286, 0, 28, [0, 0, 1]), 15, 12, [0, 9], paint.deep, { round: 2, bevel: 0.6 });
  const cabin = body(y, [
    [272.6, 4.4, Z + 0.6, Z - 3, Z - 1.4, 4, 0.2],
    [276, 6.8, Z + 3.4, Z - 4.6, Z - 0.6, 5, 0.2],
    [281, 7.5, Z + 4.2, Z - 5, Z - 0.4, 6, 0],
    [295, 7.5, Z + 4.2, Z - 5, Z - 0.4, 6, 0],
    [301, 6, Z + 2.6, Z - 4, Z - 0.6, 5, 0],
  ]);
  const coat = (_: number, turn: number) => (turn > 0.5 ? paint.plate : paint.pale);
  lay(y, cabin, coat, { step: 1, seams: [280, 296], seam: 0.25, bow: paint.deep, tail: paint.deep });
  // The watch looks along the barrel, and a row of windows runs down each side.
  for (const turn of spread(4, 0.17, 0.33))
    panel(y, cabin.spot(275, turn), 1.7, 1.7, [-0.6, 0.2], paint.window, { round: 0.2, glow: 1.2 });
  for (const side of sides) {
    windows(pen, 5, [x(294.4), x(283.4)], side * 7.55, Z + 1);
    hullNumber(b, upon(y, 289, side * 7.52, Z - 2.2, [0, side, 0]), '6-1', thousandths(y, 2));
    railing(pen, [[x(274), side * 9, 29.4], [x(300), side * 9, 29.4]]); // prettier-ignore
    rod(pen, [x(284), side * 7, Z + 3.6], [x(284), side * 7, Z + 13], 0.2, paint.weathered, { n: 6 });
    m.box(x(284), side * 7, Z + 13.2, 0.5, 0.5, 0.5, paint.dock, 1.6);
  }
  door(pen, [x(278.4), 0, 29.4], 'x', 1);
  // The airlock on the roof, and a dish that looks for targets.
  hatch(b, upright(y, 290, 0, Z + 4.2, [0, 0, 1]), thousandths(y, 2.2));
  rod(pen, [x(298), 0, Z + 3], [x(298), 0, Z + 9], 0.5, paint.deep, { n: 8 });
  const dish = [
    [x(298.6), 0.4],
    [x(297.6), 2.6],
    [x(296.4), 3.8],
  ];
  tube(pen, dish, paint.pale, { z: Z + 10, n: 18, hole: 3.3, deep: 0.8, floor: 0.6, ends: 'last' });
  ball(pen, x(295.4), 0, Z + 10, 0.5, paint.window, 1.2, 8);
}

export function geometry() {
  const y = yard(400),
    { m, pen, x } = y;
  [0, 40, 80, 200, 352].forEach((s, i) => barrel(y, s, i + 1));
  for (let i = 0; i < 8; i++) power(y, i);
  for (let i = 0; i < 4; i++) for (const side of sides) radiator(y, i, side);
  for (const s of [136, 184]) joint(y, s, FRAME, 24);
  // The bed under the breech of the gun, and the line of slugs that feeds it.
  panel(y, upright(y, 146, 0, -12, [0, 0, 1]), 76, 24, [-3.4, 0], paint.deep, { round: 1.5, bevel: 0.8 });
  for (const side of sides) rod(pen, [x(112), side * 10, -14], [x(196), side * 10, -14], 1.6, paint.weathered);
  for (const [s0, s1] of [
    [184, 246],
    [346, 397],
  ]) {
    tube(pen, [[x(s1), 5], [x(s0), 5]], paint.deep, { n: 20 }); // prettier-ignore
    for (const s of spread(5, s0 + 6, s1 - 6)) hoop(pen, 'x', [x(s), 0, 0], 5.6, 1.6, 2.4, paint.plate, { n: 20 });
  }
  breech(y);
  extrude(pen, 'x', octagon(25), [x(352), x(332)], paint.weathered, { cut: 2 });
  joint(y, 331.4, 25, 24);
  for (let i = 0; i < 4; i++) arm(y, i);
  control(y);

  // The mouth, and at the stern the dock for the ship that brings the slugs.
  hoop(pen, 'x', [x(0.8), 0, 0], FRAME, 5, 1.6, paint.pale, { n: 32 });
  hoop(pen, 'x', [x(398.6), 0, 0], 13, 6, 2.8, paint.plate, { n: 32 });
  tube(pen, [[x(400), 9.6], [x(396), 9.6]], paint.recess, { n: 24 }); // prettier-ignore
  for (let i = 0; i < 8; i++) {
    const p = spot(y, 399.6, 13, (i * Math.PI) / 4);
    m.box(p[0], p[1], p[2], 0.8, 1.3, 1.3, i % 2 ? paint.window : paint.dock, 1.5);
  }
  for (let i = 0; i < 4; i++) {
    const p = spot(y, 1, FRAME + 3.2, quarter(i + 0.5));
    m.box(p[0], p[1], p[2], 1.4, 1.4, 1.4, paint.dock, 1.6);
  }
  return y.done();
}
