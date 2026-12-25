import { person, standing } from '../../life/anatomy';
import type { Body, Rgb } from '../../life/body';
import { add, Clay, sub, times, unit, type Solid, type V3 } from '../../life/clay';
import { folds, noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import {
  across,
  arms,
  creaseAt,
  dress,
  ear,
  echo,
  frontOf,
  gap,
  hands,
  part,
  plate,
  spot,
  tube,
  within,
} from './human';

// The Duii: so like a human that one could pass for the other, but for bone
// that stands out at the eyebrows and the chin (ch 13, 1:59:19), and brought up
// ready to fight (ch 14, 2:10:43). Ours: the height, the ashen skin, the red
// hair in a knot, the shape of the bone, and the coat of a Republic crew, with
// the overlapping panels that all of them wear in one way or another.
const H = 1.85;
const p = person({ height: H, shoulders: 0.0965, shoulderAt: 0.804, bulk: 0.98, carved: 0.7, waist: 0.92, neck: 0.98 });
const { shoulder, elbow, wrist, hip, knee, ankle } = p.at;
const fists = hands(p.at, 'hand.l', 1.02, 1.55);

const SKIN = 0x80666c,
  WET = 0xa35a66,
  BONE = 0xc9c2b2;
const skinTone: Rgb = [0.215, 0.142, 0.155],
  flush: Rgb = [0.25, 0.105, 0.115],
  shade: Rgb = [0.095, 0.055, 0.075],
  lip: Rgb = [0.17, 0.075, 0.095],
  hairTone: Rgb = [0.06, 0.016, 0.009];
const EYE: V3 = [0.032, 1.7195, 0.0745],
  BALL = 0.0133;
const lids = gap(EYE, BALL, { half: 0.0138, above: 0.0041, below: 0.0045, tilt: 0.13 });

// The line of the bone on the left side, where the skin swells for it.
const BROW: V3[] = [
    [0.0098, 1.7362, 0.0982],
    [0.0215, 1.7435, 0.1012],
    [0.0385, 1.7482, 0.0932],
    [0.0545, 1.7492, 0.0742],
    [0.0672, 1.7545, 0.0465],
    [0.0738, 1.7635, 0.0225],
  ],
  CHIN: V3[] = [
    [0, 1.6165, 0.0962],
    [0.0115, 1.6175, 0.0938],
    [0.0235, 1.6225, 0.0812],
    [0.0345, 1.6305, 0.0635],
    [0.0425, 1.6395, 0.0455],
  ];
const hairline = [
  [0.16, 1.806],
  [0.078, 1.803],
  [0.052, 1.797],
  [0.034, 1.776],
  [0.027, 1.752],
  [0.015, 1.742],
  [0.004, 1.744],
  [-0.014, 1.745],
  [-0.027, 1.735],
  [-0.034, 1.71],
  [-0.044, 1.683],
  [-0.062, 1.668],
  [-0.2, 1.66],
  [-0.2, 1.93],
  [0.16, 1.93],
] as const;
/** Meters inside the edge of the hair. It runs to a peak over the brow. */
const hairy = (x: number, y: number, z: number) =>
  within(hairline, z, y + 0.02 * step(0.03, 0, Math.abs(x)) * step(0.03, 0.06, z));

function skull(c: Clay) {
  const on = { joint: 'head' };
  c.ball([0, 1.757, -0.014], [0.0725, 0.079, 0.091], { ...on, k: 0.03 });
  c.ball([0, 1.7625, 0.027], [0.0615, 0.0595, 0.0655], { ...on, k: 0.03 });
  c.ball([0, 1.717, -0.032], [0.0605, 0.055, 0.063], { ...on, k: 0.03 });
  c.ball([0, 1.686, 0.034], [0.0555, 0.0765, 0.0575], { ...on, k: 0.022 });
  c.ball([0.0505, 1.737, 0.034], [0.0145, 0.026, 0.028], { ...on, both: true, k: 0.02 });
}
/** Longer and leaner than a human face, with high cheeks and a hooked nose. */
function head(c: Clay) {
  const on = { joint: 'head', flow: [0, -1, 0] as V3 },
    both = { ...on, both: true };
  const line = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(points, radii), { ...on, k, cut });
  const over = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(across(points), echo(radii), false), { ...on, k, cut });
  const middle = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(points, radii, false), { ...on, k, cut });
  skull(c);
  // Jaw, broad at the corner, and a long chin that carries the bone.
  line(
    [
      [0.0555, 1.692, -0.003],
      [0.0485, 1.647, 0.0105],
      [0.031, 1.622, 0.05],
      [0.011, 1.6135, 0.079],
    ],
    [0.0095, 0.0102, 0.0095, 0.0105],
    0.025,
  );
  c.ball([0.046, 1.669, 0.023], [0.0128, 0.032, 0.029], { ...both, k: 0.026 });
  c.ball([0, 1.6155, 0.083], [0.0165, 0.0135, 0.0135], { ...on, k: 0.02 });
  c.ball([0, 1.626, 0.035], [0.034, 0.0185, 0.042], { ...on, k: 0.026, turn: [0.12, 0, 0] });
  // High cheekbones over lean cheeks.
  c.ball([0.0455, 1.6985, 0.0605], [0.0185, 0.0118, 0.0165], { ...both, k: 0.019, turn: [0, 0.72, 0.28] });
  line(
    [
      [0.0525, 1.7, 0.048],
      [0.0625, 1.7025, 0.012],
    ],
    [0.0068, 0.0055],
    0.03,
  );
  c.ball([0.0318, 1.6795, 0.0625], [0.0168, 0.0205, 0.0178], { ...both, k: 0.024 });
  c.ball([0.0335, 1.6585, 0.046], [0.0125, 0.0225, 0.0225], { ...both, k: 0.028 });
  c.ball([0, 1.6525, 0.0705], [0.0275, 0.0265, 0.0305], { ...on, k: 0.022 });
  // The skin swells where the bone comes through: a heavy brow, and a rim round the chin.
  line(
    BROW.map(([x, y, z]): V3 => [x * 0.98, y, z - 0.0068]),
    [0.0072, 0.0092, 0.0102, 0.0092, 0.0074, 0.004],
    0.011,
  );
  middle(
    [
      [0, 1.7385, 0.0905],
      [0, 1.7285, 0.0915],
    ],
    [0.0085, 0.008],
    0.01,
  );
  over(
    CHIN.map(([x, y, z]): V3 => [x * 0.98, y + 0.001, z - 0.0065]),
    [0.0132, 0.0128, 0.0102, 0.0078, 0.0045],
    0.008,
  );
  // Deep sockets under it, and the lids.
  c.ball([0.032, 1.7185, 0.0935], [0.0185, 0.0108, 0.0125], { ...both, k: 0.011, cut: true, turn: [0, 0.32, 0.1] });
  c.ball([0.0162, 1.7205, 0.0985], [0.0058, 0.0095, 0.0075], { ...both, k: 0.009, cut: true });
  c.ball(EYE, [BALL + 0.0021, BALL + 0.0018, BALL + 0.0021], { ...both, k: 0.006 });
  line(
    [
      [0.0195, 1.7272, 0.0872],
      [0.0305, 1.7306, 0.0878],
      [0.0415, 1.7305, 0.0815],
      [0.0485, 1.7265, 0.0715],
    ],
    [0.0018, 0.0028, 0.003, 0.0022],
    0.0045,
  );
  // Nose: a high bridge with a bend in it, a narrow tip and flared wings.
  middle(
    [
      [0, 1.7305, 0.0925],
      [0, 1.7135, 0.1035],
      [0, 1.6975, 0.1105],
      [0, 1.6845, 0.1135],
    ],
    [0.0066, 0.0068, 0.0066, 0.0072],
    0.01,
  );
  middle(
    [
      [0, 1.7285, 0.0855],
      [0, 1.7085, 0.0925],
      [0, 1.688, 0.0975],
    ],
    [0.0085, 0.0098, 0.0108],
    0.009,
  );
  c.ball([0, 1.6825, 0.1132], [0.0084, 0.0076, 0.008], { ...on, k: 0.008 });
  c.ball([0.0108, 1.6795, 0.1015], [0.0058, 0.0072, 0.011], { ...both, k: 0.009, turn: [0.2, 0.34, -0.12] });
  middle(
    [
      [0, 1.677, 0.1135],
      [0, 1.6745, 0.104],
    ],
    [0.0034, 0.0038],
    0.0035,
  );
  c.ball([0.007, 1.671, 0.105], [0.0031, 0.005, 0.006], {
    ...both,
    k: 0.0016,
    cut: true,
    turn: [-0.2, 0.4, -0.3],
  });
  line(
    [
      [0.015, 1.6875, 0.1005],
      [0.0182, 1.68, 0.0965],
      [0.0168, 1.6722, 0.0965],
    ],
    [0.0006, 0.001, 0.0006],
    0.0055,
    true,
  );
  // Folds beside a wide mouth, straight and set, with a thin upper lip.
  const lay = (points: readonly V3[]) => points.map(([x, y, out]): V3 => [x, y, frontOf(c, x, y, 0.2) + out]);
  line(
    lay([
      [0.0205, 1.677, 0.0018],
      [0.0268, 1.664, 0.001],
      [0.0305, 1.6505, 0.0024],
    ]),
    [0.0006, 0.0012, 0.0006],
    0.0095,
    true,
  );
  const upper = lay([
      [0, 1.6526, -0.0018],
      [0.0055, 1.6532, -0.0016],
      [0.0145, 1.6516, -0.002],
      [0.0245, 1.6492, -0.002],
    ]),
    lower = lay([
      [0, 1.6438, -0.0026],
      [0.0125, 1.6442, -0.0028],
      [0.024, 1.6476, -0.0024],
    ]);
  over(upper, [0.0036, 0.0039, 0.0034, 0.0012], 0.006);
  over(lower, [0.0052, 0.0048, 0.0014], 0.006);
  over(
    lay([
      [0, 1.6489, -0.0012],
      [0.0065, 1.6494, -0.0012],
      [0.016, 1.6487, -0.001],
      [0.0225, 1.6482, 0.0002],
      [0.0262, 1.6475, 0.0018],
    ]),
    [0.001, 0.001, 0.0009, 0.0007, 0.0003],
    0.0036,
    true,
  );
  middle(
    lay([
      [0, 1.6705, 0.0016],
      [0, 1.6595, 0.001],
    ]),
    [0.0013, 0.0017],
    0.0055,
    true,
  );
  // Neck: tendons, windpipe and the notch.
  c.limb(
    [
      [0, 1.53, -0.013],
      [0, 1.67, -0.016],
    ],
    [0.056, 0.049],
    { joint: 'neck', k: 0.03 },
  );
  c.solid(
    tube(
      [
        [0.0555, 1.672, -0.021],
        [0.043, 1.575, 0.013],
        [0.0115, 1.488, 0.0405],
      ],
      [0.011, 0.0102, 0.0064],
    ),
    { joint: 'neck', k: 0.011 },
  );
  c.ball([0, 1.563, 0.044], [0.0125, 0.02, 0.0125], { joint: 'neck', k: 0.012 });
  c.ball([0, 1.481, 0.052], [0.0125, 0.0115, 0.0115], { joint: 'neck', k: 0.012, cut: true });
  ear(c, [0.0705, 1.7085, -0.0085], 1.04, on, 0.32, 0.26);
  c.ball([0.0196, 1.7186, 0.084], [0.0024, 0.0022, 0.0026], { ...both, k: 0.002, paint: WET });
  c.solid(lids, { ...on, k: 0.0007, cut: true });
}
/** A plate of bone laid on the head: where it runs, half its width and half its thickness there, and how far it lifts off the skin. */
type Plate = readonly (readonly [at: V3, wide: number, thick: number, lift: number])[];
const bare = new Clay({ coat: 0 });
head(bare);
/** The nearest place on the bare head, and the way out from it. */
const onto = (from: V3): [V3, V3] => {
  const e = 0.002;
  let q = from,
    out: V3 = [0, 0, 1];
  for (let i = 0; i < 8; i++) {
    const [x, y, z] = q;
    out = unit([
      bare.at(x + e, y, z) - bare.at(x - e, y, z),
      bare.at(x, y + e, z) - bare.at(x, y - e, z),
      bare.at(x, y, z + e) - bare.at(x, y, z - e),
    ]);
    q = sub(q, times(out, 0.9 * bare.at(...q)));
  }
  return [q, out];
};
/** Bone comes through as a plate with a keel along it, hard at the edges. It is the same on both sides. */
function bony(plate: Plate): Solid {
  const parts = 6,
    last = plate.length - 1;
  const bend = (v: readonly number[], t: number) =>
    v[1] +
    0.5 * t * (v[2] - v[0] + t * (2 * v[0] - 5 * v[1] + 4 * v[2] - v[3] + t * (3 * (v[1] - v[2]) + v[3] - v[0])));
  const rows: { at: V3; out: V3; wide: number; thick: number }[] = [];
  for (let i = 0; i < last; i++)
    for (let n = i ? 1 : 0; n <= parts; n++) {
      const four = [i ? i - 1 : 0, i, i + 1, Math.min(last, i + 2)].map((j) => plate[j]),
        t = n / parts,
        way = (pick: (row: Plate[number]) => number) => bend(four.map(pick), t);
      const [on, out] = onto([way((q) => q[0][0]), way((q) => q[0][1]), way((q) => q[0][2])]);
      rows.push({
        at: add(
          on,
          times(
            out,
            way((q) => q[3]),
          ),
        ),
        out,
        wide: Math.max(
          0.0008,
          way((q) => q[1]),
        ),
        thick: Math.max(
          0.0008,
          way((q) => q[2]),
        ),
      });
    }
  const middle = times(
      rows.reduce<V3>((sum, q) => add(sum, q.at), [0, 0, 0]),
      1 / rows.length,
    ),
    reach = Math.max(...rows.map((q) => Math.hypot(...sub(q.at, middle)) + q.wide + q.thick));
  return (px, y, z) => {
    const x = Math.abs(px),
      off = Math.hypot(x - middle[0], y - middle[1], z - middle[2]) - reach;
    if (off > 0.02) return off;
    let least = Infinity;
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i],
        b = rows[i + 1],
        e = sub(b.at, a.at),
        q: V3 = [x - a.at[0], y - a.at[1], z - a.at[2]];
      const t = Math.min(
        1,
        Math.max(0, (q[0] * e[0] + q[1] * e[1] + q[2] * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2)),
      );
      const d = sub(q, times(e, t)),
        out = unit(add(times(a.out, 1 - t), times(b.out, t))),
        v = d[0] * out[0] + d[1] * out[1] + d[2] * out[2],
        w = a.wide + (b.wide - a.wide) * t,
        h = a.thick + (b.thick - a.thick) * t,
        side = Math.hypot(...sub(d, times(out, v))),
        round = Math.min(0.0014, h * 0.6, w * 0.6);
      const g = side - w + round,
        k = (Math.abs(v) - h * (1 - 0.55 * Math.min(1, side / w) ** 1.4)) * 0.85 + round;
      least = Math.min(least, Math.hypot(Math.max(g, 0), Math.max(k, 0)) + Math.min(0, Math.max(g, k)) - round);
    }
    return least;
  };
}
const least =
  (...all: Solid[]): Solid =>
  (x, y, z) =>
    Math.min(...all.map((d) => d(x, y, z)));
// Over each eye a plate that juts like the edge of a helmet and ends in a
// blunt spur, with a small knuckle behind it on the temple. On the chin a
// shield with a keel, and two knuckles along the jaw on either side.
const brow = least(
    bony([
      [[0.0105, 1.7355, 0.098], 0.0045, 0.0052, 0.001],
      [[0.021, 1.7425, 0.101], 0.0078, 0.0066, 0.0016],
      [[0.0365, 1.7478, 0.094], 0.0088, 0.0068, 0.0018],
      [[0.0505, 1.7495, 0.08], 0.0074, 0.0062, 0.0024],
      [[0.0595, 1.7545, 0.064], 0.0046, 0.0046, 0.0052],
      [[0.065, 1.7605, 0.053], 0.0018, 0.0022, 0.0092],
    ]),
    bony([
      [[0.0665, 1.7495, 0.044], 0.0036, 0.0036, 0.0008],
      [[0.071, 1.7525, 0.032], 0.0052, 0.0046, 0.0012],
      [[0.0735, 1.7575, 0.02], 0.0026, 0.003, 0.0006],
    ]),
  ),
  chin = least(
    bony([
      [[0, 1.6165, 0.099], 0.0145, 0.0078, 0.0012],
      [[0.0075, 1.6172, 0.0975], 0.0128, 0.0066, 0.0012],
      [[0.0152, 1.6192, 0.092], 0.0078, 0.0048, 0.001],
    ]),
    bony([
      [[0.0215, 1.6205, 0.085], 0.0064, 0.0046, 0.0008],
      [[0.0275, 1.6235, 0.076], 0.0072, 0.0054, 0.0012],
      [[0.0325, 1.627, 0.066], 0.0044, 0.0036, 0.0006],
    ]),
    bony([
      [[0.0375, 1.6295, 0.056], 0.0044, 0.0036, 0.0006],
      [[0.0425, 1.634, 0.043], 0.0052, 0.0042, 0.001],
      [[0.046, 1.6395, 0.031], 0.0026, 0.0024, 0.0004],
    ]),
  );

// The clothes. The arms are sculpted held out, so a sleeve is known by how far down the arm it is.
const { down, above } = arms(p.at);
const throat = (x: number, z: number) => Math.hypot(x, z + 0.013);
/** Where a collar sits: low at the throat, higher on the slope of the shoulders and behind. */
const neckline = (x: number, z: number) => 1.489 + 0.088 * step(0.1, 1.55, Math.atan2(Math.abs(x), z + 0.013));
/** 1 where the cloth lies close round the neck. */
const close = (x: number, y: number, z: number) => step(0.115, 0.086, throat(x, z)) * step(1.44, 1.48, y);
const BELT = 1.075,
  HEM = 0.6;
// Clothes fit over a plain body, without the head and the hands, which is much quicker to measure than the skin.
const trunk = new Clay({ coat: 0 }),
  limbs = new Clay({ coat: 0 });
p.torso(trunk);
p.arms(trunk);
p.legs(limbs);
p.arms(limbs);
/** Never more than the way to the nearest arm, so that nothing far away seems close. */
const offArm: Solid = (x, y, z) => {
  const e = sub(wrist, shoulder),
    q = sub([Math.abs(x), y, z], shoulder);
  const t = Math.min(1, Math.max(0, (q[0] * e[0] + q[1] * e[1] + q[2] * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2)));
  return Math.hypot(...sub(q, times(e, t))) - 0.14;
};
/** The sleeves of a close dark suit. On the neck it is painted on the skin, where cloth would be thinner than the net. */
const suit: Solid = (x, y, z) => Math.max(down(x, y) - 0.535, 0.115 - down(x, y), offArm(x, y, z));
const trousers: Solid = (x, y) => Math.max(y - 1.06, 0.4 - y, Math.abs(x) - 0.22);
/** The coat has no sleeves and falls to above the knees. */
const coat: Solid = (x, y, z) =>
  Math.max(
    HEM - y,
    above(x, y, 0.06),
    Math.abs(x) - 0.245 - 0.7 * Math.max(0, y - 1.33),
    Math.min(0.0775 - throat(x, z), (y - neckline(x, z)) * 0.8),
    y - 1.63,
  );
/** Overlapping rows: each one swells toward its lower edge and drops back under the next. */
const rows = (along: number, wide: number, high: number) => {
  const t = (((along / wide) % 1) + 1) % 1;
  return high * (t < 0.86 ? t / 0.86 : (1 - t) / 0.14);
};
const GUARD = [0.357, 0.565] as const,
  ROW = [0.0305, 0.0347] as const;
/** The rows on a shoulder hang in arcs round a place at the side of the neck. */
const fall = (x: number, y: number, z: number) => Math.hypot(Math.abs(x) - 0.095, y - 1.565, 0.75 * (z + 0.012));
const caps: Solid = (x, y, z) =>
  Math.max(
    fall(x, y, z) - 9 * ROW[0],
    (0.112 + 0.42 * Math.max(0, 1.52 - y) + 0.22 * Math.abs(z + 0.012) - Math.abs(x)) * 0.85,
    Math.abs(x) - 0.36,
  );
const guards: Solid = (x, y, z) => Math.max(down(x, y) - GUARD[1], GUARD[0] - down(x, y), offArm(x, y, z));
const hung = folds(
  0.0125,
  0.07,
  [
    { at: [0.07, BELT + 0.07, 0.07], reach: 0.16, run: [0.5, 1, 0], deep: 0.9 },
    { at: [0.08, BELT + 0.07, -0.07], reach: 0.17, run: [0.35, 1, 0] },
    { at: [0.13, 0.76, 0.08], reach: 0.3, run: [0.12, 1, 0.05], deep: 1.1 },
    { at: [0.1, 0.76, -0.12], reach: 0.3, run: [0.08, 1, 0], deep: 1.2 },
  ],
  0.12,
);
const creased = folds(
  0.0125,
  0.06,
  [
    { at: [knee[0], knee[1] - 0.01, -0.04], reach: 0.14, run: [1, 0.2, 0] },
    { at: [knee[0], knee[1] - 0.05, 0.03], reach: 0.12, run: [1, -0.2, 0], deep: 0.9 },
  ],
  0.2,
);

export const duii: Body = {
  height: H,
  box: { lo: [-0.7, 0, -0.2], hi: [0.7, H + 0.01, 0.24] },
  joints: p.joints,
  layers: [
    {
      name: 'skin',
      surface: 'skin',
      cell: 0.0061,
      gloss: 0.36,
      under: ['suit', 'coat', 'trousers', 'boots', 'lames'],
      fine: [{ lo: [-0.1, 1.59, -0.052], hi: [0.1, 1.765, 0.13], cell: 0.0024 }, ...fists.boxes(0.0042)],
      sculpt(c) {
        c.with({ paint: SKIN, coat: 0 });
        p.torso(c);
        p.arms(c);
        p.legs(c);
        fists.sculpt(c);
        p.feet(c, {}, 0);
        head(c);
      },
      tint(q, n) {
        const [x, y, z] = q,
          ax = Math.abs(x);
        let to: Rgb = mixed(skinTone, [0.145, 0.105, 0.135], 0.6 * noise(x * 24, y * 24, z * 24));
        if (y > 1.43) {
          to = mixed(to, flush, 0.3 * spot(q, [0.04, 1.685, 0.079], 0.044) + 0.25 * spot(q, [0, 1.681, 0.118], 0.028));
          to = mixed(to, flush, 0.5 * step(0.072, 0.082, ax) * step(1.64, 1.68, y));
          to = mixed(
            to,
            shade,
            0.5 * step(0.021, 0.009, Math.hypot(ax - EYE[0], (y - 1.7215) * 1.15)) * step(0.055, 0.066, z),
          );
          to = mixed(to, shade, 0.3 * step(-0.3, -0.9, n[1]));
          // Raw and darker where the bone breaks through.
          const near = Math.min(brow(x, y, z), chin(x, y, z));
          to = mixed(to, [0.11, 0.035, 0.045], 0.75 * step(0.0055, 0.0004, near));
          if (z > 0.075 && y > 1.632 && y < 1.662) {
            const top = 1.6551 + 0.0012 * step(0.0015, 0.0058, ax) - 0.0068 * step(0.006, 0.029, ax),
              foot = 1.6388 + 0.0088 * step(0.006, 0.029, ax);
            to = mixed(
              to,
              lip,
              0.8 *
                step(top + 0.0007, top - 0.0007, y) *
                step(foot - 0.001, foot + 0.0012, y) *
                step(0.0295, 0.027, ax),
            );
          }
          to = mixed(to, hairTone, 0.8 * step(-0.004, 0.006, hairy(x, y, z)) * step(0.082, 0.078, ax));
        }
        return { color: to, shine: 0 };
      },
      trim: `
        vec3 q=vec3(abs(p.x),p.yz);
        if(p.y>1.62&&p.z>.045&&p.y<1.75){
          vec2 e=q.xy-vec2(${EYE[0]},${EYE[1]}); e=vec2(e.x*.99156+e.y*.12963,e.y*.99156-e.x*.12963);
          float up=.0041,ru=(.0138*.0138+up*up)/(2.*up),lash=length(vec2(e.x+.0012,e.y-up+ru))-ru;
          c=mix(c,vec3(.03,.012,.012),.9*step(abs(e.x),.0155)*step(-.0014,e.y)*smoothstep(.0013,.0004,abs(lash-.0002)));
          float m=q.x/.0275,part=1.6491+.0005*sin(clamp(m*2.2,0.,1.)*3.14)-.0014*m*m;
          c*=1.-.8*step(m,1.04)*step(.075,p.z)*smoothstep(.0011,.0002,abs(p.y-part));
        }
        // The dark suit closes round the neck: fine ribs and a brass rim.
        float rise=1.562-p.y-.3*p.z,by=length(vec2(p.x,p.z+.013));
        if(rise>-.002&&p.y>1.4&&by<.13){ float in_=smoothstep(-.0004,.0004,rise),rib=abs(fract(rise*190.)-.5),rim=line(rise-.0035,.0042);
          c=mix(c,vec3(.042,.029,.044)*(.75+.5*rib),in_); raised+=.0016*in_+.0008*rib*in_; shine-=.25*in_;
          c=mix(c,vec3(.5,.28,.08),rim); shine+=.8*rim; raised+=.0008*rim; }
        ${fists.nails('vec3(.2,.13,.145)')}`,
    },
    {
      name: 'bone',
      surface: 'horn',
      cell: 0.012,
      fine: [{ lo: [-0.1, 1.585, -0.01], hi: [0.1, 1.8, 0.14], cell: 0.0025 }],
      gloss: 0.62,
      sculpt(c) {
        c.with({ paint: BONE, coat: 0, joint: 'head', k: 0.004 });
        c.solid(brow, { flow: [1, 0, -0.4] });
        c.solid(chin, { flow: [1, 0, -0.4], k: 0.001 });
      },
      tint([x, y, z], _, color) {
        // Stained where it leaves the skin, worn pale along the keel.
        const out = bare.at(x, y, z),
          stain = 0.35 * noise(x * 130, y * 130, z * 130) + 0.9 * step(0.0048, 0.0006, out);
        return {
          color: mixed(color, [0.13, 0.075, 0.055], 0.75 * Math.min(1, stain)),
          shine: 0.2 * step(0.002, 0.006, out),
        };
      },
      trim: `
        // Clouds in the bone, pores, and a few fine cracks.
        c*=.84+.3*soft(p*85.); vec3 hole=cells(p*430.); float pore=smoothstep(.22,.08,hole.x)*step(.55,soft(p*120.)); c*=1.-.4*pore; raised-=.0003*pore;
        vec3 k=cells(p*88.); float crack=(1.-smoothstep(.0,.03,k.y-k.x))*step(.6,soft(p*55.)); c*=1.-.5*crack; raised-=.0004*crack;`,
    },
    {
      name: 'suit',
      surface: 'cloth',
      cell: 0.0082,
      gloss: 0.42,
      under: ['coat'],
      sculpt(c, [skin]) {
        c.with({ paint: 0x3a2f3b, coat: 0 });
        const near = part(skin, suit);
        // Close to the skin at the rim, or the net of the skin under it ends in steps.
        c.over(near, 0.0055);
        c.keep(suit, 0.003);
      },
      trim: `${p.glsl}
        ${creaseAt(elbow, [0.75, 0.55, 0.4], 0.12, 1)}
`,
    },
    {
      name: 'trousers',
      surface: 'cloth',
      cell: 0.0092,
      gloss: 0.25,
      under: ['coat', 'boots'],
      sculpt(c) {
        c.with({ paint: 0x2c2529, coat: 0 });
        const form = new Clay();
        form.over(part(limbs, trousers), 0.0085);
        form.over(
          part(trunk, (x, y) => Math.max(y - 1.06, 0.86 - y, Math.abs(x) - 0.2)),
          0.0085,
          { k: 0.02 },
        );
        dress(c, form, (x, y, z) => creased(x, y, z) * step(0.95, 0.8, y) * step(0.41, 0.47, y));
        c.keep(trousers, 0.01);
      },
      trim: creaseAt([knee[0], knee[1] - 0.02, 0], [1, 0.12, 0.1], 0.14, 2),
    },
    {
      name: 'boots',
      surface: 'hide',
      cell: 0.0084,
      gloss: 0.66,
      sculpt(c, [skin]) {
        c.with({ paint: 0x3a2219, coat: 0 });
        const low = part(skin, (_, y) => y - 0.46);
        c.over(low, 0.0155, { paint: 0x140d0b });
        c.keep((_, y) => y - 0.022, 0.003);
        c.over(low, 0.0095, { k: 0.003 });
        c.ball([hip[0] * 1.38, 0.032, 0.122], [0.045, 0.034, 0.062], { both: true, joint: 'foot.l', k: 0.02 });
        c.limb(
          [
            [ankle[0], 0.13, -0.014],
            [ankle[0] * 0.98, 0.31, -0.02],
            [knee[0], 0.47, -0.006],
          ],
          [0.047, 0.065, 0.0745],
          { both: true, joint: 'shin.l', k: 0.03 },
        );
        // The shaft rises to a point below the knee.
        c.keep((_, y, z) => Math.max((y - 0.425 - 0.45 * Math.max(-0.03, z)) * 0.9, -y), 0.003);
        c.box([ankle[0] * 1.1, 0, 0.026], [0.09, 0.0065, 0.024], 0.004, {
          both: true,
          cut: true,
          joint: 'foot.l',
          k: 0.003,
        });
      },
      trim: `
        float welt=line(p.y-.0235,.0022); c*=1.-.5*welt; raised-=.0008*welt;
        float top=p.y-.425-.45*max(-.03,p.z); float rim=line(top+.012,.006); c=mix(c,vec3(.5,.28,.08),rim); shine+=.8*rim; raised+=.001*rim;
        // Bands across the shin, each over the next.
        if(p.z>-.02&&p.y>.12&&p.y<.41){ float row=(p.y-.45*max(0.,p.z)-.11)*22.,t=fract(row); float on=smoothstep(-.02,.0,p.z)*step(row,12.);
          raised+=.0022*on*(1.-t)*smoothstep(0.,.08,t); c*=1.-.55*on*(1.-smoothstep(0.,.1,t)); }`,
    },
    {
      name: 'coat',
      surface: 'cloth',
      cell: 0.0096,
      gloss: 0.34,
      sculpt(c) {
        c.with({ paint: 0x15393f, coat: 0 });
        const form = new Clay();
        form.over(
          part(trunk, (x, y, z) => Math.max(coat(x, y, z), 0.9 - y), 0.05),
          0.0145,
          { crease: (x, y, z) => -0.0065 * close(x, y, z) },
        );
        form.ball([0, 1.32, -0.004], [0.147, 0.2, 0.108], { joint: 'chest', k: 0.05 });
        // The skirts flare from the belt and hang clear of the thighs.
        const skirts =
          (thin: number, top: number): Solid =>
          (x, y, z) => {
            const t = Math.min(1, Math.max(0, (BELT + 0.02 - y) / 0.5)),
              u = step(0, 0.42, t),
              a = 0.134 + 0.072 * u + 0.032 * t - thin,
              b = 0.1 + 0.034 * u + 0.036 * t - thin;
            const q = Math.hypot(x / a, (z + 0.004 + 0.008 * t) / b);
            return Math.max((q - 1) * b * 0.8, y - top, HEM - 0.03 - y);
          };
        form.solid(skirts(0, BELT + 0.03), { joint: 'hips', k: 0.03 });
        dress(
          c,
          form,
          (x, y, z) => hung(x, y, z) * (0.12 + 0.88 * step(0.02, 0.09, Math.abs(y - BELT))) * (1 - close(x, y, z)),
        );
        // It opens in front from the belt down, and has a vent behind.
        c.solid(
          (x, y, z) => {
            const t = BELT - 0.09 - y;
            return Math.max((Math.abs(x + 0.035) - 0.006 - 0.17 * Math.max(0, t)) * 0.92, -z + 0.01, -t);
          },
          { cut: true, k: 0.004 },
        );
        c.solid((x, y, z) => Math.max(Math.abs(x) - 0.004 - 0.05 * Math.max(0, 0.86 - y), z + 0.06, y - 0.86), {
          cut: true,
          k: 0.004,
        });
        c.keep(coat, 0.005);
        c.solid(skirts(0.0155, 0.965), { cut: true, k: 0.004 });
      },
      trim: `
        ${creaseAt([0.07, BELT + 0.08, 0.08], [0.45, 1, 0], 0.14, 7)}
        ${creaseAt([0.08, BELT + 0.08, -0.08], [0.3, 1, 0], 0.14, 9)}
        const vec3 brass=vec3(.52,.29,.075);
        float high=p.y-1.489-.088*smoothstep(.1,1.55,atan(abs(p.x),p.z+.013));
        // It closes on a slant from the right hip to the left shoulder.
        float lap=p.x+.035-max(0.,p.y-1.1)*.36;
        if(p.z>0.&&p.y>.985){ float on=smoothstep(-.03,-.04,high)*smoothstep(.985,1.03,p.y),e=line(lap,.0048)*step(high,-.03)*smoothstep(.99,1.03,p.y); c*=1.+.16*on*step(0.,lap); c=mix(c,brass,e); shine+=.85*e; raised+=.0011*e+.0016*on*smoothstep(-.0006,.0006,lap); }
        // Rows of small panels down both sides of the closing and round the hem.
        float slit=abs(p.x+.035)-.006-.17*max(0.,.985-p.y);
        if(p.z>0.&&p.y<.985){ float e=line(slit-.007,.0046)*smoothstep(.985,.965,p.y); c=mix(c,brass,e); shine+=.85*e; raised+=.001*e; }
        float hem=p.y-.6; vec2 g=vec2(atan(p.x,p.z+.006)*9.5,hem*46.);
        if(hem<.09){ float r=floor(g.y),x=fract(g.x+.5*mod(r,2.))-.5,t=fract(g.y); float lip=smoothstep(0.,.12,t-1.1*x*x);
          c=mix(c,vec3(.022,.075,.085)*(.35+.95*lip*(1.-.45*t)),1.); raised+=.0017*lip*(1.-.5*t); shine+=.2*lip; }
        float band=line(hem-.09,.005); c=mix(c,brass,band); shine+=.85*band; raised+=.0009*band;
        float side=step(.1,abs(p.x))*line(p.z+.01,.0018)*step(.7,p.y); c*=1.-.45*side; raised-=.001*side;`,
    },
    {
      name: 'lames',
      surface: 'hide',
      cell: 0.0071,
      gloss: 0.72,
      sculpt(c) {
        // Lacquered panels over the shoulders and the forearms.
        c.with({ paint: 0x1d5058, coat: 0 });
        const high = new Clay();
        high.over(part(trunk, caps, 0.05), 0.0225);
        c.over(high, 0, { crease: (x, y, z) => rows(fall(x, y, z), ROW[0], 0.0062) });
        c.over(part(limbs, guards), 0.0125, { crease: (x, y) => rows(down(x, y) - GUARD[0], ROW[1], 0.0055) });
        c.keep((x, y, z) => Math.min(caps(x, y, z), guards(x, y, z)), 0.003);
        const wrists: Solid = (x, y, z) => Math.max(GUARD[1] - 0.022 - down(x, y), offArm(x, y, z));
        c.over(part(limbs, wrists), 0.0045, {
          cut: true,
          crease: (x, y, z) => -0.012 * step(0, 0.01, wrists(x, y, z)),
        });
      },
      trim: `${p.glsl}
        // Panels in each row, set like bricks, with a brass edge on the first and the last.
        bool low=arm_>.3; float at=low?(arm_-${GUARD[0]})/${ROW[1]}:length(vec3(q_.x-.095,p.y-1.565,.75*(p.z+.012)))/${ROW[0]},r=floor(at),t=fract(at);
        float turn=low?atan(q_.z-.03,dot(q_-vec3(.4,1.2,0.),vec3(.81,.58,0.)))*2.6:p.z*27.;
        float x=fract(turn+.5*mod(r,2.))-.5,gap=min(1.,line(x-.5,.05)+line(x+.5,.05)); c*=1.-.6*gap; raised-=.0008*gap;
        c*=.62+.5*t; float lip=smoothstep(.78,.82,t)*(1.-smoothstep(.88,.92,t)); c=mix(c,vec3(.5,.28,.08),.85*lip); shine+=.7*lip;
        c*=.9+.2*soft(p*vec3(240.,40.,240.));`,
    },
    {
      name: 'sash',
      surface: 'cloth',
      cell: 0.0076,
      thin: true,
      gloss: 0.4,
      sculpt(c, under) {
        const cloth = under[5];
        c.with({ paint: 0x5b1c26, coat: 0 });
        const band: Solid = (x, y) => Math.max(Math.abs(y - BELT) - 0.036, Math.abs(x) - 0.23),
          // The two loose ends fall beside the opening.
          ends: Solid = (x, y, z) =>
            Math.min(
              Math.max(Math.abs(x - 0.062 - 0.1 * (BELT - y)) - 0.019, y - BELT, 0.8 - y, -z),
              Math.max(Math.abs(x - 0.05 + 0.02 * (BELT - y)) - 0.016, y - BELT, 0.87 - y, -z),
            );
        c.over(part(cloth, band), 0.006, { crease: (x, y, z) => 0.003 * Math.sin(y * 330 + 14 * x + 9 * z) });
        c.keep(band, 0.004);
        const loose = new Clay({ paint: 0x5b1c26, coat: 0 });
        loose.over(part(cloth, ends), 0.0045);
        loose.keep(ends, 0.003);
        c.over(loose, 0);
      },
      trim: `float end=p.y-(p.x>.05+.05*(1.075-p.y)?.8:.87); if(end<.05&&p.y<1.03){ float b=line(end-.022,.004)+line(end-.034,.003); c=mix(c,vec3(.5,.28,.08),min(1.,b)); shine+=.7*min(1.,b); }`,
    },
    {
      name: 'metal',
      surface: 'metal',
      cell: 0.012,
      fine: [
        { lo: [-0.1, 1.02, 0.02], hi: [0.12, 1.5, 0.2], cell: 0.003 },
        { lo: [-0.05, 1.7, -0.2], hi: [0.05, 1.8, -0.09], cell: 0.003 },
      ],
      thin: true,
      gloss: 0.62,
      sculpt(c, under) {
        const cloth = under[5],
          sash = under[7];
        c.with({ paint: 0xc08d3e, coat: 0, k: 0.0012 });
        // The band round the hair, the buckle, and their mark: a ridge like a brow.
        c.ring([0.001, 1.748, -0.1355], [0.05, 1, 0.22], 0.0165, 0.0042, { joint: 'head', squash: 1.7 });
        plate(c, sash, [0.06, BELT], [0.021, 0.029, 0.004], { joint: 'hips', out: 0.0055, spin: 0.08, round: 0.0025 });
        plate(c, sash, [0.06, BELT], [0.011, 0.015, 0.0045], {
          joint: 'hips',
          out: 0.0068,
          spin: 0.08,
          paint: 0x3a2a18,
        });
        for (const side of [-1, 1])
          plate(c, cloth, [-0.075 + side * 0.0125, 1.372], [0.0135, 0.0042, 0.0032], {
            joint: 'chest',
            out: 0.003,
            spin: side * -0.42,
          });
      },
    },
    {
      name: 'collar',
      surface: 'cloth',
      cell: 0.012,
      fine: [{ lo: [-0.12, 1.42, -0.13], hi: [0.12, 1.66, 0.13], cell: 0.0052 }],
      thin: true,
      gloss: 0.34,
      sculpt(c) {
        c.with({ paint: 0x15393f, coat: 0 });
        // A stand collar, closed in front.
        c.solid(
          (x, y, z) => {
            const rise = y - neckline(x, z),
              past = Math.max(0, Math.abs(rise + 0.006) - 0.041) * 0.75;
            return (
              Math.hypot(throat(x, z) - 0.0778 - 0.1 * Math.max(0, rise) - 0.3 * Math.min(0, rise + 0.008), past) -
              0.0052
            );
          },
          { joint: 'neck' },
        );
      },
      trim: `
        const vec3 brass=vec3(.52,.29,.075);
        float high=p.y-1.489-.088*smoothstep(.1,1.55,atan(abs(p.x),p.z+.013)),by=length(vec2(p.x,p.z+.013));
        if(by>.0772&&by<.092&&high>-.03){ float e=line(high-.0275,.004)+line(high-.0215,.0014); c=mix(c,brass,min(1.,e)); shine+=.85*min(1.,e); raised+=.0009*min(1.,e); }`,
    },
    {
      name: 'hair',
      surface: 'fur',
      cell: 0.005,
      coat: 0.045,
      lie: 0.95,
      sag: 0.06,
      gloss: 0.75,
      thin: true,
      sculpt(c) {
        // Drawn back tight from a peak over the brow to a knot high on the back of the head.
        const scalp = new Clay();
        skull(scalp);
        c.with({ paint: 0x5a2413, coat: 1, joint: 'head' });
        const lock = (flow: V3, share: (x: number, y: number, z: number) => number) =>
          c.over(scalp, -0.005, {
            joint: 'head',
            k: 0.005,
            flow,
            crease: (x, y, z) => 0.009 * Math.min(1, 2 * share(x, y, z)) * step(-0.004, 0.016, hairy(x, y, z)),
          });
        const low = (y: number) => step(1.765, 1.725, y);
        lock([0, 0.15, -1], (_x, y) => 1 - low(y));
        lock([0, 0.75, -0.65], (_x, y) => low(y));
        c.keep((x, y, z) => -hairy(x, y, z) - 0.006, 0.002);
        c.ball([0, 1.768, -0.118], [0.026, 0.025, 0.021], { k: 0.01, flow: [0, -0.4, -1] });
        c.limb(
          [
            [0, 1.76, -0.13],
            [0.004, 1.715, -0.142],
            [0.006, 1.655, -0.132],
          ],
          [0.0125, 0.014, 0.004],
          { k: 0.008 },
        );
      },
      tint([x, y, z], _, color) {
        const tied = z < -0.1 && y < 1.8 && Math.abs(x) < 0.035;
        const strand = 0.7 + 0.7 * noise(x * 220, y * 60, z * 60);
        return {
          color: [color[0] * strand, color[1] * strand, color[2] * strand],
          coat: tied
            ? 0.22 + 0.7 * step(1.745, 1.7, y)
            : step(-0.001, 0.013, hairy(x, y, z)) * (0.3 + 0.4 * step(1.74, 1.8, y)),
        };
      },
    },
  ],
  eyes: [1, -1].map((side) => ({
    at: [EYE[0] * side, EYE[1], EYE[2]] as V3,
    r: BALL,
    look: [0.03 * side, -0.01, 1] as V3,
    joint: 'head',
    iris: 0x8b9a55,
    white: 0xb8aeb0,
    pupil: 'round' as const,
    size: 0.3,
    lid: 0x6a5058,
    open: [0.6, 0.32] as const,
  })),
  stance: p.stance({
    'upper.l': [0.02, 0, 0.02],
    'fore.l': [-0.3, 0, 0],
    'upper.r': [-0.06, 0, -0.02],
    'fore.r': [-0.42, 0.1, 0],
    head: [-0.02, -0.08, 0],
  }),
  idle: [
    ...standing(5),
    // It lifts its chin, as if somebody had looked at the bone a moment too long, and closes a fist.
    { joint: 'head', turn: [-0.07, 0.05, 0.02], every: 14, from: 0.55, sudden: true },
    { joint: 'hand.l', turn: [0, 0, -0.09], every: 7 },
  ],
  views: [
    { label: 'Face', pose: [0, 1.7, 0.03, 0.62, 1.46, 0.72] },
    { label: 'Bone', pose: [0, 1.7, 0.03, 1.45, 1.5, 0.6] },
  ],
};
