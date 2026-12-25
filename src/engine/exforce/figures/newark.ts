import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, strand, type HullBuilder } from '../parts';
import { pair, sculpt, type Lump } from '../sculpt';
import {
  add, arm, band, bend, blend, bunch, claw, coat, dice, drape, facing, frame, gaze, hand, inside, leg, lids, loop, muscle, plate,
  pose, rod, slab, spotOn, tint, way, whole, within, type P2,
} from './human';

// Only bones were found. The skin, the hair and the coat are ours.
const flesh = 0x8b6a56, shade_ = 0x5d4338, bone = 0xb79d84, hair = 0x3d302a;
const hide = 0x6e4d32, pelt = 0x8d7355, frost = 0xc9b89c, wool = 0x7d6f5c, madder = 0x9a3b25, chalk = 0xd9cbb0, bronze = 0xa9743a, ember = 0xff7a2a;

const chest = frame([-0.015, 0, 1.0], [0, 0.12, 0]),
  hips = frame([-0.01, 0, 0.67], [0, 0.02, 0]),
  head = frame([0.05, 0, 1.352], [0.05, 0.26, 0.08]);
const skin = { color: flesh, stuff: 'skin' as const, k: 0.018 },
  dark = { ...skin, color: shade_ },
  ridge = { ...skin, color: bone, stuff: 'horn' as const, k: 0.013 };
const eye = { at: [0.074, 0.04, 0.0] as Vec3, r: 0.0195, look: [0.9, 0.42, -0.1] as Vec3 };
const skull: Lump[] = [
  { ...skin, a: [-0.016, 0, 0.024], size: [0.104, 0.09, 0.076] },
  { ...skin, a: [0.03, 0, -0.034], size: [0.062, 0.068, 0.068], k: 0.03 },
  ...pair({ ...skin, a: [0.05, 0.053, -0.026], size: [0.03, 0.025, 0.02], turn: [0, 0.2, -0.4], k: 0.02 }),
  // A broad jaw that has chewed hard bread all its life.
  ...pair({ ...skin, a: [-0.02, 0.066, -0.052], b: [0.062, 0.025, -0.094], ra: 0.026, rb: 0.018, k: 0.022 }),
  { ...skin, a: [0.072, 0, -0.095], size: [0.022, 0.03, 0.016], k: 0.014 },
  { ...skin, a: [0.076, 0, -0.062], size: [0.026, 0.036, 0.022], k: 0.018 },
  // The bone on the crown: one high ridge, a low one at each side.
  { ...ridge, a: [0.086, 0, 0.05], b: [0.05, 0, 0.09], ra: 0.011, rb: 0.016 },
  { ...ridge, a: [0.05, 0, 0.09], b: [-0.03, 0, 0.114], ra: 0.016, rb: 0.018 },
  { ...ridge, a: [-0.03, 0, 0.114], b: [-0.105, 0, 0.076], ra: 0.018, rb: 0.012 },
  ...[0, 1, 2, 3].map((i): Lump => ({ ...ridge, a: [0.05 - 0.04 * i, 0, [0.099, 0.119, 0.124, 0.108][i]], size: [0.015, 0.0125, 0.014], k: 0.008 })),
  ...pair({ ...ridge, a: [0.06, 0.034, 0.066], b: [-0.03, 0.05, 0.086], ra: 0.009, rb: 0.011 }),
  ...pair({ ...ridge, a: [-0.03, 0.05, 0.086], b: [-0.095, 0.036, 0.06], ra: 0.011, rb: 0.007 }),
  // Hair grows at the sides only, below the ridges.
  ...pair({ ...skin, a: [-0.05, 0.053, 0.024], size: [0.074, 0.045, 0.056], turn: [0.25, 0, 0], color: hair, stuff: 'fur', k: 0.004 }),
  // Brows drawn up toward the middle: this is grief, not anger.
  ...pair(muscle([0.095, 0.01, 0.04], [0.05, 0.073, 0.018], 0.011, 0.013, [0, 0, 1], { ...skin, k: 0.01 })),
  ...pair({ ...dark, a: add(eye.at, eye.look, 0.018), ra: 0.018, cut: true, k: 0.014 }),
  ...pair({ ...skin, a: eye.at, ra: eye.r + 0.0045, k: 0.006 }),
  ...pair({ ...dark, a: add(add(eye.at, eye.look, 0.015), [0, 0, -0.003]), size: [0.02, 0.021, 0.0092], turn: [-0.24, 0, 0.44], cut: true, k: 0.0025, color: 0x1c100b }),
  ...pair({ a: eye.at, ra: eye.r, color: 0x4a382c, stuff: 'eye', k: 0 }),
  ...pair(muscle([0.096, 0.022, -0.02], [0.062, 0.066, -0.016], 0.005, 0.006, [0, 0, 1], { ...skin, k: 0.006 })),
  // The nose is low, and its one opening is wider than it is high.
  { ...skin, a: [0.088, 0, 0.014], b: [0.1, 0, -0.022], ra: 0.013, rb: 0.015, k: 0.014 },
  { ...skin, a: [0.095, 0, -0.03], size: [0.018, 0.031, 0.0125], k: 0.009 },
  { ...dark, a: [0.112, 0, -0.0345], size: [0.012, 0.0215, 0.0046], cut: true, k: 0.004, color: 0x1f110d },
  { ...skin, a: [0.107, 0, -0.03], size: [0.008, 0.0035, 0.012], k: 0.004 },
  // A wide mouth.
  ...pair(muscle([0.1005, 0.0, -0.062], [0.074, 0.042, -0.071], 0.0062, 0.0075, [0, 0, 1], { ...skin, color: 0x7c5143, k: 0.005 })),
  ...pair(muscle([0.0985, 0.0, -0.075], [0.076, 0.036, -0.077], 0.006, 0.0075, [0, 0, 1], { ...skin, color: 0x7c5143, k: 0.005 })),
  ...pair({ ...dark, a: [0.092, 0.03, -0.048], b: [0.07, 0.054, -0.078], ra: 0.0026, cut: true, k: 0.01 }),
  ...pair(slab([-0.02, 0.09, -0.008], [0.3, 1, 0], [-0.25, 0, 1], [0.009, 0.018, 0.027], { ...skin, k: 0.006 })),
  ...pair(slab([-0.014, 0.099, -0.005], [0.35, 1, 0], [-0.25, 0, 1], [0.007, 0.01, 0.015], { ...dark, k: 0.004, cut: true })),
];
const headClay = [
  ...pose(head, skull),
  { ...skin, a: spotOn(chest, [0.0, 0, 0.16]), b: spotOn(head, [-0.02, 0, -0.04]), ra: 0.072, rb: 0.07, k: 0.02 },
];
// The collar of fur, open at the throat.
const collar: Lump[] = Array.from({ length: 11 }, (_, i): Lump => {
  const a = 0.62 + ((2 * Math.PI - 1.24) * i) / 10,
    at = (t: number): Vec3 => spotOn(chest, [-0.012 + 0.122 * Math.cos(t), 0.142 * Math.sin(t), 0.205 + 0.03 * Math.sin(t / 2) ** 2 - 0.028 * Math.cos(t)]);
  return { a: at(a), b: at(a + 0.5), ra: 0.042, rb: 0.042, color: pelt, stuff: 'fur', k: 0.02 };
}).slice(0, 10);

type Side = { s: Vec3; e: Vec3; w: Vec3; h: Vec3; k: Vec3; a: Vec3; toe: Vec3; out: Vec3 };
const side = (left: boolean, w: Vec3, a: Vec3, yaw: number): Side => {
  const y = left ? 1 : -1,
    s = spotOn(chest, [0, 0.19 * y, 0.125]),
    h = spotOn(hips, [0, 0.092 * y, -0.02]),
    toe: Vec3 = [Math.cos(yaw), Math.sin(yaw), 0];
  return { s, w, h, a, toe, e: bend(s, w, 0.235, 0.21, [-0.35, 0.8 * y, -0.6]), k: bend(h, a, 0.29, 0.285, add(toe, [0, y, 0], 0.1)), out: [0, y, 0] };
};
// Both hands hold a bowl with the last of the fire.
const left = side(true, [0.235, 0.095, 0.965], [0.03, 0.125, 0.085], 0.3),
  right = side(false, [0.235, -0.095, 0.965], [-0.02, -0.12, 0.085], -0.25);
const bowl: Vec3 = [0.315, 0, 0.965];
const hands = [left, right].map((l) =>
  hand({ wrist: l.w, along: [0.72, -0.4 * l.out[1], -0.12], palm: [0.25, -0.8 * l.out[1], 0.55], left: l === left, long: 0.07, wide: 0.043, finger: 0.074, thick: 0.0118, spread: 0.12, curl: [[0.45, 0.4, 0.3], [0.5, 0.45, 0.3], [0.55, 0.45, 0.35], [0.6, 0.5, 0.35]], thumb: [[0.55, 0.75, 0.35], [0.75, 0.4, 0.5]] }, { ...skin, k: 0.012 }),
);

const coat_ = { color: hide, stuff: 'cloth' as const, k: 0.03 },
  knit = { ...coat_, color: wool };
const lumps: Lump[] = [
  ...pose(hips, [{ ...coat_, a: [0, 0, 0], size: [0.135, 0.17, 0.11] }]),
  ...[left, right].flatMap((l, i) => [
    ...leg(l.h, l.k, l.a, l.toe, l.out, 1.2, knit),
    ...bunch(l.k, l.a, 0.0, 0.3, 0.066, 2, 11 + i, { ...knit, k: 0.02 }),
    ...boot(l, i),
  ]),
  { ...coat_, a: spotOn(hips, [0.005, 0, 0.03]), b: spotOn(chest, [0.01, 0, -0.06]), ra: 0.152, rb: 0.15, k: 0.04 },
  { ...coat_, a: spotOn(hips, [0.004, 0, 0.145]), size: [0.176, 0.208, 0.07], k: 0.035 },
  ...bunch(spotOn(hips, [0, 0, 0.11]), spotOn(hips, [0, 0, 0.25]), 0.1, 0.9, 0.17, 3, 41, { ...coat_, k: 0.03 }),
  ...pose(chest, [
    { ...coat_, a: [0.005, 0, 0], size: [0.152, 0.196, 0.18], k: 0.05 },
    { ...coat_, a: [-0.012, 0, 0.1], size: [0.115, 0.2, 0.075], k: 0.04 },
    ...pair(muscle([-0.01, 0.04, 0.2], [0, 0.2, 0.14], 0.06, 0.045, [0, 0, 1], coat_)),
    ...pair(muscle([0.1, 0.15, 0.06], [0.15, 0.06, -0.09], 0.013, 0.012, [1, 0, 0], { ...coat_, k: 0.028 })),
  ]),
  ...[left, right].flatMap((l, i) => [
    ...arm(l.s, l.e, l.w, l.out, 1.16, { ...coat_, k: 0.02 }),
    ...bunch(l.s, l.e, 0.6, 1.0, 0.056, 3, 21 + i, { ...coat_, k: 0.02 }),
    ...bunch(l.e, l.w, 0.1, 0.5, 0.053, 3, 31 + i, { ...coat_, k: 0.02 }),
    { ...coat_, a: add(l.e, add(l.w, l.e, -1), 0.4), b: add(l.e, add(l.w, l.e, -1), 0.86), ra: 0.05, rb: 0.052, k: 0.02 },
    // A cuff of fur.
    { a: add(l.e, add(l.w, l.e, -1), 0.84), b: add(l.e, add(l.w, l.e, -1), 0.94), ra: 0.05, rb: 0.048, color: pelt, stuff: 'fur' as const, k: 0.008 },
  ]),
  ...collar,
];
function boot(l: Side, i: number): Lump[] {
  const m = { color: 0x57402c, stuff: 'cloth' as const, k: 0.02 },
    f = facing([l.a[0], l.a[1], 0], l.toe);
  return [
    ...pose(f, [
      { ...m, a: [-0.005, 0, 0.2], b: [0, 0, 0.08], ra: 0.066, rb: 0.056, k: 0.012 },
      { ...m, a: [-0.03, 0, 0.05], size: [0.056, 0.052, 0.05] },
      { ...m, a: [0.02, 0, 0.076], b: [0.1, 0, 0.05], ra: 0.054, rb: 0.046 },
      { ...m, a: [0.112, 0, 0.044], size: [0.062, 0.058, 0.042] },
      { a: [-0.005, 0, 0.222], size: [0.082, 0.08, 0.03], color: pelt, stuff: 'fur', k: 0.008 },
    ]),
    ...bunch(spotOn(f, [0, 0, 0.19]), spotOn(f, [0, 0, 0.08]), 0.1, 0.9, 0.06, 3, 61 + i, m),
  ];
}

export const figure: Figure = {
  height: 1.5,
  cell: 0.0112,
  lumps,
  head: { lumps: [...headClay, ...hands.flatMap((h) => h.lumps)], cell: 0.0046 },
  extras: (b) => {
    face(b);
    for (const { tips } of hands) for (const t of tips) plate(b, facing(add(add(t.at, t.along, 0.001), t.palm, -0.0075), add([0, 0, 0], t.palm, -1), t.along), whole([[0, -0.008], [0.0055, -0.006], [0.006, 0.005], [0, 0.009]]), { paint: 0xa98d76, thick: 0.003, bevel: 0.001, drop: [0.003, 0.002] });
    furs(b);
    gear(b);
  },
  face: { at: [0.08, 0, 1.34], distance: 0.85 },
};

function face(b: HullBuilder) {
  const p = (v: Vec3) => spotOn(head, v),
    d = (v: Vec3) => way(head, v),
    roll = dice(13);
  strand(b, [[0.0785, 0.041, -0.0765], [0.0945, 0.022, -0.0705], [0.1035, 0, -0.0685], [0.0945, -0.022, -0.0705], [0.0785, -0.041, -0.0765]].map((v) => p(v as Vec3)), [0.0008, 0.0024, 0.0026, 0.0024, 0.0008], 0x2c1712, { n: 6 });
  for (const s of [1, -1]) {
    const m = (v: Vec3): Vec3 => [v[0], v[1] * s, v[2]];
    gaze(b, p(m(eye.at)), eye.r, d(m([0.95, 0.2, -0.2])), d([0, 0, 1]), { iris: 0.72, pupil: [0.3, 0.3], paint: [0x21140c, 0x4a3018, 0x74502a, 0x96703c] });
    lids(b, p(m(eye.at)), eye.r + 0.003, d(m([0.9, 0.42, -0.14])), d(m([0, 0.24, 1])), { wide: 0.98, high: 0.42, low: 0.44, thick: 0.0031, upper: 0x4e362b, lower: 0x7a5a49 });
    // A braid in front of each ear, with bronze beads.
    const braid = [p(m([0.012, 0.094, 0.03])), p(m([0.012, 0.108, -0.045])), p(m([0.02, 0.105, -0.115])), spotOn(chest, [0.135, 0.095 * s, 0.13]), spotOn(chest, [0.165, 0.088 * s, 0.04]), spotOn(chest, [0.168, 0.085 * s, -0.03])];
    const along = (t: number): Vec3 => {
      const u = t * (braid.length - 1),
        i = Math.min(braid.length - 2, Math.floor(u));
      return add(braid[i], add(braid[i + 1], braid[i], -1), u - i);
    };
    for (let i = 0; i < 24; i++) {
      const [a, z] = [along(i / 24), along((i + 1) / 24)],
        way_ = add(z, a, -1);
      claw(b, a, add(way_, [0, (i % 2 ? 1 : -1) * 0.009, 0]), way_, 0.02, 0.0085 - 0.00012 * i, tint(hair, 0.85 + 0.5 * roll()), { n: 6, flat: 0.8, bow: 0.1 });
    }
    for (const t of [0.72, 0.93]) rod(b, along(t), add(along(t + 0.05), along(t), -1), [[0, 0.007], [0.002, 0.0105], [0.012, 0.0105], [0.014, 0.007]], bronze, { n: 12 });
    claw(b, along(1), [0, 0, -1], [1, 0, 0], 0.035, 0.007, hair, { n: 6, bow: 0.1 });
  }
}

function furs(b: HullBuilder) {
  coat(b, sculpt({ lumps: headClay, cell: 0.0105 }), 70, 0.009, (q, _, paint, r) => {
    const v = within(head, q);
    if (paint >> 16 > 0x48 || v[0] > 0.03 || v[2] < -0.045) return;
    return { along: way(head, [-0.75, 0.1 * Math.sign(v[1]), -0.75]), long: 0.045 + 0.02 * r(), wide: 0.0036, lift: 0.004, paint: tint(blend(hair, 0x8a7a6c, 0.5 * r()), 0.75 + 0.5 * r()) };
  });
  const trim = [left, right].map((l): Lump => ({ a: add(l.e, add(l.w, l.e, -1), 0.84), b: add(l.e, add(l.w, l.e, -1), 0.94), ra: 0.05, rb: 0.048, color: pelt }));
  const tops = [left, right].map((l): Lump => ({ a: [l.a[0], l.a[1], 0.222], size: [0.08, 0.08, 0.03], color: pelt }));
  coat(b, sculpt({ lumps: collar, cell: 0.0155 }), 71, 0.01, (q, n, paint, r) => {
    const v = within(chest, q),
      out: Vec3 = way(chest, [v[0], v[1], -0.03]);
    if (n[2] < -0.75) return;
    return { along: add(out, [0, 0, 0.05 * r() - 0.04]), long: 0.032 + 0.018 * r(), wide: 0.006, lift: 0.012, paint: tint(blend(paint, frost, 0.75 * r() ** 2), 0.7 + 0.5 * r()) };
  });
  coat(b, sculpt({ lumps: trim, cell: 0.0155 }), 72, 0.01, (q, _, paint, r) => {
    const l = q[1] > 0 ? left : right;
    return { along: add(l.w, l.e, -1), long: 0.024 + 0.012 * r(), wide: 0.0045, lift: 0.009, paint: tint(blend(paint, frost, 0.7 * r() ** 2), 0.7 + 0.5 * r()) };
  });
  coat(b, sculpt({ lumps: tops, cell: 0.0165 }), 73, 0.01, (_, n, paint, r) => ({ along: add([0, 0, -1], n, 0.6), long: 0.03 + 0.014 * r(), wide: 0.005, lift: 0.009, paint: tint(blend(paint, frost, 0.7 * r() ** 2), 0.7 + 0.5 * r()) }));
}

function gear(b: HullBuilder) {
  const h = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(hips, p), way(hips, out), way(hips, up)),
    c = (p: Vec3, out: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]) => facing(spotOn(chest, p), way(chest, out), way(chest, up));
  // The skirt of the coat, with a woven border.
  const top: P2 = [0.158, 0.188],
    hem: P2 = [0.215, 0.248],
    at = (t: number): P2 => [top[0] + (hem[0] - top[0]) * t, top[1] + (hem[1] - top[1]) * t];
  const skirt = { folds: 9, depth: 0.012, n: 90 };
  drape(b, loop(hips, top, 0.06, 6.5, 0.12, 20), loop(hips, hem, -0.31, 6.42, 0.05, 20), { ...skirt, paint: hide, lining: pelt, edge: frost, rows: 8, thick: 0.012 });
  for (const [t0, t1, paint] of [[0.8, 0.94, madder], [0.845, 0.895, chalk]] as const) {
    const lift = paint === chalk ? 0.03 : 0.024,
      ring = (t: number) => loop(hips, at(t).map((v) => v + lift) as P2, 0.06 - 0.37 * t, 6.5 - 0.08 * t, 0.12 - 0.07 * t, 20);
    drape(b, ring(t0), ring(t1), { folds: 0, depth: 0, n: 90, rows: 1, thick: 0.004, paint });
  }
  // The belt is a band of the same weave, tied with cord.
  band(b, inside(hips, frame([0.002, 0, 0.075], [0, 0.04, 0])), { size: [0.158, 0.19], low: -0.026, high: 0.026, thick: 0.009, paint: madder, edge: tint(madder, 1.5), n: 44 });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 2 * Math.PI;
    plate(b, h([0.1695 * Math.cos(a) + 0.002, 0.2015 * Math.sin(a), 0.075 - 0.04 * 0.17 * Math.cos(a)], [Math.cos(a), Math.sin(a), 0]), whole([[0, -0.017], [0.013, 0], [0, 0.017]]), { paint: chalk, thick: 0.004, bevel: 0.0012 });
  }
  strand(b, [h([0.172, 0.03, 0.06]).at, h([0.185, 0.045, 0.0]).at, h([0.195, 0.04, -0.09]).at], 0.005, chalk, { n: 6 });
  strand(b, [h([0.172, 0.02, 0.06]).at, h([0.186, 0.012, -0.01]).at, h([0.198, 0.018, -0.13]).at], 0.005, chalk, { n: 6 });
  // Toggles of bone down the front, each in its loop of cord.
  for (let i = 0; i < 4; i++) {
    const z = 0.105 - 0.05 * i,
      x = 0.017 + 0.152 * Math.sqrt(1 - (z / 0.18) ** 2);
    rod(b, spotOn(chest, [x, -0.024, z]), way(chest, [0, 1, 0]), [[0, 0.003], [0.004, 0.0065], [0.024, 0.0085], [0.044, 0.0065], [0.048, 0.003]], chalk, { n: 10 });
    strand(b, [spotOn(chest, [x - 0.008, -0.045, z]), spotOn(chest, [x + 0.007, -0.004, z + 0.004]), spotOn(chest, [x + 0.007, 0.004, z - 0.004]), spotOn(chest, [x - 0.008, 0.045, z])], 0.0035, madder, { n: 5 });
  }
  // Boots tied round with cord.
  for (const l of [left, right]) {
    const f = facing([l.a[0], l.a[1], 0], l.toe);
    for (const [z, lean] of [[0.09, 0.2], [0.115, -0.2], [0.14, 0.2], [0.165, -0.2]]) band(b, inside(f, frame([0, 0, z], [lean, 0.1, 0])), { size: [0.0635 + 0.05 * (z - 0.09), 0.0625 + 0.05 * (z - 0.09)], low: -0.004, high: 0.004, thick: 0.004, paint: chalk, n: 18 });
    plate(b, { at: spotOn(f, [0, 0, 0.012]), x: f.z, y: f.y, z: f.x }, [[-0.03, -0.09], [0.03, -0.09], [0.054, -0.05], [0.054, 0.05], [0.062, 0.11], [0.04, 0.16], [0, 0.178], [-0.04, 0.16], [-0.062, 0.11], [-0.054, 0.05], [-0.054, -0.05]], { paint: 0x3a2a1c, edge: 0x5c452f, thick: 0.012, bevel: 0.003 });
  }
  // A round shield of bronze on the back, the thing they buried with their dead.
  const shield = c([-0.196, 0.0, -0.02], [-1, 0, 0.0]);
  rod(b, add(shield.at, shield.x, -0.012), shield.x, [[0, 0.232], [0.006, 0.236], [0.012, 0.232], [0.013, 0.214], [0.022, 0.2], [0.034, 0.13], [0.036, 0.118], [0.041, 0.112], [0.04, 0.1], [0.044, 0.062], [0.062, 0.048], [0.074, 0.026], [0.078, 0.002]], bronze, { n: 48 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * Math.PI,
      r = 0.166;
    rod(b, spotOn(shield, [0.012, r * Math.cos(a), r * Math.sin(a)]), shield.x, [[0, 0.013], [0.01, 0.011], [0.014, 0.006], [0.015, 0.001]], tint(bronze, 1.35), { n: 8 });
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * 2 * Math.PI;
    plate(b, facing(spotOn(shield, [0.0315, 0.085 * Math.cos(a), 0.085 * Math.sin(a)]), shield.x, way(shield, [0, Math.cos(a), Math.sin(a)])), whole([[0, -0.02], [0.007, 0], [0, 0.022]]), { paint: tint(bronze, 0.55), thick: 0.003, bevel: 0.001 });
  }
  strand(b, curve([c([-0.192, 0.15, 0.05]).at, c([-0.1, 0.215, 0.19]).at, c([0.05, 0.19, 0.2]).at, c([0.15, 0.1, 0.07]).at, c([0.175, 0.0, -0.05]).at, c([0.15, -0.12, -0.15]).at, c([0.0, -0.21, -0.2]).at, c([-0.165, -0.16, -0.16]).at] as [number, number, number][], 4), 0.013, 0x3f2d1e, { n: 6, flat: 0.35, up: [1, 0, 0.4] });
  // The bowl, and embers that still glow in it.
  const clay = 0x7d4a33;
  rod(b, add(bowl, [0, 0, -0.045]), [0, 0, 1], [[0, 0.026], [0.006, 0.03], [0.02, 0.05], [0.045, 0.064], [0.066, 0.066], [0.071, 0.064], [0.066, 0.059], [0.05, 0.056], [0.044, 0.04]], clay, { n: 28, cap: 0x1c0f0a });
  band(b, frame(add(bowl, [0, 0, 0.004])), { size: [0.0645, 0.0645], low: -0.004, high: 0.004, thick: 0.0025, paint: chalk, n: 28 });
  const roll = dice(83);
  for (let i = 0; i < 26; i++) {
    const a = roll() * 2 * Math.PI,
      r = 0.044 * Math.sqrt(roll()),
      hot = roll();
    rod(b, add(bowl, [r * Math.cos(a), r * Math.sin(a), 0.012 + 0.02 * roll() * (1 - r / 0.05)]), [roll() - 0.5, roll() - 0.5, 0.7], [[-0.008, 0.004], [-0.004, 0.0095], [0.004, 0.0085], [0.009, 0.003]], hot > 0.35 ? blend(0xd8300c, ember, hot) : 0x2a1a14, { n: 6, glow: hot > 0.35 ? 0.5 + 0.9 * hot : 0 });
  }
}
