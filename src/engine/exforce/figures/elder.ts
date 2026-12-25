import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import type { HullBuilder } from '../parts';
import { pair, sculpt, type Lump } from '../sculpt';
import {
  add, arm, band, bend, blend, claw, coat, dice, drape, facing, frame, gaze, hand, inside, loop, muscle, plate, pose, rod, scale, slab,
  spotOn, tint, way, whole, within, type Tip,
} from './human';

const pearl = 0xe4d3ff, hide = 0x8d8399, back_ = 0x4f465f, pale = 0xc4b9c6, bone = 0xd8cdbd, cloak = 0x3f3466, robe = 0xb4abc2, lining = 0x1b1629;
const big = 1.24;
const chest = frame([-0.01, 0, 1.73], [0, 0.02, 0]),
  hips = frame([0, 0, 1.21]),
  head = frame([0.13, 0.0, 2.235], [0, 0.24, 0.04]);

const skin = { color: hide, stuff: 'scales' as const, k: 0.02 },
  dark = { ...skin, color: back_ },
  light = { ...skin, color: pale },
  horn = { ...skin, color: bone, stuff: 'horn' as const, k: 0.01 };
const eye = { at: [0.056, 0.055, 0.03] as Vec3, r: 0.0165, look: [0.8, 0.6, -0.12] as Vec3 };
// The plates of the crest: how far out each starts, how far it sweeps back.
const crest = [
  { y: 0, from: 0.045, z: 0.086, long: 0.235, rise: 0.05, r: 0.019 },
  { y: 0.036, from: 0.03, z: 0.08, long: 0.215, rise: 0.03, r: 0.016 },
  { y: 0.068, from: 0.005, z: 0.066, long: 0.18, rise: 0.006, r: 0.014 },
];
const skull: Lump[] = [
  { ...skin, a: [-0.03, 0, 0.026], size: [0.108, 0.08, 0.07] },
  ...pair({ ...skin, a: [-0.03, 0.058, -0.022], size: [0.066, 0.036, 0.054], turn: [0, 0.2, 0], k: 0.03 }),
  // A long muzzle, square at the end like a great dog's.
  { ...skin, a: [0.035, 0, 0.006], b: [0.178, 0, -0.012], ra: 0.054, rb: 0.03 },
  { ...skin, a: [0.12, 0, -0.018], size: [0.085, 0.043, 0.024], k: 0.018 },
  ...pair({ ...skin, a: [0.06, 0.032, 0.042], b: [0.17, 0.015, 0.012], ra: 0.012, rb: 0.009, k: 0.014 }),
  ...pair({ ...skin, a: [0.125, 0.062, 0.014], size: [0.06, 0.02, 0.018], turn: [0.5, 0.12, -0.16], cut: true, k: 0.014 }),
  { ...dark, a: [0.192, 0, 0.003], size: [0.015, 0.019, 0.013], turn: [0, 0.3, 0], k: 0.009, stuff: 'skin' },
  ...pair({ ...dark, a: [0.196, 0.0175, 0.0], size: [0.011, 0.0055, 0.0042], turn: [0.5, -0.3, -0.5], cut: true, k: 0.002, color: 0x120e16 }),
  // The lower jaw, closed and at rest.
  ...pair({ ...light, a: [-0.045, 0.066, -0.058], b: [0.155, 0.016, -0.054], ra: 0.026, rb: 0.015, k: 0.022 }),
  { ...light, a: [0.165, 0, -0.053], size: [0.026, 0.022, 0.016] },
  { ...light, a: [0.05, 0, -0.056], size: [0.11, 0.046, 0.024], k: 0.03 },
  ...pair({ ...skin, a: [0.192, 0.008, -0.0375], b: [0.1, 0.05, -0.036], ra: 0.0036, rb: 0.0036, cut: true, k: 0.003, color: 0x1c1420 }),
  ...pair({ ...skin, a: [0.1, 0.05, -0.036], b: [0.03, 0.082, -0.03], ra: 0.0036, rb: 0.002, cut: true, k: 0.003, color: 0x1c1420 }),
  ...pair(muscle([0.188, 0.012, -0.027], [0.03, 0.08, -0.018], 0.008, 0.009, [0, 0, 1], { ...skin, k: 0.01 })),
  ...pair(muscle([0.08, 0.045, 0.0], [-0.07, 0.09, 0.008], 0.013, 0.015, [0, 1, 0], { ...skin, k: 0.014 })),
  // Old eyes, half closed.
  ...pair({ ...dark, a: add(eye.at, eye.look, 0.02), ra: 0.02, cut: true, k: 0.014 }),
  ...pair({ ...dark, a: eye.at, ra: eye.r + 0.0065, k: 0.007 }),
  ...pair({ ...dark, a: add(add(eye.at, eye.look, 0.018), [0, 0, -0.003]), size: [0.02, 0.021, 0.0082], turn: [0.04, 0, 0.64], cut: true, k: 0.0025, color: 0x0c0912 }),
  ...pair({ a: eye.at, ra: eye.r, color: 0x15101c, stuff: 'eye', k: 0 }),
  ...pair(muscle([0.07, 0.066, 0.01], [0.03, 0.082, 0.012], 0.005, 0.006, [0, 0, 1], { ...skin, k: 0.006 })),
  // The brow is bone, and runs back into the crest.
  ...pair(muscle([0.1, 0.022, 0.052], [-0.03, 0.088, 0.064], 0.015, 0.013, [0, 0, 1], { ...horn, k: 0.012 })),
  { ...horn, a: [0.0, 0, 0.07], size: [0.09, 0.07, 0.03], turn: [0, 0.16, 0], k: 0.02 },
  // Thinner bone spans the plates, as in the frill of a horned dinosaur.
  { ...horn, a: [-0.075, 0, 0.093], size: [0.085, 0.088, 0.017], turn: [0, 0.14, 0], color: 0xa8998f, k: 0.012 },
  ...crest.flatMap((c) => {
    const plates: Lump = { ...horn, a: [c.from, c.y, c.z], b: [c.from - c.long * 0.78, c.y * 1.35, c.z + c.rise * 0.72], ra: c.r, rb: c.r * 0.72 };
    return c.y ? pair(plates) : [plates];
  }),
  ...pair({ ...skin, a: [-0.098, 0.082, -0.002], size: [0.012, 0.016, 0.017], cut: true, k: 0.01, color: 0x1a1520 }),
];
const headClay = pose(head, skull, big);
const neck: Lump[] = [
  { ...skin, a: spotOn(chest, [-0.03, 0, 0.18]), b: spotOn(head, [-0.05, 0, -0.03]), ra: 0.13, rb: 0.092, k: 0.02 },
  { ...dark, a: spotOn(chest, [-0.1, 0, 0.17]), b: spotOn(head, [-0.11, 0, 0.0]), ra: 0.12, rb: 0.07, k: 0.03 },
  ...pair(muscle([0.05, 0.1, 2.19], [0.11, 0.035, 1.9], 0.036, 0.036, [1, 1, 0], { ...skin, k: 0.014 })),
];
const nape: Lump = { ...skin, a: spotOn(head, [-0.05, 0, -0.03]), b: spotOn(head, [-0.09, 0, -0.11]), ra: 0.09, rb: 0.08, k: 0.03 };

// Both hands hold a small bright cylinder, the kind that housed an Elder mind.
const can: Vec3 = [0.44, 0.0, 1.615];
const wrists = { left: [0.35, 0.135, 1.535] as Vec3, right: [0.34, -0.17, 1.72] as Vec3 };
const shoulders = [1, -1].map((y) => spotOn(chest, [0, 0.335 * y, 0.165]));
const elbows = [bend(shoulders[0], wrists.left, 0.4, 0.36, [-0.35, 0.8, -0.5]), bend(shoulders[1], wrists.right, 0.4, 0.36, [-0.3, -0.9, -0.55])];
const armClay = [
  arm(shoulders[0], elbows[0], wrists.left, [0, 1, 0], 1.95, { ...skin, k: 0.015 }),
  arm(shoulders[1], elbows[1], wrists.right, [0, -1, 0], 1.95, { ...skin, k: 0.015 }),
];
const hands = [
  hand({ wrist: wrists.left, along: [0.52, -0.84, 0.02], palm: [0, 0.05, 1], left: true, long: 0.115, wide: 0.062, finger: 0.15, thick: 0.0175, spread: 0.3, curl: [[0.3, 0.35, 0.3], [0.3, 0.35, 0.3], [0.35, 0.4, 0.35]], thumb: [[0.55, 0.75, 0.5], [0.75, 0.05, 0.6]] }, skin),
  hand({ wrist: wrists.right, along: [0.5, 0.84, 0.03], palm: [0.05, 0.05, -1], left: false, long: 0.115, wide: 0.062, finger: 0.15, thick: 0.0175, spread: 0.35, curl: [[0.2, 0.4, 0.35], [0.2, 0.4, 0.35], [0.25, 0.45, 0.4]], thumb: [[0.55, 0.8, 0.3], [0.8, 0.2, 0.5]] }, skin),
];

const toes: Tip[] = [];
const feet = [1, -1].flatMap((y) => {
  const f = frame([0.03, 0.15 * y, 0], [0, 0, 0.16 * y]);
  const m = { ...skin, k: 0.02 };
  for (const t of [-1, 0, 1]) toes.push({ at: spotOn(f, [0.275 - 0.03 * Math.abs(t), 0.075 * t, 0.034]), along: way(f, [1, 0.22 * t, -0.12]), palm: [0, 0, -1], r: 0.02 });
  return pose(f, [
    { ...m, a: [0, 0, 0.32], b: [0, 0, 0.1], ra: 0.075, rb: 0.062 },
    { ...m, a: [0.02, 0, 0.09], b: [0.15, 0, 0.055], ra: 0.064, rb: 0.05 },
    ...[-1, 0, 1].map((t): Lump => ({ ...m, a: [0.13, 0.036 * t, 0.055], b: [0.255 - 0.03 * Math.abs(t), 0.072 * t, 0.036], ra: 0.042, rb: 0.033, k: 0.012 })),
  ]);
});
const body: Lump[] = [
  { ...skin, a: spotOn(hips, [0.0, 0, 0.0]), b: spotOn(chest, [0, 0, -0.14]), ra: 0.155, rb: 0.165, k: 0.05 },
  ...pose(chest, [
    { ...skin, a: [0, 0, 0], size: [0.178, 0.25, 0.27], k: 0.05 },
    { ...skin, a: [-0.025, 0, 0.15], size: [0.135, 0.3, 0.095], k: 0.05 },
    ...pair(muscle([-0.07, 0.04, 0.33], [-0.025, 0.31, 0.2], 0.09, 0.06, [0, 0, 1], { ...dark, k: 0.03 })),
    ...pair(muscle([-0.06, 0.225, 0.12], [-0.05, 0.12, -0.3], 0.1, 0.085, [0, 1, 0], { ...skin, k: 0.03 })),
    ...pair(slab([0.128, 0.112, 0.085], [1, 0.32, 0.1], [-0.05, 0.3, 1], [0.04, 0.138, 0.088], { ...skin, color: 0xa297ab, k: 0.03 })),
    ...[0, 1, 2].flatMap((i) => pair(slab([0.158 - 0.012 * i, 0.047, -0.085 - 0.082 * i], [1, 0.25, 0], [0, 0, 1], [0.034, 0.043, 0.038], { ...light, k: 0.012 }))),
    ...[0, 1, 2].flatMap((i) => pair(muscle([0.115 - 0.005 * i, 0.16, -0.045 - 0.05 * i], [0.05, 0.225, 0.0 - 0.05 * i], 0.021, 0.02, [1, 1, 0], { ...skin, k: 0.012 }))),
    ...pair(muscle([0.09, 0.15, -0.16], [0.1, 0.12, -0.42], 0.06, 0.05, [1, 1, 0], { ...skin, k: 0.025 })),
    { ...light, a: [0.176, 0, 0.14], b: [0.168, 0, -0.32], ra: 0.007, cut: true, k: 0.012 },
  ]),
  ...neck,
  ...armClay.flat(),
  ...feet,
];

export const figure: Figure = {
  height: 2.4,
  cell: 0.0145,
  lumps: body,
  head: { lumps: [...headClay, nape, ...hands.flatMap((h) => h.lumps)], cell: 0.0064 },
  extras: (b) => {
    face(b);
    scaled(b);
    for (const { tips } of hands) for (const t of tips) claw(b, t.at, t.along, t.palm, 0.085, t.r * 1.05, 0x3a3344, { flat: 0.75, bow: 0.42, n: 8 });
    for (const t of toes) claw(b, t.at, t.along, t.palm, 0.07, t.r, 0x3a3344, { flat: 0.8, bow: 0.4, n: 8 });
    dress(b);
  },
  face: { at: [0.17, 0, 2.23], distance: 1.2 },
};

function face(b: HullBuilder) {
  const p = (v: Vec3) => spotOn(head, [v[0] * big, v[1] * big, v[2] * big]),
    d = (v: Vec3) => way(head, v),
    roll = dice(17);
  for (const c of crest)
    for (const s of c.y ? [1, -1] : [1]) {
      const m = (v: Vec3): Vec3 => [v[0], v[1] * s, v[2]];
      // The long spike at the end of each plate, and small ones along its back.
      claw(b, p(m([c.from - c.long * 0.74, c.y * 1.33, c.z + c.rise * 0.7])), d(m([-1, 0.35 * c.y * 5, c.rise * 2.4])), d([-0.2, 0, -1]), (0.13 - c.y * 0.5) * big, c.r * 0.74 * big, bone, { n: 10, flat: 0.85, bow: 0.3 });
      for (let i = 0; i < 4; i++) {
        const t = 0.18 + 0.19 * i;
        claw(b, p(m([c.from - c.long * t, c.y * (1 + 0.45 * t), c.z + c.rise * t * 0.92 + c.r * 0.8])), d(m([-0.9, 2 * c.y, 0.8])), d([-1, 0, 0]), (0.026 + 0.03 * t) * big, c.r * 0.5 * big, tint(bone, 0.85 + 0.2 * t), { n: 7, flat: 0.8, bow: 0.35 });
      }
    }
  for (const s of [1, -1]) {
    const m = (v: Vec3): Vec3 => [v[0], v[1] * s, v[2]];
    gaze(b, p(m(eye.at)), eye.r * big, d(m([0.92, 0.36, -0.16])), d([0, 0, 1]), { iris: 0.92, pupil: [0.13, 0.42], paint: [0x4a3a78, 0x8f78d8, 0xc9b4ff, 0xf0e6ff], glow: 0.35 });
    for (let i = 0; i < 8; i++) {
      const t = i / 7,
        x = 0.186 - 0.115 * t,
        y = 0.013 + 0.046 * t,
        long = 0.013 * (i === 1 ? 1.9 : 0.8 + 0.35 * roll());
      claw(b, p(m([x, y, -0.031])), d(m([0.05, 0.16, -1])), d([-1, 0, 0]), long * big, 0.0036 * big, 0xe6dfd2, { bow: 0.35, n: 6 });
      if (i % 2) claw(b, p(m([x + 0.006, y + 0.003, -0.044])), d(m([0.05, 0.2, 1])), d([-1, 0, 0]), long * 0.75 * big, 0.0032 * big, 0xdcd4c6, { bow: 0.35, n: 6 });
    }
  }
}
// Fine scales on the head and neck, broad ones down the shoulders and arms.
function scaled(b: HullBuilder) {
  coat(b, sculpt({ lumps: [...headClay, ...neck], cell: 0.0165 }), 41, 0.012, (q, n, paint, r) => {
    const v = within(head, q, big),
      y = Math.abs(v[1]);
    const mouth = v[0] > 0.02 && Math.abs(v[2] + 0.036) < 0.013,
      crown = v[2] > 0.05 && v[0] > -0.13;
    if (v[2] < -0.25 || mouth || crown || v[0] > 0.17 || Math.hypot(v[0] - eye.at[0], y - eye.at[1], v[2] - eye.at[2]) < 0.031) return;
    const back = Math.min(1, Math.max(0, (0.08 - v[0]) / 0.16));
    return { along: way(head, [-1, 0, -0.3 - 0.4 * back]), long: 0.017 + 0.011 * back, wide: 0.0078 + 0.004 * back, lift: 0.0026, paint: tint(blend(paint, pearl, 0.18 * r()), 0.84 + 0.3 * r()), shape: scale };
  });
  armClay.forEach((lumps, i) => {
    const s = i ? -1 : 1;
    coat(b, sculpt({ lumps, cell: 0.024 }), 43 + i, 0.014, (_, n, paint, r) => {
      const turn = n[1] * s - 0.5 * n[0] + 0.35 * n[2];
      if (turn < 0.3) return;
      return { along: add([wrists.left, wrists.right][i], shoulders[i], -1), long: 0.034, wide: 0.0155, lift: 0.003, paint: tint(blend(paint, back_, turn - 0.4), 0.86 + 0.3 * r()), shape: scale };
    });
  });
}

function dress(b: HullBuilder) {
  const c = (p: Vec3, out: Vec3) => facing(spotOn(chest, p), way(chest, out));
  // A long robe from the waist, and a cloak from both shoulders to the floor.
  drape(b, loop(hips, [0.172, 0.19], 0.05, 6.25, 0.0), loop(frame([0.0, 0, 0]), [0.225, 0.315], 0.075, 6.2, 0.05), { paint: robe, lining, edge: pearl, folds: 13, depth: 0.026, n: 110, rows: 14, thick: 0.01 });
  drape(
    b,
    [[0.1, 0.2, 1.965], [0.05, 0.36, 1.995], [-0.1, 0.4, 1.96], [-0.2, 0.2, 2.0], [-0.2, 0, 2.0], [-0.2, -0.2, 2.0], [-0.1, -0.4, 1.96], [0.05, -0.36, 1.995], [0.1, -0.2, 1.965]].reverse() as Vec3[],
    [[-0.02, 0.56, 0.1], [-0.12, 0.62, 0.06], [-0.32, 0.58, 0.03], [-0.52, 0.3, 0.02], [-0.58, 0, 0.02], [-0.52, -0.3, 0.02], [-0.32, -0.58, 0.03], [-0.12, -0.62, 0.06], [-0.02, -0.56, 0.1]].reverse() as Vec3[],
    { paint: cloak, lining, edge: pearl, folds: 11, depth: 0.045, belly: 0.03, n: 100, rows: 18, thick: 0.012 },
  );
  // A broad collar of pearl, one smooth form without a joint.
  const collar = inside(chest, frame([-0.045, 0, 0.29], [0, 0.42, 0]));
  band(b, collar, { size: [0.2, 0.225], flare: -0.04, low: -0.05, high: 0.035, thick: 0.018, paint: pearl, edge: 0xffffff, n: 48 });
  band(b, collar, { size: [0.204, 0.229], flare: -0.004, low: -0.018, high: -0.01, thick: 0.004, paint: 0x9f86e8, n: 48, glow: 0.6 });
  band(b, inside(hips, frame([0, 0, 0.045])), { size: [0.186, 0.205], low: -0.045, high: 0.04, thick: 0.012, paint: pearl, edge: 0xffffff, n: 48 });
  for (const y of [1, -1]) rod(b, spotOn(chest, [0.105, 0.2 * y, 0.235]), way(chest, [0.7, 0.15 * y, 0.6]), [[-0.02, 0.045], [0.012, 0.045], [0.022, 0.036], [0.026, 0.02], [0.027, 0.001]], pearl, { n: 24 });
  // Broad bracelets.
  [[elbows[0], wrists.left], [elbows[1], wrists.right]].forEach(([e, w]) => band(b, cuff(e, w), { size: [0.058, 0.058], low: -0.05, high: 0.05, flare: 0.008, thick: 0.009, paint: pearl, edge: 0xffffff, n: 28 }));
  // The girdle's end hangs down the front.
  plate(b, c([0.24, 0, -0.74], [1, 0, 0.1]), whole([[0, -0.27], [0.055, -0.23], [0.062, 0.2], [0, 0.2]]), { paint: cloak, edge: pearl, thick: 0.008, bevel: 0.003, drop: [0.012, 0] });
  rod(b, add(can, [0, 0, -0.0625]), [0, 0, 1], [[0, 0.026], [0.004, 0.031], [0.012, 0.034], [0.078, 0.034], [0.078, 0.0345], [0.084, 0.0345], [0.084, 0.034], [0.108, 0.034], [0.118, 0.028], [0.122, 0.028], [0.122, 0.025], [0.119, 0.024]], 0xcfcbe0, { n: 32 });
  rod(b, add(can, [0, 0, 0.0175]), [0, 0, 1], [[0, 0.0348], [0.003, 0.0348]], pearl, { n: 32, glow: 0.9 });
}
const cuff = (e: Vec3, w: Vec3) => {
  const f = facing(add(e, add(w, e, -1), 0.84), add(w, e, -1));
  return { at: f.at, x: f.z, y: f.y, z: add([0, 0, 0], f.x, -1) };
};
