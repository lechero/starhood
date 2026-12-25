import { claws, person, standing } from '../../life/anatomy';
import type { Body, Rgb } from '../../life/body';
import { Clay, unit, type Solid, type V3 } from '../../life/clay';
import { folds, noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import { across, creaseAt, dress, echo, frontOf, gap, hands, part, plate, spot, tube } from './human';

// The Iselin: mammals on two legs with four arms, an upper and a lower pair,
// and very short fur over all but the face (ch 13, 1:58:47; ch 18, 3:11:12).
// 1.75 m and 81.6 kg (ch 14, 2:08:08). Large muscles, long canine teeth, a face
// that seems to scowl at rest, and strict military manners (ch 41, 9:13:46).
// Ours: the color of fur, skin and eyes, the short muzzle, the small round
// ears, no tail, and the clothes: a narrow tabard of the Republic that leaves
// all four shoulders free, with a strap that runs between the two pairs.
const H = 1.75;
const p = person({
  height: H,
  shoulders: 0.116,
  shoulderAt: 0.806,
  hips: 0.053,
  hipAt: 0.49,
  bulk: 1.3,
  carved: 1.25,
  waist: 1.02,
  neck: 1.15,
  arm: 0.97,
  foot: 1.08,
  lower: 0.118,
});
const { shoulder, elbow, wrist, hip, knee } = p.at,
  low = p.at.second ?? p.at;
const upper = hands(p.at, 'hand.l', 1.12, 1.9),
  under = hands(low, 'hand2.l', 1.02, 1.75);

const FUR = 0xa9805a,
  FACE = 0x6b4b45;
const pale: Rgb = [0.62, 0.49, 0.34],
  coatTone: Rgb = [0.4, 0.205, 0.085],
  dark: Rgb = [0.06, 0.034, 0.026],
  faceTone: Rgb = [0.15, 0.078, 0.066],
  shade: Rgb = [0.045, 0.026, 0.026],
  flush: Rgb = [0.21, 0.085, 0.072];
const EYE: V3 = [0.0345, 1.6465, 0.0765],
  BALL = 0.0135;
const lids = gap(EYE, BALL, { half: 0.0134, above: 0.0064, below: 0.0054, tilt: 0.2 });

/** Meters inside the bare face, less than 0 where the fur begins. It comes to a peak between the brows. */
const bald = (x: number, y: number, z: number) => {
  const ax = Math.abs(x),
    up = y - 1.612;
  const round =
    1 -
    Math.hypot(
      ax / (0.0655 - 0.012 * step(-0.02, -0.06, up)),
      up / (up > 0 ? 0.078 - 0.012 * step(0.018, 0, ax) : 0.072),
    );
  return Math.min(round * 0.055, (z - 0.018) * 0.8);
};

/** How long the coat is round the face, 0 to 1. It fades over 3 cm, along a ragged line. */
const rim = (x: number, y: number, z: number) =>
  step(0.0115, -0.018, bald(x, y, z) + 0.006 * (noise(Math.abs(x) * 160, y * 160, z * 160) - 0.5));
/** The muscles that a second pair of shoulders needs: a lower chest, a second collarbone and a second pair of wings on the back. */
function ribs(c: Clay) {
  const [x, y, z] = low.shoulder,
    chest = { joint: 'chest', flow: [0, -1, 0] as V3 };
  c.ball([0, 1.19, -0.006], [0.142, 0.15, 0.1], { ...chest, k: 0.06 });
  c.ball([0.066, 1.17, 0.066], [0.066, 0.043, 0.034], { ...chest, both: true, k: 0.028, turn: [0.1, 0.3, -0.12] });
  c.ball([0.098, 1.12, -0.052], [0.05, 0.1, 0.04], { ...chest, both: true, k: 0.04 });
  c.limb(
    [
      [0.014, y + 0.066, 0.062],
      [x * 0.86, y + 0.03, z + 0.034],
    ],
    [0.017, 0.022],
    { ...chest, both: true, k: 0.03 },
  );
  c.limb(
    [
      [0.022, y + 0.09, -0.09],
      [x * 0.9, y + 0.016, z - 0.024],
    ],
    [0.03, 0.034],
    { ...chest, both: true, k: 0.04 },
  );
}
/** All of the body but the head and the hands. */
function frame(c: Clay) {
  p.torso(c);
  ribs(c);
  p.arms(c);
  // A thick neck that grows out of the shoulders.
  c.limb(
    [
      [0, 1.4, -0.03],
      [0, 1.6, -0.018],
    ],
    [0.074, 0.056],
    { joint: 'neck', k: 0.045, flow: [0, -1, 0] },
  );
}
// Clothes fit over a plain body, without head and hands, which is much quicker to measure than the fur.
const plain = new Clay({ coat: 0 }),
  core = new Clay({ coat: 0 }),
  tips = p.feet(new Clay());
frame(plain);
p.torso(core);
ribs(core);
p.legs(plain);

/** A broad head with a low brow, a short muzzle and a jaw to match the teeth. */
function head(c: Clay) {
  const on = { joint: 'head' },
    both = { ...on, both: true };
  const line = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(points, radii), { ...on, k, cut });
  const over = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(across(points), echo(radii), false), { ...on, k, cut });
  const middle = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(points, radii, false), { ...on, k, cut });
  const lay = (points: readonly V3[]) => points.map(([x, y, out]): V3 => [x, y, frontOf(c, x, y, 0.22) + out]);
  c.with({ flow: [0, 0.25, -1] });
  c.ball([0, 1.6625, -0.014], [0.0775, 0.0775, 0.094], { ...on, k: 0.03 });
  c.ball([0, 1.662, 0.026], [0.063, 0.052, 0.061], { ...on, k: 0.03 });
  c.ball([0, 1.622, -0.044], [0.07, 0.064, 0.062], { ...on, k: 0.035 });
  c.with({ flow: [0, -0.6, -1] });
  c.ball([0, 1.618, 0.034], [0.0615, 0.069, 0.06], { ...on, k: 0.022 });
  // Jaw and the muscles that close it.
  line(
    [
      [0.06, 1.622, -0.006],
      [0.0545, 1.568, 0.012],
      [0.0375, 1.548, 0.055],
      [0.0135, 1.5425, 0.0865],
    ],
    [0.0118, 0.0125, 0.012, 0.0125],
    0.026,
  );
  c.ball([0.0535, 1.598, 0.016], [0.0185, 0.039, 0.034], { ...both, k: 0.024 });
  c.ball([0, 1.546, 0.09], [0.0195, 0.0145, 0.0155], { ...on, k: 0.02 });
  c.ball([0, 1.556, 0.036], [0.04, 0.02, 0.044], { ...on, k: 0.026 });
  c.ball([0.0505, 1.6275, 0.0525], [0.0215, 0.015, 0.0205], { ...both, k: 0.02, turn: [0, 0.7, 0.24] });
  c.ball([0.036, 1.596, 0.062], [0.0175, 0.022, 0.02], { ...both, k: 0.024 });
  // The muzzle.
  c.ball([0, 1.592, 0.078], [0.036, 0.0265, 0.036], { ...on, k: 0.024 });
  // The brow comes down to the root of the nose, which is the scowl.
  line(
    [
      [0.0075, 1.6605, 0.0975],
      [0.0235, 1.6705, 0.1005],
      [0.0445, 1.6755, 0.0855],
      [0.061, 1.671, 0.0575],
    ],
    [0.0085, 0.0112, 0.0112, 0.008],
    0.013,
  );
  // Nose: short, broad and flat, with a leathery tip.
  middle(
    [
      [0, 1.6605, 0.092],
      [0, 1.642, 0.0995],
      [0, 1.6235, 0.1105],
    ],
    [0.0095, 0.0098, 0.0112],
    0.013,
  );
  c.ball([0, 1.6165, 0.1155], [0.0135, 0.0092, 0.0088], { ...on, k: 0.008 });
  c.ball([0.0125, 1.6135, 0.1085], [0.0078, 0.0078, 0.0112], { ...both, k: 0.0085, turn: [0, 0.35, 0] });
  c.ball([0.0092, 1.6105, 0.1185], [0.0044, 0.004, 0.0068], { ...both, k: 0.002, cut: true, turn: [0, 0.5, -0.4] });
  middle(
    lay([
      [0, 1.612, 0.0006],
      [0, 1.603, 0.001],
      [0, 1.594, 0.0014],
    ]),
    [0.0013, 0.0017, 0.0012],
    0.005,
    true,
  );
  // Sockets and lids.
  c.ball([0.0335, 1.6475, 0.0985], [0.0195, 0.0108, 0.0122], { ...both, k: 0.011, cut: true, turn: [0, 0.32, 0.16] });
  c.ball(EYE, [BALL + 0.0022, BALL + 0.0018, BALL + 0.0022], { ...both, k: 0.006 });
  line(
    [
      [0.0215, 1.6523, 0.0885],
      [0.0325, 1.6582, 0.0895],
      [0.044, 1.6595, 0.083],
      [0.0515, 1.6565, 0.0725],
    ],
    [0.0024, 0.0036, 0.0036, 0.0024],
    0.005,
  );
  line(
    [
      [0.0215, 1.6375, 0.0855],
      [0.0335, 1.6345, 0.0855],
      [0.0465, 1.6385, 0.0765],
    ],
    [0.0018, 0.0024, 0.0016],
    0.007,
  );
  // Furrows between the brows and wrinkles over the nose.
  line(
    lay([
      [0.0046, 1.6835, 0.0012],
      [0.0056, 1.673, 0.0006],
      [0.0042, 1.6625, 0.0014],
    ]),
    [0.0008, 0.0014, 0.0008],
    0.006,
    true,
  );
  for (const [y, out] of [
    [1.6465, 0.0012],
    [1.639, 0.0016],
  ])
    over(
      lay([
        [0, y, out],
        [0.008, y + 0.0015, out + 0.0004],
        [0.0145, y + 0.0052, out + 0.0014],
      ]),
      [0.0009, 0.0011, 0.0004],
      0.0045,
      true,
    );
  // A deep fold from the wing of the nose round the muzzle.
  line(
    lay([
      [0.0235, 1.6165, 0.004],
      [0.034, 1.6, 0.0035],
      [0.0395, 1.578, 0.0045],
    ]),
    [0.002, 0.0042, 0.002],
    0.012,
    true,
  );
  // Lips: thin, wide and turned down, raised where the great teeth stand.
  const top = lay([
      [0, 1.589, -0.002],
      [0.0095, 1.5905, -0.0018],
      [0.02, 1.5885, -0.0014],
      [0.0325, 1.5775, -0.0026],
    ]),
    foot = lay([
      [0, 1.5785, -0.003],
      [0.014, 1.5785, -0.0028],
      [0.0305, 1.5715, -0.003],
    ]);
  over(top, [0.0038, 0.0044, 0.0048, 0.0014], 0.007);
  over(foot, [0.0048, 0.0045, 0.0014], 0.007);
  over(
    lay(MOUTH.map(([x, y], i): V3 => [x, y, [-0.0014, -0.0014, -0.0012, -0.0004, 0.0016][i]])),
    [0.0011, 0.0011, 0.0012, 0.0009, 0.0004],
    0.0036,
    true,
  );
  // Round ears, set high and laid back, with a thick rim.
  const lean = { ...both, turn: [0.3, 0.55, -0.5] as V3 };
  c.ball([0.083, 1.69, -0.022], [0.0125, 0.0265, 0.0235], { ...lean, k: 0.008, flow: [0.3, 1, -0.4], coat: 0.4 });
  c.ball([0.0925, 1.6925, -0.0145], [0.0095, 0.0175, 0.0145], { ...lean, k: 0.004, cut: true });
  c.ball([0.0195, 1.6448, 0.0855], [0.0024, 0.0022, 0.0026], { ...both, k: 0.002 });
  c.solid(lids, { ...on, k: 0.0007, cut: true });
}
/** The line where the lips meet, from the middle to the left corner. */
const MOUTH = [
  [0, 1.5838],
  [0.0095, 1.5846],
  [0.0205, 1.5822],
  [0.0305, 1.5755],
  [0.0355, 1.5705],
] as const;
const bare = new Clay({ coat: 0 });
head(bare);

const BELT = 0.985,
  STRAP = 1.312;
/** A narrow front and back that leave the shoulders and the flanks free, and close round the waist. */
const tabard: Solid = (x, y, z) =>
  Math.max(
    (Math.abs(x) - 0.084 - 0.058 * step(1.3, 1.42, y) - 0.09 * step(1.1, 1.03, y)) * 0.7,
    0.95 - y,
    y - 1.52,
    Math.min(0.09 - Math.abs(x), y - 1.412 - 0.05 * step(0.02, -0.06, z) - 9 * x * x) * 0.7,
  );
/** Its tails, before and behind, hang to the knee. */
const tails: Solid = (x, y, z) => {
  const t = Math.min(1, Math.max(0, (BELT - y) / 0.4)),
    b = (z < 0 ? 0.122 + 0.05 * step(0, 0.3, t) : 0.121 + 0.034 * step(0, 0.5, t)) + 0.01 * t;
  const shell = Math.abs((Math.hypot(x / 0.26, (z + 0.004) / b) - 1) * b * 0.9) - 0.0065;
  return Math.max(shell, Math.abs(x) - 0.074 - 0.03 * t, y - BELT - 0.01, 0.56 - y + 0.25 * Math.abs(x));
};
const trousers: Solid = (x, y) => Math.max(y - 1.0, 0.335 - y, Math.abs(x) - 0.24);
const hung = folds(
  0.0105,
  0.06,
  [
    { at: [0.05, BELT + 0.08, 0.09], reach: 0.14, run: [0.45, 1, 0] },
    { at: [0.05, BELT + 0.08, -0.08], reach: 0.14, run: [0.3, 1, 0] },
  ],
  0.12,
);
const creased = folds(
  0.0135,
  0.062,
  [
    { at: [knee[0], knee[1] - 0.02, -0.03], reach: 0.15, run: [1, 0.2, 0] },
    { at: [knee[0], 0.4, 0.03], reach: 0.12, run: [1, -0.2, 0], deep: 1.1 },
    { at: [hip[0], hip[1] - 0.16, 0.05], reach: 0.18, run: [0.5, 1, 0], deep: 0.8 },
  ],
  0.24,
);
/** A band round a limb, so far between two places. */
const band =
  (from: V3, to: V3, at: number, half: number, reach: number): Solid =>
  (x, y, z) => {
    const e: V3 = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]),
      q: V3 = [Math.abs(x) - from[0], y - from[1], z - from[2]];
    const t = q[0] * e[0] + q[1] * e[1] + q[2] * e[2],
      long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    return Math.max(
      Math.abs(t - at * long) - half,
      Math.hypot(q[0] - e[0] * t, q[1] - e[1] * t, q[2] - e[2] * t) - reach,
    );
  };
const cuffs = [
  band(elbow, wrist, 0.74, 0.034, 0.08),
  band(low.elbow, low.wrist, 0.74, 0.03, 0.08),
  band(shoulder, elbow, 0.62, 0.0125, 0.076),
];
const cuff: Solid = (x, y, z) => Math.min(...cuffs.map((d) => d(x, y, z)));

export const iselin: Body = {
  height: H,
  box: { lo: [-0.68, 0, -0.24], hi: [0.68, H + 0.01, 0.28] },
  joints: p.joints,
  layers: [
    {
      name: 'fur',
      surface: 'fur',
      cell: 0.0078,
      coat: 0.008,
      lie: 0.8,
      gloss: 0.35,
      under: ['trousers'],
      fine: [
        ...upper.boxes(0.0042),
        ...under.boxes(0.0042),
        ...[1, -1].map((s) => ({
          lo: [s > 0 ? 0.062 : -0.118, 1.655, -0.055] as V3,
          hi: [s > 0 ? 0.118 : -0.062, 1.728, 0.015] as V3,
          cell: 0.0036,
        })),
      ],
      sculpt(c) {
        c.with({ paint: FUR, coat: 1 });
        frame(c);
        p.legs(c, { flow: [0, -1, 0] });
        upper.sculpt(c, { coat: 0.4 });
        under.sculpt(c, { coat: 0.4 });
        p.feet(c, { coat: 0.4 });
        head(c);
        // Hollow behind the bare face, which is a layer of its own.
        c.solid((x, y, z) => 0.013 - bald(x, y, z), { joint: 'head', k: 0.002, cut: true });
      },
      tint(q, n, _, coat) {
        const [x, y, z] = q,
          ax = Math.abs(x),
          patch = noise(x * 11, y * 9, z * 11);
        // Darker along the back and down the limbs, pale on the chest and inside the arms.
        let to = mixed(coatTone, dark, 0.55 * step(0.25, -0.9, n[2] + 0.35 * (patch - 0.5)));
        to = mixed(
          to,
          pale,
          0.6 * step(0.3, 0.95, n[2]) * step(0.2, 0.06, ax) * step(0.9, 1.05, y) * step(1.6, 1.5, y),
        );
        const far = Math.max(
          step(0.36, 0.52, p.onArm(x, y) ?? 0) * step(0.26, 0.32, ax),
          step(0.42, 0.12, y),
          step(0.29, 0.44, ax) * step(1.0, 0.8, y),
        );
        to = mixed(to, dark, 0.72 * far);
        // Bars over the shoulders, a dark cap and a dark ring round the face.
        const bars =
          step(0.35, 0.75, Math.sin((y + 0.35 * ax + 0.03 * patch) * 92)) * step(0.13, 0.2, ax) * step(0.9, 1.1, y);
        to = mixed(to, dark, 0.75 * bars * (1 - far));
        if (y > 1.5) {
          to = mixed(to, dark, 0.7 * step(1.62, 1.7, y + 0.1 * patch) * step(0.05, 0.028, ax - 0.2 * (y - 1.66)));
          to = mixed(to, pale, 0.5 * step(1.58, 1.55, y) * step(-0.01, 0.05, z));
        }
        const grain = 0.82 + 0.36 * noise(x * 170, y * 90, z * 170);
        return {
          color: [to[0] * grain, to[1] * grain, to[2] * grain],
          coat: coat * rim(x, y, z) * step(0.02, 0.05, y) * (0.25 + 0.75 * step(-0.012, 0.004, tabard(x, y, z))),
        };
      },
      trim: upper.nails('vec3(.03,.024,.024)') + under.nails('vec3(.03,.024,.024)'),
    },
    {
      name: 'face',
      surface: 'skin',
      cell: 0.012,
      fine: [{ lo: [-0.085, 1.515, -0.005], hi: [0.085, 1.72, 0.15], cell: 0.0026 }],
      gloss: 0.3,
      sculpt(c) {
        c.with({ paint: FACE, coat: 0, joint: 'head' });
        // It sinks into the fur at its edge.
        c.over(bare, -0.002, { crease: (x, y, z) => 0.0042 * step(-0.001, 0.007, bald(x, y, z)) });
        c.keep((x, y, z) => -bald(x, y, z) - 0.003, 0.001);
      },
      tint(q, n) {
        const [x, y, z] = q,
          ax = Math.abs(x);
        let to = mixed(faceTone, [0.1, 0.055, 0.052], 0.7 * noise(x * 30, y * 30, z * 30));
        to = mixed(to, flush, 0.45 * spot(q, [0.04, 1.625, 0.07], 0.035) + 0.3 * spot(q, [0, 1.59, 0.115], 0.03));
        to = mixed(to, shade, 0.65 * step(0.022, 0.009, Math.hypot(ax - EYE[0], (y - 1.648) * 1.1)));
        // The leather of the nose, and dark lips.
        to = mixed(
          to,
          [0.022, 0.016, 0.017],
          0.92 * step(0.0212, 0.0175, Math.hypot(ax, (y - 1.6135) * 1.5)) * step(0.106, 0.11, z),
        );
        const lipAt = 1.5838 - 0.0135 * step(0.008, 0.038, ax);
        to = mixed(
          to,
          shade,
          0.75 * step(0.0085, 0.0055, Math.abs(y - lipAt)) * step(0.037, 0.033, ax) * step(0.05, 0.06, z),
        );
        to = mixed(to, shade, 0.25 * step(-0.3, -0.9, n[1]));
        // Toward the rim the skin takes on the color of the fur.
        const edge = bald(x, y, z) + 0.007 * (noise(ax * 160, y * 160, z * 160) - 0.5);
        to = mixed(
          to,
          mixed(mixed(coatTone, dark, 0.35), mixed(coatTone, pale, 0.3), step(1.605, 1.56, y)),
          0.88 * step(0.02, 0.001, edge),
        );
        const nostril = step(0.0062, 0.0035, Math.hypot(ax - 0.0092, y - 1.6105)) * step(0.108, 0.111, z);
        if (nostril > 0) return { color: mixed(to, [0.006, 0.004, 0.004], nostril), shine: -0.8 * nostril };
        return {
          color: to,
          shine: 0.22 * step(0.0212, 0.0175, Math.hypot(ax, (y - 1.6135) * 1.5)) * step(0.106, 0.11, z),
        };
      },
      trim: `
        vec3 q=vec3(abs(p.x),p.yz);
        // Coarse pores, wrinkles under the eyes, and a dark rim on the lids.
        vec3 g=cells(p*420.); c*=.93+.09*smoothstep(.1,.5,g.x); raised-=.0002*smoothstep(.3,.1,g.x);
        vec2 e=q.xy-vec2(${EYE[0]},${EYE[1]}); vec2 f=vec2(e.x*.98+e.y*.199,e.y*.98-e.x*.199);
        float under=length(vec2(f.x*.8,f.y+.001)); float w=line(under-.0165,.003)+.7*line(under-.0212,.003);
        w*=smoothstep(-.002,-.009,f.y)*smoothstep(.019,.008,abs(f.x)); c*=1.-.2*w;
        float rim=length(vec2(f.x*.36,f.y+.0004)); c*=1.-.75*smoothstep(.0072,.0052,rim)*step(.05,p.z);`,
    },
    {
      name: 'teeth',
      surface: 'horn',
      cell: 0.012,
      thin: true,
      fine: [
        { lo: [-0.05, 1.54, 0.05], hi: [0.05, 1.61, 0.15], cell: 0.0014 },
        { lo: [-0.24, 0, 0.05], hi: [0.24, 0.05, 0.28], cell: 0.003 },
      ],
      gloss: 0.8,
      sculpt(c) {
        c.with({ paint: 0xd8cba8, coat: 0, joint: 'head', k: 0.0012 });
        const z = (x: number, y: number) => frontOf(bare, x, y, 0.22);
        // The upper canines reach over the lower lip. Two short ones stand up outside them.
        c.solid(
          tube(
            [
              [0.0188, 1.5885, z(0.0188, 1.5885) - 0.0032],
              [0.0198, 1.579, z(0.0198, 1.579) + 0.0022],
              [0.0205, 1.5695, z(0.0205, 1.5695) + 0.0022],
              [0.0203, 1.5605, z(0.0203, 1.5605) + 0.0002],
            ],
            [0.0046, 0.0042, 0.003, 0.0008],
          ),
        );
        c.solid(
          tube(
            [
              [0.0282, 1.5715, z(0.0282, 1.5715) - 0.0028],
              [0.0286, 1.579, z(0.0286, 1.579) + 0.0016],
              [0.0284, 1.5875, z(0.0284, 1.5875) + 0.0012],
            ],
            [0.0034, 0.0028, 0.0007],
          ),
        );
        claws(c, tips, 0.012, [0, -1, 0], { paint: 0x1a1512, k: 0.002 });
      },
      tint([, y], _, color) {
        const root = y > 1 ? step(1.574, 1.588, y) : 0;
        return { color: mixed(color, [0.2, 0.12, 0.05], 0.6 * root), shine: 0.2 };
      },
    },
    {
      name: 'trousers',
      surface: 'cloth',
      cell: 0.0088,
      gloss: 0.22,
      sculpt(c) {
        c.with({ paint: 0x26262d, coat: 0 });
        const form = new Clay();
        form.over(part(plain, trousers), 0.011);
        // Full above the knee and drawn in by a band below it.
        form.limb(
          [
            [hip[0] * 1.06, 0.8, -0.004],
            [knee[0] * 1.02, knee[1] + 0.03, 0.002],
            [knee[0], 0.385, -0.008],
          ],
          [0.1, 0.081, 0.071],
          { k: 0.03, joints: ['thigh.l', 'shin.l'], both: true },
        );
        dress(c, form, (x, y, z) => creased(x, y, z) * step(0.95, 0.88, y) * step(0.355, 0.385, y));
        c.keep(trousers, 0.006);
      },
      trim: `
        ${creaseAt([knee[0], knee[1] - 0.03, 0], [1, 0.12, 0.1], 0.15, 2)}
        float hem=p.y-.335; float cuff=smoothstep(.0316,.0304,hem); c=mix(c,vec3(.03,.085,.095),cuff); raised+=.0012*cuff;
        float e=line(hem-.031,.004); c=mix(c,vec3(.52,.29,.075),e); shine+=.8*e; raised+=.0008*e;
        float side=step(.12,abs(p.x))*line(p.z+.002,.0018); c*=1.-.5*side; raised-=.001*side;`,
    },
    {
      name: 'tabard',
      surface: 'cloth',
      cell: 0.0085,
      gloss: 0.32,
      sculpt(c) {
        c.with({ paint: 0x1a4147, coat: 0 });
        const form = new Clay();
        form.over(part(plain, tabard), 0.011);
        dress(c, form, (x, y, z) => hung(x, y, z) * step(0.012, 0.07, Math.abs(y - BELT)) + 0.004);
        c.keep(tabard, 0.004);
        c.solid(tails, { joint: 'hips', k: 0.004 });
      },
      trim: `
        const vec3 brass=vec3(.52,.29,.075);
        float ax=abs(p.x),y=p.y;
        float edge=y>.99?(.084+.058*smoothstep(1.3,1.42,y)+.09*smoothstep(1.1,1.03,y)-ax):(.074+.075*(.985-y)-ax);
        float foot=y-.56-.25*ax;
        // A border of small panels, each row over the next, inside a brass edge.
        float d=y<.99?min(edge,foot):edge;
        float rim=line(d-.0065,.0042)+line(d-.0335,.003); 
        vec2 g=vec2(d*74.,y*56.); if(y<.9&&foot<edge) g=vec2(d*74.,p.x*56.);
        if(d>.008&&d<.0325){ float r=floor(g.x),x=fract(g.y+.5*mod(r,2.))-.5,t=fract(g.x); float lip=smoothstep(0.,.14,t-1.1*x*x);
          c=mix(c,vec3(.035,.105,.115)*(.35+.95*lip*(1.-.4*t)),1.); raised+=.0016*lip*(1.-.5*t); shine+=.2*lip; }
        c=mix(c,brass,min(1.,rim)); shine+=.85*min(1.,rim); raised+=.001*min(1.,rim);
        ${creaseAt([0.05, BELT + 0.08, 0.1], [0.45, 1, 0], 0.13, 7)}`,
    },
    {
      name: 'straps',
      surface: 'hide',
      cell: 0.0078,
      gloss: 0.6,
      thin: true,
      sculpt(c, made) {
        const cloth = made[4];
        c.with({ paint: 0x35241a, coat: 0 });
        // A broad belt, and a strap round the ribs between the two pairs of arms.
        const belt: Solid = (x, y) => Math.max(Math.abs(y - BELT) - 0.033, Math.abs(x) - 0.22),
          strap: Solid = (x, y) => Math.max(Math.abs(y - STRAP + 0.12 * Math.abs(x)) - 0.0135, Math.abs(x) - 0.19);
        const round = new Clay({ paint: 0x35241a, coat: 0 });
        const both: Solid = (x, y, z) => Math.min(belt(x, y, z), strap(x, y, z));
        round.over(part(cloth, both), 0.0042);
        round.over(part(core, both), 0.0105, { k: 0.012 });
        round.keep(both, 0.003);
        c.over(round, 0);
        // Cuffs on all four wrists, and a ring on the upper arms.
        const worn = new Clay({ paint: 0x35241a, coat: 0 });
        worn.over(part(plain, cuff), 0.0088);
        worn.keep(cuff, 0.003);
        c.over(worn, 0);
      },
      trim: `
        if(abs(p.x)<.24&&p.y>.9){ float d=p.y<1.1?.033-abs(p.y-${BELT}):.0135-abs(p.y-${STRAP}+.12*abs(p.x));
          c*=1.-.45*line(d-.0042,.0012)*step(.42,fract((p.x+p.z)*150.)); }`,
    },
    {
      name: 'metal',
      surface: 'metal',
      cell: 0.012,
      thin: true,
      fine: [{ lo: [-0.12, 0.93, 0.02], hi: [0.12, 1.36, 0.2], cell: 0.003 }],
      gloss: 0.62,
      sculpt(c, made) {
        const straps = made[5];
        c.with({ paint: 0xc08d3e, coat: 0, k: 0.0012 });
        // The buckle is two pairs of bars, one pair over the other.
        plate(c, straps, [0, BELT], [0.036, 0.029, 0.003], {
          joint: 'hips',
          out: 0.002,
          round: 0.003,
          paint: 0x3c2f1d,
        });
        for (const x of [-0.0165, 0.0165])
          for (const y of [-0.0125, 0.0125])
            plate(c, straps, [x, BELT + y], [0.0135, 0.0085, 0.0038], { joint: 'hips', out: 0.0055, round: 0.002 });
        plate(c, straps, [0, STRAP], [0.0165, 0.0185, 0.0032], { joint: 'chest', out: 0.002, round: 0.003 });
        for (const x of [-0.062, 0.062])
          plate(c, straps, [x, STRAP - 0.0074], [0.006, 0.0165, 0.003], { joint: 'chest', out: 0.0018, round: 0.002 });
      },
    },
  ],
  eyes: [1, -1].map((side) => ({
    at: [EYE[0] * side, EYE[1], EYE[2]] as V3,
    r: BALL,
    look: [0.03 * side, -0.02, 1] as V3,
    joint: 'head',
    iris: 0xc98a24,
    white: 0x9c8a78,
    pupil: 'round' as const,
    size: 0.36,
    lid: 0x3a2624,
    open: [0.5, 0.32] as const,
  })),
  // The upper arms stand off, as they must with a pair below them. The lower hands rest one on the other before the belt.
  stance: p.stance(
    {
      'upper.l': [0.06, 0, 0.12],
      'fore.l': [-0.32, 0, -0.1],
      'upper.r': [0.02, 0, -0.1],
      'fore.r': [-0.5, 0, 0.14],
      'upper2.l': [-0.35, 0, -0.03],
      'fore2.l': [-0.95, 0, -1.75],
      'upper2.r': [-0.05, 0, 0.08],
      'fore2.r': [-1.05, 0, 1.6],
      head: [0.05, 0, 0],
    },
    0.2,
  ),
  idle: [
    ...standing(4.2),
    // The lower hands take a firmer hold of each other, and the head goes down a little: it would rather not wait.
    { joint: 'fore2.l', turn: [-0.05, 0.03, 0], every: 9, from: 0.3, sudden: true },
    { joint: 'fore2.r', turn: [-0.05, -0.03, 0], every: 9, from: 0.3, sudden: true },
    { joint: 'head', turn: [0.05, -0.04, 0], every: 9, from: 0.28, sudden: true },
    { joint: 'hand.r', turn: [0, 0, 0.1], every: 6.4 },
  ],
  views: [
    { label: 'Face', pose: [0, 1.61, 0.04, 0.5, 1.48, 0.72] },
    { label: 'Four arms', pose: [0, 1.2, 0, 0.75, 1.4, 1.5] },
  ],
};
