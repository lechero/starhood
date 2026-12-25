import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import type { HullBuilder } from '../parts';
import { pair, sculpt, type Lump } from '../sculpt';
import {
  add, arm, band, bend, blend, block, claw, coat, dice, drape, facing, frame, gaze, hand, inside, leg, muscle, onLimb, plate, pose, rod, slab,
  spotOn, tint, tuft, way, whole, within, type P2, type PlateStyle,
} from './human';

// Pale fur with a dark mask, and no spots: this is no snow leopard.
const cream = 0xcdb994, sand = 0x9a7f5c, seal = 0x33251e, leather = 0x5a332c, ivory = 0xefe6cf;
const lacquer = 0x242933, night = 0x14161b, suit = 0x0d0e12, silver = 0x9fb4cf, blood = 0xff2a1c, wine = 0x5c0d12, spark = 0x9fc4ff;

const chest = frame([0, 0, 1.36], [0, -0.05, 0.06]),
  hips = frame([0.01, 0, 0.99], [0, -0.02, -0.08]),
  head = frame([0.045, 0.012, 1.758], [0.05, -0.12, 0.3]);

const fur = { color: cream, stuff: 'fur' as const, k: 0.018 },
  dark = { ...fur, color: seal },
  mid = { ...fur, color: sand };
const eye = { at: [0.071, 0.0375, 0.02] as Vec3, r: 0.0165, look: [0.88, 0.47, -0.02] as Vec3 };
const skull: Lump[] = [
  { ...mid, a: [-0.018, 0, 0.03], size: [0.098, 0.076, 0.082] },
  { ...mid, a: [0.03, 0, 0.055], size: [0.06, 0.058, 0.042], turn: [0, 0.45, 0] },
  // Cheekbones, wide and high, and the jaw below them.
  ...pair({ ...fur, a: [0.025, 0.05, -0.008], size: [0.05, 0.03, 0.036], turn: [0, 0, -0.25] }),
  ...pair({ ...fur, a: [-0.025, 0.056, -0.04], b: [0.075, 0.017, -0.072], ra: 0.025, rb: 0.013, k: 0.022 }),
  { ...fur, a: [0.02, 0, -0.05], size: [0.075, 0.045, 0.035], k: 0.03 },
  // The bridge of the nose, broad and straight.
  { ...dark, a: [0.066, 0, 0.044], b: [0.11, 0, -0.004], ra: 0.0165, rb: 0.012, k: 0.016 },
  { ...mid, a: [0.074, 0, -0.024], size: [0.047, 0.035, 0.032], k: 0.02 },
  // Whisker pads and chin.
  ...pair({ ...fur, a: [0.1, 0.017, -0.031], size: [0.023, 0.018, 0.0165], turn: [0, 0.25, -0.4], k: 0.012 }),
  { ...fur, a: [0.088, 0, -0.066], size: [0.018, 0.017, 0.013], k: 0.014 },
  { ...dark, a: [0.118, 0, -0.012], size: [0.01, 0.0145, 0.0095], turn: [0, 0.5, 0], color: leather, stuff: 'skin', k: 0.005 },
  ...pair({ ...dark, a: [0.1255, 0.008, -0.0125], size: [0.006, 0.0042, 0.0032], turn: [0.6, 0, 0.5], cut: true, k: 0.002, color: 0x0c0605 }),
  // The cleft under the nose and a mouth that turns down at its corners.
  { ...dark, a: [0.125, 0, -0.022], b: [0.119, 0, -0.045], ra: 0.0026, cut: true, k: 0.003 },
  ...pair({ ...dark, a: [0.12, 0, -0.047], b: [0.096, 0.034, -0.05], ra: 0.004, rb: 0.004, cut: true, k: 0.003 }),
  ...pair({ ...dark, a: [0.096, 0.034, -0.05], b: [0.062, 0.047, -0.066], ra: 0.004, rb: 0.0022, cut: true, k: 0.003 }),
  // Eyes: deep sockets, a heavy upper lid, a slit that rises outward.
  ...pair({ ...dark, a: add(eye.at, eye.look, 0.017), ra: 0.019, cut: true, k: 0.014 }),
  ...pair({ ...dark, a: eye.at, ra: eye.r + 0.0048, k: 0.006 }),
  ...pair({ ...dark, a: add(add(eye.at, eye.look, 0.016), [0, 0, -0.0025]), size: [0.019, 0.0195, 0.0088], turn: [0.3, 0, 0.49], cut: true, k: 0.002, color: 0x080505 }),
  ...pair({ a: eye.at, ra: eye.r, color: 0x120d06, stuff: 'eye', k: 0 }),
  ...pair(muscle([0.094, 0.013, 0.034], [0.05, 0.066, 0.05], 0.0068, 0.0085, [0, 0, 1], { ...dark, k: 0.009 })),
  // The mask runs out to a point toward the ear and down beside the nose.
  ...pair(muscle([0.062, 0.054, 0.024], [0.022, 0.078, 0.044], 0.0075, 0.006, [0, 1, 0], { ...dark, k: 0.007 })),
  ...pair(muscle([0.09, 0.022, 0.016], [0.098, 0.02, -0.02], 0.006, 0.005, [1, 0.5, 0], { ...dark, k: 0.006 })),
  // Ears.
  ...pair(slab([-0.014, 0.06, 0.1], [0.8, 0.5, 0.15], [-0.15, 0.5, 1], [0.016, 0.039, 0.047], { ...dark, k: 0.016 })),
  ...pair({ ...dark, a: [-0.018, 0.078, 0.122], b: [-0.025, 0.092, 0.152], ra: 0.016, rb: 0.004, k: 0.012 }),
  ...pair(slab([0.002, 0.068, 0.103], [0.8, 0.5, 0.15], [-0.15, 0.5, 1], [0.013, 0.025, 0.036], { ...dark, k: 0.005, cut: true, color: 0x6e4a3e })),
];
const headClay = [
  ...pose(head, skull),
  { ...fur, a: spotOn(chest, [-0.015, 0, 0.2]), b: spotOn(head, [-0.03, 0, -0.02]), ra: 0.062, rb: 0.052, k: 0.03 },
];

type Side = { s: Vec3; e: Vec3; w: Vec3; h: Vec3; k: Vec3; a: Vec3; toe: Vec3; out: Vec3 };
const side = (left: boolean, w: Vec3, elbow: Vec3, a: Vec3, yaw: number): Side => {
  const y = left ? 1 : -1,
    s = spotOn(chest, [-0.005, 0.193 * y, 0.17]),
    h = spotOn(hips, [0, 0.09 * y, -0.03]),
    toe: Vec3 = [Math.cos(yaw), Math.sin(yaw), 0];
  return { s, w, h, a, toe, e: bend(s, w, 0.3, 0.27, elbow), k: bend(h, a, 0.445, 0.435, add(toe, [0, y, 0], 0.1)), out: [0, y, 0] };
};
// The left hand shows a pixie, the right one rests behind the back.
const left = side(true, [0.3, 0.2, 1.24], [-0.5, 0.75, -0.7], [0.075, 0.125, 0.1], 0.3),
  right = side(false, [-0.165, -0.06, 1.05], [-0.35, -1, 0], [-0.05, -0.095, 0.1], -0.35);
const pixie: Vec3 = [0.415, 0.165, 1.375];
const hands = [
  hand({ wrist: left.w, along: [0.8, -0.18, 0.4], palm: [-0.35, 0.05, 0.95], left: true, long: 0.082, wide: 0.036, finger: 0.092, thick: 0.0098, spread: 0.3, curl: [[0.35, 0.45, 0.35], [0.25, 0.4, 0.35], [0.3, 0.45, 0.4], [0.4, 0.5, 0.45]], thumb: [[0.5, 0.75, 0.55], [0.75, 0.15, 0.7]] }, { ...fur, k: 0.01 }),
  hand({ wrist: right.w, along: [0.1, 0.9, -0.3], palm: [-1, 0, 0], left: false, long: 0.082, wide: 0.036, finger: 0.09, thick: 0.0098, curl: [[0.4, 0.6, 0.4], [0.45, 0.7, 0.4], [0.5, 0.7, 0.4], [0.55, 0.8, 0.4]], thumb: [[0.7, 0.5, 0.5], [0.9, 0.1, 0.4]] }, { ...fur, k: 0.01 }),
];
const cloth = { color: suit, stuff: 'cloth' as const, k: 0.025 },
  metal = { color: night, stuff: 'metal' as const, k: 0.03 };
const lumps: Lump[] = [
  ...pose(hips, [
    { ...cloth, a: [0, 0, 0], size: [0.095, 0.135, 0.1] },
    ...pair({ ...cloth, a: [-0.045, 0.055, -0.02], size: [0.065, 0.065, 0.08], k: 0.03 }),
  ]),
  { ...cloth, a: spotOn(hips, [0, 0, 0.05]), b: spotOn(chest, [0, 0, -0.08]), ra: 0.1, rb: 0.108, k: 0.05 },
  ...pose(chest, [
    { ...metal, a: [0, 0, 0.0], size: [0.118, 0.16, 0.19], k: 0.05 },
    { ...metal, a: [-0.012, 0, 0.12], size: [0.088, 0.185, 0.075], k: 0.04 },
    ...pair(muscle([-0.03, 0.03, 0.235], [-0.015, 0.18, 0.18], 0.045, 0.035, [0, 0, 1], { ...metal, k: 0.03 })),
    ...pair(muscle([-0.03, 0.13, 0.1], [-0.03, 0.085, -0.17], 0.055, 0.05, [0, 1, 0], metal)),
  ]),
  ...[left, right].flatMap((l) => [
    ...leg(l.h, l.k, l.a, l.toe, l.out, 1, cloth),
    ...arm(l.s, l.e, l.w, l.out, 1.02, { ...cloth, k: 0.016 }),
    ...boot(l),
  ]),
];
function boot(l: Side): Lump[] {
  const m = { color: night, stuff: 'metal' as const, k: 0.02 };
  return pose(facing([l.a[0], l.a[1], 0], l.toe), [
    { ...m, a: [0, 0, 0.17], b: [0, 0, 0.08], ra: 0.047, rb: 0.043 },
    { ...m, a: [-0.028, 0, 0.045], size: [0.042, 0.036, 0.042] },
    { ...m, a: [0.02, 0, 0.075], b: [0.125, 0, 0.036], ra: 0.04, rb: 0.03 },
    { ...m, a: [0.13, 0.004, 0.032], size: [0.075, 0.041, 0.028] },
  ]);
}

export const figure: Figure = {
  height: 1.9,
  cell: 0.0125,
  lumps,
  head: { lumps: [...headClay, ...hands.flatMap((h) => h.lumps)], cell: 0.0047 },
  extras: (b) => {
    face(b);
    for (const { tips } of hands) for (const t of tips) claw(b, t.at, t.along, t.palm, 0.021, t.r * 0.8, ivory, { flat: 0.7, bow: 0.6 });
    dress(b);
  },
  face: { at: [0.06, 0.02, 1.76], distance: 0.9 },
};

function dress(b: HullBuilder) {
  const dark: PlateStyle = { paint: lacquer, edge: silver, thick: 0.01, bevel: 0.0022 },
    lit: PlateStyle = { paint: blood, thick: 0.003, bevel: 0.0008, glow: 0.9 };
  const c = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(chest, p), way(chest, out), way(chest, up)),
    h = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(hips, p), way(hips, out), way(hips, up));
  // The cuirass: two wings that meet at a slit of red light.
  const span: P2 = [0.165, 0.17],
    shape: Partial<PlateStyle> = { span, drop: [0.082, 0.03], keel: 0.008 };
  for (const y of [1, -1]) {
    plate(b, c([0.14, 0, 0.035], [1, 0, 0.12]), [[0.006 * y, -0.165], [0.075 * y, -0.1], [0.14 * y, 0.0], [0.16 * y, 0.09], [0.1 * y, 0.15], [0.03 * y, 0.125], [0.006 * y, 0.1]], { ...dark, ...shape, thick: 0.02 });
    for (let i = 0; i < 3; i++)
      plate(b, c([0.0 - 0.01 * i, 0.158 - 0.012 * i, 0.0 - 0.06 * i], [0.15, y, -0.12]), whole([[0, -0.04], [0.045, -0.02], [0.062, 0.02], [0, 0.032]]), { ...dark, drop: [0.022, 0.004] });
  }
  plate(b, c([0.133, 0, 0.035], [1, 0, 0.12]), whole([[0, -0.17], [0.007, -0.15], [0.007, 0.09], [0, 0.1]]), { ...lit, ...shape });
  // Rank, in three lozenges.
  for (let i = 0; i < 3; i++) plate(b, c([0.142, 0, 0.035], [1, 0, 0.12]), [[0.05 + 0.024 * i, 0.066], [0.059 + 0.024 * i, 0.08], [0.05 + 0.024 * i, 0.094], [0.041 + 0.024 * i, 0.08]], { paint: i ? silver : spark, ...shape, thick: 0.003, bevel: 0.001, glow: i ? 0 : 0.5 });
  // Lames over the belly.
  for (let i = 3; i >= 0; i--) {
    const top = spotOn(chest, [0.13, 0, -0.12]),
      at = add(top, add(spotOn(hips, [0.118, 0, 0.1]), top, -1), i / 3);
    plate(b, facing(at, way(chest, [1, 0, -0.05])), whole([[0, -0.036], [0.07, -0.022], [0.112 - 0.002 * i, 0.012], [0.1, 0.028], [0, 0.018]]), { ...dark, drop: [0.075, 0.002], keel: 0.008 });
  }
  for (const y of [1, -1]) {
    plate(b, c([-0.118, 0.012 * y, 0.02], [-1, 0.1 * y, 0]), [[-0.004 * y, -0.17], [-0.06 * y, -0.12], [-0.13 * y, 0.03], [-0.13 * y, 0.12], [-0.04 * y, 0.15], [-0.004 * y, 0.14]], { ...dark, thick: 0.02, drop: [0.06, 0.03] });
  }
  plate(b, c([-0.112, 0, 0.0], [-1, 0, 0]), whole([[0, -0.13], [0.004, -0.11], [0.004, 0.12], [0, 0.13]]), { ...lit, drop: [0, 0.03] });
  // Sash, buckle and the long lames of the skirt.
  band(b, inside(hips, frame([0, 0, 0.062])), { size: [0.108, 0.14], low: -0.03, high: 0.03, thick: 0.007, paint: wine, edge: 0x7e1a1c, n: 36 });
  band(b, inside(hips, frame([0, 0, 0.062])), { size: [0.114, 0.146], low: -0.008, high: 0.008, thick: 0.005, paint: lacquer, edge: silver, n: 36 });
  plate(b, h([0.124, 0, 0.062]), whole([[0, -0.036], [0.022, -0.022], [0.03, 0.006], [0.018, 0.03], [0, 0.034]]), { ...dark, thick: 0.014, drop: [0.004, 0] });
  plate(b, h([0.1265, 0, 0.062]), whole([[0, -0.022], [0.004, 0], [0, 0.024]]), lit);
  for (const [a, w, n] of [[0.52, 0.056, 4], [-0.52, 0.056, 4], [1.35, 0.066, 4], [-1.35, 0.066, 4], [2.15, 0.06, 4], [-2.15, 0.06, 4], [Math.PI, 0.05, 5]])
    for (let i = n - 1; i >= 0; i--) {
      const flare = 0.014 + 0.02 * i + (Math.abs(a) > 1 && Math.abs(a) < 2 ? 0.014 : 0),
        f = h([(0.108 + flare) * Math.cos(a), (0.142 + flare) * Math.sin(a), 0.0 - 0.068 * i], [Math.cos(a), Math.sin(a), 0.22]);
      const t = 0.047,
        k = w * (1 + 0.07 * i);
      plate(b, f, whole(i === n - 1 ? [[0, -0.075], [k * 0.7, -0.045], [k, 0.02], [k * 0.94, t], [0, t]] : [[0, -t], [k * 0.86, -t * 0.8], [k, 0], [k * 0.94, t], [0, t]]), { ...dark, drop: [0.016, 0], keel: 0.004 });
    }
  for (const l of [left, right]) {
    const y = l.out[1];
    // The cloak lies where the right shoulder would have its lames.
    for (let i = y > 0 ? 2 : -1; i >= 0; i--) {
      const f = onLimb(l.s, l.e, 0.02 + 0.2 * i, [0.05, y, 0.05], 0.068 - 0.006 * i),
        w = 0.096 - 0.009 * i,
        t = 0.077 - 0.009 * i;
      plate(b, facing(add(f.at, [0, 0, 0.012 * (2 - i)]), add(f.x, [0, 0, 1], 0.6 - 0.28 * i), f.z), whole([[0, -t * 1.15], [w * 0.75, -t * 0.6], [w * 1.05, t * 0.25], [w * 0.7, t * 0.9], [0, t]]), { ...dark, thick: 0.014, drop: [0.05, 0.03], keel: 0.006 });
      if (!i) plate(b, facing(add(add(f.at, f.x, 0.0015), [0, 0, 0.024]), add(f.x, [0, 0, 1], 0.6), f.z), whole([[0, -0.05], [0.004, -0.03], [0.003, 0.03], [0, 0.04]]), { ...lit, span: [w, t], drop: [0.05, 0.03] });
    }
    // Forearm: a long keeled guard between two cuffs.
    const outer: Vec3 = [-0.2, y, 0.3];
    band(b, onLimb(l.e, l.w, 0.2, outer, 0), { size: [0.043, 0.043], low: -0.012, high: 0.016, flare: 0.005, thick: 0.006, paint: lacquer, edge: silver, n: 20 });
    band(b, onLimb(l.e, l.w, 0.92, outer, 0), { size: [0.032, 0.033], low: -0.022, high: 0.016, flare: 0.004, thick: 0.006, paint: lacquer, edge: silver, n: 20 });
    plate(b, onLimb(l.e, l.w, 0.52, outer, 0.049), whole([[0, -0.105], [0.018, -0.09], [0.034, 0.03], [0.026, 0.085], [0, 0.12]]), { ...dark, drop: [0.026, 0.006], keel: 0.008 });
    // Knee, greave and the tall boot.
    const bent = add(onLimb(l.h, l.k, 1, l.toe, 0).x, onLimb(l.k, l.a, 0, l.toe, 0).x);
    plate(b, facing(add(l.k, bent, 0.04), bent), whole([[0, -0.06], [0.034, -0.03], [0.042, 0.012], [0.026, 0.05], [0, 0.066]]), { ...dark, thick: 0.016, drop: [0.026, 0.02], keel: 0.01 });
    plate(b, onLimb(l.k, l.a, 0.52, l.toe, 0.053), whole([[0, -0.17], [0.026, -0.15], [0.046, 0.06], [0.034, 0.12], [0, 0.1]]), { ...dark, drop: [0.036, 0.004], keel: 0.014 });
    plate(b, onLimb(l.k, l.a, 0.52, l.toe, 0.0545), whole([[0, -0.12], [0.0025, -0.1], [0.0025, 0.03], [0, 0.05]]), { ...lit, span: [0.046, 0.17], drop: [0.036, 0.004] });
    band(b, onLimb(l.k, l.a, 0.14, l.toe, -0.008), { size: [0.062, 0.058], low: -0.014, high: 0.014, flare: 0.006, thick: 0.006, paint: lacquer, edge: silver, n: 24 });
    const foot = facing([l.a[0], l.a[1], 0], l.toe);
    block(b, { at: spotOn(foot, [0, 0, 0.009]), x: foot.x, y: foot.z, z: foot.y }, [[-0.07, -0.022], [-0.05, -0.036], [0.06, -0.036], [0.13, -0.042], [0.19, -0.028], [0.212, 0.004], [0.19, 0.03], [0.13, 0.044], [0.06, 0.036], [-0.05, 0.036], [-0.07, 0.022]], 0.009, 0.002, 0x08090b, silver);
    plate(b, facing(spotOn(foot, [0.1, 0, 0.072]), way(foot, [0.45, 0, 1]), way(foot, [-1, 0, 0.45])), whole([[0, -0.085], [0.02, -0.07], [0.036, 0.0], [0.03, 0.06], [0, 0.07]]), { ...dark, thick: 0.012, drop: [0.024, 0.016], keel: 0.006 });
  }
  // A half-cloak from the right shoulder hides the hand behind the back.
  drape(
    b,
    [[0.085, -0.115, 1.565], [0.055, -0.225, 1.605], [-0.035, -0.268, 1.605], [-0.125, -0.19, 1.59], [-0.135, -0.03, 1.575], [-0.125, 0.09, 1.565]],
    [[0.09, -0.36, 0.72], [0.0, -0.48, 0.6], [-0.16, -0.5, 0.5], [-0.32, -0.32, 0.42], [-0.38, -0.12, 0.42], [-0.34, 0.12, 0.5]],
    { paint: night, lining: wine, edge: silver, folds: 6, depth: 0.028, belly: 0.05, n: 60, rows: 14 },
  );
  for (const p of [[0.09, -0.11, 1.562], [-0.13, 0.085, 1.565]] as Vec3[]) rod(b, p, way(chest, [p[0] > 0 ? 1 : -1, 0, 0.3]), [[-0.004, 0.02], [0.006, 0.02], [0.01, 0.014]], silver, { n: 16 });
  // The pixie: a key no one can copy, no larger than a crumb.
  const key = frame(pixie, [0.6, 0.5, 0.4]);
  block(b, key, [[-0.011, -0.011], [0.011, -0.011], [0.011, 0.011], [-0.011, 0.011]], 0.011, 0.003, spark, 0xffffff, 1.1);
  // A collar that stands stiff, open at the throat.
  const neck = inside(chest, frame([-0.012, 0, 0.2], [0, 0.1, 0]));
  band(b, neck, { size: [0.082, 0.088], flare: 0.016, low: -0.02, high: (a) => 0.045 + 0.05 * Math.sin(a / 2) ** 2, thick: 0.006, from: 0.42, to: 2 * Math.PI - 0.42, paint: lacquer, edge: silver, n: 40 });
  band(b, neck, { size: [0.105, 0.115], flare: -0.008, low: -0.032, high: 0.006, thick: 0.008, from: 0.25, to: 2 * Math.PI - 0.25, paint: suit, edge: silver, n: 36 });
}
function face(b: HullBuilder) {
  const p = (v: Vec3) => spotOn(head, v),
    d = (v: Vec3) => way(head, v),
    roll = dice(3);
  for (const s of [1, -1]) {
    const m = (v: Vec3): Vec3 => [v[0], v[1] * s, v[2]];
    gaze(b, p(m(eye.at)), eye.r, d(m([0.95, 0.28, -0.1])), d([0, 0, 1]), { iris: 0.95, pupil: [0.1, 0.55], paint: [0x4a3204, 0xc98a0c, 0xf2c21c, 0xffe052], glow: 0.12 });
    // The sabres reach well past the lower lip.
    claw(b, p(m([0.101, 0.0225, -0.04])), d(m([0.12, 0.05, -1])), d([-1, 0, 0]), 0.062, 0.0058, ivory, { n: 10, flat: 1.25, bow: 0.3 });
    for (let i = 0; i < 6; i++) {
      const at = p(m([0.105 - 0.005 * (i % 3), 0.032 + 0.003 * (i % 3), -0.024 - 0.006 * Math.floor(i / 3) - 0.003 * (i % 3)]));
      const out = d(m([0.35 - 0.12 * (i % 3), 1, 0.28 - 0.16 * i + 0.05 * roll()]));
      claw(b, at, out, d([-0.3, 0, -1]), 0.08 + 0.02 * roll(), 0.0008, 0xf6f0e2, { n: 4, flat: 1, bow: 0.3 });
    }
    for (let i = 0; i < 9; i++)
      claw(b, p(m([-0.024 + 0.004 * (roll() - 0.5), 0.089 + 0.006 * (roll() - 0.5), 0.144])), d(m([-0.3 + 0.3 * roll(), 0.5 + 0.35 * roll(), 1])), d([-1, 0, 0]), 0.022 + 0.014 * roll(), 0.0018, seal, { n: 4 });
  }
  coat(b, sculpt({ lumps: headClay, cell: 0.0088 }), 21, 0.007, (q, n, paint, r) => {
    const v = within(head, q),
      side = Math.abs(v[1]);
    if (Math.hypot(v[0] - eye.at[0], side - eye.at[1], v[2] - eye.at[2]) < 0.025) return;
    // Bare leather on the nose, and nothing across the line of the mouth.
    if (v[0] > 0.105 && v[2] > -0.024 && side < 0.018) return;
    if (v[0] > 0.055 && Math.abs(v[2] + 0.047 + 0.35 * Math.max(0, side - 0.03)) < 0.0055) return;
    const lips = v[0] > 0.07 && v[2] < 0;
    const back = Math.min(1, Math.max(0, (0.08 - v[0]) / 0.14)),
      ruff = Math.max(0, 1 - Math.hypot(v[0] + 0.02, (side - 0.075) * 1.2, v[2] + 0.05) / 0.055),
      ear = v[2] > 0.09 && side > 0.034;
    if (ear && n[0] * 0.8 + 0.4 > 0.75) return;
    const along: Vec3 = v[2] < -0.07 ? [-0.3, 0, -1] : ear ? [-0.2, 0.4 * Math.sign(v[1]), 1] : [-1, 0.25 * Math.sign(v[1]), v[2] > 0.03 ? 0.15 : -0.45];
    return {
      along: d(along),
      long: lips ? 0.0075 : 0.009 + 0.012 * back + 0.026 * ruff,
      wide: 0.0026 + 0.0016 * back + 0.001 * ruff,
      lift: 0.0016 + 0.002 * back + 0.007 * ruff,
      paint: tint(blend(paint, cream, 0.35 * ruff), 0.82 + 0.34 * r()),
      shape: tuft,
    };
  });
}
