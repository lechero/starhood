import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { Figure } from '../figure';
import { curve, HullBuilder, strand } from '../parts';
import { limb, pair, type Lump } from '../sculpt';
import { add, between, cross, dice, dot, frame, pose, spotOn, sub, unit, way } from './human';
import { depth, on } from './jeraptha';

// The oldest people alive, standing quite still on six of eight limbs, with
// its fingertips together. Nobody has ever read anything in that face.
//
// Known: spider-like, many legs, a thin shell as hard as diamond set with fine
// sensor hairs that move by themselves, bones inside it as well, a head or two
// taller than a Maxolhx. Ours: the colors, six legs and two arms, the eight
// lit eyes, the upright chest, the hands, the silver and the stole of silk.
const violet = 0x3a2166,
  dusk = 0x1c1136,
  mauve = 0x8a84ac,
  silver = 0xc3c9d8,
  worn = 0x8f94aa,
  dark = 0x15101f,
  light = 0xb8f7c6;

// The head is modelled looking straight ahead round [0, 0, 0], then set on the
// neck, bent down to whoever stands before it.
const head = frame([0.2, 0, 2.2], [0.03, 0.2, 0.1]);
const set = (p: Vec3) => spotOn(head, p);

const plate = { stuff: 'shell', k: 0.014, color: violet } as const;
const joint = { stuff: 'metal', k: 0.01, color: worn } as const;
const soft = { stuff: 'skin', k: 0.02, color: dark } as const;

const abdomen: Lump = { a: [-0.56, 0, 1.22], size: [0.43, 0.235, 0.27], turn: [0, -0.42, 0], ...plate, k: 0.02 };
// Plates down the back, each over the next.
const back = [0, 1, 2, 3].map((i): Lump => ({
  a: [-0.03 + 0.032 * i, 0, 1.41 + 0.15 * i],
  size: [0.115, 0.125 + 0.018 * i, 0.14],
  turn: [0, 0.38, 0],
  ...plate,
  color: i % 2 ? violet : dusk,
  k: 0.007,
}));

// Hip, knee, shin, heel and toe of the six legs it stands on.
const legs: [Vec3, Vec3, Vec3, Vec3, Vec3][] = [
  [[0.07, 0.12, 1.36], [0.36, 0.46, 1.98], [0.56, 0.6, 1.02], [0.63, 0.62, 0.4], [0.7, 0.63, 0]],
  [[0.07, -0.12, 1.36], [0.4, -0.4, 1.93], [0.64, -0.5, 1.0], [0.7, -0.51, 0.4], [0.76, -0.51, 0]],
  [[0.0, 0.14, 1.32], [0.05, 0.6, 1.9], [0.08, 0.82, 0.98], [0.1, 0.86, 0.4], [0.13, 0.88, 0]],
  [[0.0, -0.14, 1.32], [0.0, -0.6, 1.93], [0.02, -0.8, 1.0], [0.0, -0.84, 0.4], [0.02, -0.87, 0]],
  [[-0.07, 0.12, 1.3], [-0.36, 0.52, 1.84], [-0.62, 0.7, 0.96], [-0.7, 0.74, 0.38], [-0.74, 0.76, 0]],
  [[-0.07, -0.12, 1.3], [-0.42, -0.48, 1.86], [-0.7, -0.64, 0.96], [-0.76, -0.68, 0.38], [-0.82, -0.7, 0]],
];
const leg = ([hip, knee, shin, heel, toe]: (typeof legs)[number]): Lump[] => [
  { a: hip, b: between(hip, knee, 0.1), ra: 0.055, rb: 0.047, ...plate, color: dusk, k: 0.03 },
  ...limb([[...between(hip, knee, 0.12), 0.042], [...between(hip, knee, 0.4), 0.052], [...between(hip, knee, 0.94), 0.03]], plate),
  { a: knee, ra: 0.031, ...joint },
  ...limb([[...between(knee, shin, 0.05), 0.029], [...between(knee, shin, 0.22), 0.036], [...between(knee, shin, 0.97), 0.021]], plate),
  { a: shin, ra: 0.025, ...joint },
  ...limb([[...between(shin, heel, 0.05), 0.02], [...between(shin, heel, 0.3), 0.023], [...between(shin, heel, 0.97), 0.015]], { ...plate, color: dusk }),
  { a: heel, ra: 0.018, ...joint },
  { a: between(heel, toe, 0.05), b: between(heel, toe, 0.93), ra: 0.015, rb: 0.009, ...plate, color: dusk },
];

const arm = (s: number): Lump[] => {
  const at = (x: number, y: number, z: number, r: number): [number, number, number, number] => [x, y * s, z, r];
  return [
    { a: [0.1, 0.15 * s, 1.86], ra: 0.05, ...plate, color: dusk },
    { a: [0.1, 0.175 * s, 1.88], size: [0.062, 0.045, 0.055], turn: [0.6 * s, 0, 0], ...plate, color: dusk, k: 0.012 },
    ...limb([at(0.1, 0.2, 1.84, 0.027), at(0.09, 0.27, 1.72, 0.034), at(0.07, 0.36, 1.55, 0.022)], plate),
    { a: [0.07, 0.37 * s, 1.53], ra: 0.026, ...joint },
    ...limb([at(0.09, 0.365, 1.53, 0.022), at(0.17, 0.3, 1.545, 0.032), at(0.36, 0.115, 1.6, 0.016)], { ...plate, color: dusk }),
  ];
};

const lumps: Lump[] = [
  abdomen,
  // The hump where it hangs from the waist, and the spinnerets at its end.
  { a: [-0.42, 0, 1.36], size: [0.2, 0.15, 0.13], turn: [0, -0.1, 0], ...plate, color: dusk, k: 0.06 },
  ...pair({ a: [-0.9, 0.03, 1.07], b: [-0.99, 0.045, 1.0], ra: 0.028, rb: 0.009, ...joint }),
  { a: [-0.24, 0, 1.37], b: [-0.02, 0, 1.36], ra: 0.045, rb: 0.07, ...plate, color: dusk, k: 0.03 },
  // The chest: narrow at the waist, wide at the shoulders.
  { a: [0.0, 0, 1.36], size: [0.15, 0.14, 0.12], ...plate, color: dusk, k: 0.03 },
  { a: [0.02, 0, 1.36], b: [0.085, 0, 1.84], ra: 0.1, rb: 0.12, ...plate, color: dusk, k: 0.03 },
  ...back,
  ...[0, 1, 2, 3].map((i): Lump => ({
    a: [0.085 + 0.016 * i, 0, 1.41 + 0.115 * i],
    size: [0.062, 0.068 + 0.014 * i, 0.088],
    turn: [0, -0.4, 0],
    ...plate,
    k: 0.01,
  })),
  { a: [0.1, 0, 1.885], size: [0.115, 0.165, 0.075], turn: [0, -0.05, 0], ...plate, k: 0.01 },
  { a: [0.12, 0, 1.95], size: [0.075, 0.085, 0.03], turn: [0, 0.3, 0], ...joint, color: mauve, k: 0.006 },
  { a: [0.11, 0, 1.93], b: [0.15, 0, 2.12], ra: 0.05, rb: 0.045, ...soft },
  ...arm(1),
  ...arm(-1),
  ...legs.flatMap(leg),
];

const face: Lump[] = [
  // A long skull that sweeps back, with a high bare brow.
  { a: [0, 0, 0.035], size: [0.12, 0.1, 0.15], turn: [0, -0.3, 0], ...plate },
  { a: [-0.11, 0, 0.07], size: [0.18, 0.088, 0.09], turn: [0, 0.32, 0], ...plate, color: dusk, k: 0.04 },
  // Three low ridges over the crown.
  ...limb([[0.085, 0, 0.12, 0.004], [0, 0, 0.172, 0.009], [-0.15, 0, 0.166, 0.009], [-0.27, 0, 0.1, 0.004]], { ...plate, color: mauve, k: 0.02 }),
  ...limb([[0.06, 0.05, 0.125, 0.003], [-0.02, 0.055, 0.15, 0.007], [-0.15, 0.05, 0.14, 0.007], [-0.25, 0.03, 0.085, 0.003]], { ...plate, color: violet, k: 0.02 }).flatMap(pair),
  // Hollow cheeks under sharp bones.
  ...pair({ a: [0.045, 0.08, -0.02], size: [0.08, 0.02, 0.017], turn: [0, 0.35, -0.42], ...plate, color: mauve, k: 0.025 }),
  ...pair({ a: [0.05, 0.095, -0.07], size: [0.07, 0.03, 0.04], turn: [0, 0.2, -0.35], color: dusk, stuff: 'shell', cut: true, k: 0.02 }),
  // One heavy brow hoods the great eyes.
  ...limb([[0.128, 0, 0.034, 0.012], [0.126, 0.04, 0.045, 0.014], [0.095, 0.078, 0.05, 0.011], [0.04, 0.1, 0.03, 0.005]], { ...plate, color: mauve, k: 0.01 }).flatMap(pair),
  ...pair({ a: [0.107, 0.043, 0.012], ra: 0.033, color: 0x0b1410, stuff: 'eye', k: 0.003 }),
  ...pair({ a: [0.062, 0.084, 0.072], ra: 0.019, color: 0x0b1410, stuff: 'eye', k: 0.003 }),
  ...pair({ a: [0.09, 0.032, 0.098], ra: 0.013, color: 0x0b1410, stuff: 'eye', k: 0.003 }),
  ...pair({ a: [0.04, 0.066, 0.13], ra: 0.01, color: 0x0b1410, stuff: 'eye', k: 0.003 }),
  // The jaws hang closed, broad above and drawn to a point.
  ...limb([[0.09, 0.034, -0.03, 0.03], [0.115, 0.038, -0.085, 0.034], [0.115, 0.03, -0.15, 0.016]], { ...plate, color: violet, k: 0.008 }).flatMap(pair),
  { a: [0.05, 0, -0.1], size: [0.05, 0.055, 0.05], ...soft },
];

const hands: Lump[] = [1, -1].map((s): Lump => ({ a: [0.395, 0.088 * s, 1.625], size: [0.052, 0.02, 0.036], turn: [0, -0.6, -0.3 * s], ...plate, color: dusk, k: 0.01 }));

// An eye lit from inside, with a dark rim. There is no pupil to follow.
function lamp(b: HullBuilder, at: Vec3, r: number, look: Vec3, wide: number) {
  const d = unit(look),
    u = unit([-d[1], d[0], 0]),
    v = cross(d, u);
  const n = 28,
    rings = [0, 0.35, 0.7, 1, 1.12].map((q) => q * wide);
  b.shell(
    rings.map((q) =>
      Array.from({ length: n }, (_, i): Vec3 => {
        const a = (i * 2 * Math.PI) / n;
        return add(add(add(at, d, r * Math.sqrt(1 - q * q)), u, r * q * Math.cos(a)), v, r * q * Math.sin(a));
      }),
    ),
    (j) => [light, 0x86dca4, 0x2f8560, 0x07100c][j],
    { glow: (j) => [0.55, 0.4, 0.2, 0][j] },
  );
}

// Hairs that stand out of a lump wherever no other lump covers them. Each has
// a bend of its own, for no two of them listen to the same air.
function bristle(b: HullBuilder, clay: Lump[], from: Lump[], count: number, long: [number, number], roll: () => number, lean: Vec3) {
  for (const l of from)
    for (let i = 0; i < count; i++) {
      const a = 2 * Math.PI * roll(),
        z = 2 * roll() - 1,
        out: Vec3 = [Math.sqrt(1 - z * z) * Math.cos(a), Math.sqrt(1 - z * z) * Math.sin(a), z];
      let root: Vec3, up: Vec3;
      if (l.size) {
        root = on(l, out);
        up = unit(way(frame(l.a, l.turn), [out[0] / l.size[0], out[1] / l.size[1], out[2] / l.size[2]]));
      } else {
        const along = unit(sub(l.b!, l.a)),
          t = roll();
        up = unit(add(out, along, -dot(out, along)));
        root = add(between(l.a, l.b!, t), up, l.ra! + (l.rb! - l.ra!) * t);
      }
      if (clay.some((o) => o !== l && !o.cut && depth(o, add(root, up, 0.004)) < 0)) continue;
      const r = long[0] + (long[1] - long[0]) * roll() ** 2,
        aim = unit(add(add(up, lean, 0.35), [roll() - 0.5, roll() - 0.5, roll() - 0.5], 0.7));
      const tip = add(add(root, aim, r), [roll() - 0.5, roll() - 0.5, roll() - 0.9], r * 0.36);
      strand(b, [add(root, up, -0.004), add(root, aim, r * 0.55), tip], [0.0015, 0.0011, 0.0004], roll() < 0.3 ? silver : 0x77709a, { n: 3 });
    }
}

// Two bands of their own silk hang from the collar, one longer than the other.
function stole(b: HullBuilder, s: number, low: number) {
  const rows = 64,
    cols = 11,
    body = lumps.filter((l) => l.size && l.stuff !== 'metal' && l.a[0] > 0);
  // Where the front of the chest is, or how far out the cloth hangs already.
  let out = 0;
  const sheet = Array.from({ length: rows + 1 }, (_, j) => {
    const t = j / rows,
      z = 1.965 + (low - 1.965) * t,
      mid = s * (0.05 + 0.02 * t);
    let x = 0.3;
    while (x > 0.1 && !body.some((l) => depth(l, [x, mid, z]) < 0)) x -= 0.004;
    out = Math.max(out - 0.0012, x + 0.014);
    return Array.from({ length: cols + 1 }, (_, i): Vec3 => {
      const u = i / cols - 0.5,
        fold = Math.sin(u * 15 + s) * 0.006 * Math.min(1, t * 3) + Math.sin(t * 5 + u * 3 + s * 2) * 0.006 * t;
      return [out + fold - Math.abs(u) * 0.012, mid + u * (0.06 + 0.026 * t), z];
    });
  });
  b.shell(sheet, (j, i) => (i === 0 || i === cols - 1 || j > rows - 3 ? silver : 0x3d3358), { open: true });
  // A column of writing nobody else can read.
  for (let j = 16; j < rows - 5; j += 4)
    for (let k = 0; k < 3; k++) {
      const pick = (n: number) => (j * 7 + k * 5 + n * 3 + s * 2 + ((j * k) % 7)) % 4;
      const [p, q] = [sheet[j + (pick(1) % 3)][4 + pick(2)], sheet[j + 1 + (pick(3) % 3)][4 + pick(4)]];
      if (Math.hypot(...add(p, q, -1)) > 0.004) strand(b, [add(p, [1, 0, 0], 0.001), add(q, [1, 0, 0], 0.001)], 0.0017, 0x9fdcb4, { n: 4, glow: 0.15 });
    }
}

// Everything too thin or too hard for clay.
function dress(b: HullBuilder) {
  const roll = dice(7);
  for (const s of [1, -1]) {
    const eye = (x: number, y: number, z: number, r: number, look: Vec3, wide: number) =>
      lamp(b, set([x, y * s, z]), r * 1.02, sub(set([look[0], look[1] * s, look[2]]), head.at), wide);
    eye(0.107, 0.043, 0.012, 0.033, [1, 0.2, -0.05], 0.72);
    eye(0.062, 0.084, 0.072, 0.019, [0.7, 0.75, 0.15], 0.75);
    eye(0.09, 0.032, 0.098, 0.013, [0.9, 0.3, 0.5], 0.8);
    eye(0.04, 0.066, 0.13, 0.01, [0.5, 0.7, 0.6], 0.8);

    const at = (x: number, y: number, z: number) => set([x, y * s, z]);
    // Fangs fold in under the jaws. Feelers frame them.
    strand(b, curve([at(0.115, 0.03, -0.15), at(0.122, 0.024, -0.178), at(0.112, 0.008, -0.2), at(0.095, -0.006, -0.205)], 5), [0.0128, 0.012, 0.007, 0.001], silver, { n: 9 });
    const feeler = [at(0.06, 0.07, -0.07), at(0.115, 0.1, -0.1), at(0.135, 0.092, -0.18), at(0.115, 0.066, -0.235)];
    feeler.slice(1).forEach((p, i) => strand(b, [feeler[i], between(feeler[i], p, 0.5), p], [[0.009, 0.0115, 0.008], [0.0075, 0.0095, 0.0065], [0.006, 0.006, 0.0015]][i], i === 2 ? silver : violet, { n: 8 }));

    // Long hands, fingertip to fingertip.
    for (let i = 0; i < 4; i++) {
      const path: Vec3[] = [
        [0.42, 0.082, 1.608 + 0.013 * i],
        [0.476 - 0.006 * i, 0.092, 1.645 + 0.019 * i],
        [0.506 - 0.012 * i, 0.055, 1.7 + 0.022 * i],
        [0.505 - 0.016 * i, 0.003, 1.752 + 0.024 * i],
      ].map(([x, y, z]): Vec3 => [x, y * s, z]);
      path.slice(1).forEach((p, k) => strand(b, [path[k], between(path[k], p, 0.15), between(path[k], p, 0.85), p], k === 2 ? [0.0065, 0.006, 0.004, 0.001] : [0.006, 0.0082, 0.0062, 0.0074], k === 2 ? silver : dusk, { n: 8 }));
    }
    const thumb: Vec3[] = [[0.385, 0.075, 1.645], [0.405, 0.055, 1.7], [0.425, 0.003, 1.735]].map(([x, y, z]): Vec3 => [x, y * s, z]);
    thumb.slice(1).forEach((p, k) => strand(b, [thumb[k], between(thumb[k], p, 0.5), p], k ? [0.0065, 0.005, 0.001] : [0.007, 0.0085, 0.007], k ? silver : dusk, { n: 8 }));
    stole(b, s, s > 0 ? 1.0 : 1.12);

    // Silver drawn into the shell of the hind body.
    for (let i = 0; i < 6; i++) {
      const t0 = 0.75 + i * 0.3;
      strand(b, Array.from({ length: 13 }, (_, k) => {
        const u = k / 12,
          phi = 0.05 + 1.25 * u,
          t = t0 + 0.42 * Math.sin(u * 2.2);
        return on(abdomen, [Math.cos(t), s * Math.sin(t) * Math.sin(phi), Math.sin(t) * Math.cos(phi)], 0.002);
      }), [0.0045, 0.0035, 0.0012], silver, { n: 5 });
    }
  }
  // The skull was broken once, long ago, and mended with silver.
  const [skull] = pose(head, face);
  strand(b, [[0.62, 0.5, 0.75], [0.5, 0.52, 0.8], [0.42, 0.43, 0.85], [0.28, 0.5, 0.86], [0.16, 0.42, 0.9], [0.02, 0.52, 0.88]].map((d) => on(skull, d as Vec3, 0.0015)), [0.001, 0.0028, 0.0022, 0.003, 0.002, 0.001], silver, { n: 5 });
  strand(b, [[0.42, 0.43, 0.85], [0.38, 0.32, 0.88], [0.3, 0.27, 0.92]].map((d) => on(skull, d as Vec3, 0.0015)), [0.0022, 0.0018, 0.0006], silver, { n: 5 });
  // The clasp of the stole.
  strand(b, [[0.205, 0, 1.925], [0.232, 0, 1.92]], [0.026, 0.02], silver, { n: 18 });
  strand(b, [[0.225, 0, 1.921], [0.24, 0, 1.918]], [0.014, 0.009], light, { n: 14, glow: 0.5 });

  for (const [, , , heel, toe] of legs) {
    const foot = between(heel, toe, 0.9);
    for (const a of [-0.7, 0.7]) {
      const out = unit([toe[0] - heel[0], toe[1] - heel[1], 0]);
      const way: Vec3 = [out[0] * Math.cos(a) - out[1] * Math.sin(a), out[0] * Math.sin(a) + out[1] * Math.cos(a), 0];
      strand(b, curve([foot, add(add(foot, way, 0.022), [0, 0, -0.012]), [foot[0] + way[0] * 0.034, foot[1] + way[1] * 0.034, 0.002]], 4), [0.008, 0.006, 0.001], silver, { n: 6 });
    }
  }
  const limbs = lumps.filter((l) => l.b && l.stuff === 'shell');
  bristle(b, lumps, [abdomen], 620, [0.025, 0.075], roll, [-0.6, 0, -0.5]);
  bristle(b, lumps, limbs, 11, [0.015, 0.045], roll, [0, 0, -0.6]);
  bristle(b, lumps, back, 60, [0.02, 0.05], roll, [-0.3, 0, -0.8]);
  bristle(b, pose(head, face), pose(head, face.slice(0, 2)), 70, [0.012, 0.045], roll, [-1, 0, 0.2]);
}

// Modelled 2.4 m tall and set to the height on its page.
const grow = 2.3 / 2.4,
  ground = frame([0, 0, 0]);
export const figure: Figure = {
  height: 2.3,
  cell: 0.015,
  lumps: pose(ground, lumps, grow),
  head: { cell: 0.0056, lumps: pose(ground, [...pose(head, face), { a: [0.13, 0, 2.02], b: [0.15, 0, 2.14], ra: 0.05, rb: 0.045, ...soft }, ...hands], grow) },
  face: { at: [0.26, 0.01, 2.09], distance: 1.05 },
  extras(b) {
    const part = new HullBuilder();
    dress(part);
    b.graft(part, new Matrix4().makeScale(grow, grow, grow));
  },
};
