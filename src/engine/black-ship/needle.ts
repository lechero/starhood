import type { Vec3 } from '../../lib/astro/kepler';
import { pipe } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, yard, type Cut } from '../new-species/craft-kit';
import { feather, glazed, jet, line, other, paint, pinion, plume, pod } from './ykanti-kit';

// The Needle, 22 m, in metres. A heron in flight: a long beak that is split
// like the neck of the great ship, a small round body, real wings that sweep
// back, and a tail of six feathers. Her pilot is 1.2 m tall and sits on a seat
// with a slot for the tail, so the cockpit is short and high.
const spine: Cut[] = [
  [5, 0.05, -0.06, -0.26, -0.16, 2, 0],
  [5.6, 0.32, 0.12, -0.36, -0.12, 2, 0],
  [7, 0.66, 0.44, -0.52, -0.06, 2.1, 0],
  [9, 0.98, 0.66, -0.68, -0.02, 2.2, 0],
  [11.5, 1.12, 0.72, -0.74, 0, 2.3, 0],
  [14.5, 0.96, 0.62, -0.62, 0, 2.2, 0],
  [17.4, 0.56, 0.42, -0.38, 0.02, 2, 0],
  [19.4, 0.2, 0.2, -0.14, 0.03, 2, 0],
  [20.2, 0.02, 0.05, 0.01, 0.03, 2, 0],
];
const tip: Cut[] = [
  [0, 0.006, -0.194, -0.206, -0.2, 2, 0],
  [0.5, 0.055, -0.145, -0.255, -0.2, 2, 0],
  [1.6, 0.14, -0.09, -0.3, -0.195, 2, 0],
  [2.5, 0.24, -0.06, -0.32, -0.19, 2, 0],
  [3, 0.2, -0.1, -0.28, -0.19, 2, 0],
  [3.2, 0.02, -0.18, -0.2, -0.19, 2, 0],
];
const half: Cut[] = [
  [2.2, 0.07, -0.1, -0.28, -0.19, 2.2, 0],
  [3.6, 0.09, -0.02, -0.33, -0.17, 2.2, 0],
  [5.4, 0.12, 0.1, -0.38, -0.14, 2.2, 0],
  [7.2, 0.1, 0.16, -0.4, -0.12, 2.2, 0],
];
const dome: Cut[] = [
  [6.5, 0.03, 0.34, 0.2, 0.28, 2, 0],
  [7.05, 0.28, 0.74, 0.2, 0.34, 2, 0],
  [7.9, 0.43, 1.08, 0.2, 0.42, 2.1, 0],
  [8.7, 0.45, 1.14, 0.2, 0.44, 2.1, 0],
  [9.8, 0.36, 0.96, 0.2, 0.42, 2, 0],
  [11.6, 0.05, 0.68, 0.2, 0.4, 2, 0],
];
const nacelle: Cut[] = [
  [11.1, 0.4, 0.36, -0.44, -0.04, 2, 0],
  [12, 0.58, 0.52, -0.58, -0.04, 2, 0],
  [13.4, 0.6, 0.54, -0.6, -0.04, 2, 0],
  [16, 0.47, 0.43, -0.49, -0.04, 2, 0],
  [16.8, 0.42, 0.38, -0.46, -0.04, 2, 0],
];
const cheek: Cut[] = [
  [8.1, 0.44, 0.18, -0.72, -0.25, 3, 0],
  [8.5, 0.5, 0.26, -0.78, -0.25, 3, 0],
  [10, 0.5, 0.26, -0.76, -0.24, 2.8, 0],
  [12.6, 0.1, 0, -0.4, -0.2, 2, 0],
];

/** How far the ground is under her middle line when she stands. */
export const FLOOR = 2.7;
/** In flight, or on the ground. */
export function geometry(landed = false) {
  const y = yard(22),
    hull = body(y, spine),
    glass = body(y, dome);
  glazed(y, hull, { step: 0.8, n: 28 });
  glazed(y, body(y, tip), { step: 0.5, n: 16, tip: [0.95, paint.red] });
  for (const side of sides) glazed(y, body(y, half, side * 0.17), { step: 1, n: 12 });

  // ── The cockpit ──
  glazed(y, glass, { step: 0.4, n: 20, coats: [[0, 0x1b2446]] });
  line(y, glass, [6.7, 11.5], 0.25, 0.09);
  for (const s of [7.3, 9.3]) feather(y, glass, [s, s + 0.09], [0.005, 0.495], { tint: paint.gold, rows: 1, across: 10, high: 0.02 }); // prettier-ignore
  feather(y, glass, [9.38, 11.4], (u) => [0.02 + 0.17 * u, 0.48 - 0.17 * u], { tint: paint.white, high: 0.02, across: 7, rows: 6 }); // prettier-ignore

  // ── The body ──
  // Three feathers lie over each shoulder, and one long one down the back.
  for (const [s0, s1, t0, t1] of [
    [9.4, 13.4, 0.03, 0.1],
    [10.9, 15.2, 0.09, 0.16],
    [12.3, 17.2, 0.15, 0.22],
  ]) {
    const span = (u: number): [number, number] => {
      const slim = Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * u)) ** 0.6;
      const middle = (t0 + t1) / 2,
        wide = ((t1 - t0) / 2) * slim;
      return [middle - wide, middle + wide];
    };
    feather(y, hull, [s0, s1], span, { rows: 7, across: 2, width: 0.05 });
    feather(y, hull, [s0, s1], (u) => other(span(u)), { rows: 7, across: 2, width: 0.05 });
  }
  line(y, hull, [11.8, 19.6], 0.25, 0.07);

  for (const side of sides) {
    // ── The wings ──
    const flat: Vec3 = [0, side * 0.06, 1],
      rib = (out: number, lead: number, trail: number, thick: number, z: number): [number, Vec3, Vec3, number] =>
        [out, [lead, side * out, z], [trail, side * out, z], thick]; // prettier-ignore
    plume(
      y,
      [
        rib(0.7, 9.4, 14.8, 0.34, 0.02),
        rib(1.8, 10.6, 15, 0.28, 0),
        rib(3.4, 12.6, 15.7, 0.2, -0.1),
        rib(5, 14.8, 16.8, 0.13, -0.2),
        rib(6.3, 16.7, 18, 0.08, -0.28),
        rib(7, 18.05, 18.6, 0.03, -0.32),
      ],
      flat,
      { under: paint.keel, tip: [6.62, paint.red], step: 0.9 },
    );
    // Three primaries reach out behind the wing, as on any large bird.
    for (const [v, s, back] of [
      [3.3, 15, 2],
      [4.5, 16, 2],
      [5.6, 17, 1.9],
    ])
      pinion(y, [s, side * v, -0.12 - 0.03 * v], [s + back, side * (v + 0.75), -0.14 - 0.035 * v], 0.62, flat, { under: paint.keel, thick: 0.07 }); // prettier-ignore

    // ── The tail: three feathers on each side ──
    for (const [i, tail] of [
      [22, side * 0.42, 0.05],
      [21.5, side * 1.6, 0.02],
      [20.6, side * 2.6, -0.04],
    ].entries())
      pinion(y, [17.2 - 0.5 * i, side * (0.22 + 0.16 * i), 0.1 - 0.02 * i], tail as Vec3, 0.85, [0, side * 0.05 * i, 1], { under: paint.keel, thick: 0.1, bow: [0, side * -0.12 * i, 0] }); // prettier-ignore

    // ── Engine, pod and gun ──
    const drive = body(y, nacelle, side * 1.62);
    glazed(y, drive, { step: 0.9, n: 20 });
    pod(y, [10.75, side * 1.62, -0.04], 0.5, { long: 1.5, n: 12 });
    jet(y, [17.5, side * 1.62, -0.04], 0.42, 0.9, { n: 16 });
    const outer = (u: number): [number, number] => [0.02 + 0.05 * u, 0.17 - 0.02 * u];
    feather(y, drive, [12.3, 15.9], (u) => (side > 0 ? outer(u) : other(outer(u))), { width: 0.05 });
    const root = body(y, cheek, side * 1.02);
    glazed(y, root, { step: 0.8, n: 16, ends: true });
  }

  // ── The crest: three feathers in a fan ──
  for (const lean of [-0.42, 0, 0.42]) {
    const high = lean ? 1.9 : 2.5;
    pinion(
      y,
      [14.4, lean * 0.5, 0.45],
      [lean ? 18.6 : 19.4, lean * 2.9, 0.62 + high],
      lean ? 0.95 : 1.15,
      [0, Math.cos(lean), Math.sin(lean) * -1],
      { thick: 0.12, bow: [0.35, 0, -0.18], tip: lean ? undefined : [0.93, paint.red] },
    );
  }

  // She lands on the feet of a bird. In flight they lie folded on her belly.
  for (const side of sides) {
    const hip: Vec3 = [y.x(12.9), side * 0.42, -0.6],
      knee: Vec3 = landed ? [y.x(14.3), side * 1.3, -1.5] : [y.x(14.6), side * 0.5, -0.82],
      ankle: Vec3 = landed ? [y.x(12.7), side * 1.5, -FLOOR + 0.12] : [y.x(12.4), side * 0.46, -0.9];
    pipe(y.pen, [hip, knee, ankle], landed ? 0.1 : 0.07, paint.metal, { n: 8 });
    for (const toe of [-0.22, 0, 0.22]) {
      const v = side * 0.46 + toe * 0.8;
      const [joint, claw]: Vec3[] = landed
        ? [[y.x(11.9), side * 1.5 + toe * 1.9, -FLOOR + 0.16], [y.x(11.2), side * 1.5 + toe * 3.2, -FLOOR]]
        : [[y.x(11.7), v, -0.86], [y.x(11.1), v + toe * 0.4, -0.8]]; // prettier-ignore
      pipe(y.pen, [ankle, joint, claw], landed ? 0.07 : 0.045, paint.gold, { n: 6 });
    }
    // A fourth toe points back, or she would tip over on her tail.
    if (landed) pipe(y.pen, [ankle, [y.x(13.5), side * 1.55, -FLOOR]], 0.07, paint.gold, { n: 6 });
  }
  return y.done();
}
