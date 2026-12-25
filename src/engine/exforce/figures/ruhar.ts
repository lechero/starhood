import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import type { HullBuilder } from '../parts';
import { pair, sculpt, type Lump } from '../sculpt';
import {
  add, arm, band, bend, blend, block, bunch, claw, coat, dice, drape, facing, frame, gaze, hand, inside, leg, loop, muscle, onLimb,
  plate, pose, rod, slab, spotOn, tint, tuft, way, whole, within,
} from './human';

const gold = 0xc48a35, amber = 0x8f5a22, cream = 0xecdcb8, nose_ = 0xb0736a;
const tunic = 0x5a6a7e, trouser = 0x3e4a5a, trim = 0xffe3b8, strap = 0x3a3029, boot_ = 0x2b2a2c;

// The weight is on the left leg, the shoulders have sunk a little.
const chest = frame([0.0, 0.01, 1.43], [-0.03, 0.07, 0.03]),
  hips = frame([-0.005, 0.025, 1.03], [0.06, 0, -0.03]),
  head = frame([0.066, 0.0, 1.835], [-0.09, 0.08, -0.16]);

const fur = { color: gold, stuff: 'fur' as const, k: 0.02 },
  pale = { ...fur, color: cream, k: 0.035 },
  brown = { ...fur, color: amber };
const eye = { at: [0.073, 0.047, 0.018] as Vec3, r: 0.0178, look: [0.87, 0.5, 0] as Vec3 };
const skull: Lump[] = [
  { ...fur, a: [-0.018, 0, 0.022], size: [0.103, 0.094, 0.092] },
  { ...brown, a: [-0.03, 0, 0.062], size: [0.09, 0.05, 0.056], k: 0.03 },
  { ...fur, a: [0.042, 0, 0.035], size: [0.052, 0.062, 0.052] },
  // Cheek pouches make the face as wide as it is high.
  ...pair({ ...pale, a: [0.026, 0.064, -0.038], size: [0.058, 0.044, 0.048], turn: [0, 0, -0.3], k: 0.04 }),
  { ...pale, a: [0.02, 0, -0.062], size: [0.07, 0.058, 0.036], k: 0.04 },
  // A short blunt muzzle.
  { ...fur, a: [0.07, 0, 0.012], b: [0.108, 0, -0.006], ra: 0.027, rb: 0.017, k: 0.022 },
  ...pair({ ...pale, a: [0.101, 0.016, -0.026], size: [0.023, 0.02, 0.018], turn: [0, 0.15, -0.35], k: 0.012 }),
  { ...pale, a: [0.088, 0, -0.056], size: [0.018, 0.02, 0.013], k: 0.013 },
  { ...pale, a: [0.121, 0, -0.005], size: [0.0085, 0.011, 0.0075], turn: [0, 0.35, 0], color: nose_, stuff: 'skin', k: 0.004 },
  ...pair({ ...pale, a: [0.127, 0.0065, -0.0065], size: [0.005, 0.0035, 0.0026], turn: [0.6, 0, 0.5], cut: true, k: 0.002, color: 0x3a1a18 }),
  { ...brown, a: [0.127, 0, -0.014], b: [0.12, 0, -0.036], ra: 0.0024, cut: true, k: 0.003 },
  // A mouth that would smile if it had slept.
  ...pair({ ...brown, a: [0.118, 0, -0.041], b: [0.092, 0.034, -0.044], ra: 0.0038, rb: 0.0036, cut: true, k: 0.003, color: 0x3a1c18 }),
  ...pair({ ...brown, a: [0.092, 0.034, -0.044], b: [0.074, 0.048, -0.042], ra: 0.0036, rb: 0.002, cut: true, k: 0.003, color: 0x3a1c18 }),
  // Large dark eyes under heavy lids, with the marks of long nights below.
  ...pair({ ...fur, a: add(eye.at, eye.look, 0.018), ra: 0.018, cut: true, k: 0.012 }),
  ...pair({ ...brown, a: eye.at, ra: eye.r + 0.0045, k: 0.007 }),
  ...pair({ ...brown, a: add(add(eye.at, eye.look, 0.016), [0, 0, -0.002]), size: [0.02, 0.0185, 0.0112], turn: [-0.14, 0, 0.52], cut: true, k: 0.002, color: 0x120a06 }),
  ...pair({ a: eye.at, ra: eye.r, color: 0x1a0e08, stuff: 'eye', k: 0 }),
  ...pair(muscle([0.098, 0.028, -0.001], [0.062, 0.072, 0.002], 0.0055, 0.006, [0, 0, 1], { ...fur, k: 0.006 })),
  // Brows drawn up in the middle: kind, and worried.
  ...pair(muscle([0.092, 0.018, 0.05], [0.05, 0.078, 0.038], 0.009, 0.009, [0, 0, 1], { ...fur, k: 0.01 })),
  // Small round ears.
  ...pair(slab([-0.03, 0.078, 0.094], [0.75, 0.55, 0.1], [-0.1, 0.6, 1], [0.012, 0.031, 0.031], { ...fur, k: 0.012 })),
  ...pair(slab([-0.019, 0.086, 0.099], [0.75, 0.55, 0.1], [-0.1, 0.6, 1], [0.011, 0.021, 0.021], { ...fur, k: 0.005, cut: true, color: 0xb98274 })),
];
const headClay = [
  ...pose(head, skull),
  { ...pale, a: spotOn(chest, [0.0, 0, 0.19]), b: spotOn(head, [-0.02, 0, -0.03]), ra: 0.072, rb: 0.07, k: 0.03 },
];

type Side = { s: Vec3; e: Vec3; w: Vec3; h: Vec3; k: Vec3; a: Vec3; toe: Vec3; out: Vec3 };
const side = (left: boolean, w: Vec3, elbow: Vec3, a: Vec3, yaw: number): Side => {
  const y = left ? 1 : -1,
    s = spotOn(chest, [0, 0.198 * y, 0.155]),
    h = spotOn(hips, [0, 0.098 * y, -0.03]),
    toe: Vec3 = [Math.cos(yaw), Math.sin(yaw), 0];
  return { s, w, h, a, toe, e: bend(s, w, 0.31, 0.275, elbow), k: bend(h, a, 0.457, 0.45, add(toe, [0, y, 0], 0.1)), out: [0, y, 0] };
};
const left = side(true, [0.23, 0.235, 1.17], [-0.6, 0.7, -0.6], [-0.01, 0.115, 0.1], 0.15),
  right = side(false, [0.115, -0.215, 1.075], [-0.7, -1, 0], [0.09, -0.175, 0.1], -0.5);
const slate = facing([0.335, 0.165, 1.245], [-0.62, 0.0, 0.78], [0.75, -0.12, 0.6]);
const hands = [
  hand({ wrist: left.w, along: [0.82, -0.32, 0.3], palm: [-0.2, -0.35, 0.92], left: true, long: 0.085, wide: 0.041, finger: 0.09, thick: 0.0112, spread: 0.12, curl: [[0.05, 0.3, 0.3], [0.05, 0.3, 0.3], [0.1, 0.3, 0.3], [0.1, 0.4, 0.3]], thumb: [[0.45, 0.8, 0.5], [0.85, 0.1, 0.35]] }, { ...fur, k: 0.012 }),
  hand({ wrist: right.w, along: [0.35, 0.5, -0.78], palm: [-0.75, 0.6, 0.1], left: false, long: 0.085, wide: 0.041, finger: 0.09, thick: 0.0112, curl: [[0.35, 0.5, 0.35], [0.4, 0.6, 0.35], [0.45, 0.65, 0.4], [0.5, 0.7, 0.4]], thumb: [[0.4, 0.9, 0.15], [0.7, 0.3, 0.6]] }, { ...fur, k: 0.012 }),
];

const wool = { color: tunic, stuff: 'cloth' as const, k: 0.03 },
  legs = { ...wool, color: trouser };
const lumps: Lump[] = [
  ...pose(hips, [
    { ...legs, a: [0, 0, -0.01], size: [0.11, 0.155, 0.1] },
    ...pair({ ...legs, a: [-0.05, 0.062, -0.035], size: [0.075, 0.075, 0.085], k: 0.03 }),
  ]),
  ...[left, right].flatMap((l, i) => [
    ...leg(l.h, l.k, l.a, l.toe, l.out, 1.1, legs),
    // Trousers cut wide, bunched at the knee and over the boot.
    { ...legs, a: l.k, b: add(l.a, [0, 0, 0.13]), ra: 0.058, rb: 0.06, k: 0.03 },
    ...bunch(l.h, l.k, 0.78, 1.0, 0.06, 3, 3 + i, { ...legs, k: 0.022 }),
    ...bunch(l.k, l.a, 0.56, 0.78, 0.063, 4, 9 + i, { ...legs, k: 0.022 }),
    ...boot(l),
  ]),
  // The tunic hangs over a belly that sits at a desk too often.
  { ...wool, a: spotOn(hips, [0.008, 0, 0.05]), b: spotOn(chest, [0.01, 0, -0.08]), ra: 0.128, rb: 0.13, k: 0.05 },
  ...pose(chest, [
    { ...wool, a: [0, 0, 0.0], size: [0.13, 0.178, 0.2], k: 0.05 },
    { ...wool, a: [-0.012, 0, 0.115], size: [0.1, 0.19, 0.08], k: 0.04 },
    ...pair(muscle([-0.02, 0.03, 0.235], [-0.01, 0.195, 0.165], 0.05, 0.04, [0, 0, 1], { ...wool, k: 0.03 })),
    // Folds from the armpits and across the belt.
    ...pair(muscle([0.07, 0.16, 0.08], [0.125, 0.06, -0.06], 0.012, 0.01, [1, 0, 0], { ...wool, k: 0.03 })),
    ...pair(muscle([0.06, 0.165, 0.02], [0.115, 0.09, -0.13], 0.012, 0.01, [1, 0, 0], { ...wool, k: 0.03 })),
    ...pair(muscle([-0.09, 0.14, 0.07], [-0.12, 0.05, -0.13], 0.013, 0.011, [1, 0, 0], { ...wool, k: 0.035 })),
  ]),
  ...bunch(spotOn(hips, [0.012, 0, 0.06]), spotOn(chest, [0.012, 0, -0.1]), 0.15, 0.75, 0.127, 3, 31, { ...wool, k: 0.05 }),
  ...[left, right].flatMap((l, i) => [
    ...arm(l.s, l.e, l.w, l.out, 1.02, { ...wool, k: 0.02 }),
    ...bunch(l.s, l.e, 0.72, 1.0, 0.047, 3, 15 + i, { ...wool, k: 0.018 }),
    ...bunch(l.e, l.w, 0.08, 0.36, 0.045, 3, 19 + i, { ...wool, k: 0.018 }),
    { ...wool, a: add(l.e, add(l.w, l.e, -1), 0.5), b: l.w, ra: 0.041, rb: 0.038, k: 0.02 },
  ]),
];
function boot(l: Side): Lump[] {
  const m = { color: boot_, stuff: 'cloth' as const, k: 0.02 };
  return pose(facing([l.a[0], l.a[1], 0], l.toe), [
    { ...m, a: [0, 0, 0.17], b: [0, 0, 0.08], ra: 0.056, rb: 0.05, k: 0.012 },
    { ...m, a: [-0.032, 0, 0.048], size: [0.05, 0.044, 0.046] },
    { ...m, a: [0.02, 0, 0.082], b: [0.13, 0, 0.045], ra: 0.046, rb: 0.038 },
    { ...m, a: [0.14, 0.004, 0.038], size: [0.075, 0.05, 0.034] },
  ]);
}

export const figure: Figure = {
  height: 2.0,
  cell: 0.0125,
  lumps,
  head: { lumps: [...headClay, ...hands.flatMap((h) => h.lumps)], cell: 0.0052 },
  extras: (b) => {
    face(b);
    for (const { tips } of hands) for (const t of tips) claw(b, t.at, t.along, t.palm, 0.012, t.r * 0.8, 0x4a3a30, { flat: 0.6, bow: 0.5 });
    uniform(b);
  },
  face: { at: [0.08, 0, 1.83], distance: 0.95 },
};

function face(b: HullBuilder) {
  const p = (v: Vec3) => spotOn(head, v),
    d = (v: Vec3) => way(head, v),
    roll = dice(5);
  for (const s of [1, -1]) {
    const m = (v: Vec3): Vec3 => [v[0], v[1] * s, v[2]];
    gaze(b, p(m(eye.at)), eye.r, d(m([0.95, 0.3, -0.03])), d([0, 0, 1]), { iris: 0.82, pupil: [0.36, 0.36], paint: [0x1e0f08, 0x4a2610, 0x7a4418, 0x93591f] });
    // Two broad front teeth.
    plate(b, facing(p(m([0.114, 0.0052, -0.0475])), d([1, 0, 0.1]), d([0, 0, 1])), [[-0.0046, -0.009], [0.0046, -0.009], [0.0046, 0.009], [-0.0046, 0.009]], { paint: 0xf0e4c4, thick: 0.004, bevel: 0.0012 });
    for (let i = 0; i < 7; i++)
      claw(b, p(m([0.106 - 0.004 * (i % 3), 0.03 + 0.003 * (i % 3), -0.019 - 0.005 * Math.floor(i / 3)])), d(m([0.3 - 0.14 * (i % 3), 1, 0.36 - 0.13 * i + 0.05 * roll()])), d([-0.2, 0, -1]), 0.075 + 0.03 * roll(), 0.0007, 0xf6ecd4, { n: 4, flat: 1, bow: 0.35 });
  }
  coat(b, sculpt({ lumps: headClay, cell: 0.0096 }), 33, 0.008, (q, n, paint, r) => {
    const v = within(head, q),
      y = Math.abs(v[1]);
    if (Math.hypot(v[0] - eye.at[0], y - eye.at[1], v[2] - eye.at[2]) < 0.025) return;
    if (v[0] > 0.112 && v[2] > -0.018) return;
    if (v[0] > 0.066 && Math.abs(v[2] + 0.042) < 0.0055 && y < 0.05) return;
    const ear = v[2] > 0.075 && y > 0.055;
    if (ear && n[0] > 0.35) return;
    const muzzle = v[0] > 0.075,
      back = Math.min(1, Math.max(0, (0.08 - v[0]) / 0.12)),
      ruff = Math.max(0, 1 - Math.hypot(v[0] + 0.01, (y - 0.09) * 1.1, v[2] + 0.055) / 0.07);
    const along: Vec3 = v[2] < -0.08 ? [-0.2, 0, -1] : ear ? [-0.3, 0.6 * Math.sign(v[1]), 1] : [-1, 0.45 * Math.sign(v[1]), v[2] > 0.03 ? 0.1 : -0.5];
    return {
      along: d(along),
      long: muzzle ? 0.008 : ear ? 0.013 : 0.013 + 0.013 * back + 0.018 * ruff,
      wide: muzzle ? 0.0028 : 0.0036 + 0.0018 * back,
      lift: muzzle ? 0.0015 : 0.003 + 0.004 * back + 0.007 * ruff,
      paint: tint(blend(paint, trim, 0.12 * r()), 0.82 + 0.36 * r()),
      shape: tuft,
    };
  });
}

function uniform(b: HullBuilder) {
  const c = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(chest, p), way(chest, out), way(chest, up)),
    h = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(hips, p), way(hips, out), way(hips, up));
  const seam = tint(tunic, 0.72),
    flap = { paint: tunic, edge: seam, thick: 0.006, bevel: 0.002 };
  // The skirt of the tunic below the belt, open at the front.
  drape(b, loop(hips, [0.128, 0.156], 0.05, 6.2, 0.02), loop(hips, [0.186, 0.226], -0.15, 6.14, 0.1), { paint: tunic, lining: tint(tunic, 0.5), edge: seam, folds: 9, depth: 0.009, belly: 0.008, n: 72, rows: 6 });
  band(b, inside(hips, frame([0.004, 0, 0.055])), { size: [0.13, 0.158], low: -0.02, high: 0.02, thick: 0.007, paint: strap, edge: 0x5a4a3c, n: 40 });
  block(b, h([0.143, 0, 0.055]), [[-0.004, -0.024], [0.006, -0.024], [0.006, 0.024], [-0.004, 0.024]], 0.026, 0.003, 0x8a8f96, 0xc6ccd2);
  for (const a of [0.95, -1.9]) {
    const f = h([0.137 * Math.cos(a), 0.166 * Math.sin(a), 0.04], [Math.cos(a), Math.sin(a), 0]);
    block(b, f, [[-0.004, -0.045], [0.03, -0.043], [0.034, 0.02], [0.02, 0.03], [-0.004, 0.03]], 0.031, 0.005, strap, 0x5a4a3c);
  }
  // The front closes on one side, with a line of pale piping.
  const span: [number, number] = [0.17, 0.19];
  plate(b, c([0.15, 0, 0.0], [1, 0, 0.0]), [[-0.07, 0.15], [0.046, 0.15], [0.07, 0.085], [0.062, -0.16], [-0.05, -0.16], [-0.082, 0.06]], { paint: tunic, edge: trim, thick: 0.02, bevel: 0.0025, span, drop: [0.07, 0.03] });
  for (const y of [1, -1]) {
    const f = c([0.116, 0.112 * y, 0.055], [1, 0.62 * y, 0.12]);
    plate(b, f, [[-0.036, -0.045], [0.036, -0.045], [0.036, 0.035], [-0.036, 0.035]], { ...flap, drop: [0.012, 0.004] });
    plate(b, { ...f, at: add(add(f.at, f.x, 0.004), f.z, 0.026) }, whole([[0, -0.018], [0.039, -0.008], [0.039, 0.014], [0, 0.014]]), { ...flap, drop: [0.012, 0.001] });
    rod(b, add(add(f.at, f.x, 0.008), f.z, 0.014), f.x, [[-0.004, 0.0055], [0.002, 0.0055], [0.003, 0.004]], 0xb8a98a, { n: 10 });
    // Shoulder tabs with the mark of rank.
    plate(b, c([-0.008, 0.135 * y, 0.232], [0, 0.42 * y, 1], [0, 1 * y, -0.4]), whole([[0, -0.052], [0.022, -0.046], [0.026, 0.05], [0, 0.056]]), { paint: trouser, edge: trim, thick: 0.01, bevel: 0.002, drop: [0.006, 0.012] });
  }
  for (const i of [0, 1]) {
    const tab = c([-0.008, 0.135, 0.232], [0, 0.42, 1], [0, 1, -0.4]);
    plate(b, { ...tab, at: add(tab.at, tab.x, 0.0012) }, [[-0.015, 0.006 + 0.016 * i], [0.015, 0.006 + 0.016 * i], [0.015, 0.014 + 0.016 * i], [-0.015, 0.014 + 0.016 * i]], { paint: trim, thick: 0.004, bevel: 0.001, span: [0.026, 0.056], drop: [0.006, 0.012] });
  }
  const neck = inside(chest, frame([-0.002, 0, 0.185], [0, 0.12, 0]));
  band(b, neck, { size: [0.086, 0.09], flare: 0.004, low: -0.02, high: (a) => 0.026 + 0.018 * Math.sin(a / 2) ** 2, thick: 0.007, from: 0.22, to: 2 * Math.PI - 0.22, paint: tunic, edge: trim, n: 40 });
  // Cuffs, and a patch of plain gold on the left arm.
  for (const l of [left, right]) {
    band(b, onLimb(l.e, l.w, 0.9, l.out, 0), { size: [0.041, 0.043], low: -0.02, high: 0.024, thick: 0.006, paint: trouser, edge: trim, n: 24 });
    const foot = facing([l.a[0], l.a[1], 0], l.toe);
    block(b, { at: spotOn(foot, [0, 0, 0.011]), x: foot.x, y: foot.z, z: foot.y }, [[-0.085, -0.028], [-0.06, -0.044], [0.06, -0.044], [0.14, -0.053], [0.2, -0.036], [0.216, 0.004], [0.2, 0.04], [0.14, 0.056], [0.06, 0.044], [-0.06, 0.044], [-0.085, 0.028]], 0.011, 0.003, 0x18181a, 0x3a3a3c);
    band(b, inside(foot, frame([0, 0, 0.19])), { size: [0.058, 0.056], low: -0.012, high: 0.014, thick: 0.006, paint: strap, n: 24 });
  }
  const badge = onLimb(left.s, left.e, 0.34, [0.25, 1, 0], 0.066);
  plate(b, badge, whole([[0, -0.034], [0.022, -0.016], [0.026, 0.024], [0, 0.03]]), { paint: trouser, edge: trim, thick: 0.004, bevel: 0.0015, drop: [0.012, 0] });
  plate(b, { ...badge, at: add(badge.at, badge.x, 0.002) }, whole([[0, -0.02], [0.012, 0], [0, 0.018]]), { paint: trim, thick: 0.003, bevel: 0.001 });
  // The slate it has been reading for too long.
  const flat = { at: slate.at, x: slate.z, y: add([0, 0, 0], slate.y, 1), z: slate.x };
  block(b, { at: flat.at, x: flat.x, y: flat.z, z: flat.y }, [[-0.1, -0.068], [-0.09, -0.076], [0.09, -0.076], [0.1, -0.068], [0.1, 0.068], [0.09, 0.076], [-0.09, 0.076], [-0.1, 0.068]], 0.006, 0.002, 0x23282f, 0x7b8896);
  plate(b, screen(), [[-0.066, -0.086], [0.066, -0.086], [0.066, 0.086], [-0.066, 0.086]], { paint: 0x9fd0e8, thick: 0.001, bevel: 0.0005, glow: 0.45 });
  for (let i = 0; i < 6; i++) plate(b, { ...screen(), at: add(add(slate.at, slate.x, 0.0078), slate.z, 0.062 - 0.024 * i) }, [[-0.052, -0.003], [0.05 - 0.018 * (i % 3), -0.003], [0.05 - 0.018 * (i % 3), 0.003], [-0.052, 0.003]], { paint: 0x1d3a4c, thick: 0.0005, bevel: 0.0002 });
}
const screen = () => ({ ...slate, at: add(slate.at, slate.x, 0.0068) });
