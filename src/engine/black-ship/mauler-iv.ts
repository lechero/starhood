import type { Vec3 } from '../../lib/astro/kepler';
import { sides, type P2 } from '../hull-kit';
import { moved, panel, upon, upright, yard } from '../new-species/craft-kit';
import { engine, limb, round } from './civil-kit';
import { spar } from './craft-kit';
import { crest, foot, hull, lamp, lay, navy, paint, plate, plating, rounded, sail, type Coat } from './navy-kit';

// The Mauler Mark IV, 60 m: a flying turtle. All her armor is one dome of
// curved plates over a flat belly, a beak looks out under its front edge, and
// four domed flippers stand out at the sides. The metal under the plates is
// brass, so every gap between them shows as a thin gold line. In metres.
const { pale, gray, shade, blue, brass, recess } = paint,
  tortoise: Coat = { ...navy, plates: [pale, 0xb9bdba, pale, 0xd3d5d1, pale, 0xc0c4c1] },
  belly: Coat = { ...navy, plates: [shade, gray, gray, 0x6b7681, gray, shade] },
  FIRE = { drive: paint.engine, core: paint.core, shell: shade, lip: brass, burnt: 0x38414c };

// The dome: station, half beam, crown and rim. Ten faces on each side: two
// under the rim, and eight round the arch.
const dome = [
  [7, 3.4, 1.3, 0.1],
  [8.2, 5.8, 2.9, -0.1],
  [11, 8.6, 5.1, -0.4],
  [16, 11.2, 7, -0.7],
  [22, 12.7, 8.1, -0.9],
  [30, 13.2, 8.4, -1],
  [38, 12.7, 8, -0.9],
  [44, 11.2, 6.7, -0.7],
  [49, 8.6, 4.5, -0.4],
  [51.4, 6.4, 2.4, -0.1],
];
const arch = ([, half, crown, rim]: number[]): P2[] => [
  [0, rim - 0.5],
  [half * 0.86, rim - 0.5],
  ...Array.from({ length: 9 }, (_, i): P2 => {
    const a = (i / 8) * (Math.PI / 2);
    return [i === 8 ? 0 : half * Math.cos(a) ** 0.86, rim + (crown - rim) * Math.sin(a) ** 0.9];
  }),
];
const under = [
  [9, 4.6, 1.5, -3.2, -1, 3],
  [12, 7, 2, -4.8, -1, 3.4],
  [18, 9.4, 2, -5.5, -1, 4],
  [42, 9.4, 2, -5.5, -1, 4],
  [50, 7.2, 2, -4.4, -1, 3.4],
  [53.6, 5, 1.6, -3, -1, 3],
];
const flipper: [number, number, number, number, number][] = [
  [9, 12.4, 26, 3.2, -1.7],
  [12.6, 13.6, 27, 2.9, -1.9],
  [16, 17.2, 28.6, 2.1, -2.4],
  [18.2, 21.4, 29.2, 1.1, -2.9],
  [18.98, 24.6, 28.8, 0.3, -3.1],
];
const paddle: [number, number, number, number, number][] = [
  [7, 41.4, 50, 2.4, -1.6],
  [10.6, 43.4, 51.8, 1.9, -1.9],
  [13.2, 46.8, 52.8, 1.1, -2.3],
  [14.4, 49.6, 52.6, 0.3, -2.5],
];

export function geometry() {
  const y = yard(60),
    { m, x } = y;
  const at = (s: number, v: number, z: number, out: Vec3 = [0, 0, 1]) => upright(y, s, v, z, out);

  // ── The shell ──
  const shell = hull(y, dome, arch);
  lay(shell, (_, face) => (face < 2 ? shade : brass), { step: 1.6, bow: shade, tail: shade });
  const scute = { lift: [0.16, 0.3] as [number, number], gap: 0.2, corner: 1.1, step: 1.6, from: 7.4, to: 51 };
  plating(shell, tortoise, { ...scute, seed: 'mauler spine', courses: [[8.03, 11.97]], long: [12.6, 20, 30.6, 38.4, 45.6] }); // prettier-ignore
  plating(shell, tortoise, { ...scute, seed: 'mauler ribs', courses: [[5.03, 7.97]], long: [10.4, 16.6, 24.6, 34, 42, 47.4] }); // prettier-ignore
  plating(shell, tortoise, { ...scute, seed: 'mauler rim', courses: [[2.04, 4.97]], long: [9.6, 13, 16.8, 21, 25.4, 30, 34.6, 39, 43.2, 46.8, 49.4], corner: 0.6 }); // prettier-ignore
  for (const side of sides) {
    // Two rows of round vents, each with a ring of brass.
    const vent = (s: number, t: number, r: number) => {
      const p = shell.spot(s, t, 0.24, side);
      panel(y, p, 2.5 * r, 2.5 * r, [-0.3, 0.12], brass, { round: 1.15 * r });
      panel(y, p, 2 * r, 2 * r, [0.05, 0.17], recess, { round: 0.95 * r });
      panel(y, p, 1.1 * r, 1.1 * r, [0.1, 0.24], shade, { round: 0.5 * r });
    };
    for (const s of [15, 19, 23.2, 27.6, 32.4, 36.8, 41, 45]) vent(s, 3.4, 0.62);
    for (const s of [20.6, 29.3, 38]) vent(s, 6.5, 0.9);
    for (const s of [13, 25.4, 34.6, 43]) lamp(y, shell.spot(s, 5.2, 0.24, side), 0.3, paint.engine);
    crest(y, shell.spot(34.4, 6.5, 0.3, side), 2.2, tortoise);
  }
  // The three beds on the spine: a gun, a mat of tiles and another gun.
  foot(y, at(17.2, 0, 8.05), 'S', tortoise, 1.8);
  foot(y, at(42, 0, 8.05), 'S', tortoise, 1.8);
  panel(y, at(29.6, 0, 8.72), 15.4, 7.8, [-1.2, -0.12], tortoise.plates[1], { round: 0.7, bevel: 0.12 });
  panel(y, at(29.6, 0, 8.72), 14.6, 7, [-0.3, 0], shade, { round: 0.4 });

  // ── The body under it ──
  const hold = hull(y, under, rounded(8));
  lay(hold, shade, { step: 2.4, bow: recess, tail: recess });
  plating(hold, belly, { seed: 'mauler belly', courses: [[-1.95, 1.95], [2.05, 3.95]], from: 10, to: 52.6, long: 5.4, lift: [0.08, 0.2], gap: 0.16, corner: 0.5, step: 2 }); // prettier-ignore

  // ── The head ──
  // The beak hangs over the jaw, and the gun looks out from between them.
  const head = (rows: number[][], tint: number) => spar(y, rows, tint, { cut: 0.7, cap: shade });
  head([[0, 0, 0.1, -1.36, -1.6], [1.4, 0, 0.8, -0.3, -1.7], [4, 0, 2, 0.8, -1.5], [8, 0, 3.4, 1.7, -1.3], [13, 0, 4, 2, -1.2]], pale); // prettier-ignore
  head(
    [
      [1.7, 0, 0.5, -3, -3.4],
      [3.4, 0, 1.4, -2.9, -3.9],
      [7.5, 0, 2.8, -2.5, -4.3],
      [12, 0, 3.6, -2, -4.6],
    ],
    gray,
  );
  // The dark of the mouth, and the ridge of the beak in brass.
  spar(y, [[4.6, 0, 1.6, -1.3, -3.1], [9, 0, 2.6, -1, -3]], recess); // prettier-ignore
  limb(y, [[[x(0.3), 0, -1.2], 0.1, 0.24], [[x(1.4), 0, -0.24], 0.24, 0.3], [[x(4), 0, 0.86], 0.34, 0.3], [[x(8), 0, 1.76], 0.4, 0.3]], [0, 1, 0], brass); // prettier-ignore
  for (const side of sides) {
    // One round camera on each side for an eye, and a slit behind it with a light on.
    const eye = upon(y, 4.4, side * 1.86, 0.36, [0.42, side * 0.8, 0.44]);
    panel(y, eye, 1.1, 1.1, [-0.4, 0.14], brass, { round: 0.5 });
    panel(y, eye, 0.84, 0.84, [0, 0.2], paint.engine, { round: 0.4, glow: 1.6 });
    for (const s of [6.2, 6.95, 7.7]) panel(y, upon(y, s, side * (2 + (s - 4) * 0.35), 0.06, [0.33, side * 0.94, 0]), 0.5, 0.4, [-0.5, 0.1], paint.window, { glow: 1.4 }); // prettier-ignore
  }

  // ── The flippers ──
  for (const [ribs, seed, from, long] of [
    [flipper, 'mauler flipper', 10.4, [12.6, 14.6, 16.4]],
    [paddle, 'mauler paddle', 8.6, [10.4, 12.2]],
  ] as const) {
    const sheet = sail(y, ribs as typeof flipper),
      to = ribs.at(-2)![0],
      lap = { lift: [0.1, 0.18] as [number, number], gap: 0.18, corner: 0.5, step: 2, from, to, long: [...long] };
    lay(sheet, (_, face) => (face > 2 ? shade : brass), { step: 1.4 });
    plating(sheet, tortoise, { ...lap, seed, courses: [[0.12, 0.95], [1.02, 1.49], [1.51, 1.98], [2.05, 2.94]] }); // prettier-ignore
    plating(sheet, belly, { ...lap, seed: `${seed} under`, courses: [[4.06, 4.94], [5.04, 5.96], [6.05, 6.88]] }); // prettier-ignore
    for (const t of [0, 1, 2]) plate(sheet, { a: [to + 0.08, ribs.at(-1)![0] - 0.04], t: [t + 0.06, t + 0.94], lift: [0.06, 0.06], tint: blue }); // prettier-ignore
    for (const side of sides) {
      for (const a of long) lamp(y, sheet.spot(a - 0.8, 0.55, 0.15, side), 0.3, paint.engine);
      lamp(y, sheet.spot(ribs.at(-1)![0] - 0.3, 1.5, 0.05, side), 0.36, side > 0 ? paint.warn : 0x4dff9a);
    }
  }

  // ── The stern ──
  for (const side of sides) {
    const v = side * 4.3;
    engine(y, [42, 58.2], v, -1.5, 3, gray, { ...FIRE, band: brass, nose: shade, n: 32 });
    m.lathe(x(58.2), v, -1.5, [[2.35, -0.004], [2.2, 0.2]], paint.engine, 1.5, 'x', 32); // prettier-ignore
    // Spikes along the after edge: they earth the shell when a shield fails.
    for (const [w, s0, s1, z] of [
      [2.7, 49.4, 56, 2.5],
      [5.6, 48.6, 54.6, 1.6],
      [8, 46.4, 52, 0.7],
    ])
      limb(y, [[[x(s0), side * w, z + 0.2], 0.9, 0.7], [[x((s0 + s1) / 2), side * w * 1.06, z + 0.1], 0.5, 0.44], [[x(s1), side * w * 1.14, z - 0.3], 0.07, 0.07]], [0, 1, 0], pale, brass); // prettier-ignore
    // The feet, and the strips of light that show the way to the hold.
    for (const s of [16.5, 45]) {
      const pad = at(s, side * 5.6, s < 20 ? -5.35 : -5.1, [0, 0, -1]);
      panel(y, pad, 3, 2.2, [-0.8, 0.45], shade, { round: 0.9, bevel: 0.1 });
      panel(y, pad, 2.1, 1.4, [0.3, 0.55], recess, { round: 0.6 });
    }
    for (const s of [35.4, 44]) lamp(y, at(s, side * 3.1, -5.66, [0, 0, -1]), 0.34, paint.window);
  }
  limb(y, [[[x(48), 0, 2.8], 1.5, 1.1], [[x(54), 0, 2.5], 0.9, 0.7], [[x(60), 0, 1.7], 0.08, 0.08]], [0, 1, 0], pale, brass); // prettier-ignore
  round(y, [0, -1.5], [[50, 0.9], [55, 0.9], [55.6, 0.6]], [gray, brass], { n: 18, cap: recess }); // prettier-ignore

  // The belly: beds for the lower gun and the free mount, and the door of the hold.
  foot(y, at(15.4, 0, -5.9, [0, 0, -1]), 'S', belly, 1.6);
  panel(y, at(39.7, 0, -5.68, [0, 0, -1]), 8.2, 5.4, [-0.6, 0.02], shade, { round: 0.3 });
  for (const s of [36, 43.4]) panel(y, at(s, 0, -5.7, [0, 0, -1]), 0.26, 4.8, [0, 0.07], brass);
  for (const e of [-1, 1]) panel(y, moved(y, at(39.7, 0, -5.7, [0, 0, -1]), 0, e * 2.45), 7, 0.14, [0, 0.06], recess);
  return y.done();
}
