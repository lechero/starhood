import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, strand, type HullBuilder } from '../parts';
import { limb, pair, type Lump } from '../sculpt';
import { add, arm, band, bend, facing, frame, gaze, hand, inside, leg, plate, pose, rod, spotOn, sub, unit, way, type HandShape } from './human';
import { land } from './jeraptha';

// One of thirty-nine kinds of clone, looking up at you and down on you at the
// same time. It holds its hands so that they touch nothing.
//
// Known: small, green, implants that show, three quarters of a Wurgalan's
// height, no love for anything it must touch. Ours: the lens in place of an
// eye, where the cables run, the capped fingertips, the suit, the face.
const green = 0x62834f,
  moss = 0x3f5c39,
  bloom = 0x7c9763,
  suit = 0x9aa5a3,
  slate = 0x56635f,
  seam = 0x59646a,
  steel = 0x5d666c,
  cable = 0x22282b,
  ice = 0xa6fff0;

const skin = { stuff: 'skin', color: green, k: 0.012 } as const;
const cloth = { stuff: 'cloth', color: suit, k: 0.018 } as const;

const hip = 0.6,
  shoulder = 0.89;
const ankles: Vec3[] = [[-0.012, 0.062, 0.068], [0.05, -0.072, 0.068]],
  hips: Vec3[] = [[0, 0.046, hip], [0.002, -0.046, hip]];
const wrists: Vec3[] = [[0.045, 0.198, 0.545], [0.17, -0.125, 0.835]],
  shoulders: Vec3[] = [[-0.004, 0.107, shoulder - 0.008], [-0.004, -0.107, shoulder]];
const elbows = [bend(shoulders[0], wrists[0], 0.19, 0.175, [-1, 0.5, 0]), bend(shoulders[1], wrists[1], 0.19, 0.175, [-0.3, -0.7, -1])];

const lumps: Lump[] = [
  { a: [0, 0, 0.62], size: [0.064, 0.08, 0.06], ...cloth },
  { a: [0.004, 0, 0.7], size: [0.054, 0.066, 0.075], ...cloth, k: 0.03 },
  { a: [0, 0, 0.805], size: [0.066, 0.086, 0.09], turn: [0, -0.06, 0], ...cloth, k: 0.03 },
  // Darker cloth under the arms.
  ...pair({ a: [-0.006, 0.05, 0.79], size: [0.044, 0.041, 0.098], turn: [0.04, 0, 0], ...cloth, color: slate, k: 0.004 }),
  // Narrow shoulders, held back.
  ...pair({ a: [-0.012, 0.02, 0.9], b: [-0.008, 0.094, 0.885], ra: 0.036, rb: 0.032, ...cloth }),
  { a: [0.006, 0, 0.902], size: [0.05, 0.054, 0.034], ...cloth },
  // The skirt of the long coat, open in front, over the legs.
  { a: [0, 0, 0.64], b: [-0.004, 0, 0.29], ra: 0.072, rb: 0.116, ...cloth, k: 0.03 },
  ...[0.55, 1.1, 1.7, 2.3, 2.9, -0.6, -1.2, -1.75, -2.4].map((a, i): Lump => ({
    a: [0.08 * Math.cos(a), 0.085 * Math.sin(a), 0.585 - 0.03 * (i % 3)],
    b: [0.134 * Math.cos(a + 0.08), 0.134 * Math.sin(a + 0.08), 0.24],
    ra: 0.002,
    rb: 0.0125,
    ...cloth,
    cut: true,
    k: 0.018,
  })),
  { a: [0, 0, 0.1], b: [-0.004, 0, 0.3], ra: 0.1, rb: 0.1, color: seam, stuff: 'cloth', cut: true, k: 0.003 },
  { a: [0, 0, 0.1], size: [0.5, 0.5, 0.185], color: seam, stuff: 'cloth', cut: true, k: 0.003 },
  { a: [0.13, -0.006, 0.26], size: [0.1, 0.018, 0.27], turn: [0, 0.1, 0], color: seam, stuff: 'cloth', cut: true, k: 0.004 },
  ...[0, 1].flatMap((i) => {
    const s = i ? -1 : 1,
      knee = bend(hips[i], ankles[i], 0.275, 0.265, [1, 0.12 * s, 0]);
    return [
      ...leg(hips[i], knee, ankles[i], [1, 0.12 * s, 0], [0, s, 0], 0.58, { ...cloth, k: 0.012 }),
      // Creases behind the knee and over the boot.
      ...[-0.02, 0.012].map((z): Lump => ({ a: add(knee, [-0.03, -0.02, z]), b: add(knee, [-0.03, 0.02, z + 0.006]), ra: 0.0035, ...cloth, cut: true, k: 0.01 })),
      ...arm(shoulders[i], elbows[i], wrists[i], [0, s, 0.3], 0.56, { ...cloth, k: 0.012 }),
      ...[0.02, -0.004, -0.03].map((t): Lump => ({ a: add(elbows[i], [0.026, -0.018 * s, t]), b: add(elbows[i], [0.02, 0.022 * s, t + 0.01]), ra: 0.0035, ...cloth, cut: true, k: 0.01 })),
    ];
  }),
  // Boots without a lace, a buckle or a mark.
  ...ankles.flatMap((a, i): Lump[] => {
    const out = i ? -0.22 : 0.16,
      at = (x: number, y: number, z: number): Vec3 => [a[0] + x * Math.cos(out) - y * Math.sin(out), a[1] + x * Math.sin(out) + y * Math.cos(out), z];
    const boot = { stuff: 'cloth', color: 0x8d9796, k: 0.014 } as const;
    return [
      { ...boot, a: at(0, 0, 0.13), b: at(-0.004, 0, 0.045), ra: 0.031, rb: 0.03 },
      { ...boot, a: at(-0.012, 0, 0.028), b: at(0.07, 0, 0.022), ra: 0.027, rb: 0.021 },
      { ...boot, a: at(0.078, 0.004, 0.02), size: [0.036, 0.026, 0.018] },
      { ...boot, a: at(0.03, 0, 0.0065), size: [0.092, 0.034, 0.0075], color: cable, k: 0.002 },
    ];
  }),
  { a: [-0.006, 0, 0.9], b: [0, 0, 0.99], ra: 0.034, rb: 0.031, ...skin },
];

// The head, seen from between the ears at [0, 0, 0]. The chin is up.
const head = frame([0.012, 0, 1.074], [0.03, -0.13, 0.1]);
const eye: Vec3 = [0.0655, 0.0315, -0.004];
const face: Lump[] = [
  { a: [-0.016, 0, 0.032], size: [0.098, 0.083, 0.084], ...skin },
  { a: [-0.02, 0, 0.055], size: [0.08, 0.066, 0.077], ...skin, k: 0.02 },
  { a: [0.028, 0, 0.042], size: [0.06, 0.066, 0.054], ...skin, k: 0.03 },
  // The two halves of the skull, grown a little too fast.
  ...pair({ a: [-0.035, 0.034, 0.066], size: [0.07, 0.048, 0.06], ...skin, k: 0.016 }),
  // Darker patches on the crown, as on an old leaf.
  { a: [-0.024, 0, 0.046], size: [0.093, 0.079, 0.08], ...skin, color: moss, k: 0.006, rough: 0.005, grain: 42 },
  { a: [0.028, 0, -0.035], size: [0.052, 0.05, 0.068], ...skin, k: 0.025 },
  ...pair({ a: [-0.008, 0.052, -0.032], b: [0.05, 0.013, -0.088], ra: 0.013, rb: 0.01, ...skin, k: 0.02 }),
  { a: [0.056, 0, -0.09], size: [0.015, 0.013, 0.011], ...skin },
  // High cheekbones with nothing under them.
  ...pair({ a: [0.05, 0.046, -0.024], size: [0.029, 0.0135, 0.0125], turn: [0.1, 0.12, -0.72], ...skin, color: bloom, k: 0.018 }),
  ...pair({ a: [0.046, 0.053, -0.054], size: [0.03, 0.0115, 0.02], turn: [0, 0.25, -0.6], ...skin, color: moss, cut: true, k: 0.022 }),
  ...pair({ a: [0.02, 0.086, 0.02], size: [0.035, 0.016, 0.028], ...skin, color: moss, cut: true, k: 0.03 }),
  // Sockets, balls and lids. The lids hang half shut.
  ...pair({ a: [0.085, 0.034, -0.004], size: [0.02, 0.021, 0.016], ...skin, color: moss, cut: true, k: 0.014 }),
  { a: eye, ra: 0.0172, color: 0x8f9c72, stuff: 'eye', k: 0.001 },
  ...pair({ a: [0.0655, 0.0318, 0.0088], size: [0.0195, 0.0212, 0.0068], turn: [0, 0.2, 0.25], ...skin, color: bloom, k: 0.004 }),
  ...pair({ a: [0.0655, 0.0318, -0.019], size: [0.0185, 0.0195, 0.0062], turn: [0, -0.3, 0.25], ...skin, k: 0.006 }),
  // Brows: the left one a little raised.
  ...limb([[0.087, 0.01, 0.0125, 0.0055], [0.083, 0.032, 0.0215, 0.0062], [0.062, 0.056, 0.0165, 0.004]], { ...skin, k: 0.01 }),
  ...limb([[0.087, -0.01, 0.0105, 0.0058], [0.083, -0.032, 0.016, 0.0062], [0.062, -0.056, 0.0135, 0.004]], { ...skin, k: 0.01 }),
  // A thin nose, held high.
  { a: [0.084, 0, 0.004], b: [0.1025, 0, -0.03], ra: 0.0062, rb: 0.0066, ...skin, k: 0.012 },
  ...pair({ a: [0.0935, 0.0068, -0.0335], size: [0.0082, 0.0046, 0.0052], turn: [0, 0.2, -0.3], ...skin, k: 0.005 }),
  ...pair({ a: [0.0985, 0.0042, -0.0385], size: [0.0052, 0.0022, 0.0034], color: 0x1b2417, stuff: 'skin', cut: true, k: 0.0015 }),
  // A mouth like a cut, its corners down.
  { a: [0.076, 0, -0.06], size: [0.015, 0.024, 0.014], ...skin, k: 0.014 },
  ...limb([[0.0945, 0, -0.0598, 0.0027], [0.0885, 0.0135, -0.0606, 0.0027], [0.077, 0.0225, -0.0645, 0.0024]], { color: 0x2c3822, stuff: 'skin', cut: true, k: 0.0042 }).flatMap(pair),
  { a: [0.086, 0, -0.0665], size: [0.0065, 0.0125, 0.0036], ...skin, color: bloom, k: 0.005 },
  ...pair({ a: [0.076, 0.026, -0.054], b: [0.069, 0.03, -0.073], ra: 0.0014, ...skin, color: moss, cut: true, k: 0.007 }),
  // Holes where ears would be.
  ...pair({ a: [-0.008, 0.079, -0.012], size: [0.014, 0.008, 0.019], turn: [0, 0.2, 0], ...skin, k: 0.008 }),
  ...pair({ a: [-0.006, 0.0885, -0.012], size: [0.007, 0.006, 0.011], turn: [0, 0.2, 0], color: 0x1b2417, stuff: 'skin', cut: true, k: 0.004 }),
  // Veins at the temples.
  ...limb([[0.045, -0.062, 0.03, 0.0016], [0.03, -0.075, 0.05, 0.0022], [0.005, -0.08, 0.06, 0.0022], [-0.015, -0.077, 0.085, 0.0012]], { ...skin, color: moss, k: 0.006 }),
  ...limb([[0.03, -0.075, 0.05, 0.002], [0.035, -0.062, 0.075, 0.0014], [0.02, -0.055, 0.095, 0.001]], { ...skin, color: moss, k: 0.006 }),
  { a: [-0.018, 0, -0.05], b: [-0.022, 0, -0.165], ra: 0.036, rb: 0.032, ...skin, k: 0.02 },
  // The strings of the neck.
  ...pair({ a: [-0.012, 0.045, -0.055], b: [0.006, 0.013, -0.15], ra: 0.0085, rb: 0.006, ...skin, k: 0.01 }),
];

const shape = { long: 0.048, wide: 0.0195, finger: 0.066, thick: 0.0056, spread: 0.2 };
const palms: HandShape[] = [
  // Hanging, spread, well clear of its own coat.
  { ...shape, wrist: wrists[0], along: [0.12, 0.1, -1], palm: [-0.2, -1, -0.1], left: true, curl: [[0.05, 0.12, 0.1], [0.12, 0.2, 0.15], [0.2, 0.25, 0.2], [0.3, 0.3, 0.25]], thumb: [[0.6, 0.8, 0.2], [0.85, 0.5, 0.15]] },
  // Raised: you may stop there.
  { ...shape, wrist: wrists[1], along: [0.42, 0.06, 1], palm: [1, 0.25, -0.35], left: false, curl: [[-0.1, 0.05, 0.05], [0.05, 0.1, 0.1], [0.4, 0.5, 0.35], [0.55, 0.7, 0.45]], thumb: [[0.45, 0.9, 0.3], [0.75, 0.55, 0.45]] },
];
const hands = palms.map((p) => hand(p, { ...skin, k: 0.005 }));

function dress(b: HullBuilder) {
  // The natural eye looks at you. The other one measures you.
  const f = head;
  gaze(b, spotOn(f, eye), 0.0172, way(f, [1, 0.0, -0.17]), f.z, { iris: 0.52, pupil: [0.17, 0.2], paint: [0x18261c, 0x5b7f6a, 0x9fc4a6], glow: 0.05 });
  const lens = inside(f, { ...facing([0.077, -0.0335, -0.004], [1, -0.22, -0.1]) });
  rod(b, lens.at, lens.x, [[-0.006, 0.0205], [0.007, 0.0205], [0.0115, 0.0185], [0.0115, 0.0145], [0.007, 0.0135]], steel, { n: 28 });
  rod(b, lens.at, lens.x, [[0.004, 0.0136], [0.0088, 0.0118], [0.0112, 0.0085], [0.0122, 0.004]], 0x0b1c1c, { n: 24 });
  rod(b, add(lens.at, lens.x, 0.0116), lens.x, [[0, 0.0052], [0.0011, 0.004]], ice, { n: 16, glow: 0.9 });
  for (let i = 0; i < 5; i++) {
    const a = 0.5 + i * 1.257;
    rod(b, spotOn(lens, [0.0108, 0.0165 * Math.cos(a), 0.0165 * Math.sin(a)]), lens.x, [[0, 0.0014], [0.0016, 0.0012]], cable, { n: 6 });
  }

  // Plates let into the skull, with their screws and lights.
  const port = (to: Vec3, out: Vec3, w: number, h: number, light: boolean) => {
    const at = land(face, add(to, unit(out), 0.06), to),
      q = inside(f, facing(add(at, unit(out), 0.004), out));
    plate(b, q, [[-w, -h * 0.5], [-w * 0.6, -h], [w * 0.7, -h], [w, -h * 0.4], [w, h * 0.7], [w * 0.5, h], [-w * 0.8, h], [-w, h * 0.6]], { paint: steel, edge: 0x8b959a, thick: 0.007, bevel: 0.0012, drop: [w * w * 5.5, h * h * 5.5] });
    for (const [y, z] of [[-0.7, -0.6], [0.72, 0.62]]) rod(b, spotOn(q, [-w * w * 2.6 - h * h * 1.8, y * w, z * h]), q.x, [[-0.001, 0.0022], [0.0014, 0.002]], cable, { n: 8 });
    if (light) rod(b, spotOn(q, [0, w * 0.35, -h * 0.35]), q.x, [[-0.002, 0.0021], [0.001, 0.0017]], ice, { n: 8, glow: 0.9 });
    return q;
  };
  port([-0.022, -0.06, 0.034], [-0.08, -1, 0.25], 0.026, 0.021, true);
  port([-0.05, 0.05, 0.05], [-0.3, 1, 0.45], 0.024, 0.017, true);
  port([-0.08, 0.0, 0.03], [-1, 0, 0.1], 0.026, 0.024, false);
  port([0.0, 0.03, 0.1], [0.15, 0.35, 1], 0.014, 0.02, true);

  // Cables from the skull into the collar, each with its socket.
  const run = (from: Vec3, out: Vec3, way_: Vec3[], r: number, paint: number) => {
    const root = spotOn(f, land(face, add(from, unit(out), 0.05), add(from, unit(out), -0.03))),
      d = way(f, unit(out));
    rod(b, add(root, d, -0.006), d, [[0, r * 1.7], [0.011, r * 1.7], [0.013, r * 1.35], [0.018, r * 1.35]], steel, { n: 10 });
    strand(b, curve([add(root, d, 0.004), add(root, d, 0.024), ...way_], 8), r, paint, { n: 7 });
  };
  run([-0.03, -0.088, 0.024], [-0.3, -1, -0.2], [[-0.055, -0.112, 1.04], [-0.062, -0.075, 0.96], [-0.045, -0.045, 0.915]], 0.0052, cable);
  run([-0.052, -0.082, 0.036], [-0.7, -1, 0], [[-0.095, -0.1, 1.03], [-0.088, -0.055, 0.95], [-0.055, -0.03, 0.9]], 0.0042, 0x7d8a8c);
  run([-0.107, -0.02, 0.022], [-1, -0.2, -0.2], [[-0.133, -0.024, 1.03], [-0.092, -0.014, 0.945], [-0.055, -0.01, 0.895]], 0.0058, cable);
  run([-0.107, 0.02, 0.028], [-1, 0.2, -0.2], [[-0.138, 0.024, 1.02], [-0.096, 0.02, 0.94], [-0.055, 0.02, 0.895]], 0.0046, cable);
  run([-0.058, 0.078, 0.046], [-0.6, 1, -0.2], [[-0.093, 0.104, 1.04], [-0.082, 0.062, 0.955], [-0.05, 0.045, 0.905]], 0.0052, cable);
  // Two more that enter the neck under the jaw.
  for (const s of [1, -1]) {
    const root: Vec3 = [0.012, 0.031 * s, 0.972];
    rod(b, add(root, [0, -0.004 * s, 0]), [0.3, s, -0.2], [[0, 0.0062], [0.008, 0.0062], [0.01, 0.0045]], steel, { n: 10 });
    strand(b, curve([add(root, [0.002, 0.004 * s, 0]), [0.017, 0.0415 * s, 0.956], [0.016, 0.0395 * s, 0.935], [0.012, 0.036 * s, 0.9]], 7), 0.0036, cable, { n: 7 });
  }

  // A stiff collar, open at the throat, and the seams of the coat.
  band(b, frame([-0.004, 0, 0.908], [0, 0.1, 0]), { size: [0.05, 0.052], flare: 0.008, low: -0.012, high: (a) => 0.03 + 0.014 * (Math.abs(a) / Math.PI), thick: 0.006, from: 0.13, to: 2 * Math.PI - 0.13, paint: suit, edge: 0xe2e8e6, n: 36 });
  const front = (z: number, y: number): Vec3 => add(land(lumps, [0.2, y, z], [0, y, z]), [0.004 + 0.007 * Math.exp(-(((z - 0.7) / 0.04) ** 2)), 0, 0]);
  for (const [y, from, to] of [[-0.008, 0.9, 0.55], [0.042, 0.87, 0.7], [-0.056, 0.87, 0.7]])
    strand(b, Array.from({ length: 22 }, (_, i) => front(from + ((to - from) * i) / 21, y)), y === -0.008 ? 0.0024 : 0.0013, seam, { n: 6 });
  // The belt laid on the cloth.
  const around = (z: number, from: number, to: number, lift: number) =>
    Array.from({ length: 41 }, (_, i): Vec3 => {
      const a = from + ((to - from) * i) / 40,
        out: Vec3 = [Math.cos(a), Math.sin(a), 0];
      return add(land(lumps.slice(0, 6), [0.3 * out[0], 0.3 * out[1], z], [0, 0, z]), out, lift - 0.0035 * Math.cos(a));
    });
  strand(b, around(0.677, 0, 2 * Math.PI, 0.016), 0.0095, steel, { n: 8, flat: 0.32, up: [1, 0, 0] });
  const badge = front(0.835, -0.034);
  strand(b, [badge, add(badge, [0.004, 0, 0])], [0.009, 0.0078], steel, { n: 6 });
  strand(b, [add(badge, [0.003, 0, 0]), add(badge, [0.0056, 0, 0])], [0.0045, 0.0038], ice, { n: 6, glow: 0.8 });

  // A second spine, outside the cloth.
  for (let i = 0; i < 6; i++) {
    const z = 0.868 - 0.032 * i,
      at = land(lumps, [-0.2, 0, z], [0, 0, z]),
      w = 0.0135 - 0.0009 * i;
    plate(b, facing(add(at, [-0.0075, 0, 0]), [-1, 0, 0.12]), [[-w * 0.55, -0.0125], [w * 0.55, -0.0125], [w, 0.002], [w * 0.6, 0.0125], [-w * 0.6, 0.0125], [-w, 0.002]], { paint: steel, edge: 0x8b959a, thick: 0.007, bevel: 0.0014, keel: 0.0025 });
    if (i % 2 === 0) rod(b, add(at, [-0.0095, 0, 0.002]), [-1, 0, 0.12], [[-0.001, 0.0021], [0.0016, 0.0016]], ice, { n: 8, glow: 0.8 });
  }

  // Cuffs, the sockets in the hands, and caps so that no fingertip feels.
  hands.forEach(({ tips }, i) => {
    const h = palms[i],
      along = unit(h.along),
      back = add([0, 0, 0], unit(h.palm), -1);
    rod(b, add(wrists[i], along, -0.03), along, [[0, 0.0225], [0.004, 0.0245], [0.022, 0.0235], [0.024, 0.0195], [0.018, 0.018]], steel, { n: 20 });
    for (const t of tips) rod(b, add(t.at, t.along, -0.009), t.along, [[0, 0.0055], [0.001, 0.0062], [0.009, 0.0056], [0.0135, 0.0032], [0.0145, 0.0008]], 0x9aa4a6, { n: 10 });
    const root = add(add(wrists[i], along, 0.024), back, 0.0075);
    plate(b, facing(root, back, along), [[-0.011, -0.013], [0.011, -0.013], [0.012, 0.004], [0.006, 0.014], [-0.006, 0.014], [-0.012, 0.004]], { paint: steel, edge: 0x8b959a, thick: 0.005, bevel: 0.001, drop: [0.002, 0.001] });
    rod(b, add(root, along, 0.003), back, [[-0.001, 0.0026], [0.0014, 0.0022]], ice, { n: 8, glow: 0.9 });
    for (const s of [-1, 1]) {
      const side = add([0, 0, 0], sub(facing(root, back, along).y, [0, 0, 0]), s);
      strand(b, curve([add(add(root, side, 0.006), along, -0.008), add(add(add(root, side, 0.009), back, 0.012), along, -0.022), add(add(add(root, side, 0.01), back, 0.012), along, -0.038), add(add(wrists[i], along, -0.034), back, 0.016)], 6), 0.0022, cable, { n: 6 });
    }
  });
}

export const figure: Figure = {
  height: 1.2,
  cell: 0.0074,
  lumps,
  head: { cell: 0.0034, lumps: [...pose(head, face), ...hands.flatMap((h) => h.lumps)] },
  face: { at: [0.06, 0, 1.07], distance: 0.72 },
  extras: dress,
};
