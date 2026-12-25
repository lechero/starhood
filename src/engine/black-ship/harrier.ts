import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { panel, upon, upright, wing, yard, type Rib } from '../new-species/craft-kit';
import { digits, engine, flat } from './civil-kit';
import { about, spar } from './craft-kit';
import { crest, foot, hull, lamp, lay, navy, paint, plate, plating, rounded, sail } from './navy-kit';

// The Harrier Mark II, 48 m: the fast gunship of the hangars. A round armored
// nose with a turret under its chin, broad square wings that carry nearly all
// her weapons, and four engines in the corners of a square. A crew of three
// sits behind the slit in the nose. Everything is in metres.
const { gray, shade, blue, brass, recess } = paint,
  FIRE = { drive: paint.engine, core: paint.core, shell: shade, lip: brass, burnt: 0x38414c };

// Station, half beam, crown, keel, height of the widest line, how square.
const body = [
  [0, 0.7, 0.3, -1.1, -0.4, 2],
  [0.4, 1.55, 0.95, -1.75, -0.4, 2.1],
  [1.8, 2.85, 1.85, -2.4, -0.4, 2.3],
  [5, 4, 2.8, -2.95, -0.3, 2.5],
  [10, 4.7, 3.6, -3.15, 0, 2.8],
  [18, 5.1, 4.2, -3.2, 0.2, 3],
  [30, 5.2, 4.3, -3.2, 0.3, 3.2],
  [36, 4.8, 3.9, -2.9, 0.4, 3],
  [40, 4, 3.2, -2.2, 0.4, 3],
];
const square: [number, number, number, number, number][] = [
  [4, 15.4, 34.4, 2.3, 0.35],
  [7.6, 17, 33.6, 1.9, 0.3],
  [18.6, 18.6, 32.6, 1.3, 0.1],
  [19.3, 19.2, 32.4, 1, 0.08],
];
/** The middle of the square of engines, half its side, and the radius of one. */
const FOUR = { z: 0.5, half: 2.75, r: 2.2 };

export function geometry() {
  const y = yard(48),
    { m, x } = y;
  const at = (s: number, v: number, z: number, out: Vec3 = [0, 0, 1]) => upright(y, s, v, z, out);

  const shell = hull(y, body, rounded(10));
  lay(shell, (_, face) => (face < 3 ? recess : shade), { step: 1.6, bow: gray, tail: recess });
  // Armor in rows that lap aft, left open for the chin turret and the slit.
  plating(shell, navy, {
    seed: 'harrier',
    courses: [[-0.95, 0.95], [1.05, 2.95], [3.05, 4.95], [5.05, 6.95], [7.05, 8.95], [9.05, 10.95]], // prettier-ignore
    from: 0.5,
    to: 39.4,
    long: 3.7,
    lift: [0.05, 0.19],
    gap: 0.11,
    corner: 0.34,
    step: 1.6,
    bare: [
      [3.6, 11, -1, 2.5],
      [2.4, 4.3, 5.5, 11.5],
    ],
    bands: [[13, 16.4]],
  });

  // The slit: a dark band round the brow, with a light behind each block of glass.
  plate(shell, { a: [2.7, 3.8], t: [5.9, 14.1], lift: [0.06, 0.2], tint: recess, corner: 0.3 });
  plate(shell, { a: [3.7, 4.3], t: [5.6, 14.4], lift: [0.2, 0.3], tint: brass, step: 0.6 });
  for (const t of [6.6, 7.4, 8.2, 9, 9.7]) for (const side of sides) panel(y, shell.spot(3.2, t, 0.13, side), 0.5, 0.42, [-0.1, 0.05], paint.window, { glow: 1.4 }); // prettier-ignore

  // The ball under the chin that the turret turns on.
  foot(y, at(7.3, 0, -3.6, [0, 0, -1]), 'S', navy, 1.7);

  // The spine with the coolers, and a mast on each side of it.
  spar(
    y,
    [
      [14, 0, 0.5, 4.3, 3],
      [16.4, 0, 1.5, 5, 3],
      [29, 0, 1.5, 5.1, 3],
      [36, 0, 0.8, 4.3, 3],
    ],
    shade,
  );
  for (let i = 0; i < 8; i++) panel(y, at(18 + i * 1.35, 0, 5.02 + i * 0.01), 0.5, 2.1, [-0.05, 0.12], i % 4 === 1 ? brass : recess); // prettier-ignore

  // ── The wings ──
  const sheet = sail(y, square);
  lay(sheet, (_, face) => (face > 2 ? recess : shade), { step: 2.4 });
  const lap = { lift: [0.05, 0.13] as [number, number], gap: 0.12, corner: 0.3, from: 5.4, to: 18.5, step: 3 };
  plating(sheet, navy, { ...lap, seed: 'harrier wing', courses: [[1.02, 1.32], [1.34, 1.66], [1.68, 1.98]], long: 3.1 }); // prettier-ignore
  plating(sheet, { ...navy, plates: [shade, shade, gray] }, { ...lap, seed: 'harrier under wing', courses: [[5.03, 5.97]], long: 3.4 }); // prettier-ignore
  for (const a of [
    [5.4, 9.6],
    [9.7, 14],
    [14.1, 18.5],
  ] as [number, number][]) {
    // prettier-ignore
    plate(sheet, { a, t: [0.1, 0.95], lift: [0.05, 0.12], tint: a[0] > 14 ? blue : gray, corner: 0.2, step: 3 });
    plate(sheet, { a, t: [6.05, 6.9], lift: [0.05, 0.12], tint: shade, corner: 0.2, step: 3 });
    plate(sheet, { a, t: [2.07, 2.93], lift: [0.05, 0.1], tint: a[0] < 9 ? blue : gray, corner: 0.2, step: 3 });
    plate(sheet, { a, t: [4.07, 4.93], lift: [0.05, 0.1], tint: shade, step: 3 });
  }
  // One thin gold line from root to tip.
  plate(sheet, { a: [5.4, 18.5], t: [0.965, 1.005], lift: [0.16, 0.16], tint: brass, step: 3 });

  for (const side of sides) {
    // The tip is a box: the actuators of the flaps, and the lamp at sea.
    spar(y, [[17.4, side * 19.3, 0.3, 0.5, -0.3], [19, side * 19.4, 0.56, 1.05, -0.85], [32, side * 19.4, 0.56, 1.05, -0.85], [34, side * 19.3, 0.3, 0.5, -0.3]], gray); // prettier-ignore
    panel(y, upon(y, 25.5, side * 19.96, 0.1, [0, side, 0]), 8, 0.16, [-0.05, 0.03], brass);
    lamp(y, upon(y, 19.7, side * 19.95, 0.1, [0, side, 0]), 0.4, side > 0 ? paint.warn : 0x4dff9a);
    for (const a of [8, 11.4, 15]) lamp(y, sheet.spot(a, 0.5, 0.11, side), 0.24, paint.engine);
    digits(y, '12', 2, about(flat(y, sheet.spot(13.5, 2.5, 0.12, side), 0.03), side), paint.pale);

    // ── The heavy guns ──
    // Each lies in a sleeve on the cheek and fires past the nose.
    const cheek = (rows: number[][], tint: number, cap = tint) =>
      spar(y, rows.map(([s, half, top, low]) => [s, side * 5.35, half, top, low]), tint, { cap }); // prettier-ignore
    cheek([[8.2, 1.1, 0.5, -1.5], [9, 1.25, 0.65, -1.65], [15, 1.3, 0.7, -1.7], [19, 1, 0.5, -1.4]], gray, recess); // prettier-ignore
    cheek(
      [
        [9.5, 1.36, 0.76, -1.76],
        [11.6, 1.38, 0.78, -1.78],
      ],
      blue,
    );
    cheek(
      [
        [11.9, 1.36, 0.76, -1.76],
        [12.1, 1.36, 0.76, -1.76],
      ],
      brass,
    );
    lamp(y, upon(y, 13.6, side * 6.65, -0.5, [0, side, 0]), 0.2, paint.engine);

    // ── The fins ──
    const fin: Rib[] = [
      [0, 30.6, 39.4, 0.9, side * 3.9, 2.9],
      [2.6, 33.2, 40.6, 0.7, side * 5, 5.5],
      [5, 35.8, 41.8, 0.46, side * 6, 7.9],
      [5.5, 36.7, 41.7, 0.16, side * 6.2, 8.4],
    ];
    const out: Vec3 = [0, side * 0.92, -0.39];
    wing(y, fin, out, (o, c) => (o > 4 ? blue : c < 0.05 ? shade : gray), { step: 1.2, seams: [1.6, 4], seam: 0.1, hinge: 0.74 }); // prettier-ignore
    crest(y, upon(y, 36.4, side * 5.3, 5.62, out), 1.8, navy);

    // ── The engines ──
    for (const up of sides) {
      const [v, z] = [side * (FOUR.half + 0.35), FOUR.z + up * FOUR.half];
      engine(y, [32.6, 48], v, z, FOUR.r, up > 0 ? gray : shade, { ...FIRE, band: brass, nose: shade, n: 28 });
      m.lathe(x(48), v, z, [[FOUR.r * 0.85, -0.004], [FOUR.r * 0.79, 0.16]], paint.engine, 1.5, 'x', 28); // prettier-ignore
    }
    // Struts between the upper and the lower one.
    m.box(x(41), side * (FOUR.half + 0.35), FOUR.z, 4.4, 0.9, 3, shade);
    m.box(x(41), 0, FOUR.z + side * FOUR.half, 3.4, 3, 0.9, shade);

    // The feet that she stands on in a hangar, folded into the keel.
    for (const [s, v] of [
      [14.5, 1.9],
      [32, 2],
    ]) {
      const door = at(s, side * v, -3.3, [0, 0, -1]);
      panel(y, door, 3.4, 1.3, [-0.4, 0.14], shade, { round: 0.2, bevel: 0.04 });
      panel(y, door, 2.9, 0.14, [0, 0.2], recess);
    }
    // The posts of the ramp, lit so that nobody jumps beside it.
    for (const s of [18.6, 28.2]) lamp(y, at(s, side * 2.5, -3.38, [0, 0, -1]), 0.26, paint.window);
  }
  // The hold of the Marines: a frame in the belly with its hatch in the middle.
  panel(y, at(23.4, 0, -3.36, [0, 0, -1]), 8.4, 4.7, [-0.4, 0.02], shade, { round: 0.3 });
  for (const s of [19.5, 27.3]) panel(y, at(s, 0, -3.38, [0, 0, -1]), 0.24, 4.3, [0, 0.06], brass);
  // The tail between the engines, with the vents of the reactor.
  panel(y, upon(y, 40, 0, 0.5, [-1, 0, 0]), 2.2, 3, [-0.4, 0.3], shade, { bevel: 0.1 });
  for (const z of [-0.5, 0, 0.5, 1, 1.5]) panel(y, upon(y, 40.3, 0, z, [-1, 0, 0]), 1.7, 0.2, [-0.05, 0.05], recess);
  return y.done();
}
