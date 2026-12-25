import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, type HullBuilder, strand } from '../parts';
import { limb, pair, type Lump } from '../sculpt';
import { add, cross, dot, facing, frame, pose, spotOn, sub, unit } from './human';

// It stands on four limbs, holds the seventh out behind as a balance, and has
// two free in front: one for its instrument and one to touch whatever this is.
// The forehead tentacle already asks.
//
// Known: octopus-like, seven limbs that serve as arms and legs, the last one a
// tail for balance, a gripping tentacle on the forehead, purple blood, four
// thirds of a Thuranin's height. Ours: the colors, the eyes with bar pupils,
// the harness and cuffs, the instrument, how it stands.
const hide = 0x4a2c40,
  shade = 0x2a1828,
  blush = 0x6f4458,
  pale = 0xb58c96,
  gear = 0x2a2d36,
  brass = 0xa8824a,
  accent = 0xb57bff;

const skin = { stuff: 'skin', color: hide, k: 0.03 } as const;

// The upper body leans in and tips its head a little.
const lean = frame([0, 0, 0.98], [-0.07, 0.1, 0.12]);

const trunk: Lump[] = [
  { a: [0, 0, 0.73], size: [0.15, 0.15, 0.09], ...skin, color: shade },
  { a: [0, 0, 0.76], b: [0, 0, 0.99], ra: 0.125, rb: 0.108, ...skin, k: 0.07 },
  // Webs between the roots of the limbs.
  ...[0.45, -0.45, 1.4, -1.4, 2.65, -2.65].map((a): Lump => ({ a: [0.17 * Math.cos(a), 0.17 * Math.sin(a), 0.69], size: [0.06, 0.06, 0.035], ...skin, color: shade, k: 0.06 })),
];
// The head, seen from the neck at [0, 0, 0].
const upper: Lump[] = [
  { a: [0, 0, -0.06], b: [0, 0, 0.04], ra: 0.108, rb: 0.112, ...skin },
  { a: [0.03, 0, 0.1], size: [0.135, 0.145, 0.125], ...skin, k: 0.05 },
  // The great sack that hangs back over the shoulders it does not have. Its
  // hide lies in patches.
  { a: [-0.12, 0, 0.345], size: [0.205, 0.195, 0.31], turn: [0, -0.72, 0], ...skin, k: 0.08, rough: 0.003, grain: 70 },
  { a: [-0.12, 0, 0.345], size: [0.2, 0.19, 0.305], turn: [0, -0.72, 0], ...skin, color: blush, k: 0.012, rough: 0.013, grain: 17 },
  { a: [-0.13, 0, 0.35], size: [0.203, 0.193, 0.308], turn: [0, -0.72, 0], ...skin, color: shade, k: 0.012, rough: 0.015, grain: 10 },
  // Forehead, and the turrets that carry the eyes.
  { a: [0.085, 0, 0.25], size: [0.075, 0.07, 0.075], turn: [0, -0.4, 0], ...skin, k: 0.04 },
  ...pair({ a: [0.088, 0.1, 0.18], size: [0.074, 0.062, 0.068], ...skin, k: 0.03 }),
  // Folds of the face, drawn down from the eyes, and the slits it breathes by.
  ...limb([[0.15, 0.03, 0.17, 0.01], [0.165, 0.035, 0.1, 0.015], [0.135, 0.05, 0.02, 0.008]], { ...skin, color: blush, k: 0.02 }).flatMap(pair),
  ...[0, 1, 2].flatMap((i) => pair({ a: [0.02 - 0.03 * i, 0.15, 0.03 + 0.012 * i], b: [-0.01 - 0.03 * i, 0.145, 0.1 + 0.012 * i], ra: 0.007, rb: 0.005, color: 0x1c0d18, stuff: 'skin', cut: true, k: 0.012 })),
  // The funnel, on one side only.
  ...limb([[0.05, -0.1, 0.05, 0.035], [0.1, -0.155, 0.015, 0.03], [0.135, -0.18, -0.03, 0.024]], { ...skin, color: hide, k: 0.02 }),
  { a: [0.133, -0.178, -0.026], b: [0.16, -0.197, -0.06], ra: 0.014, rb: 0.018, color: 0x1c0d18, stuff: 'skin', cut: true, k: 0.004 },
];
const eye: Vec3 = [0.118, 0.13, 0.19],
  ball = 0.047;
const face: Lump[] = [
  ...upper,
  ...pair({ a: eye, ra: ball, color: 0x24140c, stuff: 'eye', k: 0.002 }),
  // Lids: heavy above, the right one lifted.
  { a: [0.114, 0.128, 0.236], size: [0.056, 0.057, 0.017], turn: [0.1, 0.02, 0.55], ...skin, k: 0.012 },
  { a: [0.106, -0.126, 0.247], size: [0.056, 0.057, 0.017], turn: [-0.2, -0.3, -0.55], ...skin, k: 0.012 },
  ...pair({ a: [0.116, 0.13, 0.14], size: [0.055, 0.053, 0.015], turn: [0.1, -0.12, 0.55], ...skin, color: blush, k: 0.012 }),
];

type Reach = { path: Vec3[]; thick: number; under: Vec3 };
// Four to stand on, two to work with, one to balance, and the forehead's own.
const stand: Reach[] = (
  [
    [0.72, 0.5, 0.0],
    [-0.98, 0.55, 0.35],
    [2.25, 0.54, 0.6],
    [-1.95, 0.45, 0.15],
  ] as const
).map(([turn, far, curl]) => {
  const at = (r: number, z: number, side = 0): Vec3 => [r * Math.cos(turn) - side * Math.sin(turn), r * Math.sin(turn) + side * Math.cos(turn), z];
  const s = Math.sign(turn) * (turn > 1.5 || turn < -1.5 ? -1 : 1);
  return {
    path: [at(0.09, 0.72), at(0.24, 0.72, 0.01 * s), at(far * 0.76, 0.585, 0.03 * s), at(far * 0.98, 0.32, 0.03 * s), at(far, 0.1, 0.01 * s), at(far + 0.12, 0.028, -0.04 * s), at(far + 0.24, 0.022, -0.02 * s + 0.05 * curl), at(far + 0.29, 0.03 + 0.02 * curl, 0.06 * s + 0.04 * curl), at(far + 0.22, 0.05 + 0.05 * curl, 0.085 * s)],
    thick: 0.074,
    under: [0, 0, -1],
  };
});
const rod = facing([0.5, 0.29, 0.86], [0.93, 0.05, -0.36], [0.35, 0.1, 0.93]);
const grip: Vec3[] = Array.from({ length: 9 }, (_, i) => {
  const a = 2.4 + i * 0.95;
  return spotOn(rod, [0.036 * Math.cos(a), 0.036 * Math.sin(a), -0.075 + 0.016 * i]);
});
const work: Reach[] = [
  { path: [[0.09, 0.05, 0.72], [0.23, 0.15, 0.64], [0.36, 0.26, 0.58], [0.46, 0.325, 0.66], ...grip], thick: 0.066, under: [0.3, 0, -1] },
  { path: [[0.09, -0.05, 0.72], [0.24, -0.12, 0.65], [0.41, -0.2, 0.66], [0.57, -0.27, 0.74], [0.67, -0.28, 0.87], [0.76, -0.23, 0.96], [0.83, -0.18, 0.95], [0.84, -0.17, 0.89], [0.8, -0.18, 0.865]], thick: 0.066, under: [0.3, 0, -1] },
];
const tail: Reach = { path: [[-0.09, 0, 0.72], [-0.25, 0.01, 0.64], [-0.45, 0.04, 0.5], [-0.67, 0.09, 0.45], [-0.87, 0.1, 0.56], [-0.96, 0.04, 0.75], [-0.92, -0.03, 0.89], [-0.84, -0.05, 0.89], [-0.83, -0.04, 0.82]], thick: 0.072, under: [-0.3, 0, -1] };
const lash: Reach = {
  path: ([[0.1, 0, 0.29], [0.17, 0, 0.37], [0.25, 0.01, 0.46], [0.33, 0.02, 0.57], [0.33, 0.03, 0.66], [0.265, 0.03, 0.675], [0.245, 0.025, 0.62], [0.285, 0.025, 0.6]] as Vec3[]).map((p) => spotOn(lean, p)),
  thick: 0.034,
  under: [1, 0, -0.4],
};
const limbs = [...stand, ...work, tail];

// A limb as points on a smooth line: where it is, how thick, and which way its
// suckers look.
type Joint = { at: Vec3; r: number; along: Vec3; under: Vec3 };
function trace({ path, thick, under }: Reach, steps: number): Joint[] {
  const line = curve(path, steps),
    last = line.length - 1;
  let down = under;
  return line.map((at, i) => {
    const t = i / last,
      along = unit(sub(line[Math.min(last, i + 1)], line[Math.max(0, i - 1)]));
    down = unit(add(down, along, -dot(down, along)));
    return { at, r: thick * (0.13 + 0.87 * (1 - t) ** 0.82), along, under: down };
  });
}
// The back of a limb is dark with paler bands. Its underside is pale.
const flesh = (reach: Reach, every: number): Lump[] => {
  const joints = trace(reach, 6).filter((_, i, all) => i % every === 0 || i === all.length - 1);
  return joints.slice(1).flatMap((j, i): Lump[] => {
    const p = joints[i],
      rest = { ...skin, k: 0.012 };
    return [
      { ...rest, a: p.at, b: j.at, ra: p.r, rb: j.r, color: i % 3 === 1 ? blush : hide, k: i ? 0.012 : 0.05 },
      ...(p.r > 0.018 ? [{ ...rest, a: add(p.at, p.under, p.r * 0.36), b: add(j.at, j.under, j.r * 0.36), ra: p.r * 0.74, rb: j.r * 0.74, color: pale, k: 0.01 }] : []),
    ];
  });
};

const lumps: Lump[] = [...trunk, ...limbs.flatMap((l) => flesh(l, 3))];

// An eye with a level bar for a pupil, set on its ball.
function iris(b: HullBuilder, at: Vec3, look: Vec3) {
  const f = facing(at, look),
    n = 44,
    r = ball * 1.015;
  // From the middle of the pupil out: the bar grows round as it widens.
  const rings = [[0, 0], [0.4, 0.12], [0.5, 0.18], [0.54, 0.24], [0.64, 0.48], [0.76, 0.74], [0.83, 0.82]];
  b.shell(
    rings.map(([wide, tall], j) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const a = (i * 2 * Math.PI) / n,
          sharp = j < 4 ? 0.55 : 1;
        const y = wide * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** sharp,
          z = tall * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** sharp;
        return spotOn(f, [r * Math.sqrt(1 - y * y - z * z), r * y, r * z]);
      }),
    ),
    (j, i) => (j < 2 ? 0x050304 : j === 2 ? 0xffdf8a : j === 3 ? (i % 3 ? 0xe2a63e : 0xf2c765) : j === 4 ? (i % 3 ? 0xa8641f : 0xc98530) : 0x1a0c08),
    { glow: (j) => (j < 2 || j === 5 ? 0 : 0.12) },
  );
}

const ring = (b: HullBuilder, j: Joint, wide: number, r: number, paint: number, glow = 0) =>
  strand(b, [-0.5, -0.4, 0.4, 0.5].map((t) => add(j.at, j.along, t * wide)), [r * 0.94, r, r, r * 0.94], paint, { n: 20, glow });

function dress(b: HullBuilder) {
  for (const s of [1, -1]) iris(b, spotOn(lean, [eye[0], eye[1] * s, eye[2]]), sub(spotOn(lean, [0.9, 0.42 * s, s > 0 ? -0.02 : 0.05]), lean.at));

  // Two rows of suckers under every limb.
  for (const reach of [...limbs, lash]) {
    const joints = trace(reach, 24);
    let gone = 0,
      due = 0.12;
    joints.slice(1).forEach((j, i) => {
      gone += Math.hypot(...sub(j.at, joints[i].at));
      if (gone < due || j.r < 0.011) return;
      due = gone + j.r * 1.15;
      const side = cross(j.along, j.under);
      for (const s of [1, -1]) {
        const way = unit(add(j.under, side, 0.42 * s)),
          cup = facing(add(j.at, way, j.r * 1.02), way),
          r = j.r * 0.3;
        b.shell(
          [[0, 0.85], [0.5, 1], [0.5, 0.62], [0.1, 0.02]].map(([h, q]) =>
            Array.from({ length: 7 }, (_, k) => spotOn(cup, [h * r, q * r * Math.cos((k * 2 * Math.PI) / 7), q * r * Math.sin((k * 2 * Math.PI) / 7)])),
          ),
          (k) => (k < 2 ? 0xd6b3b4 : 0x4a2436),
        );
      }
    });
  }

  // Warts and little horns that it raises when something interests it.
  for (const s of [1, -1])
    for (const [x, y, z, h] of [[0.092, 0.118, 0.244, 0.062], [0.058, 0.13, 0.244, 0.04]]) {
      const root = spotOn(lean, [x, y * s, z + (s < 0 ? 0.008 : 0)]);
      strand(b, curve([root, add(root, [-0.004, 0.012 * s, h * 0.55]), add(root, [-0.022, 0.018 * s, h])], 5), [0.018, 0.0125, 0.007, 0.002], hide, { n: 9 });
    }

  // A cuff on every limb, each with its own light.
  limbs.forEach((reach, i) => {
    const joints = trace(reach, 24),
      at = Math.round(joints.length * [0.36, 0.36, 0.36, 0.36, 0.2, 0.26, 0.3][i]),
      j = joints[at];
    ring(b, j, 0.05, j.r * 1.16, gear);
    ring(b, { ...j, at: add(j.at, j.along, 0.02) }, 0.007, j.r * 1.2, brass);
    ring(b, { ...j, at: add(j.at, j.along, -0.02) }, 0.007, j.r * 1.2, brass);
    const out = add([0, 0, 0], j.under, -1);
    strand(b, [add(j.at, out, j.r * 1.1), add(j.at, out, j.r * 1.24)], [0.011, 0.009], accent, { n: 12, glow: 0.7 });
  });

  // The harness round the neck, with pouches and the badge of its unit.
  const hoop = (z: number, r: number, thick: number, paint: number, flat = 1) =>
    strand(b, Array.from({ length: 41 }, (_, i): Vec3 => {
      const a = (i * Math.PI) / 20;
      return [r * Math.cos(a) + 0.004, r * Math.sin(a), z + 0.012 * Math.cos(a)];
    }), thick, paint, { n: 10, flat });
  hoop(0.9, 0.122, 0.03, gear, 0.45);
  hoop(0.93, 0.126, 0.006, brass);
  hoop(0.87, 0.13, 0.006, brass);
  for (const a of [0.75, 1.25, -0.8, -1.3, 2.4, -2.4, 3.14]) {
    const f = facing([0.146 * Math.cos(a), 0.146 * Math.sin(a), 0.895], [Math.cos(a), Math.sin(a), 0]);
    strand(b, [-0.026, -0.022, 0.026, 0.03].map((z) => spotOn(f, [0, 0, z])), [0.02, 0.024, 0.024, 0.02], Math.abs(a) > 1.27 ? 0x3d3a34 : gear, { n: 4, flat: 0.8 });
    strand(b, [[0.017, -0.014, 0.012], [0.017, 0.014, 0.012]].map((p) => spotOn(f, p as Vec3)), 0.0025, brass, { n: 5 });
  }
  strand(b, [[0.142, 0, 0.912], [0.156, 0, 0.912]], [0.026, 0.023], brass, { n: 7 });
  strand(b, [[0.15, 0, 0.912], [0.161, 0, 0.912]], [0.014, 0.012], accent, { n: 7, glow: 0.7 });

  // Its instrument, wrapped in the tip of a limb.
  const along = (z: number) => spotOn(rod, [0, 0, z]);
  strand(b, [-0.24, -0.232, 0.13, 0.14].map(along), [0.014, 0.018, 0.018, 0.016], gear, { n: 14 });
  strand(b, [0.13, 0.15, 0.2, 0.225].map(along), [0.02, 0.032, 0.036, 0.03], brass, { n: 16 });
  strand(b, [0.222, 0.236, 0.244].map(along), [0.027, 0.022, 0.008], accent, { n: 16, glow: 0.9 });
  for (const z of [-0.2, -0.17, -0.14]) strand(b, [along(z), along(z + 0.01)], 0.0205, brass, { n: 14 });
}

export const figure: Figure = {
  height: 1.6,
  cell: 0.0122,
  lumps,
  head: { cell: 0.0083, lumps: [...pose(lean, face), ...flesh(lash, 3)] },
  face: { at: [0.13, 0.01, 1.2], distance: 1.25 },
  extras: dress,
};
