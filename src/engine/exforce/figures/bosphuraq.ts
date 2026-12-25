import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, strand, type HullBuilder } from '../parts';
import { limb, pair, sculpt, type Lump } from '../sculpt';
import { add, arm, between, bend, blend, claw, coat, cross, dice, dot, facing, frame, gaze, hand, inside, muscle, plate, pose, rod, spotOn, sub, unit, way, whole, type HandShape } from './human';
import { depth, land } from './jeraptha';

// An officer of an old imperial fleet, with one fist on its hip and one eye on
// you. A bird looks at a thing with the side of its head.
//
// Known: bird-like, and nothing else. Ours: all that is drawn here. The bronze
// plumage, the hooked beak, the crest, arms that kept their flight feathers
// and grew hands, the legs of a runner, the harness.
const bronze = 0x7b4e24,
  umber = 0x3e2614,
  tan = 0xb98d58,
  cream = 0xd9bd8c,
  ochre = 0xa87a34,
  slate = 0x26272d,
  strap = 0x2a221d,
  brass = 0x9a7a45,
  amber = 0xffb04a;

const down = { stuff: 'fur', color: bronze, k: 0.03 } as const;
const scaly = { stuff: 'scales', color: ochre, k: 0.01 } as const;

// Heel, ball of the foot and the way the toes point, for the leg it stands on
// and the one it has put forward.
const steps: { hip: Vec3; knee: Vec3; heel: Vec3; ball: Vec3; turn: number }[] = [
  { hip: [-0.02, 0.085, 0.99], knee: [0.09, 0.13, 0.73], heel: [-0.105, 0.115, 0.4], ball: [0.0, 0.12, 0.03], turn: 0.18 },
  { hip: [-0.01, -0.085, 0.97], knee: [0.15, -0.14, 0.735], heel: [0.0, -0.16, 0.385], ball: [0.125, -0.175, 0.03], turn: -0.3 },
];
const shoulders: Vec3[] = [[0.0, 0.175, 1.4], [0.0, -0.175, 1.41]],
  wrists: Vec3[] = [[0.1, 0.36, 0.98], [0.055, -0.205, 1.045]];
const elbows = [bend(shoulders[0], wrists[0], 0.29, 0.26, [-1, 0.6, 0]), bend(shoulders[1], wrists[1], 0.29, 0.26, [-0.55, -1, 0.1])];

const trunk: Lump[] = [
  { a: [-0.05, 0, 1.0], size: [0.13, 0.125, 0.12], ...down },
  { a: [-0.01, 0, 1.13], size: [0.115, 0.115, 0.13], ...down, k: 0.05 },
  // The deep keel of a flier's chest, carried high.
  { a: [0.02, 0, 1.31], size: [0.145, 0.155, 0.17], turn: [0, -0.2, 0], ...down, k: 0.05 },
  { a: [0.085, 0, 1.3], size: [0.085, 0.085, 0.13], turn: [0, -0.15, 0], ...down, color: tan, k: 0.05 },
  ...pair({ a: [-0.03, 0.07, 1.41], b: [0.0, 0.165, 1.405], ra: 0.075, rb: 0.06, ...down }),
  ...pair({ a: [-0.1, 0.075, 1.32], size: [0.05, 0.06, 0.11], ...down }),
];
// The parts that wear feathers.
const plumed: Lump[] = [
  ...trunk,
  { a: [-0.15, 0, 0.97], b: [-0.23, 0, 0.88], ra: 0.075, rb: 0.03, ...down, k: 0.05 },
  // The neck, in a gentle S.
  ...limb([[-0.03, 0, 1.45, 0.1], [0.0, 0, 1.54, 0.074], [0.045, 0, 1.63, 0.062]], { ...down, k: 0.04 }),
  ...steps.flatMap(({ hip, knee, heel }, i) => {
    const s = i ? -1 : 1;
    return [
      muscle(add(hip, [0, 0.015 * s, 0.06]), add(knee, [0.01, 0, -0.03]), 0.09, 0.105, [1, 0, 0], down),
      ...limb([[...knee, 0.068], [...between(knee, heel, 0.35), 0.062], [...between(knee, heel, 0.72), 0.036], [...between(knee, heel, 0.94), 0.024]], { ...down, k: 0.025 }),
    ];
  }),
  ...[0, 1].flatMap((i) => arm(shoulders[i], elbows[i], wrists[i], [0, i ? -1 : 1, 0.2], 1.0, { ...down, k: 0.02 })),
];
const lumps: Lump[] = [
  ...plumed,
  ...steps.flatMap(({ heel, ball, turn }): Lump[] => {
    const toe = (a: number, x: number, z: number): Vec3 => [ball[0] + x * Math.cos(turn + a), ball[1] + x * Math.sin(turn + a), z];
    return [
      { a: heel, ra: 0.029, ...scaly },
      { a: heel, b: ball, ra: 0.0235, rb: 0.025, ...scaly },
      { a: add(ball, [0, 0, 0.004]), size: [0.036, 0.034, 0.026], ...scaly },
      ...[-0.42, 0, 0.42].flatMap((a) => limb([[...toe(a, 0.01, 0.034), 0.019], [...toe(a, 0.062, 0.03), 0.0165], [...toe(a, 0.09, 0.019), 0.0175], [...toe(a, a ? 0.128 : 0.148, 0.0165), 0.0135]], scaly)),
      ...limb([[...toe(Math.PI, 0.015, 0.032), 0.017], [...toe(Math.PI, 0.07, 0.017), 0.0135]], scaly),
    ];
  }),
];

// The head, seen from between the ears at [0, 0, 0]. It is turned to one side,
// and tipped back by its own importance.
const head = frame([0.075, 0, 1.7], [0.0, -0.07, -0.42]);
const eye: Vec3 = [0.036, 0.0465, 0.014];
const skull: Lump[] = [
  { a: [-0.012, 0, 0.016], size: [0.084, 0.067, 0.064], ...down },
  { a: [-0.05, 0, -0.012], size: [0.055, 0.058, 0.06], ...down },
  { a: [0.042, 0, 0.004], size: [0.056, 0.046, 0.044], ...down, k: 0.02 },
  ...pair({ a: [0.012, 0.038, -0.03], size: [0.055, 0.028, 0.033], ...down, color: tan, k: 0.02 }),
  { a: [0.02, 0, -0.045], size: [0.055, 0.04, 0.03], ...down, color: cream, k: 0.02 },
];
const throat: Lump = { a: [-0.03, 0, -0.03], b: [-0.05, 0, -0.13], ra: 0.055, rb: 0.066, ...down };
const face: Lump[] = [
  ...skull,
  throat,
  // Bare skin round the eye and at the root of the beak.
  ...pair({ a: [0.052, 0.054, 0.013], size: [0.028, 0.013, 0.019], turn: [0, 0, -0.5], color: umber, stuff: 'skin', cut: true, k: 0.008 }),
  ...pair({ a: eye, ra: 0.0172, color: 0x1c0f06, stuff: 'eye', k: 0.001 }),
  ...pair({ a: [0.0375, 0.0485, 0.0245], size: [0.0205, 0.0185, 0.0058], turn: [0.15, 0.12, -0.45], color: umber, stuff: 'skin', k: 0.003 }),
  ...pair({ a: [0.037, 0.0475, -0.0015], size: [0.0195, 0.018, 0.0052], turn: [0, -0.05, -0.45], color: umber, stuff: 'skin', k: 0.003 }),
  // The shelf of bone over the eye, which makes every eagle look offended.
  ...limb([[0.077, 0.022, 0.024, 0.0065], [0.055, 0.05, 0.0345, 0.0088], [0.015, 0.0655, 0.034, 0.0072], [-0.015, 0.066, 0.024, 0.003]], { ...down, color: umber, k: 0.007 }).flatMap(pair),
  { a: [0.082, 0, 0.006], size: [0.022, 0.0235, 0.0245], color: 0xc48a2c, stuff: 'skin', k: 0.006 },
  // The beak: a ridge, deep sides and a hook.
  { a: [0.103, 0, 0.0], size: [0.043, 0.0165, 0.0235], turn: [0, 0.18, 0], color: slate, stuff: 'horn', k: 0.004 },
  ...limb([[0.082, 0, 0.02, 0.0085], [0.115, 0, 0.0145, 0.0095], [0.14, 0, -0.003, 0.0085], [0.1485, 0, -0.026, 0.0052], [0.1455, 0, -0.043, 0.0016]], { color: slate, stuff: 'horn', k: 0.006 }),
  { a: [0.07, 0, -0.026], b: [0.119, 0, -0.0275], ra: 0.0145, rb: 0.0065, color: slate, stuff: 'horn', k: 0.003 },
  ...limb([[0.135, 0.0085, -0.0205, 0.0018], [0.11, 0.0165, -0.017, 0.0024], [0.084, 0.024, -0.0185, 0.002]], { color: 0x140c08, stuff: 'skin', cut: true, k: 0.002 }).flatMap(pair),
  ...pair({ a: [0.0905, 0.0205, 0.0125], size: [0.0058, 0.0042, 0.0032], turn: [0, 0.4, 0], color: 0x140c08, stuff: 'skin', cut: true, k: 0.0015 }),
];

const shape = { long: 0.075, wide: 0.034, finger: 0.092, thick: 0.0112 };
const palms: HandShape[] = [
  { ...shape, wrist: wrists[0], along: [0.32, 0.05, -1], palm: [-0.25, -1, 0], left: true, spread: 0.25, curl: [[0.1, 0.3, 0.25], [0.2, 0.4, 0.3], [0.32, 0.5, 0.35]], thumb: [[0.55, 0.85, 0.35], [0.8, 0.35, 0.45]] },
  // The fist on the hip, thumb behind.
  { ...shape, wrist: wrists[1], along: [0.75, 0.62, -0.25], palm: [0.55, -0.75, -0.35], left: false, curl: [[1.2, 1.4, 0.8], [1.25, 1.45, 0.8], [1.3, 1.45, 0.8]], thumb: [[0.6, 0.55, 0.7], [0.5, -0.4, 0.8]] },
];
const hands = palms.map((p) => hand(p, { ...scaly, k: 0.008 }));

// One large feather: a vane on each side of a pale shaft, barred across.
function quill(b: HullBuilder, root: Vec3, along: Vec3, face: Vec3, long: number, wide: number, bow: number, base: number, bar: number, tip: number) {
  const a = unit(along),
    f = unit(add(face, a, -dot(face, a))),
    s = cross(a, f),
    n = 10;
  b.shell(
    Array.from({ length: n + 1 }, (_, j) => {
      const t = j / n,
        w = wide * Math.min(1, 0.32 + t * 1.6) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.29) ** 2)),
        mid = add(add(root, a, long * t), f, bow * long * t * t);
      return [-1, -0.09, 0.09, 1].map((u) => add(add(mid, s, u * w), f, (1 - Math.abs(u)) * wide * 0.16 + (Math.abs(u) < 0.5 ? 0.0012 : 0)));
    }),
    (j, i) => (i === 1 ? blend(cream, base, 0.35) : j > n - 3 ? tip : j % 3 === 2 ? bar : base),
    { open: true },
  );
}

function dress(b: HullBuilder) {
  // Small feathers over the clay, each lying down the body.
  coat(b, sculpt({ lumps: plumed, cell: 0.027 }), 5, 0.012, (p, n, _, roll) => {
    if (p[2] > 1.62) return undefined;
    const front = n[0] > 0.25 && Math.abs(p[1]) < 0.17 && p[2] > 1.0,
      leg = p[2] < 0.95,
      limbs = Math.abs(p[1]) > 0.19 && p[2] > 0.95;
    const size = leg ? Math.max(0.55, (p[2] - 0.3) * 1.6) : limbs ? 0.8 : 1;
    const base = front ? blend(cream, tan, Math.min(1, Math.max(0, (1.45 - p[2]) * 1.4 + 0.5 * roll()))) : blend(bronze, umber, 0.15 + 0.5 * roll());
    return { along: front ? [-0.15, p[1] * 1.5, -1] : [-0.45, p[1] * 0.4, -1], long: (0.058 + 0.02 * roll()) * size, wide: 0.0175 * size, lift: 0.011 * size, paint: roll() < 0.2 ? blend(base, front ? bronze : umber, 0.5) : base, shape: [[0, 0.75, 0], [0.55, 1, 0.7], [1, 0.12, 1]] };
  });
  // Finer ones on the head and neck, all swept back.
  const bare = pose(head, [{ a: [0.095, 0, 0], ra: 0.058, color: 0 }, ...pair({ a: [0.05, 0.05, 0.013], ra: 0.026, color: 0 })]);
  const nape = [...pose(head, [...skull, throat]), ...limb([[-0.03, 0, 1.47, 0.092], [0.0, 0, 1.54, 0.074], [0.045, 0, 1.63, 0.062]], { ...down, k: 0.04 })];
  coat(b, sculpt({ lumps: nape, cell: 0.0125 }), 9, 0.006, (p, n, _, roll) => {
    if (p[2] < 1.49 || bare.some((l) => depth(l, p) < 0)) return undefined;
    const light = dot(n, head.x) > 0.2 || (p[2] < 1.66 && n[0] > 0.3);
    const back = p[2] > 1.64 ? add([0, 0, 0], way(head, [-1, 0, -0.35])) : ([-0.35, 0, -1] as Vec3);
    const long = p[2] > 1.64 ? 0.026 : 0.04;
    return { along: back, long: long * (0.8 + 0.5 * roll()), wide: long * 0.3, lift: long * 0.2, paint: light ? blend(cream, tan, roll()) : blend(bronze, umber, 0.6 * roll()) };
  });
  // The crest, half raised.
  for (let i = 0; i < 11; i++) {
    const u = (i - 5) / 5,
      far = 1 - 0.45 * u * u;
    quill(b, spotOn(head, [-0.045 - 0.02 * far, 0.036 * u, 0.066 - 0.018 * u * u]), way(head, [-1, 0.42 * u, 0.62 * far]), way(head, [0.5, 0, 1]), 0.155 * far + 0.02, 0.013, 0.16, i % 2 ? bronze : umber, umber, i % 2 ? amber : tan);
  }

  // Flight feathers along the arms, in two rows, the short over the long.
  const roll = dice(21);
  for (const i of [0, 1]) {
    const [s, e, w] = [shoulders[i], elbows[i], wrists[i]],
      side = i ? -1 : 1;
    // The vanes lie in the plane of the forearm and the way they fall.
    const fall: Vec3 = i ? [-0.75, -0.5, -1] : [-0.6, 0.3, -1],
      flat = unit(cross(sub(w, e), fall)),
      face = add([0, 0, 0], flat, Math.sign(flat[1] * side));
    for (let k = 0; k < 13; k++) {
      const t = k / 12,
        root = add(add(between(e, w, t * 1.06 - 0.02), face, 0.006), [-0.028, 0, -0.008]);
      const long = 0.27 + 0.16 * Math.sin(0.5 + t * 2.1);
      quill(b, root, add(fall, unit(sub(w, e)), -0.75 + 0.85 * t), face, long, 0.026, -0.12, blend(bronze, umber, 0.25), umber, 0x2a1a10);
    }
    for (let k = 0; k < 11; k++) {
      const t = k / 10;
      quill(b, add(add(between(e, w, t), face, 0.02), [-0.016, 0, 0.002]), add(fall, unit(sub(w, e)), -0.7 + 0.75 * t), face, 0.15 + 0.03 * roll(), 0.023, -0.1, bronze, umber, tan);
    }
    for (let k = 0; k < 9; k++) {
      const t = k / 8;
      quill(b, add(add(between(s, e, 0.25 + 0.75 * t), face, 0.024), [-0.03, 0, 0]), add(fall, unit(sub(e, s)), 0.5), face, 0.17 + 0.03 * roll(), 0.025, -0.1, bronze, umber, tan);
    }
  }
  // The tail, shut to a blade.
  for (let k = 0; k < 9; k++) {
    const u = (k - 4) / 4;
    quill(b, [-0.21 + 0.01 * u * u, 0.045 * u, 0.905 - 0.012 * Math.abs(u)], [-0.5, 0.3 * u, -1], [-1, 0.25 * u, 0.4], 0.46 - 0.07 * u * u, 0.034, -0.08, k % 2 ? bronze : blend(bronze, umber, 0.4), umber, k % 2 ? tan : 0x2a1a10);
  }

  // Eyes with a round pupil.
  for (const s of [1, -1]) gaze(b, spotOn(head, [eye[0], eye[1] * s, eye[2]]), 0.0172, way(head, [0.72, 0.72 * s, -0.02]), head.z, { iris: 0.92, pupil: [0.4, 0.4], paint: [0x3a1c06, 0xb8620f, 0xf09a22, 0xffc65a], glow: 0.12 });

  // Talons on hands and feet.
  hands.forEach(({ tips }) => tips.forEach((t) => claw(b, t.at, t.along, t.palm, 0.034, 0.0082, slate)));
  for (const { ball, turn } of steps)
    for (const [a, x] of [[-0.42, 0.128], [0, 0.148], [0.42, 0.128], [Math.PI, 0.07]]) {
      const d: Vec3 = [Math.cos(turn + a), Math.sin(turn + a), 0];
      claw(b, [ball[0] + x * d[0], ball[1] + x * d[1], 0.0175], add(d, [0, 0, 1], 0.12), [0, 0, -1], 0.044, 0.0115, slate, { bow: 0.42 });
    }

  // The harness: two straps that cross on the chest, and a belt.
  const lay = (to: Vec3, from: Vec3) => add(land(trunk, from, to), unit(sub(from, to)), 0.035);
  for (const s of [1, -1]) {
    // Up the back, over the shoulder and down to the far side of the belt.
    const line = [
      ...Array.from({ length: 9 }, (_, i) => lay([-0.02, s * (0.1 * i - 0.06 * (8 - i)) / 8, 1.11 + 0.036 * i], [-0.4, s * (0.1 * i - 0.06 * (8 - i)) / 8, 1.11 + 0.036 * i])),
      ...[-0.07, -0.035, 0, 0.035].map((x) => lay([x, 0.105 * s, 1.3], [x * 2.4, 0.115 * s, 1.75])),
      ...Array.from({ length: 13 }, (_, i) => {
        const y = s * (0.105 - 0.175 * (i / 12)),
          z = 1.425 - 0.027 * i;
        return lay([0, y, z], [0.4, y, z]);
      }),
    ];
    strand(b, curve(line, 3), 0.02, strap, { n: 8, flat: 0.24, up: [-1, 0, 0] });
    for (const i of [15, 21, 23]) rod(b, line[i], sub(line[i], [0, line[i][1], line[i][2]]), [[0, 0.008], [0.007, 0.0075], [0.009, 0.005]], brass, { n: 10 });
  }
  const belt = Array.from({ length: 41 }, (_, i): Vec3 => {
    const a = (i * Math.PI) / 20;
    return lay([-0.01, 0, 1.08], [-0.01 + 0.4 * Math.cos(a), 0.4 * Math.sin(a), 1.08]);
  });
  strand(b, belt, 0.03, strap, { n: 8, flat: 0.22, up: [1, 0, 0] });
  const clasp = (at: Vec3, out: Vec3, r: number) => {
    const f = facing(at, out);
    plate(b, f, whole([[0, -1.25 * r], [-0.8 * r, -0.7 * r], [-r, 0], [-0.8 * r, 0.7 * r], [0, 1.25 * r]]), { paint: brass, edge: 0xc9a869, thick: 0.012, bevel: 0.003, keel: 0.003 });
    rod(b, spotOn(f, [-0.001, 0, 0]), out, [[0, r * 0.56], [0.006, r * 0.5], [0.0095, r * 0.28], [0.0105, 0.001]], amber, { n: 18, glow: 0.5 });
  };
  clasp(add(lay([0, 0, 1.235], [0.4, 0, 1.235]), [0.005, 0, 0]), [1, 0, -0.1], 0.036);
  clasp(add(lay([0, 0.0, 1.08], [0.4, 0.0, 1.08]), [0.006, 0, 0]), [1, 0, 0], 0.024);
  // A pouch, and the tag of a ship it no longer has.
  for (const a of [0.75, 1.15, -0.95]) {
    const at = lay([-0.01, 0, 1.06], [-0.01 + 0.4 * Math.cos(a), 0.4 * Math.sin(a), 1.06]),
      f = inside(facing(at, [Math.cos(a), Math.sin(a), 0]), frame([0.012, 0, -0.012]));
    plate(b, f, whole([[0, -0.036], [-0.02, -0.036], [-0.024, -0.03], [-0.024, 0.026], [-0.02, 0.032], [0, 0.032]]), { paint: 0x40332a, edge: brass, thick: 0.03, bevel: 0.004, drop: [0.004, 0.002] });
    rod(b, spotOn(f, [0, 0, 0.012]), f.x, [[0, 0.0055], [0.004, 0.004]], amber, { n: 10, glow: 0.35 });
  }
  // Rings on the bare shanks, one for each command.
  steps.forEach(({ heel, ball }, i) => {
    const d = unit(sub(ball, heel));
    for (const t of i ? [0.3] : [0.3, 0.38, 0.46]) rod(b, between(heel, ball, t), d, [[0, 0.0245], [0.003, 0.0262], [0.013, 0.0262], [0.016, 0.0245]], brass, { n: 16 });
  });
}

export const figure: Figure = {
  height: 1.8,
  cell: 0.0104,
  lumps,
  head: { cell: 0.0044, lumps: [...pose(head, face), ...hands.flatMap((h) => h.lumps)] },
  face: { at: [0.1, -0.02, 1.7], distance: 0.85 },
  extras: dress,
};
