import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import type { HullBuilder } from '../parts';
import { pair, sculpt, type Lump } from '../sculpt';
import { lizardFace, lizardHead, type Lizard } from './kristang';
import {
  add, arm, band, bend, blend, bunch, claw, coat, drape, facing, frame, hand, inside, leg, loop, muscle, onLimb, plate, pose, rod,
  scale, spotOn, tint, way, whole, type Tip,
} from './human';

// The Kristang before the warrior caste: the same bones, none of the anger.
const face: Lizard = {
  fierce: 0.06, skin: 0x6c8468, back: 0x34493f, pale: 0xb4bf9a, mouth: 0x3a1a1a,
  iris: [0x4a2c08, 0xa06a18, 0xd39c34, 0xefcb74], horn: 0x3e4438, gape: 0.001,
};
const linen = 0xa99b7e, earth = 0x5a4f41, rust = 0x8f4f2c, shawl = 0x3f6362, leather = 0x4a3524;
const big = 1.02;
const chest = frame([-0.005, -0.006, 1.525], [0.02, 0.0, -0.06]),
  hips = frame([-0.008, -0.022, 1.1], [-0.05, 0, 0.05]),
  head = frame([0.095, 0.006, 1.982], [0.07, 0.07, 0.24]);

type Side = { s: Vec3; e: Vec3; w: Vec3; h: Vec3; k: Vec3; a: Vec3; toe: Vec3; out: Vec3 };
const side = (left: boolean, w: Vec3, elbow: Vec3, a: Vec3, yaw: number): Side => {
  const y = left ? 1 : -1,
    s = spotOn(chest, [0, 0.215 * y, 0.17]),
    h = spotOn(hips, [0, 0.1 * y, -0.03]),
    toe: Vec3 = [Math.cos(yaw), Math.sin(yaw), 0];
  return { s, w, h, a, toe, e: bend(s, w, 0.345, 0.315, elbow), k: bend(h, a, 0.49, 0.475, add(toe, [0, y, 0], 0.1)), out: [0, y, 0] };
};
// The right hand lies on the heart, the left one hangs open and empty.
const left = side(true, [0.11, 0.335, 1.05], [-0.8, 0.6, 0], [0.09, 0.17, 0.09], 0.45),
  right = side(false, [0.205, -0.125, 1.525], [-0.2, -0.75, -0.75], [-0.02, -0.12, 0.09], -0.12);
const skin = { color: face.skin, stuff: 'scales' as const, k: 0.016 };
const hands = [
  hand({ wrist: left.w, along: [0.32, 0.02, -0.95], palm: [0.55, -0.8, 0.15], left: true, long: 0.092, wide: 0.046, finger: 0.115, thick: 0.0132, spread: 0.24, curl: [[0.12, 0.25, 0.25], [0.18, 0.3, 0.25], [0.25, 0.35, 0.3]], thumb: [[0.55, 0.8, 0.25], [0.85, 0.3, 0.3]] }, skin),
  hand({ wrist: right.w, along: [0.02, 0.97, 0.2], palm: [-1, 0.06, 0], left: false, long: 0.092, wide: 0.046, finger: 0.115, thick: 0.0132, spread: 0.2, curl: [[0.12, 0.2, 0.2], [0.12, 0.2, 0.2], [0.14, 0.22, 0.2]], thumb: [[0.4, 0.9, 0.1], [0.75, 0.55, 0.1]] }, skin),
];
const headClay = pose(head, lizardHead(face), big);
const neck: Lump[] = [
  { ...skin, a: spotOn(chest, [-0.02, 0, 0.18]), b: spotOn(head, [-0.045, 0, -0.03]), ra: 0.078, rb: 0.066, k: 0.012 },
  { ...skin, a: spotOn(chest, [-0.05, 0, 0.18]), b: spotOn(head, [-0.085, 0, 0.0]), ra: 0.066, rb: 0.052, color: face.back, k: 0.02 },
  ...[1, -1].map((y) => muscle(spotOn(head, [-0.08, 0.07 * y, -0.03]), spotOn(chest, [0.06, 0.02 * y, 0.17]), 0.02, 0.02, [1, y, 0], { ...skin, k: 0.012 })),
];
const nape: Lump = { ...skin, a: spotOn(head, [-0.045, 0, -0.03]), b: spotOn(head, [-0.07, 0, -0.1]), ra: 0.066, rb: 0.062, k: 0.03 };

const cloth = { color: linen, stuff: 'cloth' as const, k: 0.03 },
  wool = { ...cloth, color: earth };
const forearms = [left, right].map((l) => arm(l.s, l.e, l.w, l.out, 1.16, skin));
const toes: Tip[] = [];
const feet = [left, right].flatMap((l) => {
  const f = facing([l.a[0], l.a[1], 0], l.toe);
  for (const t of [-1, 0, 1]) toes.push({ at: spotOn(f, [0.205 - 0.022 * Math.abs(t), 0.054 * t, 0.032]), along: way(f, [1, 0.2 * t, -0.15]), palm: [0, 0, -1], r: 0.0135 });
  return pose(f, [
    { ...skin, a: [0, 0, 0.22], b: [0, 0, 0.08], ra: 0.047, rb: 0.043 },
    { ...skin, a: [-0.03, 0, 0.045], size: [0.044, 0.038, 0.036] },
    { ...skin, a: [0.015, 0, 0.075], b: [0.11, 0, 0.045], ra: 0.044, rb: 0.034 },
    ...[-1, 0, 1].map((t): Lump => ({ ...skin, a: [0.09, 0.026 * t, 0.044], b: [0.19 - 0.022 * Math.abs(t), 0.051 * t, 0.034], ra: 0.027, rb: 0.021, k: 0.009 })),
  ]);
});
const lumps: Lump[] = [
  ...neck,
  ...forearms.flat(),
  ...feet,
  ...pose(hips, [
    { ...wool, a: [0, 0, -0.01], size: [0.108, 0.15, 0.1] },
    ...pair({ ...wool, a: [-0.045, 0.06, -0.035], size: [0.072, 0.072, 0.085] }),
  ]),
  ...[left, right].flatMap((l, i) => [
    ...leg(l.h, l.k, add(l.a, add(l.k, l.a, -1), 0.24), l.toe, l.out, 1.08, wool),
    { ...wool, a: l.k, b: add(l.a, add(l.k, l.a, -1), 0.26), ra: 0.06, rb: 0.066, k: 0.03 },
    ...bunch(l.h, l.k, 0.78, 1.02, 0.061, 3, 71 + i, { ...wool, k: 0.02 }),
    ...bunch(l.k, l.a, 0.42, 0.72, 0.066, 4, 81 + i, { ...wool, k: 0.018 }),
  ]),
  { ...cloth, a: spotOn(hips, [0, 0, 0.04]), b: spotOn(chest, [0, 0, -0.08]), ra: 0.115, rb: 0.122, k: 0.03 },
  ...bunch(spotOn(hips, [0, 0, 0.05]), spotOn(chest, [0, 0, -0.1]), 0.2, 0.9, 0.12, 4, 91, { ...cloth, k: 0.028 }),
  ...pose(chest, [
    { ...cloth, a: [0, 0, 0], size: [0.125, 0.178, 0.21], k: 0.05 },
    { ...cloth, a: [-0.012, 0, 0.125], size: [0.095, 0.2, 0.075], k: 0.04 },
    ...pair(muscle([-0.02, 0.05, 0.225], [-0.01, 0.21, 0.18], 0.05, 0.035, [0, 0, 1], { ...cloth, k: 0.02 })),
    ...pair(muscle([0.075, 0.16, 0.09], [0.118, 0.05, -0.1], 0.013, 0.012, [1, 0, 0], { ...cloth, k: 0.03 })),
    ...pair(muscle([-0.09, 0.14, 0.08], [-0.11, 0.05, -0.14], 0.014, 0.012, [1, 0, 0], { ...cloth, k: 0.035 })),
  ]),
  // Sleeves to the elbow.
  ...[left, right].flatMap((l, i) => [
    { ...cloth, a: l.s, b: add(l.s, add(l.e, l.s, -1), 0.84), ra: 0.078, rb: 0.073, k: 0.012 },
    ...bunch(l.s, l.e, 0.3, 0.8, 0.074, 4, 95 + i, { ...cloth, k: 0.02 }),
  ]),
];

export const figure: Figure = {
  height: 2.1,
  cell: 0.0128,
  lumps,
  head: { lumps: [...headClay, nape, ...hands.flatMap((h) => h.lumps)], cell: 0.0054 },
  extras: (b) => {
    lizardFace(b, face, head, [...headClay, ...neck], big, -0.24);
    for (const { tips } of hands) for (const t of tips) claw(b, t.at, t.along, t.palm, 0.022, t.r * 0.95, face.horn, { flat: 0.7, bow: 0.4 });
    for (const t of toes) claw(b, t.at, t.along, t.palm, 0.026, t.r, face.horn, { flat: 0.8, bow: 0.4 });
    forearms.forEach((clay, i) =>
      coat(b, sculpt({ lumps: clay, cell: 0.017 }), 51 + i, 0.01, (q, n, paint, r) => {
        const l = [left, right][i],
          low = add(l.w, l.e, -1),
          t = ((q[0] - l.e[0]) * low[0] + (q[1] - l.e[1]) * low[1] + (q[2] - l.e[2]) * low[2]) / (low[0] ** 2 + low[1] ** 2 + low[2] ** 2);
        const turn = n[1] * l.out[1] - 0.5 * n[0] + 0.3 * n[2];
        if (t < 0.1 || turn < 0.1 || Math.hypot(...add(q, l.s, -1)) < 0.3) return;
        return { along: low, long: 0.022, wide: 0.0105, lift: 0.0022, paint: tint(blend(paint, face.back, turn - 0.35), 0.86 + 0.32 * r()), shape: scale };
      }),
    );
    dress(b);
  },
  face: { at: [0.13, 0.02, 1.97], distance: 1 },
};

function dress(b: HullBuilder) {
  const c = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(chest, p), way(chest, out), way(chest, up));
  const seam = tint(linen, 1.35),
    dark = tint(linen, 0.45);
  // A wrapped tunic: one front over the other, a sash, and a skirt to the knee.
  drape(b, loop(hips, [0.122, 0.158], 0.05, 6.75, 0.35, 20), loop(inside(hips, frame([0.03, 0.012, 0])), [0.222, 0.238], -0.33, 6.6, 0.2, 20), { paint: linen, lining: dark, edge: rust, folds: 11, depth: 0.016, belly: 0.02, n: 96, rows: 9 });
  drape(
    b,
    [spotOn(chest, [0.085, -0.075, 0.225]), spotOn(chest, [0.12, -0.02, 0.15]), spotOn(chest, [0.137, 0.04, 0.03]), spotOn(chest, [0.128, 0.09, -0.11]), spotOn(chest, [0.118, 0.13, -0.33])].reverse(),
    [spotOn(chest, [0.072, -0.1, 0.225]), spotOn(chest, [0.108, -0.055, 0.12]), spotOn(chest, [0.128, 0.0, 0.0]), spotOn(chest, [0.126, 0.045, -0.13]), spotOn(chest, [0.128, 0.085, -0.335])].reverse(),
    { paint: rust, folds: 0.5, depth: 0.001, n: 24, rows: 3, thick: 0.01 },
  );
  band(b, inside(hips, frame([0, 0, 0.055], [0, 0.03, 0])), { size: [0.124, 0.16], low: -0.042, high: 0.04, thick: 0.01, paint: rust, edge: tint(rust, 1.4), n: 44 });
  for (let i = 0; i < 2; i++) {
    const at = spotOn(hips, [0.122 - 0.02 * i, 0.085 + 0.03 * i, 0.03]);
    drape(b, [add(at, [0.012, 0.022, 0]), add(at, [0.02, 0, 0]), add(at, [0.02, -0.022, 0])].reverse(), [add(at, [0.125, 0.05, -0.3 + 0.06 * i]), add(at, [0.145, 0.005, -0.31 + 0.06 * i]), add(at, [0.14, -0.035, -0.3 + 0.06 * i])].reverse(), { paint: rust, edge: tint(rust, 1.4), folds: 1.5, depth: 0.007, n: 12, rows: 7 });
  }
  rod(b, spotOn(hips, [0.128, 0.09, 0.055]), way(hips, [0.8, 0.55, 0]), [[-0.01, 0.03], [0.008, 0.032], [0.018, 0.024], [0.022, 0.01]], rust, { n: 14 });
  const neckline = inside(chest, frame([-0.012, 0, 0.215], [0, 0.2, 0]));
  band(b, neckline, { size: [0.088, 0.096], flare: 0.004, low: -0.02, high: 0.014, thick: 0.01, paint: linen, edge: seam, from: 0.5, to: 2 * Math.PI - 0.6, n: 36 });
  for (const l of [left, right]) {
    // Rolled sleeves, and cords round the ankle and the foot.
    const up = onLimb(l.s, l.e, 0.8, l.out, 0);
    band(b, up, { size: [0.073, 0.073], low: -0.024, high: 0.018, flare: -0.002, thick: 0.009, paint: linen, edge: seam, n: 24 });
    band(b, up, { size: [0.077, 0.077], low: -0.012, high: 0.006, flare: 0, thick: 0.009, paint: tint(linen, 0.8), edge: seam, n: 24 });
    const foot = facing([l.a[0], l.a[1], 0], l.toe);
    sandal(b, foot);
    for (const z of [0.13, 0.155, 0.18]) band(b, inside(foot, frame([0, 0, z], [0.12 * (z - 0.15) * 40, 0, 0])), { size: [0.046, 0.046], low: -0.006, high: 0.006, thick: 0.005, paint: leather, n: 18 });
  }
  // A shawl over the left shoulder, held by one plain bronze pin.
  drape(
    b,
    [c([0.125, 0.06, 0.13]).at, c([0.105, 0.12, 0.225]).at, c([0.05, 0.2, 0.262]).at, c([-0.05, 0.225, 0.258]).at, c([-0.115, 0.15, 0.24]).at, c([-0.135, 0.02, 0.21]).at, c([-0.13, -0.09, 0.18]).at].reverse() as Vec3[],
    [c([0.155, 0.125, -0.1]).at, c([0.15, 0.22, -0.16]).at, c([0.07, 0.31, -0.2]).at, c([-0.06, 0.335, -0.3]).at, c([-0.19, 0.25, -0.44]).at, c([-0.215, 0.08, -0.52]).at, c([-0.19, -0.09, -0.42]).at].reverse() as Vec3[],
    { paint: shawl, lining: tint(shawl, 0.55), edge: tint(shawl, 1.7), folds: 7, depth: 0.018, belly: 0.03, n: 72, rows: 12, thick: 0.01 },
  );
  rod(b, c([0.14, 0.066, 0.125]).at, way(chest, [1, 0.15, 0.35]), [[-0.004, 0.018], [0.008, 0.018], [0.012, 0.013], [0.009, 0.01], [0.009, 0.001]], 0xb08a4a, { n: 18 });
  // The badge of the Alien Legion is not described, so it wears a bare disc.
  plate(b, onLimb(right.s, right.e, 0.45, [0.4, -1, 0.2], 0.086), whole([[0, -0.024], [0.02, -0.012], [0.02, 0.012], [0, 0.024]]), { paint: shawl, edge: seam, thick: 0.005, bevel: 0.0018, drop: [0.006, 0] });
}
function sandal(b: HullBuilder, foot: ReturnType<typeof frame>) {
  const edge: [number, number][] = [[-0.08, -0.024], [-0.055, -0.042], [0.06, -0.044], [0.15, -0.068], [0.2, -0.05], [0.222, 0], [0.2, 0.05], [0.15, 0.068], [0.06, 0.044], [-0.055, 0.042], [-0.08, 0.024]];
  plate(b, { at: spotOn(foot, [0.0, 0, 0.014]), x: foot.z, y: add([0, 0, 0], foot.y, 1), z: foot.x }, edge.map(([u, v]) => [v, u]), { paint: leather, edge: tint(leather, 1.5), thick: 0.014, bevel: 0.003 });
  for (const [x, w] of [[0.045, 0.05], [0.1, 0.055]]) drape(b, [[x + 0.012, w, 0.01], [x + 0.012, w * 0.6, 0.062], [x + 0.012, 0, 0.088 - x * 0.12], [x + 0.012, -w * 0.6, 0.062], [x + 0.012, -w, 0.01]].map((p) => spotOn(foot, p as Vec3)), [[x - 0.012, w, 0.01], [x - 0.012, w * 0.6, 0.064], [x - 0.012, 0, 0.092 - x * 0.12], [x - 0.012, -w * 0.6, 0.064], [x - 0.012, -w, 0.01]].map((p) => spotOn(foot, p as Vec3)), { paint: leather, folds: 0, depth: 0, n: 14, rows: 1, thick: 0.006 });
}
