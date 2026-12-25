import type { Vec3 } from '../../lib/astro/kepler';
import { sides, type P2 } from '../hull-kit';
import { body, intake, lay, lid, strip, wing, yard, type Body, type Rib } from '../new-species/craft-kit';

// The Tilgor Alliance fighter, 20 m: smooth and white, and made like a good
// car. Her pilot looks outside through a long dark window. Two arms bend out
// and down like the wings of a gull, and each ends in an engine pod. Each
// member of the Alliance flies its own ships, so she sets no kit. Everything
// is in metres, and a station is counted from the bow.
const white = 0xe4e8ec,
  shade = 0xc6ccd3,
  line = 0x8f98a2,
  dark = 0x1b2027,
  glass = 0x0c1119,
  blue = 0x4fb0ff,
  core = 0xe6f5ff;

/** Points around a pod. */
const AROUND = 28;
/** How far out the middle of a pod is, and how high. */
const POD = { y: 7.32, z: -1.5 };

/** The arm: out along it, leading and trailing station, thickness, y and z. */
const arm: Rib[] = [
  [0, 6.7, 16.9, 0.95, 0.9, 0.12],
  [1.3, 8.1, 16.7, 0.86, 2.1, 0.5],
  [2.7, 9.6, 16.5, 0.7, 3.5, 0.66],
  [4.2, 10.7, 16.5, 0.56, 4.9, 0.32],
  [5.7, 11.3, 16.6, 0.5, 6.1, -0.52],
  [6.9, 11.6, 16.7, 0.5, 6.9, -1.32],
];

/** Rings that go into a pod from one of its ends: how wide, and how deep. */
const duct = (form: Body, s: number, ahead: 1 | -1) => {
  const edge = Array.from({ length: AROUND }, (_, i) => form.point(s, i / AROUND)),
    middle = [1, 2].map((k) => edge.reduce((sum, p) => sum + p[k] / AROUND, 0));
  return (k: number, inward: number) =>
    edge.map(([a, v, z]): Vec3 => [a - ahead * inward, middle[0] + (v - middle[0]) * k, middle[1] + (z - middle[1]) * k]); // prettier-ignore
};

export function geometry() {
  const y = yard(20),
    { m, x } = y;

  // The body: a drop with a sharp nose, wide and flat toward the stern.
  const hull = body(y, [
    [0, 0.05, -0.16, -0.24, -0.2, 2, 0],
    [0.35, 0.27, 0, -0.38, -0.19, 2, 0],
    [1.5, 0.62, 0.27, -0.54, -0.16, 2.1, 0],
    [3.6, 1.02, 0.6, -0.66, -0.1, 2.2, 0],
    [6.6, 1.4, 0.92, -0.74, -0.02, 2.3, 0],
    [10, 1.72, 1.04, -0.76, 0.04, 2.5, 0],
    [13.4, 2, 0.98, -0.72, 0.06, 2.8, 0],
    [16.4, 2.16, 0.8, -0.6, 0.06, 3.2, 0],
    [18.9, 2.08, 0.6, -0.44, 0.06, 3.6, 0],
  ]);
  lay(y, hull, (_, turn) => (turn > 0.55 && turn < 0.95 ? shade : white), { bow: white, step: 0.8, n: 36 });

  // One long window. It begins low on the nose and ends behind the seat.
  const window = body(y, [
    [2.1, 0.06, 0.36, 0.1, 0.2, 2, 0],
    [3, 0.42, 0.66, 0, 0.26, 2, 0],
    [4.8, 0.7, 1.12, 0, 0.36, 2.1, 0],
    [6.9, 0.78, 1.46, 0, 0.46, 2.2, 0],
    [8.8, 0.72, 1.5, 0, 0.5, 2.2, 0],
    [10.8, 0.5, 1.3, 0, 0.5, 2.1, 0],
    [12.4, 0.08, 1, 0.3, 0.5, 2, 0],
  ]);
  lay(y, window, glass, { step: 0.6, n: 32 });
  // A white back closes over its after end, and two thin frames cross it.
  strip(y, window, [9.7, 12.4], [0.02, 0.48], white, { lift: 0.03 });
  strip(y, window, [9.6, 9.72], [0.02, 0.48], line, { lift: 0.035 });
  strip(y, window, [5.3, 5.37], [0.04, 0.46], line, { lift: 0.012 });

  // Soft gray lines, where one panel meets the next.
  for (const s of [1.5, 5.6, 9.4, 13.2, 16.6]) strip(y, hull, [s, s + 0.03], [0.5, 1], line, { lift: 0.006 });
  for (const s of [13.2, 16.6]) strip(y, hull, [s, s + 0.03], [0, 0.5], line, { lift: 0.006 });
  for (const t of [0.46, 0.01]) strip(y, hull, [0.9, 18.6], [t, t + 0.028], shade, { lift: 0.008, along: 0.7 });
  for (const t of [0.688, 0.8]) strip(y, hull, [3, 17], [t, t + 0.006], line, { lift: 0.006, along: 0.7 });
  for (const t of [0.17, 0.324]) strip(y, hull, [12.6, 18], [t, t + 0.006], line, { lift: 0.006, along: 0.7 });

  for (const side of sides) {
    wing(y, arm.map(([out, lead, trail, thick, v, z]): Rib => [out, lead, trail, thick, side * v, z]), [0, 0, 1],
      (out, chord, top) => (chord < 0.03 ? shade : chord > 0.76 && out > 2.7 && out < 5.7 ? shade : top ? white : shade), { hinge: 0.8, step: 0.55 }); // prettier-ignore

    const pod = body(
      y,
      [
        [10.1, 0.56, POD.z + 0.52, POD.z - 0.56, POD.z, 2.1, -0.22],
        [11, 0.72, POD.z + 0.68, POD.z - 0.74, POD.z, 2.1, -0.1],
        [13, 0.86, POD.z + 0.82, POD.z - 0.88, POD.z, 2.1, 0],
        [15.6, 0.82, POD.z + 0.76, POD.z - 0.82, POD.z, 2.1, 0],
        [17.6, 0.62, POD.z + 0.58, POD.z - 0.6, POD.z, 2, 0],
        [18.6, 0.5, POD.z + 0.48, POD.z - 0.48, POD.z, 2, 0],
      ],
      side * POD.y,
    );
    lay(y, pod, (_, turn) => (turn > 0.56 && turn < 0.94 ? shade : white), { step: 0.7, n: AROUND });
    strip(y, pod, [13.4, 13.43], [0, 1], line, { lift: 0.006 });
    strip(y, pod, [16.4, 16.43], [0, 1], line, { lift: 0.006 });
    // The intake is dark, with a blue ring deep inside it.
    intake(y, pod, 1.1, 0.12, AROUND);
    const mouth = duct(pod, 10.1, 1);
    m.shell([mouth(0.8, 0.86), mouth(0.62, 0.9)], blue, { glow: 0.9 });
    // The exhaust: a pale lip, a dark throat and the same blue.
    const tail = duct(pod, 18.6, -1);
    m.shell([tail(1, 0), tail(0.98, -0.12), tail(0.86, -0.1)], line);
    m.shell([tail(0.86, -0.1), tail(0.74, 0.5)], dark);
    m.shell([tail(0.74, 0.5), tail(0.4, 0.55)], blue, { glow: 1.2 });
    lid(m, tail(0.4, 0.55), core, 2);
  }

  // The broad low engine between the arms: one slot from side to side, cut by
  // four vanes, under a white lip that ends her.
  const slot = (k: number, high: number, s: number, z = 0.05): Vec3[] =>
    ([[1, -0.5], [1, 0.5], [0.86, 1], [-0.86, 1], [-1, 0.5], [-1, -0.5], [-0.86, -1], [0.86, -1]] as P2[]).map(([v, w]) => [x(s), v * k, z + w * high]); // prettier-ignore
  m.shell([slot(2.02, 0.5, 18.4), slot(2.02, 0.5, 18.9), slot(1.94, 0.44, 19.86), slot(1.86, 0.38, 20)], (j) => (j === 2 ? line : white)); // prettier-ignore
  m.shell([slot(1.86, 0.38, 20), slot(1.78, 0.32, 19.9), slot(1.66, 0.26, 19.2)], dark);
  m.shell([slot(1.66, 0.26, 19.2), slot(1.4, 0.12, 19.14)], blue, { glow: 1.1 });
  lid(m, slot(1.4, 0.12, 19.14), core, 1.9);
  for (const v of [-1.08, -0.36, 0.36, 1.08]) m.box(x(19.55), v, 0.05, 0.6, 0.05, 0.66, dark);

  return y.done();
}
