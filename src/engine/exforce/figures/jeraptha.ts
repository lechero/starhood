import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, HullBuilder, strand } from '../parts';
import { limb, pair, type Lump } from '../sculpt';
import { add, between, dot, frame, pose, spotOn, unit } from './human';

// A gambler with four legs, two hands and two antennas. The right hand offers
// a token, the left shows the odds, and an antenna points at the bet.
//
// Known: beetle-like, about human size, two arms and four legs, a leathery
// shell, mobile antennas that also grip, mouthparts like a spider's. Ours: the
// colors, the eyes, the upright chest, three digits to a hand, the harness.
const shell = 0x12233f,
  deep = 0x0b1529,
  sheen = 0x174a80,
  belly = 0x6f6a4c,
  joint = 0x25232a,
  green = 0x58f0a0,
  strap = 0x33241d,
  horn = 0x0e0f15,
  bone = 0xcfc6a4;

// The point of an egg's skin in one direction of its own frame.
export const on = (egg: Lump, dir: Vec3, lift = 0): Vec3 => {
  const [x, y, z] = unit(dir),
    [a, b, c] = egg.size!;
  return spotOn(frame(egg.a, egg.turn), [x * (a + lift), y * (b + lift), z * (c + lift)]);
};
// How far a point lies outside an egg or a limb. Below zero is inside.
export const depth = (l: Lump, p: Vec3) => {
  const q = add(p, l.a, -1);
  if (l.size) {
    const f = frame(l.a, l.turn);
    return Math.hypot(dot(q, f.x) / l.size[0], dot(q, f.y) / l.size[1], dot(q, f.z) / l.size[2]) - 1;
  }
  const d = add(l.b ?? l.a, l.a, -1),
    t = Math.min(1, Math.max(0, dot(q, d) / (dot(d, d) || 1)));
  return Math.hypot(...add(q, d, -t)) - (l.ra! + ((l.rb ?? l.ra!) - l.ra!) * t);
};
// Where a line from one point to another first meets the clay.
export const land = (clay: Lump[], from: Vec3, to: Vec3): Vec3 => {
  for (let t = 0; t < 1; t += 0.01) if (clay.some((l) => !l.cut && depth(l, between(from, to, t)) < 0)) return between(from, to, t);
  return to;
};

// The head is modelled looking straight ahead round [0, 0, 0], then set on the
// neck, turned a little to its left and cocked.
const head = frame([0.2, 0, 1.585], [0.12, 0.08, 0.1]);
const set = (p: Vec3) => spotOn(head, p);

const plate = { stuff: 'shell', k: 0.012, color: shell } as const;
const soft = { stuff: 'skin', k: 0.02, color: joint } as const;
const under = { stuff: 'skin', k: 0.012, color: belly } as const;

const wing: Lump = { a: [-0.46, 0.1, 0.785], size: [0.47, 0.18, 0.165], turn: [-0.3, -0.2, 0.05], ...plate, k: 0.008 };
// The shield over the back is a dome, hollowed from the front to hold the chest.
const mantle: Lump = { a: [-0.01, 0, 1.25], size: [0.185, 0.29, 0.225], turn: [0, 0.3, 0], ...plate };
const hollow: Lump = { a: [0.17, 0, 1.13], size: [0.2, 0.265, 0.265], turn: [0, 0.3, 0], color: deep, stuff: 'skin', cut: true, k: 0.004 };

// Hip, knee, ankle and toe of each leg, and its thickness.
const legs: [Vec3, Vec3, Vec3, Vec3, number][] = [
  [[0.0, 0.13, 0.7], [0.15, 0.37, 0.84], [0.27, 0.47, 0.07], [0.42, 0.52, 0.01], 0.055],
  [[0.0, -0.13, 0.7], [0.26, -0.3, 0.83], [0.24, -0.29, 0.16], [0.285, -0.27, 0.01], 0.055],
  [[-0.24, 0.17, 0.62], [-0.42, 0.44, 0.87], [-0.7, 0.55, 0.075], [-0.57, 0.64, 0.01], 0.068],
  [[-0.24, -0.17, 0.62], [-0.32, -0.46, 0.87], [-0.56, -0.58, 0.075], [-0.42, -0.66, 0.01], 0.068],
];
// Shins bow outward and widen to the foot, as a beetle's do.
const bow = (knee: Vec3, ankle: Vec3, t: number): Vec3 =>
  add(between(knee, ankle, t), [0, Math.sign(knee[1]) * 0.09, 0.02], Math.sin(Math.PI * Math.min(1, t * 1.1) ** 0.8) * 0.36);
const leg = ([hip, knee, ankle, , thick]: (typeof legs)[number]): Lump[] => [
  { a: hip, ra: thick * 1.15, ...soft },
  ...limb(
    [
      [...between(hip, knee, 0.12), thick * 0.72],
      [...add(between(hip, knee, 0.5), [0, 0, 0.018]), thick * 1.15],
      [...between(hip, knee, 0.93), thick * 0.7],
    ],
    { ...plate, k: 0.016 },
  ),
  { a: knee, ra: thick * 0.62, ...soft, k: 0.008 },
  ...limb(
    [
      [...bow(knee, ankle, 0.04), thick * 0.46],
      [...bow(knee, ankle, 0.25), thick * 0.52],
      [...bow(knee, ankle, 0.6), thick * 0.44],
      [...bow(knee, ankle, 0.97), thick * 0.52],
    ],
    { ...plate, color: deep },
  ),
];

const chest: Lump[] = [
  { a: [0.0, 0, 0.8], b: [0.03, 0, 1.2], ra: 0.15, rb: 0.13, ...soft, k: 0.03 },
  ...[0, 1, 2, 3, 4, 5].map((i): Lump => ({
    a: [0.066 + [0, 0.012, 0.024, 0.034, 0.036, 0.026][i], 0, 0.82 + 0.081 * i],
    size: [0.092, [0.125, 0.138, 0.152, 0.168, 0.178, 0.165][i], 0.078],
    turn: [0, -0.5, 0],
    ...under,
    k: 0.008,
  })),
  { a: [0.05, 0, 0.74], size: [0.09, 0.105, 0.075], turn: [0, -0.2, 0], ...under, k: 0.008 },
  // The keel they fold along.
  { a: [0.14, 0, 0.95], b: [0.168, 0, 1.2], ra: 0.012, rb: 0.018, ...under, k: 0.03 },
];

const lumps: Lump[] = [
  mantle,
  hollow,
  // A furrow down the middle of the shield, and its skirt at the sides.
  ...limb([[-0.02, 0, 1.485, 0.005], [-0.15, 0, 1.41, 0.009], [-0.203, 0, 1.28, 0.009], [-0.19, 0, 1.15, 0.005]], { color: deep, stuff: 'shell', cut: true, k: 0.02 }),
  ...pair({ a: [-0.03, 0.215, 1.2], size: [0.13, 0.07, 0.15], turn: [0.1, 0.35, -0.35], ...plate, color: sheen, k: 0.03 }),
  // The hind body: soft rings below, two polished wing covers above.
  { a: [-0.42, 0, 0.69], size: [0.43, 0.235, 0.195], turn: [0, -0.2, 0], ...under },
  ...[0, 1, 2, 3, 4, 5].map((i): Lump => {
    const w = Math.sin(0.75 + (i / 5) * 1.7);
    return { a: [-0.2 - 0.1 * i, 0, 0.68 - 0.018 * i], size: [0.07, 0.232 * w, 0.196 * w], turn: [0, -0.2, 0], ...under };
  }),
  ...pair(wing),
  // Light on the crown of each cover.
  ...pair({ a: [-0.43, 0.12, 0.805], size: [0.36, 0.09, 0.149], turn: [-0.3, -0.2, 0.05], ...plate, color: sheen, k: 0.03 }),
  { a: [-0.07, 0, 0.78], size: [0.18, 0.18, 0.18], ...soft, k: 0.05 },
  ...chest,
  // A neck of soft rings in a standing collar.
  ...[0, 1, 2].map((i): Lump => ({ a: [0.095 + 0.03 * i, 0, 1.385 + 0.045 * i], size: [0.088 - 0.006 * i, 0.09 - 0.006 * i, 0.034], turn: [0, 0.5, 0], ...soft, k: 0.01 })),
  { a: [0.02, 0, 1.44], size: [0.03, 0.14, 0.095], turn: [0, -0.35, 0], ...plate, color: sheen },
  ...pair({ a: [0.075, 0.115, 1.4], size: [0.065, 0.028, 0.06], turn: [0.3, -0.1, -0.5], ...plate, color: sheen }),
  // Arms, coming out from under the shield.
  ...pair({ a: [0.1, 0.185, 1.26], ra: 0.058, ...soft, k: 0.01 }),
  ...pair({ a: [0.105, 0.222, 1.25], size: [0.056, 0.042, 0.066], turn: [0.5, 0, 0], ...plate, color: sheen, k: 0.008 }),
  ...limb([[0.105, 0.225, 1.23, 0.034], [0.08, 0.285, 1.13, 0.046], [0.07, 0.34, 1.05, 0.029]], plate),
  ...limb([[0.105, -0.225, 1.23, 0.034], [0.08, -0.31, 1.14, 0.046], [0.09, -0.375, 1.075, 0.029]], plate),
  { a: [0.075, 0.35, 1.03], ra: 0.034, ...soft, k: 0.008 },
  { a: [0.1, -0.39, 1.055], ra: 0.034, ...soft, k: 0.008 },
  ...limb([[0.1, 0.345, 1.03, 0.03], [0.17, 0.32, 1.04, 0.047], [0.3, 0.27, 1.065, 0.023]], { ...plate, color: deep }),
  ...limb([[0.12, -0.39, 1.075, 0.03], [0.18, -0.38, 1.13, 0.047], [0.32, -0.335, 1.26, 0.023]], { ...plate, color: deep }),
  ...legs.flatMap(leg),
];

const eye: Vec3 = [0.055, 0.084, 0.01],
  gaze: Vec3 = [0.95, 0.24, 0.02];
const face: Lump[] = [
  { a: [-0.03, 0, 0], size: [0.115, 0.125, 0.095], ...plate },
  // The crown: two plates that meet in a furrow and overhang the neck.
  ...pair({ a: [-0.06, 0.052, 0.04], size: [0.115, 0.085, 0.056], turn: [-0.2, -0.12, -0.1], ...plate, color: deep, k: 0.012 }),
  { a: [0.05, 0, 0.055], size: [0.06, 0.05, 0.042], turn: [0, 0.5, 0], ...plate, k: 0.02 },
  ...pair({ a: [0.01, 0.092, -0.05], size: [0.085, 0.034, 0.036], turn: [0, -0.2, -0.3], ...plate, k: 0.02 }),
  { a: [0.083, 0, 0.0], size: [0.04, 0.04, 0.07], turn: [0, -0.35, 0], ...plate, color: sheen, k: 0.018 },
    // Eyes in their sockets. The lower lids push up, as in a smile.
  ...pair({ a: [0.09, 0.105, 0.01], ra: 0.033, color: horn, stuff: 'skin', cut: true, k: 0.02 }),
  ...pair({ a: [0.065, 0.092, -0.033], size: [0.048, 0.043, 0.017], turn: [0.25, 0.15, 0.6], ...plate, k: 0.012 }),
  // Brows and upper lids. The left one goes up, the right one comes down.
  { a: [0.058, 0.074, 0.062], size: [0.06, 0.058, 0.016], turn: [0.1, 0.12, 0.6], ...plate, color: sheen, k: 0.014 },
  { a: [0.062, -0.076, 0.044], size: [0.058, 0.056, 0.018], turn: [0.16, 0.22, -0.6], ...plate, color: sheen, k: 0.014 },
  ...pair({ a: eye, ra: 0.045, color: 0x07140f, stuff: 'eye', k: 0.001 }),
  // The mouth, drawn up at the corners, and the lips above and below it.
  { a: [0.105, 0, -0.066], size: [0.05, 0.06, 0.017], color: 0x35101c, cut: true, k: 0.008 },
  ...limb([[0.11, 0.035, -0.066, 0.015], [0.085, 0.085, -0.053, 0.011], [0.05, 0.122, -0.024, 0.005]], { color: 0x35101c, cut: true, k: 0.006 }).flatMap(pair),
  { a: [0.096, 0, -0.037], size: [0.046, 0.054, 0.019], turn: [0, 0.35, 0], ...plate, k: 0.008 },
  { a: [0.06, 0, -0.096], size: [0.055, 0.05, 0.02], turn: [0, -0.2, 0], ...under },
  // Sockets of the antennas.
  ...pair({ a: [0.075, 0.03, 0.088], ra: 0.018, ...plate, color: deep, k: 0.01 }),
];
const hands: Lump[] = [
  { a: [0.33, 0.255, 1.075], size: [0.045, 0.02, 0.036], turn: [0.3, -0.3, -0.35], ...soft, k: 0.01 },
  { a: [0.355, -0.32, 1.3], size: [0.022, 0.036, 0.045], turn: [0, 0.35, 0.3], ...soft, k: 0.01 },
];

// A round eye drawn on its ball: the pupil, a rayed iris, a dark rim.
function iris(b: HullBuilder, at: Vec3, r: number, look: Vec3, inner: number, outer: number) {
  const d = new Vector3(...look).normalize(),
    u = new Vector3(0, 0, 1).cross(d).normalize(),
    v = d.clone().cross(u);
  const n = 40,
    rings = [0, inner * 0.6, inner, inner * 1.05, (inner + outer) / 2, outer, outer * 1.12];
  b.shell(
    rings.map((q, j) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const a = (i * 2 * Math.PI) / n,
          tall = j && j < 4 ? 0.72 : 1,
          x = q * Math.cos(a),
          y = q * Math.sin(a) * tall,
          z = Math.sqrt(1 - x * x - y * y);
        return [0, 1, 2].map((k) => at[k] + r * (d.getComponent(k) * z + u.getComponent(k) * x + v.getComponent(k) * y)) as Vec3;
      }),
    ),
    (j, i) => (j < 2 ? 0x020504 : j === 2 ? 0xa8e88a : j === 3 ? (i % 2 ? 0x9be86a : 0x6fd670) : j === 4 ? (i % 2 ? 0x2fae74 : 0x238a62) : 0x04100c),
    { glow: (j) => (j < 2 || j === 5 ? 0 : 0.18) },
  );
}
// A disc with its middle at a point, facing along n.
function token(b: HullBuilder, at: Vec3, n: Vec3, r: number, rim: number, heart: number) {
  const part = new HullBuilder();
  part.lathe(0, 0, 0, [[0.001, r * 0.16], [r * 0.55, r * 0.16]], heart, 0.25, 'z', 24);
  part.lathe(0, 0, 0, [[r * 0.55, r * 0.16], [r * 0.6, r * 0.22], [r * 0.92, r * 0.22], [r, r * 0.14], [r, -r * 0.14], [r * 0.92, -r * 0.2], [0.001, -r * 0.2]], rim, 0, 'z', 24);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    strand(part, [0.8, 1.02].map((q): Vec3 => [r * q * Math.cos(a), r * q * Math.sin(a), 0]), r * 0.13, bone, { n: 6, flat: 1.8, up: [0, 0, 1] });
  }
  const z = new Vector3(...n).normalize(),
    x = new Vector3(0, 0, 1).cross(z).normalize();
  b.graft(part, new Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(...at));
}
// The odds on the slate, in the seven strokes of an old clock.
const strokes: Record<string, string> = { 0: 'abcdef', 1: 'bc', 4: 'fgbc', 6: 'afgedc', 7: 'abc', '-': 'g' };
const stroke: Record<string, number[]> = { a: [0, 2, 1, 2], b: [1, 2, 1, 1], c: [1, 1, 1, 0], d: [0, 0, 1, 0], e: [0, 1, 0, 0], f: [0, 2, 0, 1], g: [0, 1, 1, 1] };
function odds(b: HullBuilder, text: string, y: number, z: number, h: number) {
  [...text].forEach((c, i) => {
    for (const s of strokes[c]) {
      const [p, q, r, t] = stroke[s].map((v) => v * h);
      strand(b, [[0.0085, y + i * h * 1.7 + p, z + q], [0.0085, y + i * h * 1.7 + r, z + t]], h * 0.13, green, { n: 4, glow: 1.1 });
    }
  });
}
function slate(b: HullBuilder, at: Vec3, turn: Vec3) {
  const part = new HullBuilder();
  part.box(0, 0, 0, 0.012, 0.2, 0.26, horn);
  for (const s of [-1, 1]) {
    strand(part, [[0, 0.1 * s, -0.13], [0, 0.1 * s, 0.13]], 0.009, sheen, { n: 8 });
    strand(part, [[0, -0.1, 0.13 * s], [0, 0.1, 0.13 * s]], 0.009, sheen, { n: 8 });
  }
  odds(part, '7-4', -0.058, 0.055, 0.026);
  odds(part, '60-1', -0.072, 0.012, 0.012);
  for (let i = 0; i < 4; i++) {
    const z = -0.02 - 0.026 * i,
      w = [0.13, 0.09, 0.115, 0.06][i];
    part.box(0.007, -0.075 + w / 2, z, 0.003, w, 0.006, i === 2 ? 0xffc65a : 0x2f8f68, i === 2 ? 0.9 : 0.5);
  }
  const { x, y, z } = frame(at, turn);
  b.graft(part, new Matrix4().makeBasis(new Vector3(...x), new Vector3(...y), new Vector3(...z)).setPosition(...at));
}
// A jointed finger, feeler or toe that ends in a claw.
const digit = (b: HullBuilder, path: Vec3[], r: number, claw = horn, skin = deep) => {
  path.slice(1).forEach((p, i) => {
    const last = i === path.length - 2;
    strand(b, [path[i], between(path[i], p, 0.2), between(path[i], p, 0.75), p], last ? [r, r * 0.9, r * 0.6, r * 0.12] : [r * 0.8, r, r * 0.85, r], last ? claw : skin, { n: 10 });
  });
};
function antenna(b: HullBuilder, points: Vec3[]) {
  const path = curve(points, 14),
    n = path.length;
  strand(b, path, path.map((_, i) => (0.0115 - 0.008 * (i / n)) * (i % 3 ? 1 : 1.32)), sheen, { n: 8 });
  // Green bands, closer together towards the tip.
  for (const t of [0.12, 0.3, 0.46, 0.6, 0.72, 0.82, 0.9]) {
    const i = Math.round(t * (n - 2));
    strand(b, [path[i], path[i + 1]], 0.0145 - 0.0085 * t, green, { n: 8, glow: 0.25 });
  }
  strand(b, path.slice(-4), [0.004, 0.008, 0.007, 0.002], green, { n: 8, glow: 0.4 });
}

// Everything too thin or too hard for clay.
function dress(b: HullBuilder) {
  // Eyes, looking at whoever is about to lose.
  for (const s of [1, -1]) iris(b, set([eye[0], eye[1] * s, eye[2]]), 0.0466, add(set([gaze[0], gaze[1] * s, gaze[2]]), head.at, -1), 0.27, 0.62);
  // Mandibles that curve up into a grin, and two pairs of feelers.
  for (const s of [1, -1]) {
    const at = (x: number, y: number, z: number) => set([x, y * s, z]);
    strand(b, curve([at(0.0, 0.08, -0.05), at(0.06, 0.1, -0.066), at(0.122, 0.082, -0.074), at(0.165, 0.05, -0.064), at(0.178, 0.012, -0.045)], 6), [0.016, 0.021, 0.019, 0.013, 0.008, 0.002], horn, { n: 10, flat: 0.75 });
    for (const [x, y, z] of [[0.15, 0.062, -0.062], [0.163, 0.045, -0.057], [0.134, 0.074, -0.066]])
      strand(b, [at(x, y, z), at(x - 0.012, y - 0.016, z + 0.012)], [0.006, 0.001], bone, { n: 6 });
    digit(b, [at(0.08, 0.045, -0.09), at(0.125, 0.06, -0.105), at(0.15, 0.052, -0.135), at(0.148, 0.036, -0.16)], 0.0095, horn, belly);
    digit(b, [at(0.085, 0.022, -0.1), at(0.12, 0.026, -0.12), at(0.132, 0.02, -0.148), at(0.122, 0.012, -0.168)], 0.008, horn, belly);
  }
  // One antenna up, as others lift an eyebrow. The other points at the bet.
  antenna(b, [set([0.078, -0.032, 0.098]), [0.3, -0.07, 1.8], [0.2, -0.16, 1.98], [0.05, -0.22, 2.08], [-0.02, -0.29, 2.18], [0.05, -0.35, 2.24], [0.13, -0.33, 2.19], [0.11, -0.3, 2.14]]);
  antenna(b, [set([0.078, 0.032, 0.098]), [0.3, 0.13, 1.8], [0.36, 0.28, 1.86], [0.45, 0.4, 1.77], [0.51, 0.4, 1.58], [0.5, 0.33, 1.42], [0.445, 0.26, 1.32]]);

  // Trim: the rims of the wing covers and the shield, and fine ribs.
  for (const s of [1, -1]) {
    const egg = s > 0 ? wing : pair(wing)[1];
    const line = (phi: number, from: number, to: number, lift: number) =>
      Array.from({ length: 29 }, (_, i) => {
        const t = from + ((to - from) * i) / 28;
        return on(egg, [Math.cos(t), Math.sin(t) * Math.sin(phi) * s, Math.sin(t) * Math.cos(phi)], lift);
      });
    strand(b, line(1.95, 0.3, 3, 0.001), 0.0062, green, { n: 6, glow: 0.12 });
    strand(b, line(-0.62, 0.5, 2.85, 0.002), 0.004, green, { n: 6, glow: 0.12 });
    for (const phi of [-0.25, 0.1, 0.45, 0.8, 1.15, 1.5]) strand(b, line(phi, 0.55, 2.75, 0.0005), 0.0028, 0x2a6a86, { n: 5 });
  }
  // Round the shield, where the hollow meets the dome, and once more behind it.
  const rim = (back: number, lift: number) =>
    Array.from({ length: 49 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 48;
      const dir = (t: number): Vec3 => [Math.cos(t), Math.sin(t) * Math.sin(a), Math.sin(t) * Math.cos(a)];
      let [near, far] = [0, Math.PI];
      for (let n = 0; n < 14; n++) {
        const t = (near + far) / 2;
        if (depth(hollow, on(mantle, dir(t))) < 0) near = t;
        else far = t;
      }
      return on(mantle, dir(near + back), lift);
    });
  strand(b, rim(0, 0.001), 0.0065, green, { n: 6, glow: 0.12 });
  strand(b, rim(0.95, 0.002), 0.0035, green, { n: 6, glow: 0.12 });

  // The bandolier holds tokens, not rounds.
  const band = Array.from({ length: 19 }, (_, i) => {
    const t = i / 18,
      y = 0.135 - 0.27 * t,
      z = 1.33 - 0.4 * t;
    return add(land(chest, [0.4, y, z], [0, y * 0.5, z]), [0.013, 0, 0]);
  });
  strand(b, band, 0.026, strap, { n: 10, flat: 0.22, up: [1, 0, 0] });
  for (let i = 2; i < 17; i += 2) {
    const along = add(band[i + 1], band[i - 1], -1);
    token(b, add(band[i], [0.007, 0, 0]), [1, along[0] * -0.4, along[0] * 3], 0.02, [0x1f7f5a, 0x7a2f3a, 0x2a5a8c][(i / 2) % 3], [green, 0xffc65a, bone][(i / 2) % 3]);
  }

  // Shins with spurs, and feet with two claws each.
  for (const [, knee, ankle, toe, thick] of legs) {
    const out = Math.sign(knee[1]);
    for (let i = 0; i < 7; i++) {
      const t = 0.3 + i * 0.09,
        root = bow(knee, ankle, t);
      const back: Vec3 = [i % 2 ? -0.034 : 0.026, out * 0.03, -0.042];
      strand(b, [root, add(root, back)], [thick * 0.3, 0.001], horn, { n: 6 });
    }
    digit(b, [ankle, between(ankle, toe, 0.3), between(ankle, toe, 0.62), between(ankle, toe, 0.9)].map((p, i): Vec3 => [p[0], p[1], Math.max(p[2], 0.016) + (i === 1 ? 0.006 : 0)]), thick * 0.32, deep);
    for (const s of [-1, 1]) {
      const root = between(ankle, toe, 0.88);
      root[2] = Math.max(root[2], 0.015);
      strand(b, curve([root, add(toe, [0, 0.018 * s, 0.012]), add(toe, [0.028, 0.03 * s, -0.007])], 4), [thick * 0.2, 0.007, 0.001], horn, { n: 6 });
    }
    strand(b, [bow(knee, ankle, 0.06), bow(knee, ankle, 0.074)], thick * 0.6, green, { n: 14, glow: 0.12 });
  }

  // What the hands hold.
  slate(b, [0.4, 0.2, 1.18], [0.08, -0.25, 0.18]);
  for (const [y, z] of [[0.13, 1.075], [0.17, 1.06]])
    digit(b, [[0.35, y + 0.085, z + 0.005], [0.385, y + 0.05, z - 0.02], [0.425, y + 0.03, z], [0.432, y + 0.025, z + 0.035]], 0.0125);
  digit(b, [[0.35, 0.28, 1.09], [0.375, 0.315, 1.13], [0.4, 0.312, 1.17], [0.415, 0.29, 1.19]], 0.0125);
  token(b, [0.42, -0.285, 1.405], [0.92, 0.3, 0.2], 0.036, 0x1f7f5a, green);
  digit(b, [[0.355, -0.34, 1.33], [0.362, -0.35, 1.385], [0.39, -0.33, 1.425], [0.415, -0.312, 1.43]], 0.0125);
  digit(b, [[0.36, -0.31, 1.335], [0.37, -0.29, 1.4], [0.395, -0.27, 1.445], [0.416, -0.268, 1.435]], 0.0125);
  digit(b, [[0.365, -0.305, 1.29], [0.41, -0.3, 1.31], [0.436, -0.295, 1.35], [0.434, -0.29, 1.385]], 0.0125);
}

// Modelled 1.7 m tall and set to the height on its page.
const grow = 1.75 / 1.7,
  ground = frame([0, 0, 0]);
export const figure: Figure = {
  height: 1.75,
  cell: 0.0128,
  lumps: pose(ground, lumps, grow),
  head: { cell: 0.0055, lumps: pose(ground, [...pose(head, face), { a: [0.13, 0, 1.45], b: [0.17, 0, 1.55], ra: 0.076, rb: 0.07, ...soft }, ...hands], grow) },
  face: { at: [0.257, 0.01, 1.626], distance: 1 },
  extras(b) {
    const part = new HullBuilder();
    dress(part);
    b.graft(part, new Matrix4().makeScale(grow, grow, grow));
  },
};
