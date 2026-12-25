import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, type HullBuilder } from '../parts';
import { limb, pair, type Lump } from '../sculpt';
import { add, arm, band, bend, between, drape, facing, frame, gaze, hand, leg, plate, pose, rod, spotOn, way, whole, type HandShape } from './human';
import { land } from './jeraptha';

// Tall, damp and pleased with itself. No human has met one, so there is little
// here beyond the body: a salamander that stood up and never sat down again.
//
// Known: long and slender, upright on two legs, more salamander than snake.
// Ours: the tail, the colors and spots, four fingers and five toes as on a
// salamander of Earth, the grooved flanks, the face and the plain dress.
const slate = 0x3d5558,
  ink = 0x1b282d,
  belly = 0xa9a98d,
  spot = 0x2fd6c8,
  weave = 0x2d2f3f,
  hem = 0x2a9c94,
  silver = 0x7d8890;

const skin = { stuff: 'skin', color: slate, k: 0.03 } as const;

// The long body, from the hips to the head.
const spine: [number, number, number, number][] = [
  [-0.035, 0.012, 0.9, 0.078],
  [-0.012, 0.014, 1.04, 0.066],
  [0.014, 0.006, 1.2, 0.072],
  [0.012, 0, 1.34, 0.08],
  [-0.012, 0, 1.45, 0.066],
  [-0.014, 0, 1.56, 0.049],
  [0.01, 0, 1.68, 0.043],
  [0.036, 0, 1.76, 0.042],
];
const tail = curve([[-0.05, 0.01, 0.9], [-0.17, 0.01, 0.76], [-0.29, 0.02, 0.53], [-0.41, 0.07, 0.28], [-0.51, 0.17, 0.1], [-0.52, 0.33, 0.038], [-0.4, 0.47, 0.03], [-0.22, 0.52, 0.026], [-0.09, 0.47, 0.02]], 2) as Vec3[];
const thick = (i: number) => 0.07 * (1 - i / tail.length) ** 0.8 + 0.008;

const hips: Vec3[] = [[-0.03, 0.062, 0.89], [-0.03, -0.058, 0.875]],
  ankles: Vec3[] = [[-0.05, 0.085, 0.085], [0.06, -0.12, 0.085]],
  shoulders: Vec3[] = [[-0.005, 0.122, 1.425], [-0.005, -0.122, 1.42]],
  wrists: Vec3[] = [[0.125, 0.045, 1.065], [0.29, -0.2, 1.13]];
const elbows = [bend(shoulders[0], wrists[0], 0.275, 0.26, [-0.6, 1, -0.2]), bend(shoulders[1], wrists[1], 0.275, 0.26, [-1, -0.5, -0.4])];

const trunk: Lump[] = [
  ...limb(spine, { ...skin, k: 0.014 }),
  { a: [0.0, 0, 1.335], size: [0.07, 0.108, 0.115], ...skin },
  { a: [-0.035, 0.01, 0.9], size: [0.075, 0.09, 0.08], ...skin },
  ...pair({ a: [-0.008, 0.03, 1.435], b: [-0.005, 0.118, 1.425], ra: 0.05, rb: 0.038, ...skin }),
  // Marbling down the back.
  { a: [-0.03, 0, 1.34], size: [0.074, 0.106, 0.17], ...skin, color: ink, k: 0.012, rough: 0.016, grain: 19 },
  { a: [-0.034, 0.012, 1.05], size: [0.068, 0.072, 0.2], ...skin, color: ink, k: 0.012, rough: 0.014, grain: 21 },
  ...limb([[-0.045, 0, 1.44, 0.045], [-0.034, 0, 1.56, 0.03], [-0.017, 0, 1.68, 0.026], [0.008, 0, 1.75, 0.026]], { ...skin, color: ink, k: 0.012, rough: 0.008, grain: 30 }),
];
const marks = (a: Vec3, b: Vec3, out: Vec3, where: number[], r: number): Lump[] =>
  where.map((t) => ({ a: add(between(a, b, t), out, r * 0.3), size: [r, r * 0.98, r * 1.7], ...skin, color: ink, k: 0.009, rough: r * 0.18, grain: 34 }));
const lumps: Lump[] = [
  ...trunk,
  ...tail.slice(1).map((p, i): Lump => ({ a: tail[i], b: p, ra: thick(i), rb: thick(i + 1), ...skin, k: i < 2 ? 0.03 : 0.003 })),
  ...tail.slice(1, -2).map((p, i): Lump => ({ a: add(tail[i], [0, 0, 1], thick(i) * 0.45), b: add(p, [0, 0, 1], thick(i + 1) * 0.45), ra: thick(i) * 0.72, rb: thick(i + 1) * 0.72, ...skin, color: ink, k: 0.008, rough: 0.008, grain: 24 })),
  // The pale skin of throat and belly.
  ...limb([[0.026, 0.013, 1.0, 0.045], [0.046, 0.006, 1.2, 0.05], [0.036, 0, 1.36, 0.052], [0.008, 0, 1.5, 0.038], [0.022, 0, 1.68, 0.033]], { ...skin, color: belly, k: 0.012 }),
  // Grooves between the ribs, as every salamander has.
  ...Array.from({ length: 9 }, (_, i) => 1.0 + 0.043 * i).flatMap((z) =>
    pair({ a: [-0.055, 0.075 + 0.028 * Math.sin((z - 1) * 4.6), z + 0.022], b: [0.055, 0.07 + 0.03 * Math.sin((z - 1) * 4.6), z - 0.012], ra: 0.0045, rb: 0.0035, ...skin, color: ink, cut: true, k: 0.014 }),
  ),
  // A low ridge from the nape to the tail.
  ...limb([[-0.055, 0, 1.6, 0.007], [-0.08, 0, 1.42, 0.01], [-0.072, 0.004, 1.2, 0.009], [-0.082, 0.012, 1.02, 0.01], [-0.13, 0.012, 0.9, 0.011]], { ...skin, color: ink, k: 0.018 }),
  ...[0, 1].flatMap((i) => {
    const s = i ? -1 : 1,
      front: Vec3 = [1, s * (i ? 0.35 : 0.15), 0],
      knee = bend(hips[i], ankles[i], 0.42, 0.4, front);
    return [
      ...leg(hips[i], knee, ankles[i], front, [0, s, 0], 0.72, { ...skin, k: 0.018 }),
      ...arm(shoulders[i], elbows[i], wrists[i], [0, s, 0.2], 0.68, { ...skin, k: 0.016 }),
      // Dark saddles on the outside of each limb.
      ...marks(shoulders[i], elbows[i], [-0.3, s, 0.2], [0.15, 0.42, 0.74], 0.0268),
      ...marks(elbows[i], wrists[i], [-0.3, s, 0.2], [0.28, 0.6], 0.0212),
      ...marks(hips[i], knee, [-0.1, s, 0], [0.2, 0.48, 0.76], 0.04),
      ...marks(knee, ankles[i], [-0.4, s, 0], [0.24, 0.55], 0.0315),
    ];
  }),
  // Long flat feet with five round toes.
  ...ankles.flatMap((a, i): Lump[] => {
    const out = i ? -0.36 : 0.16,
      at = (x: number, y: number, z: number): Vec3 => [a[0] + x * Math.cos(out) - y * Math.sin(out), a[1] + x * Math.sin(out) + y * Math.cos(out), z];
    const foot = { ...skin, k: 0.012 };
    return [
      { ...foot, a: at(0, 0, 0.085), b: at(-0.024, 0, 0.026), ra: 0.028, rb: 0.024 },
      { ...foot, a: at(-0.02, 0, 0.03), b: at(0.08, 0, 0.018), ra: 0.026, rb: 0.017 },
      { ...foot, a: at(0.07, 0, 0.015), size: [0.045, 0.04, 0.0135], turn: [0, 0, out] },
      ...[-2, -1, 0, 1, 2].flatMap((t) => {
        const r = 0.0105,
          long = 0.062 - 0.007 * Math.abs(t - (i ? -0.4 : 0.4));
        const from = at(0.1 - 0.008 * Math.abs(t), 0.0165 * t, 0.0125),
          to = at(0.1 + long - 0.008 * Math.abs(t), 0.0165 * t + 0.0115 * t, 0.0105);
        return [{ ...foot, a: from, b: to, ra: r, rb: 0.0085, k: 0.006 }, { ...foot, a: to, ra: 0.0115, color: belly, k: 0.006 }];
      }),
    ];
  }),
];

// The head, seen from between the eyes at [0, 0, 0]: broad, flat and smooth.
const head = frame([0.088, 0, 1.842], [-0.05, -0.05, 0.22]);
const eye: Vec3 = [0.026, 0.0515, 0.026];
const face: Lump[] = [
  { a: [-0.026, 0, 0.004], size: [0.088, 0.068, 0.05], ...skin },
  { a: [0.05, 0, 0.0], size: [0.076, 0.058, 0.0325], turn: [0, 0.08, 0], ...skin },
  { a: [-0.04, 0, 0.022], size: [0.07, 0.05, 0.036], ...skin, color: ink, k: 0.008, rough: 0.009, grain: 34 },
  { a: [0.055, 0, 0.012], size: [0.06, 0.03, 0.0235], turn: [0, 0.12, 0], ...skin, color: ink, k: 0.007, rough: 0.007, grain: 46 },
  ...limb([[0.098, 0.033, 0.003, 0.009], [0.062, 0.05, 0.007, 0.01], [-0.005, 0.062, 0.006, 0.0095], [-0.05, 0.0665, -0.004, 0.009]], { ...skin, color: ink, k: 0.007 }).flatMap(pair),
  // Swellings behind the eyes, where a salamander keeps its poison.
  ...pair({ a: [-0.052, 0.057, 0.006], size: [0.046, 0.019, 0.02], turn: [0, -0.1, 0.18], ...skin, k: 0.012 }),
  { a: [0.022, 0, -0.03], size: [0.094, 0.061, 0.0225], ...skin, color: belly, k: 0.012 },
  // A wide mouth that turns up at the corners whatever it means.
  ...limb([[0.127, 0, -0.0145, 0.0021], [0.11, 0.031, -0.0155, 0.0023], [0.066, 0.0555, -0.0185, 0.0024], [0.012, 0.0675, -0.017, 0.0024], [-0.024, 0.0705, -0.0045, 0.0014]], { color: 0x171c1c, stuff: 'skin', cut: true, k: 0.004 }).flatMap(pair),
  ...pair({ a: [0.1185, 0.0185, 0.0085], size: [0.004, 0.0034, 0.0028], color: 0x11191b, stuff: 'skin', cut: true, k: 0.004 }),
  ...pair({ a: [0.032, 0.05, 0.022], size: [0.027, 0.0225, 0.022], ...skin, k: 0.012 }),
  ...pair({ a: [0.034, 0.066, 0.0285], ra: 0.013, color: 0x11191b, stuff: 'skin', cut: true, k: 0.008 }),
  ...pair({ a: eye, ra: 0.0198, color: 0x14100a, stuff: 'eye', k: 0.001 }),
  ...pair({ a: [0.024, 0.0475, 0.0405], size: [0.0225, 0.0185, 0.0075], turn: [0.42, 0.04, 0.12], ...skin, k: 0.008 }),
  ...pair({ a: [0.026, 0.0525, 0.0105], size: [0.021, 0.0185, 0.006], turn: [-0.15, 0, 0.1], ...skin, k: 0.006 }),
  // The fold of the throat.
  ...limb([[0.03, 0, -0.058, 0.0026], [0.006, 0.036, -0.054, 0.0028], [-0.05, 0.05, -0.04, 0.0022]], { ...skin, color: 0x6c705e, cut: true, k: 0.008 }).flatMap(pair),
];

// The neck again, for the finer grid.
const neck: Lump[] = [
  ...limb([[0.01, 0, 1.68, 0.043], [0.045, 0, 1.79, 0.045], [0.06, 0, 1.83, 0.044]], { ...skin, k: 0.014 }),
  ...limb([[0.022, 0, 1.68, 0.033], [0.062, 0, 1.8, 0.036]], { ...skin, color: belly, k: 0.012 }),
  ...limb([[-0.017, 0, 1.68, 0.026], [0.008, 0, 1.75, 0.026]], { ...skin, color: ink, k: 0.012, rough: 0.008, grain: 30 }),
];

const shape = { long: 0.068, wide: 0.027, finger: 0.098, thick: 0.0082, spread: 0.3 };
const palms: HandShape[] = [
  // One hand laid on the sash, the other held out as if to let you go first.
  { ...shape, wrist: wrists[0], along: [0.12, -1, -0.12], palm: [-1, -0.15, 0.05], left: true, curl: [[0.05, 0.2, 0.2], [0.1, 0.25, 0.2], [0.15, 0.3, 0.25], [0.2, 0.35, 0.3]], thumb: [[0.45, 0.85, 0.1], [0.85, 0.45, 0.25]] },
  { ...shape, wrist: wrists[1], along: [1, -0.32, -0.08], palm: [0.12, 0.3, 1], left: false, curl: [[-0.05, 0.12, 0.15], [0.08, 0.2, 0.2], [0.2, 0.32, 0.25], [0.32, 0.4, 0.3]], thumb: [[0.5, 0.85, 0.35], [0.85, 0.35, 0.4]] },
];
// Salamanders have four fingers, so three and the thumb.
const hands = palms.map((p) => hand({ ...p, curl: p.curl.slice(0, 3) }, { ...skin, k: 0.006 }));

function dress(b: HullBuilder) {
  for (const s of [1, -1]) gaze(b, spotOn(head, [eye[0], eye[1] * s, eye[2]]), 0.0198, way(head, [0.62, 0.78 * s, 0.0]), head.z, { iris: 0.8, pupil: [0.36, 0.22], paint: [0x2a1c08, 0x8a6a22, 0xc9a54a, 0xe8cf86], glow: 0.06 });

  // Two rows of pale spots down the back and out along the tail.
  const blot = (at: Vec3, out: Vec3, r: number) => {
    const f = facing(at, out);
    b.shell(
      [[0, 0.0016], [0.55, 0.0014], [0.85, 0.0006], [1, -0.0012]].map(([q, h]) => Array.from({ length: 12 }, (_, i) => spotOn(f, [h - (q * r) ** 2 * 7, q * r * Math.cos((i * Math.PI) / 6), -q * r * 1.25 * Math.sin((i * Math.PI) / 6)]))),
      spot,
    );
  };
  for (const s of [1, -1]) {
    for (let i = 0; i < 9; i++) {
      const z = 1.02 + 0.055 * i + 0.012 * s,
        from: Vec3 = [-0.4, 0.26 * s, z],
        at = land(trunk, from, [0.01, 0.008, z]);
      blot(add(at, [-0.0035, 0.0022 * s, 0]), [-0.84, 0.54 * s, 0], 0.0095 + 0.004 * ((i * 5 + (s > 0 ? 0 : 2)) % 3) * 0.5);
    }
    for (let i = 2; i < tail.length - 3; i++) {
      const [p, q] = [tail[i], tail[i + 1]],
        d = facing(p, add(q, p, -1)),
        out = way(d, [0, -0.72 * s, 0.7]);
      blot(add(p, out, thick(i) * 1.08 + 0.002), out, 0.004 + thick(i) * 0.14);
    }
  }

  // Smaller ones on the crown, no two sides the same.
  for (const [x, y, r] of [[-0.03, 0.03, 0.0062], [-0.065, 0.024, 0.0052], [-0.012, -0.027, 0.005], [-0.05, -0.034, 0.0066], [0.052, 0.019, 0.0034], [0.068, -0.016, 0.0038], [-0.088, -0.016, 0.0044]]) {
    const at = land(face, [x, y, 0.2], [x, y, 0]);
    blot(spotOn(head, add(at, [0, 0, 0.0008])), way(head, [x * 2.5, y * 7, 1]), r);
  }

  // A sash, and two plain panels that hang from it.
  const waist = frame([-0.012, 0.012, 1.0], [0.04, 0.02, 0]);
  band(b, waist, { size: [0.091, 0.089], flare: -0.004, low: -0.045, high: 0.04, thick: 0.008, paint: weave, edge: hem, n: 44 });
  band(b, waist, { size: [0.0985, 0.0965], low: -0.012, high: 0.006, thick: 0.003, paint: hem, n: 44 });
  const line = (x: number, half: number, z: number, y = 0.012): Vec3[] => [-1, -0.5, 0, 0.5, 1].map((u) => [x - Math.sign(x) * 0.022 * u * u, y + half * u, z]);
  drape(b, line(0.092, 0.06, 0.985), line(0.15, 0.078, 0.44, -0.01), { paint: weave, lining: 0x1c1d29, edge: hem, folds: 2, depth: 0.005, belly: 0.03, rows: 16, n: 30 });
  drape(b, line(-0.108, 0.05, 0.985).reverse(), line(-0.2, 0.07, 0.6).reverse(), { paint: weave, lining: 0x1c1d29, edge: hem, folds: 3, depth: 0.008, belly: 0.05, rows: 14, n: 30 });
  // One clasp. It has never needed a second.
  const clasp = facing(spotOn(waist, [0.098, -0.034, 0]), [1, -0.4, 0]);
  plate(b, clasp, whole([[0, -0.026], [-0.014, -0.018], [-0.018, 0], [-0.014, 0.018], [0, 0.026]]), { paint: silver, edge: 0xd5dbe0, thick: 0.007, bevel: 0.002, drop: [0.003, 0.003] });
  // A torque of three rings, on a neck made for showing them.
  for (const [z, r] of [[1.648, 0.0525], [1.66, 0.0515], [1.672, 0.0505]])
    b.shell(
      Array.from({ length: 41 }, (_, i) => {
        const a = (i * Math.PI) / 20;
        return Array.from({ length: 9 }, (_, j): Vec3 => {
          const q = (j * Math.PI) / 4,
            w = r + 0.0036 * Math.cos(q);
          return [0.0085 + (z - 1.66) * 0.4 + w * Math.cos(a), w * 0.98 * Math.sin(a), z + 0.0046 * Math.sin(q) - 0.012 * Math.cos(a)];
        });
      }),
      silver,
    );
  // Rings on one upper arm.
  const [s, e] = [shoulders[1], elbows[1]];
  for (const t of [0.42, 0.5]) rod(b, add(s, add(e, s, -1), t), add(e, s, -1), [[0, 0.037], [0.002, 0.0405], [0.009, 0.0405], [0.011, 0.037]], silver, { n: 20 });
}

export const figure: Figure = {
  height: 1.9,
  cell: 0.0099,
  lumps,
  head: { cell: 0.0044, lumps: [...neck, ...pose(head, face), ...hands.flatMap((h) => h.lumps)] },
  face: { at: [0.13, 0.01, 1.83], distance: 0.8 },
  extras: dress,
};
