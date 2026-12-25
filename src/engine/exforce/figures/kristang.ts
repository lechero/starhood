import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, strand, type HullBuilder } from '../parts';
import { pair, sculpt, type Lump } from '../sculpt';
import {
  add, arm, band, bend, blend, block, claw, coat, dice, facing, frame, gaze, hand, inside, leg, muscle, onLimb, plate, pose, rod, scale,
  spotOn, tint, way, whole, within, type Frame, type P2, type PlateStyle,
} from './human';

// ---- The lizard's head, shared with the Verd-kris.

export type Lizard = {
  // 1 for the warrior caste, 0 for the people they were before it.
  fierce: number;
  skin: number;
  back: number;
  pale: number;
  mouth: number;
  iris: number[];
  horn: number;
  // Metres the lower jaw hangs open at the front.
  gape: number;
};
const sight = (l: Lizard) => ({ at: [0.05, 0.058, 0.034] as Vec3, r: 0.0195, look: [0.78, 0.62, -0.02 - 0.06 * l.fierce] as Vec3 });

// The head looks along +X with its middle between the ears.
export function lizardHead(l: Lizard): Lump[] {
  const f = l.fierce,
    eye = sight(l);
  const m = { color: l.skin, stuff: 'scales' as const, k: 0.02 },
    dark = { ...m, color: l.back },
    pale = { ...m, color: l.pale };
  const jaw = -0.07 - l.gape * 0.3,
    chin = -0.05 - l.gape,
    tip = 0.012 * f;
  return [
    { ...m, a: [-0.025, 0, 0.022], size: [0.11, 0.08, 0.066] },
    // The muscles that close the jaw bulge behind the eye.
    ...pair({ ...m, a: [-0.034, 0.066, -0.026], size: [0.064, 0.034 + 0.018 * f, 0.062], turn: [0, 0.25, 0], k: 0.026 }),
    // The snout: a wedge with a flat roof and two ridges from brow to nostril.
    { ...m, a: [0.03, 0, 0.008], b: [0.145 + tip, 0, -0.004], ra: 0.055, rb: 0.025 },
    { ...m, a: [0.1, 0, -0.014], size: [0.082, 0.05, 0.024], k: 0.018 },
    ...pair({ ...m, a: [0.06, 0.036, 0.046], b: [0.15 + tip, 0.018, 0.014], ra: 0.013, rb: 0.009, k: 0.014 }),
    ...pair({ ...m, a: [0.115, 0.066, 0.02], size: [0.06, 0.022, 0.02], turn: [0.5, 0.12, -0.22], cut: true, k: 0.014 }),
    { ...dark, a: [0.0, 0, 0.088], b: [0.14, 0, 0.024], ra: 0.016, rb: 0.009, k: 0.02 },
    // The lower jaw.
    ...pair({ ...pale, a: [-0.05, 0.072, jaw], b: [0.125 + tip, 0.02, chin], ra: 0.024 + 0.006 * f, rb: 0.016, k: 0.022 }),
    { ...pale, a: [0.128 + tip, 0, chin - 0.002], size: [0.03, 0.027, 0.019 + 0.003 * f] },
    { ...pale, a: [0.03, 0, chin - 0.012], size: [0.1, 0.052, 0.02], k: 0.03 },
    // The mouth, and lips that draw back from the teeth.
    { ...m, a: [0.125, 0, -0.034 - l.gape * 0.4], size: [0.108, 0.095, 0.003 + l.gape * 0.62], turn: [0, -0.12 - 0.18 * f + l.gape * 6, 0], color: l.mouth, cut: true, k: 0.004, stuff: 'skin' },
    ...pair(muscle([0.166 + tip, 0.004, -0.024], [0.082, 0.056, -0.026 + 0.002 * f], 0.009, 0.009, [0, 0, 1], { ...m, k: 0.007 })),
    ...pair(muscle([0.105, 0.046, -0.025], [0.002, 0.086, -0.054 - 0.024 * f], 0.01, 0.01, [0, 0, 1], { ...m, k: 0.012 })),
    // A beak that hooks over the lower jaw.
    { ...m, a: [0.166 + tip, 0, -0.014], size: [0.013, 0.016, 0.017 + 0.004 * f], turn: [0, 0.25, 0], k: 0.01 },
    ...pair(muscle([0.156 + tip, 0.008, chin + 0.014], [0.04, 0.07, -0.08], 0.008, 0.008, [0, 0, 1], { ...pale, k: 0.008 })),
    // Nostrils on their own swellings.
    ...pair({ ...m, a: [0.146 + tip, 0.02, 0.012], size: [0.02, 0.012, 0.012], turn: [0, 0.2, -0.3], k: 0.01 }),
    ...pair({ ...m, a: [0.157 + tip, 0.031, 0.012], size: [0.012, 0.008, 0.0065], turn: [0.4, 0, -0.45], cut: true, k: 0.003, color: 0x120c0a }),
    // Cheekbones.
    ...pair(muscle([0.08, 0.05, 0.002], [-0.075, 0.098, 0.006], 0.013, 0.016, [0, 1, 0], { ...m, k: 0.014 })),
    // Sockets, lids and the ball of the eye.
    ...pair({ ...m, a: add(eye.at, eye.look, 0.022), ra: 0.022, cut: true, k: 0.014, color: l.back }),
    ...pair({ ...dark, a: eye.at, ra: eye.r + 0.008, k: 0.006 }),
    ...pair({ ...m, a: add(add(eye.at, eye.look, 0.02), [0, 0, -0.003 * (1 - f)]), size: [0.022, 0.0225, 0.0098 + 0.0017 * f], turn: [-0.04 + 0.36 * f, 0, 0.67], cut: true, k: 0.003, color: 0x14100c }),
    ...pair({ a: eye.at, ra: eye.r, color: 0x1a0d08, stuff: 'eye', k: 0 }),
    // The brow comes down at the nose, which is what makes it look angry.
    ...pair(muscle([0.098, 0.022, 0.042 + 0.013 * (1 - f)], [-0.004, 0.09 - 0.008 * (1 - f), 0.082 - 0.019 * (1 - f)], 0.01 + 0.007 * f, 0.01 + 0.004 * f, [0, 0, 1], { ...dark, k: 0.009 })),
    ...pair({ ...dark, a: [0.0, 0.078, 0.06 + 0.008 * f], b: [-0.085, 0.062, 0.062], ra: 0.013 + 0.003 * f, rb: 0.01, k: 0.02 }),
    // The ear is a bare drum behind the jaw.
    ...pair({ ...m, a: [-0.1, 0.088, 0.0], size: [0.014, 0.016, 0.018], cut: true, k: 0.01, color: 0x1b1511 }),
  ];
}

// Eyes, teeth, horn and scales for that head, once it stands in its frame.
// Below `bare`, up its own axis, a collar hides the neck and no scales are laid.
export function lizardFace(b: HullBuilder, l: Lizard, head: Frame, clay: Lump[], size = 1, bare = -1) {
  const f = l.fierce,
    eye = sight(l),
    p = (v: Vec3) => spotOn(head, [v[0] * size, v[1] * size, v[2] * size]),
    d = (v: Vec3) => way(head, v),
    roll = dice(7);
  // A row of horn from the brow to the nape.
  for (let i = 0; i < 11; i++) {
    const t = i / 10,
      a = 0.62 + 1.9 * t;
    const long = (0.012 + 0.034 * f * Math.sin(Math.PI * t ** 0.7)) * size;
    claw(b, p([-0.02 + 0.112 * Math.cos(a), 0, 0.022 + 0.07 * Math.sin(a)]), d([Math.cos(a) - 0.75, 0, Math.sin(a) + 0.1]), d([-1, 0, -0.2]), long, 0.0075 * size, tint(l.horn, 0.8 + 0.4 * t), { flat: 1.15, bow: 0.45 });
  }
  for (const s of [1, -1]) {
    const m = (v: Vec3): Vec3 => [v[0], v[1] * s, v[2]];
    gaze(b, p(m(eye.at)), eye.r * size, d(m([0.9, 0.42, -0.04])), d([0, 0, 1]), { iris: 0.98, pupil: [0.13, 0.6], paint: l.iris, glow: 0.1 * f });
    // Teeth along both jaws, the longest at the corners of the snout.
    for (let i = 0; i < 7; i++) {
      const t = i / 6,
        x = 0.163 + 0.012 * f - 0.09 * t,
        y = 0.007 + 0.045 * t ** 0.8,
        long = (0.008 + 0.012 * f) * (i === 1 ? 1.5 : 0.7 + 0.3 * roll()) * (1 - 0.35 * t);
      claw(b, p(m([x, y, -0.026])), d(m([0.1, 0.16, -1])), d([-1, 0, 0]), long * size, 0.0046 * size, 0xd8cda8, { bow: 0.4, n: 5 });
      if (i < 6)
        claw(b, p(m([x - 0.014, y, -0.038 - l.gape - 0.024 * t])), d(m([0.1, 0.2, 1])), d([-1, 0, 0]), long * (i === 1 ? 0.75 : 0.95) * size, 0.004 * size, 0xcfc398, { bow: 0.4, n: 5 });
    }
    // Horn at the corner of the jaw and along the brow.
    for (let i = f > 0.3 ? 0 : 4; i < 4; i++) {
      const t = i / 3;
      claw(b, p(m([-0.05 - 0.016 * i, 0.1 + 0.012 * f - 0.006 * i, -0.066 + 0.021 * i])), d(m([-0.8, 0.8, -0.3 + 0.35 * t])), d([-1, 0, 0.2]), (0.01 + 0.03 * f * (1 - 0.5 * t)) * size, 0.0095 * size, l.horn, { flat: 0.8 });
      claw(b, p(m([0.0 - 0.03 * i, 0.088 - 0.006 * i, 0.084 - 0.005 * i])), d(m([-0.8, 0.3, 0.6])), d([-1, 0, -0.2]), (0.01 + 0.022 * f * (1 - 0.55 * t)) * size, 0.0085 * size, l.horn, { flat: 0.75 });
    }
  }
  // Scales: fine on the face, broad on the crown and the neck.
  const near = (v: Vec3, c: Vec3) => Math.hypot(v[0] - c[0], Math.abs(v[1]) - c[1], v[2] - c[2]);
  coat(b, sculpt({ lumps: clay, cell: 0.0128 * size }), 11, 0.009 * size, (q, n, paint, r) => {
    const v = within(head, q, size);
    // Not over the nostrils and the ears.
    if (((paint >> 8) & 255) < 0x28) return;
    const mouth = v[0] > 0.0 && Math.abs(v[2] + 0.034 + (0.13 - v[0]) * 0.3) < 0.013 + l.gape * 0.6;
    if (v[2] < bare || near(v, eye.at) < 0.033 || mouth || near(v, [0.17, 0.03, 0.012]) < 0.017) return;
    const back = Math.min(1, Math.max(0, (0.07 - v[0]) / 0.16)),
      top = Math.max(0, n[2]);
    const band = 0.5 + 0.5 * Math.sin(v[0] * 70 + Math.abs(v[1]) * 30);
    return {
      along: d([-1, 0, -0.25]),
      long: (0.013 + 0.01 * back) * size,
      wide: (0.0058 + 0.0038 * back) * size,
      lift: 0.0025 * size,
      paint: tint(blend(paint, l.back, (0.2 + 0.7 * top) * back * band), 0.78 + 0.42 * r()),
      shape: scale,
    };
  });
}

// ---- The warrior.

const suit = 0x17181a, green = 0x3b4429, worn = 0x6d7552, black = 0x1e2022, steel = 0x4c504f, clan = 0xc8351a, ember = 0xff5a3c, hide = 0x4a3826;
const face: Lizard = {
  fierce: 1, skin: 0x857647, back: 0x37331f, pale: 0xb09f6c, mouth: 0x3a1210,
  iris: [0x5a1206, 0xd8480f, 0xff8a1c, 0xffb52e], horn: 0x2b261d, gape: 0.012,
};
const big = 1.13,
  chest = frame([0.05, 0, 1.59], [0, 0.2, 0.1]),
  hips = frame([-0.01, 0, 1.13], [0, 0.06, -0.06]),
  head = frame([0.3, 0.04, 2.03], [0.04, 0.06, 0.2]);

type Side = { s: Vec3; e: Vec3; w: Vec3; h: Vec3; k: Vec3; a: Vec3; toe: Vec3; out: Vec3 };
const side = (left: boolean, w: Vec3, elbow: Vec3, a: Vec3, yaw: number): Side => {
  const y = left ? 1 : -1,
    s = spotOn(chest, [0, 0.325 * y, 0.14]),
    h = spotOn(hips, [0, 0.125 * y, -0.04]),
    toe: Vec3 = [Math.cos(yaw), Math.sin(yaw), 0];
  return { s, w, h, a, toe, e: bend(s, w, 0.37, 0.34, elbow), k: bend(h, a, 0.52, 0.51, add(toe, [0, y, 0], 0.12)), out: [0, y, 0] };
};
const left = side(true, [0.4, 0.45, 1.24], [-0.6, 0.9, -0.5], [0.16, 0.27, 0.12], 0.22),
  right = side(false, [0.13, -0.47, 1.16], [-1, -0.55, -0.1], [-0.17, -0.28, 0.12], -0.55);
// The rifle: its grip, the way it points, and up.
const rifle = facing([0.2, -0.45, 1.12], [0.86, 0.2, -0.46], [0.35, -0.12, 0.9]);

const skin = { color: face.skin, stuff: 'scales' as const };
const claws = [
  hand({ wrist: left.w, along: [0.86, -0.1, 0.12], palm: [0.25, -0.3, -0.9], left: true, long: 0.1, wide: 0.056, finger: 0.135, thick: 0.0165, spread: 0.34, curl: [[-0.1, 0.5, 0.55], [0, 0.5, 0.6], [0.1, 0.6, 0.6]], thumb: [[0.35, 0.8, 0.45], [0.75, 0.25, 0.6]] }, skin),
  hand({ wrist: right.w, along: [0.62, 0.05, -0.55], palm: [0.1, 0.95, 0.1], left: false, long: 0.1, wide: 0.056, finger: 0.135, thick: 0.0165, curl: [[0.2, 0.3, 0.3], [0.95, 1.2, 0.7], [1.0, 1.2, 0.7]], thumb: [[0.6, 0.35, 0.8], [0.9, -0.1, 0.4]] }, skin),
];
const armClay = [left, right].map((l) => arm(l.s, l.e, l.w, l.out, 1.8, { ...skin, k: 0.014 }));
const headClay = pose(head, lizardHead(face), big);
// The neck: a trunk, a hump of muscle behind, two cords and a folded throat.
const neck: Lump[] = [
  { ...skin, a: spotOn(chest, [-0.02, 0, 0.17]), b: spotOn(head, [-0.045, 0, -0.03]), ra: 0.125, rb: 0.084, k: 0.012 },
  { ...skin, a: spotOn(chest, [-0.09, 0, 0.17]), b: spotOn(head, [-0.1, 0, 0.0]), ra: 0.13, rb: 0.066, color: face.back, k: 0.02 },
  ...[1, -1].map((y) => muscle(spotOn(head, [-0.09, 0.09 * y, -0.03]), spotOn(chest, [0.1, 0.04 * y, 0.16]), 0.034, 0.034, [1, y, 0], { ...skin, k: 0.012 })),
  { ...skin, a: spotOn(chest, [0.08, 0, 0.18]), b: spotOn(head, [0.03, 0, -0.08]), ra: 0.045, rb: 0.045, color: face.pale, k: 0.015 },
];
const nape: Lump = { ...skin, a: spotOn(head, [-0.045, 0, -0.03]), b: spotOn(head, [-0.1, 0, -0.1]), ra: 0.082, rb: 0.07, k: 0.03 };

const cloth = { color: suit, stuff: 'cloth' as const };
const boot = (l: Side): Lump[] => {
  const f = facing([l.a[0], l.a[1], 0], l.toe);
  const m = { color: black, stuff: 'cloth' as const, k: 0.02 };
  return pose(f, [
    { ...m, a: [0, 0, 0.17], b: [0, 0, 0.09], ra: 0.066, rb: 0.062 },
    { ...m, a: [-0.045, 0, 0.055], size: [0.06, 0.055, 0.055] },
    { ...m, a: [0.02, 0, 0.09], b: [0.13, 0, 0.055], ra: 0.056, rb: 0.045 },
    ...[-1, 0, 1].map((t): Lump => ({ ...m, k: 0.012, a: [0.1, 0.03 * t, 0.055], b: [0.205 - 0.025 * Math.abs(t), 0.058 * t, 0.042], ra: 0.036, rb: 0.03 })),
  ]);
};
const lumps: Lump[] = [
  ...pose(hips, [
    { ...cloth, a: [0, 0, 0], size: [0.135, 0.185, 0.12] },
    ...pair({ ...cloth, a: [-0.065, 0.075, -0.03], size: [0.09, 0.09, 0.1], k: 0.04 }),
  ]),
  { ...cloth, a: spotOn(hips, [0.0, 0, 0.05]), b: spotOn(chest, [0, 0, -0.1]), ra: 0.142, rb: 0.16, k: 0.06 },
  ...pose(chest, [
    { ...cloth, a: [0, 0, 0], size: [0.17, 0.255, 0.24], k: 0.06 },
    { ...cloth, a: [-0.045, 0, 0.12], size: [0.12, 0.29, 0.09], k: 0.05 },
    ...pair(muscle([-0.05, 0.05, 0.28], [-0.02, 0.3, 0.17], 0.08, 0.06, [0, 0, 1], { ...cloth, k: 0.04 })),
    ...pair(muscle([-0.05, 0.2, 0.12], [-0.05, 0.13, -0.24], 0.08, 0.07, [0, 1, 0], { ...cloth, k: 0.04 })),
  ]),
  ...neck,
  ...armClay.flat(),
  ...[left, right].flatMap((l) => [
    ...leg(l.h, l.k, l.a, l.toe, l.out, 1.5, cloth),
    ...boot(l),
  ]),
];

function gear(b: HullBuilder) {
  const plating = { paint: green, edge: worn, thick: 0.02, bevel: 0.005 },
    dark = { ...plating, paint: black, edge: steel };
  const c = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(chest, p), way(chest, out), way(chest, up)),
    h = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(hips, p), way(hips, out), way(hips, up));

  // Breastplate, belly lames and backplate.
  const breast: P2 = [0.27, 0.2],
    shape: Partial<PlateStyle> = { drop: [0.15, 0.035], keel: 0.03, span: breast };
  plate(b, c([0.225, 0, 0.0], [1, 0, 0.1]), whole([[0, -0.2], [0.11, -0.185], [0.21, -0.09], [0.265, 0.05], [0.2, 0.15], [0.09, 0.13], [0, 0.118]]), { ...plating, ...shape, thick: 0.04, bevel: 0.006 });
  // Two black inlays and the sensor eye between them.
  for (const y of [1, -1]) plate(b, c([0.228, 0, 0.0], [1, 0, 0.1]), [[0.03 * y, -0.13], [0.1 * y, -0.12], [0.2 * y, -0.02], [0.17 * y, 0.0], [0.09 * y, -0.07]], { ...dark, ...shape, thick: 0.004, bevel: 0.002 });
  plate(b, c([0.231, 0, 0.0], [1, 0, 0.1]), whole([[0, 0.045], [0.012, 0.062], [0, 0.092]]), { ...shape, paint: ember, thick: 0.004, bevel: 0.001, glow: 0.7 });
  for (let i = 3; i >= 0; i--) {
    const top = spotOn(chest, [0.212, 0, -0.17]),
      at = add(top, add(spotOn(hips, [0.2, 0, 0.09]), top, -1), i / 3);
    plate(b, facing(at, [1, 0.02, 0.04 - 0.05 * i], [0, 0, 1]), whole([[0, -0.05], [0.13, -0.035], [0.185 - 0.006 * i, 0.01], [0.17, 0.04], [0, 0.03]]), { ...(i % 2 ? plating : dark), drop: [0.12, 0.004], keel: 0.014 });
  }
  for (const y of [1, -1]) {
    // Plates over the ribs, the shoulder blades and the slope of the neck.
    plate(b, c([-0.02, 0.268 * y, -0.09], [0.05, y, -0.15]), whole([[0, -0.11], [0.06, -0.07], [0.085, 0.03], [0.06, 0.09], [0, 0.1]]), { ...dark, drop: [0.03, 0.02] });
    plate(b, c([-0.19, 0.13 * y, 0.05], [-1, 0.42 * y, 0.1]), whole([[0, -0.19], [0.07, -0.14], [0.11, 0.03], [0.09, 0.13], [0, 0.15]]), { ...plating, thick: 0.03, drop: [0.05, 0.04] });
    plate(b, c([-0.03, 0.19 * y, 0.262], [0.05, 0.5 * y, 1], [1, 0, 0]), whole([[0, -0.1], [0.06, -0.09], [0.075, 0], [0.06, 0.09], [0, 0.1]]), { ...dark, drop: [0.03, 0.05] });
  }
  // The collar stands high behind the skull.
  const neck = inside(chest, frame([-0.03, 0, 0.17], [0, 0.2, 0]));
  band(b, neck, { size: [0.185, 0.19], flare: 0.03, low: -0.03, high: (a) => 0.05 + 0.07 * Math.sin(a / 2) ** 2, thick: 0.016, from: 0.7, to: 2 * Math.PI - 0.7, paint: green, edge: worn, n: 36 });
  band(b, neck, { size: [0.197, 0.204], low: -0.07, high: 0.018, thick: 0.016, paint: black, edge: steel, n: 40 });

  // The power pack, with two exhausts and a slit of light.
  const pack = inside(chest, frame([-0.255, 0, 0.0]));
  block(b, pack, [[0.05, -0.2], [0.05, 0.19], [-0.02, 0.2], [-0.075, 0.13], [-0.085, -0.1], [-0.04, -0.21]], 0.125, 0.014, black, steel);
  block(b, pack, [[0.0, -0.13], [0.0, 0.1], [-0.08, 0.1], [-0.103, 0.06], [-0.103, -0.08], [-0.08, -0.13]], 0.07, 0.01, green, worn);
  for (let i = 0; i < 4; i++) block(b, inside(pack, frame([-0.1, 0, 0.035 - 0.032 * i])), [[-0.01, -0.006], [0.01, -0.006], [0.01, 0.006], [-0.01, 0.006]], 0.05, 0.002, i ? 0x0a0a0a : ember, i ? 0x0a0a0a : ember, i ? 0 : 0.9);
  for (const y of [1, -1]) {
    const at = spotOn(pack, [-0.03, 0.115 * y, 0.02]);
    rod(b, at, way(pack, [-0.25, 0.16 * y, 1]), [[-0.14, 0.03], [0.1, 0.034], [0.1, 0.04], [0.19, 0.036], [0.19, 0.026], [0.15, 0.022]], steel, { n: 14, cap: 0x0a0605 });
    // Hoses from the pack round the ribs.
    hose(b, [spotOn(pack, [-0.02, 0.11 * y, -0.14]), spotOn(chest, [-0.15, 0.21 * y, -0.21]), spotOn(chest, [0.0, 0.24 * y, -0.215]), spotOn(chest, [0.14, 0.15 * y, -0.17])], 0.014, 0x101112);
  }

  // Belt, pouches and the plates that hang from it.
  band(b, inside(hips, frame([0, 0, 0.05])), { size: [0.148, 0.193], low: -0.024, high: 0.024, thick: 0.012, paint: hide, edge: 0x2c2117 });
  plate(b, h([0.17, 0, 0.05]), whole([[0, -0.034], [0.035, -0.024], [0.045, 0.0], [0.035, 0.026], [0, 0.034]]), { ...dark, thick: 0.02, drop: [0.006, 0] });
  plate(b, h([0.173, 0, 0.05]), whole([[0, -0.018], [0.012, 0], [0, 0.018]]), { paint: ember, thick: 0.004, bevel: 0.001, glow: 0.5 });
  for (const [a, w, tall, off] of [[0.62, 0.075, 0.1, 0.018], [-0.62, 0.075, 0.1, 0.018], [1.45, 0.08, 0.125, 0.03], [-1.45, 0.08, 0.125, 0.03], [2.45, 0.075, 0.1, 0.03], [-2.45, 0.075, 0.1, 0.03]]) {
    const f = h([(0.15 + off) * Math.cos(a), (0.2 + off) * Math.sin(a), -0.04], [Math.cos(a), Math.sin(a), 0.2]);
    plate(b, { ...f, at: add(f.at, f.z, -tall * 0.55) }, whole([[0, -tall], [w * 0.62, -tall * 0.82], [w, 0.1 * tall], [w * 0.8, tall * 0.92], [0, tall]]), { ...plating, drop: [0.028, 0.008], keel: 0.01 });
  }
  plate(b, h([0.165, 0, -0.1], [1, 0, 0.05]), whole([[0, -0.15], [0.03, -0.12], [0.055, 0.1], [0, 0.11]]), { ...dark, drop: [0.012, 0.01], keel: 0.012 });
  for (const a of [1.0, 2.0, -2.0]) {
    const f = h([0.17 * Math.cos(a), 0.215 * Math.sin(a), 0.052], [Math.cos(a), Math.sin(a), 0]);
    block(b, f, [[-0.012, -0.045], [0.036, -0.042], [0.04, 0.02], [0.03, 0.036], [-0.012, 0.038]], 0.036, 0.006, hide, 0x6b5236);
    block(b, f, [[0.03, 0.004], [0.044, 0.004], [0.044, 0.026], [0.03, 0.03]], 0.012, 0.002, steel);
  }

  for (const l of [left, right]) {
    const y = l.out[1];
    // Three lames on each shoulder. The left one is the heavier and has the mark of the clan.
    const big = y > 0 ? 1.12 : 0.98;
    for (let i = 2; i >= 0; i--) {
      const f = onLimb(l.s, l.e, 0.04 + 0.2 * i, [0.12, y, 0.1], 0.105 - 0.012 * i);
      const tip = facing(add(f.at, [0, y * 0.01, 0.012 * (2 - i)]), add(f.x, [0, 0, 1], 0.55 - 0.3 * i), f.z);
      const w = (0.135 - 0.014 * i) * big,
        t = (0.12 - 0.022 * i) * big;
      const span: P2 = [w, t],
        style = { ...(i === 1 ? dark : plating), thick: 0.024, bevel: 0.006, drop: [0.085, 0.05] as P2, span };
      plate(b, tip, whole([[0, -t], [w * 0.7, -t * 0.72], [w, -t * 0.05], [w * 0.8, t * 0.7], [w * 0.3, t], [0, t]]), style);
      if (i === 0 && y > 0)
        for (const u of [-1, 0, 1])
          plate(b, { ...tip, at: add(tip.at, tip.x, 0.003) }, [[u * 0.036 - 0.02, -0.06 + 0.012 * u], [u * 0.036 - 0.004, -0.066 + 0.012 * u], [u * 0.036 + 0.024, 0.062], [u * 0.036 + 0.01, 0.066]], { ...style, paint: clan, edge: clan, thick: 0.004, bevel: 0.001 });
      if (i === 0)
        for (const u of y > 0 ? [-0.75, 0, 0.75] : [0])
          claw(b, spotOn(tip, [-0.02 - 0.05 * Math.abs(u), u * w, t * 0.72]), way(tip, [0.55, 0.5 * u, 0.9]), way(tip, [-0.4, 0, 1]), 0.075, 0.016, steel, { n: 8, flat: 1, bow: 0.25 });
    }
    // A piston drives the elbow from outside.
    const [p, q] = [onLimb(l.s, l.e, 0.42, [-0.55, y, 0], 0.1), onLimb(l.s, l.e, 0.96, [-0.55, y, 0], 0.088)];
    rod(b, p.at, add(q.at, p.at, -1), [[0, 0.017], [0.09, 0.017], [0.09, 0.009], [0.2, 0.009]], steel, { n: 10 });
    const back: Vec3 = [l.e[0] - (l.s[0] + l.w[0]) / 2, l.e[1] - (l.s[1] + l.w[1]) / 2, l.e[2] - (l.s[2] + l.w[2]) / 2];
    plate(b, facing(add(l.e, back, 0.066 / Math.hypot(...back)), back, add(l.s, l.w, -1)), whole([[0, -0.06], [0.045, -0.035], [0.055, 0.01], [0.03, 0.055], [0, 0.065]]), { ...plating, drop: [0.045, 0.04], keel: 0.012 });
    // The forearm: a cuff at each end and a keeled plate between them.
    const outer: Vec3 = [0.1, y, 0.55],
      arm0 = onLimb(l.e, l.w, 0.24, outer, 0),
      arm1 = onLimb(l.e, l.w, 0.86, outer, 0);
    band(b, arm0, { size: [0.066, 0.066], low: -0.018, high: 0.022, flare: 0.006, thick: 0.012, paint: black, edge: steel, n: 20 });
    band(b, arm1, { size: [0.05, 0.052], low: -0.024, high: 0.02, flare: 0.003, thick: 0.012, paint: black, edge: steel, n: 20 });
    plate(b, onLimb(l.e, l.w, 0.5, outer, 0.09), whole([[0, -0.13], [0.03, -0.11], [0.058, 0.04], [0.045, 0.1], [0, 0.13]]), { ...plating, drop: [0.045, 0.006], keel: 0.012 });
    plate(b, onLimb(l.e, l.w, 0.5, add([0, 0, 0], outer, -1), 0.072), whole([[0, -0.1], [0.036, -0.08], [0.045, 0.07], [0, 0.09]]), { ...dark, drop: [0.035, 0.004] });

    // Legs.
    const front = add(l.toe, l.out, 0.35);
    plate(b, onLimb(l.h, l.k, 0.55, add(l.toe, l.out, 0.6), 0.138), whole([[0, -0.17], [0.06, -0.15], [0.112, 0.0], [0.105, 0.12], [0, 0.16]]), { ...plating, drop: [0.07, 0.012], keel: 0.01 });
    band(b, onLimb(l.h, l.k, 0.8, front, 0.004), { size: [0.1, 0.098], low: -0.016, high: 0.016, thick: 0.008, paint: hide, n: 24 });
    const bent = add(onLimb(l.h, l.k, 1, l.toe, 0).x, onLimb(l.k, l.a, 0, l.toe, 0).x);
    plate(b, facing(add(l.k, bent, 0.055), bent), whole([[0, -0.08], [0.055, -0.05], [0.074, 0.01], [0.05, 0.07], [0, 0.085]]), { ...plating, thick: 0.03, drop: [0.05, 0.03], keel: 0.02 });
    plate(b, facing(add(l.k, bent, 0.066), bent), whole([[0, -0.034], [0.026, 0], [0, 0.036]]), { ...dark, thick: 0.02, drop: [0.004, 0.004], keel: 0.008 });
    plate(b, onLimb(l.k, l.a, 0.5, l.toe, 0.096), whole([[0, -0.2], [0.058, -0.17], [0.084, 0.08], [0.06, 0.15], [0, 0.125]]), { ...plating, drop: [0.075, 0.004], keel: 0.026 });
    plate(b, onLimb(l.k, l.a, 0.42, add([0, 0, 0], l.toe, -1), 0.112), whole([[0, -0.15], [0.04, -0.12], [0.066, 0.04], [0.045, 0.13], [0, 0.14]]), { ...dark, drop: [0.05, 0.02] });

    // Boots with three armoured toes.
    const foot = facing([l.a[0], l.a[1], 0], l.toe);
    block(b, { at: spotOn(foot, [0, 0, 0.019]), x: foot.x, y: foot.z, z: foot.y }, [[-0.105, -0.045], [-0.07, -0.062], [0.08, -0.07], [0.22, -0.085], [0.235, -0.045], [0.245, 0], [0.235, 0.045], [0.22, 0.085], [0.08, 0.07], [-0.07, 0.062], [-0.105, 0.045]], 0.019, 0.005, 0x0c0d0e, steel);
    for (const t of [-1, 0, 1]) {
      const at = spotOn(foot, [0.205 - 0.022 * Math.abs(t), 0.06 * t, 0.076]);
      plate(b, facing(at, way(foot, [0.55, 0.12 * t, 1]), way(foot, [-1, -0.25 * t, 0.4])), whole([[0, -0.045], [0.026, -0.034], [0.034, 0.02], [0, 0.05]]), { ...plating, thick: 0.02, bevel: 0.004, drop: [0.022, 0.018] });
    }
    plate(b, facing(spotOn(foot, [0.075, 0, 0.125]), way(foot, [0.6, 0, 1]), way(foot, [-1, 0, 0.6])), whole([[0, -0.07], [0.05, -0.05], [0.055, 0.04], [0, 0.07]]), { ...dark, drop: [0.03, 0.008], keel: 0.01 });
    band(b, inside(foot, frame([0, 0, 0.15])), { size: [0.07, 0.066], low: -0.03, high: 0.02, thick: 0.01, paint: black, edge: steel, n: 20 });
  }
  gun(b, rifle);
}
const hose = (b: HullBuilder, points: Vec3[], r: number, paint: number) =>
  strand(b, curve(points as [number, number, number][], 7), r, paint, { n: 7 });

// A heavy rifle that still burns powder, with a blade under the barrel.
function gun(b: HullBuilder, f: Frame) {
  const metal = 0x24272a,
    light = 0x5c605e;
  block(b, f, [[-0.13, 0.04], [0.27, 0.03], [0.31, 0.055], [0.31, 0.115], [0.24, 0.13], [-0.1, 0.13], [-0.15, 0.1]], 0.028, 0.006, metal, light);
  block(b, f, [[-0.03, 0.045], [0.026, 0.045], [0.008, -0.095], [-0.042, -0.095]], 0.018, 0.005, hide);
  block(b, f, [[-0.13, 0.045], [-0.13, 0.115], [-0.4, 0.105], [-0.43, -0.045], [-0.38, -0.055], [-0.31, 0.03]], 0.021, 0.006, green, worn);
  block(b, f, [[0.1, 0.04], [0.19, 0.04], [0.215, -0.13], [0.125, -0.14]], 0.02, 0.005, metal, light);
  block(b, f, [[0.28, 0.045], [0.29, 0.12], [0.54, 0.108], [0.56, 0.055]], 0.033, 0.009, green, worn);
  for (let i = 0; i < 4; i++) block(b, inside(f, frame([0.34 + 0.05 * i, 0, 0.083])), [[-0.012, -0.012], [0.004, -0.012], [0.014, 0.012], [-0.002, 0.012]], 0.0345, 0.001, 0x070707);
  rod(b, spotOn(f, [0.54, 0, 0.082]), f.x, [[0, 0.018], [0.2, 0.016], [0.2, 0.025], [0.29, 0.025], [0.3, 0.019], [0.27, 0.01]], metal, { cap: 0x050505, n: 14 });
  block(b, f, [[0.4, 0.05], [0.68, 0.045], [0.8, 0.03], [0.66, -0.004], [0.4, 0.008]], 0.0055, 0.0045, 0x8d928f, 0xc8ccc6);
  block(b, f, [[-0.04, 0.128], [0.16, 0.128], [0.14, 0.175], [-0.02, 0.175]], 0.017, 0.005, metal, light);
  rod(b, spotOn(f, [0.13, 0, 0.158]), f.x, [[0, 0.013], [0.035, 0.013], [0.035, 0.01], [0.03, 0.01]], metal, { cap: ember, n: 12, glow: 0.2 });
}

export const figure: Figure = {
  height: 2.2,
  cell: 0.017,
  lumps,
  // The hands need the fine grid as much as the face does.
  head: { lumps: [...headClay, nape, ...claws.flatMap((c) => c.lumps)], cell: 0.0059 },
  extras: (b) => {
    lizardFace(b, face, head, [...headClay, ...neck], big, -0.23);
    // Broad scales down the outside of the arms.
    armClay.forEach((lumps, i) =>
      coat(b, sculpt({ lumps, cell: 0.021 }), 5 + i, 0.012, (_, n, paint, r) => {
        const l = [left, right][i],
          turn = n[1] * l.out[1] - 0.5 * n[0] + 0.3 * n[2];
        if (turn < 0.25) return;
        return { along: add(l.w, l.s, -1), long: 0.03, wide: 0.014, lift: 0.003, paint: tint(blend(paint, face.back, turn - 0.3), 0.85 + 0.35 * r()), shape: scale };
      }),
    );
    for (const { tips } of claws) for (const t of tips) claw(b, t.at, t.along, t.palm, 0.052, t.r * 1.1, face.horn, { flat: 0.7, bow: 0.5 });
    gear(b);
  },
  face: { at: [0.3, 0.04, 2.0], distance: 1.05 },
};
