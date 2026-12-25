import type { Body, Idle, Rgb } from '../../life/body';
import { softMax, add, Clay, mix, sub, times, unit, type Look, type V3 } from '../../life/clay';
import { lean } from '../../life/anatomy';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import { cord, cross, curve, disc, plate, put, sway, wander, wear, type Rib } from './arthropod';

// The Alumari: insect-like (ch 3, 27:05; ch 16, 2:42:37), with eight limbs,
// eight eyes and mandibles (book two, ch 1, 1:45), a carapace (book two, ch 36,
// 7:07:51) and claws (book two, ch 39, 7:38:17). They move smoothly (book two,
// ch 1, 1:52) and are short (book two, ch 5, 56:30), yet one kind of suit fits
// a human, a Knuknu or one of them (book two, ch 21, 4:10:58). They depend on
// machines for comfort and survival (ch 32, 6:57:16).
//
// Ours: which limbs walk and which hold, the shape of the plates and the head,
// the colors, the size in meters, and the climate pack that warms and wets the
// air for the openings in the flanks.
const H = 1.5;
const JADE = 0x4c8f7b,
  CREAM = 0xcfc6a4,
  DARK = 0x27322f,
  SLATE = 0x7b8794,
  HORN = 0x232725,
  PALP = 0x7d7458;

// ── Where everything is, on its left ────────────────────────────────────

const legs = [
  {
    name: 'fore',
    hip: [0.1, 0.585, 0.035] as V3,
    knee: [0.232, 0.668, 0.172] as V3,
    ankle: [0.228, 0.108, 0.222] as V3,
    toe: [0.246, 0.014, 0.302] as V3,
    out: [0.55, 0.35, 0.75] as V3,
  },
  {
    name: 'hind',
    hip: [0.105, 0.58, -0.09] as V3,
    knee: [0.272, 0.69, -0.196] as V3,
    ankle: [0.292, 0.108, -0.292] as V3,
    toe: [0.33, 0.014, -0.36] as V3,
    out: [0.75, 0.35, -0.5] as V3,
  },
];
const strong = {
  name: 'arm',
  shoulder: [0.182, 1.06, 0.012] as V3,
  elbow: [0.298, 0.858, -0.012] as V3,
  wrist: [0.318, 0.752, 0.205] as V3,
};
const finer = {
  name: 'fine',
  shoulder: [0.12, 0.918, 0.058] as V3,
  elbow: [0.222, 0.782, 0.142] as V3,
  wrist: [0.108, 0.83, 0.312] as V3,
};
/** The head is laid out at one size and drawn a little larger, with its crown in place. */
const BIG = 1.1;
const e = (x: number, y: number, z: number): V3 => [x * BIG, H - (H - y) * BIG, 0.015 + (z - 0.015) * BIG];
type Eyelet = { at: V3; r: number; look: V3 };
const eyes: Eyelet[] = [
  { at: e(0.0475, 1.373, 0.0735), r: 0.034, look: [0.46, 0.02, 0.88] },
  { at: e(0.073, 1.403, 0.047), r: 0.0195, look: [0.76, 0.3, 0.55] },
  { at: e(0.0835, 1.4085, 0.0105), r: 0.0145, look: [0.95, 0.32, 0.08] },
  { at: e(0.0785, 1.4075, -0.022), r: 0.0112, look: [0.9, 0.32, -0.32] },
];
const jaw: V3 = e(0.0445, 1.302, 0.066),
  palp: V3 = e(0.016, 1.283, 0.082),
  palpEnd: V3 = e(0.0215, 1.262, 0.099);

const joints: Body['joints'] = {
  root: { at: [0, 0, 0] },
  pelvis: { at: [0, 0.63, -0.04], parent: 'root' },
  tail: { at: [0, 0.64, -0.13], parent: 'pelvis' },
  tail2: { at: [0, 0.49, -0.32], parent: 'tail' },
  waist: { at: [0, 0.74, -0.035], parent: 'pelvis' },
  chest: { at: [0, 0.92, -0.01], parent: 'waist' },
  neck: { at: [0, 1.17, 0], parent: 'chest' },
  head: { at: [0, 1.27, 0.012], parent: 'neck' },
};
for (const [s, side] of [
  ['.l', 1],
  ['.r', -1],
] as const) {
  const at = ([x, y, z]: V3): V3 => [x * side, y, z];
  joints['jaw' + s] = { at: at(jaw), parent: 'head' };
  joints['palp' + s] = { at: at(palp), parent: 'head' };
  joints['palp2' + s] = { at: at(palpEnd), parent: 'palp' + s };
  for (const l of legs) {
    joints[l.name + 'Hip' + s] = { at: at(l.hip), parent: 'pelvis' };
    joints[l.name + 'Knee' + s] = { at: at(l.knee), parent: l.name + 'Hip' + s };
    joints[l.name + 'Foot' + s] = { at: at(l.ankle), parent: l.name + 'Knee' + s };
  }
  for (const a of [strong, finer]) {
    joints[a.name + 'Upper' + s] = { at: at(a.shoulder), parent: 'chest' };
    joints[a.name + 'Fore' + s] = { at: at(a.elbow), parent: a.name + 'Upper' + s };
    joints[a.name + 'Hand' + s] = { at: at(a.wrist), parent: a.name + 'Fore' + s };
  }
}

// ── Fingers ─────────────────────────────────────────────────────────────

/** One digit from the palm outward: its joints, how thick it is, and the claw at the end. */
type Digit = { points: V3[]; thick: number; joint: string; back: V3 };
/** Two or three digits against a thumb. */
function digits(a: typeof strong, size: number, fingers: number, thick: number, spread: number): Digit[] {
  const along = unit(sub(a.wrist, a.elbow)),
    palm = unit(sub([0, -0.35, 0.1], times(along, -0.35 * along[1] + 0.1 * along[2]))),
    side = cross(along, palm);
  const place = (d: number, t: number, p: number) =>
    add(a.wrist, add(times(along, d * size), add(times(side, t * size), times(palm, p * size))));
  const joint = a.name + 'Hand.l',
    out: Digit[] = [];
  for (let i = 0; i < fingers; i++) {
    const t = i - (fingers - 1) / 2;
    let at = place(0.4, t * 0.38, -0.08),
      way = unit(add(along, times(side, t * spread)));
    const points = [at];
    for (const [l, b] of [
      [0.44, 0.1],
      [0.34, 0.46],
      [0.33, 0.42],
    ]) {
      way = lean(way, palm, b);
      at = add(at, times(way, l * size * (1 - 0.06 * Math.abs(t))));
      points.push(at);
    }
    out.push({ points, thick, joint, back: times(palm, -1) });
  }
  // The thumb closes from below.
  let at = place(0.26, 0.04, 0.3),
    way = unit(add(along, times(palm, 0.85)));
  const points = [at];
  for (const [l, b] of [
    [0.4, 0.4],
    [0.38, 0.5],
  ]) {
    way = lean(way, times(palm, -1), b);
    at = add(at, times(way, l * size));
    points.push(at);
  }
  out.push({ points, thick: thick * 1.1, joint, back: palm });
  return out;
}
const claws = [...digits(strong, 0.112, 2, 0.0168, 0.5), ...digits(finer, 0.092, 3, 0.0082, 0.34)];

// ── The soft body between the plates ────────────────────────────────────

const abdomen: [at: V3, wide: number][] = [
  [[0, 0.655, -0.1], 0.092],
  [[0, 0.63, -0.205], 0.112],
  [[0, 0.555, -0.295], 0.112],
  [[0, 0.455, -0.345], 0.095],
  [[0, 0.355, -0.355], 0.07],
  [[0, 0.275, -0.335], 0.034],
];
function core(c: Clay) {
  c.with({ paint: DARK, k: 0.03 });
  c.limb(
    [
      [0, 0.61, -0.05],
      [0, 0.74, -0.035],
      [0, 0.9, -0.012],
      [0, 1.06, 0],
    ],
    [0.08, 0.057, 0.076, 0.094],
    { joints: ['pelvis', 'waist', 'chest'] },
  );
  c.ball([0, 1.055, -0.005], [0.15, 0.085, 0.09], { joint: 'chest', k: 0.05 });
  c.limb(
    abdomen.map(([at]) => at),
    abdomen.map(([, r]) => r * 0.88),
    { joints: ['tail', 'tail', 'tail2', 'tail2', 'tail2'] },
  );
  c.limb(
    [
      [0, 1.1, 0],
      [0, 1.25, 0.006],
      [0, 1.33, 0.01],
    ],
    [0.062, 0.0545, 0.052],
    { joints: ['neck', 'head'] },
  );
  // The neck folds like a bellows.
  for (let i = 0; i < 6; i++)
    c.ring([0, 1.155 + 0.021 * i, 0.002 + 0.0015 * i], [0, 1, 0.12], 0.0555 - 0.0012 * i, 0.0065, {
      joint: i < 4 ? 'neck' : 'head',
      k: 0.004,
    });
}

/** Lengths of armor on the limbs: from, to, back, ribs and the hollow at the end. */
type Piece = { from: V3; to: V3; up: V3; ribs: Rib[]; joint: string; cup: [number, number]; bend?: number };
const pieces: Piece[] = [
  ...legs.flatMap((l): Piece[] => {
    const root: V3 = [l.hip[0] * 0.55, l.hip[1] + 0.012, l.hip[2] * 0.8 - 0.005];
    return [
      {
        from: root,
        to: add(l.hip, times(unit(sub(l.hip, root)), 0.018)),
        up: [0, 1, 0],
        ribs: [
          [0, 0.04, 0.045],
          [0.5, 0.05, 0.052],
          [1, 0.047, 0.05],
        ],
        joint: 'pelvis',
        cup: [0, 0.022],
      },
      {
        from: mix(l.hip, l.knee, 0.05),
        to: add(l.knee, times(unit(sub(l.knee, l.hip)), 0.012)),
        up: [0, 1, 0],
        ribs: [
          [0, 0.024, 0.026, 0.026],
          [0.3, 0.042, 0.056, 0.042],
          [0.75, 0.033, 0.041, 0.031],
          [1, 0.038, 0.044, 0.033],
        ],
        joint: l.name + 'Hip.l',
        cup: [0, 0.024],
        bend: 0.012,
      },
      {
        from: add(l.knee, [0, 0.013, 0]),
        to: add(l.ankle, times(unit(sub(l.ankle, l.knee)), 0.008)),
        up: l.out,
        ribs: [
          [0, 0.015, 0.014],
          [0.035, 0.0265, 0.025],
          [0.12, 0.027, 0.029],
          [0.3, 0.027, 0.036, 0.026],
          [0.8, 0.0175, 0.02],
          [0.93, 0.0195, 0.0215],
          [1, 0.0245, 0.0265],
        ],
        joint: l.name + 'Knee.l',
        cup: [0, 0.012],
        bend: 0.016,
      },
    ];
  }),
  // A cap over the shoulder that slides under the shield.
  {
    from: add(strong.shoulder, [-0.022, 0.04, 0]),
    to: mix(strong.shoulder, strong.elbow, 0.42),
    up: [0.85, 0.5, 0],
    ribs: [
      [0, 0.036, 0.03],
      [0.4, 0.056, 0.05, 0.04],
      [1, 0.054, 0.053, 0.04],
    ],
    joint: 'armUpper.l',
    cup: [0, 0.024],
  },
  {
    from: mix(strong.shoulder, strong.elbow, 0.2),
    to: add(strong.elbow, times(unit(sub(strong.elbow, strong.shoulder)), 0.012)),
    up: [0.8, 0.45, 0],
    ribs: [
      [0, 0.027, 0.028],
      [0.4, 0.04, 0.042, 0.036],
      [0.8, 0.033, 0.034],
      [1, 0.039, 0.041],
    ],
    joint: 'armUpper.l',
    cup: [0, 0.026],
    bend: 0.008,
  },
  {
    from: mix(strong.elbow, strong.wrist, 0.05),
    to: add(strong.wrist, times(unit(sub(strong.wrist, strong.elbow)), 0.01)),
    up: [0.35, 0.95, 0.2],
    ribs: [
      [0, 0.027, 0.029],
      [0.32, 0.043, 0.047, 0.042],
      [0.82, 0.03, 0.031],
      [1, 0.035, 0.036],
    ],
    joint: 'armFore.l',
    cup: [0, 0.018],
  },
  // A short root that carries the finer arm out of the flank.
  {
    from: [0.055, 0.925, -0.005],
    to: add(finer.shoulder, [0.009, -0.001, 0.009]),
    up: [0, 1, 0],
    ribs: [
      [0, 0.03, 0.034],
      [0.5, 0.032, 0.034],
      [1, 0.0265, 0.028],
    ],
    joint: 'chest',
    cup: [0, 0.014],
  },
  {
    from: mix(finer.shoulder, finer.elbow, 0.05),
    to: add(finer.elbow, times(unit(sub(finer.elbow, finer.shoulder)), 0.008)),
    up: [0.8, 0.5, 0],
    ribs: [
      [0, 0.017, 0.018],
      [0.4, 0.0225, 0.024],
      [0.82, 0.018, 0.0185],
      [1, 0.022, 0.023],
    ],
    joint: 'fineUpper.l',
    cup: [0, 0.016],
  },
  {
    from: mix(finer.elbow, finer.wrist, 0.05),
    to: add(finer.wrist, times(unit(sub(finer.wrist, finer.elbow)), 0.006)),
    up: [0.35, 0.95, 0.3],
    ribs: [
      [0, 0.014, 0.015],
      [0.3, 0.0205, 0.023],
      [0.82, 0.0145, 0.015],
      [1, 0.0175, 0.018],
    ],
    joint: 'fineFore.l',
    cup: [0, 0.012],
  },
];

// ── The carapace ────────────────────────────────────────────────────────

/** The shield over the shoulders. It stands up as a collar behind the head and runs to a point on the back. */
function shield() {
  const dome = new Clay();
  dome.ball([0, 1.085, -0.006], [0.15, 0.125, 0.136]);
  dome.ball([0.112, 1.068, -0.004], [0.094, 0.082, 0.098], { k: 0.07, both: true });
  dome.limb(
    [
      [0, 1.13, -0.004],
      [0, 1.27, 0.002],
    ],
    [0.09, 0.079],
    { k: 0.05 },
  );
  dome.limb(
    [
      [0, 1.06, -0.075],
      [0, 0.87, -0.098],
    ],
    [0.08, 0.036],
    { k: 0.06 },
  );
  // A low keel down the back.
  dome.limb(
    [
      [0, 1.24, -0.08],
      [0, 1.09, -0.143],
      [0, 0.88, -0.136],
    ],
    [0.004, 0.01, 0.007],
    { k: 0.03 },
  );
  return (x: number, y: number, z: number) => {
    const out = dome.at(x, y, z),
      wide = Math.abs(x);
    const back = step(0.0, -0.085, z),
      front = step(0.02, 0.085, z);
    const low =
      1.058 -
      back * 0.2 * step(0.17, 0.0, wide) ** 1.3 -
      front * 0.048 * step(0.14, 0.0, wide) +
      0.012 * step(0.1, 0.17, wide);
    const high = 1.222 - 0.5 * z - 0.25 * Math.max(0, z);
    // The rim is rolled, below and at the collar.
    const thick = out - 0.0042 * (step(0.018, 0.006, y - low) + step(0.016, 0.005, high - y));
    let d = softMax(thick, -(out + 0.011), 0.005);
    d = softMax(d, (low - y) * 0.62, 0.008);
    d = softMax(d, (y - high) * 0.85, 0.008);
    return softMax(d, y > 1.13 ? 0.066 - Math.hypot(x, z - 0.002) : -1, 0.004);
  };
}

function trunk(c: Clay) {
  const back = { up: [0, 0, -1] as V3, cup: [0, 0.02] as const };
  // Down the back, each plate over the next.
  const rear: [number, number, number, number, string][] = [
    [0.955, 0.83, 0.112, 0.094, 'chest'],
    [0.858, 0.745, 0.098, 0.084, 'waist'],
    [0.772, 0.655, 0.1, 0.09, 'pelvis'],
  ];
  for (const [y1, y2, w, h, joint] of rear)
    plate(
      c,
      [0, y1, -0.055 + 0.28 * (y1 - 0.77)],
      [0, y2, -0.055 + 0.28 * (y2 - 0.77)],
      back.up,
      [
        [0, w * 0.86, h * 0.8, 0.03],
        [0.6, w, h * 0.98, 0.03],
        [1, w * 1.08, h * 1.08, 0.03],
      ],
      { ...back, joint, over: -0.012, paint: JADE },
    );
  // The breast and the belly are paler and flatter.
  const front: [number, number, number, number, string][] = [
    [1.075, 0.95, 0.122, 0.099, 'chest'],
    [0.978, 0.86, 0.108, 0.095, 'chest'],
    [0.886, 0.778, 0.092, 0.086, 'waist'],
    [0.804, 0.7, 0.086, 0.081, 'waist'],
    [0.728, 0.575, 0.094, 0.088, 'pelvis'],
  ];
  for (const [y1, y2, w, h, joint] of front)
    plate(
      c,
      [0, y1, -0.03 + 0.16 * (y1 - 0.77)],
      [0, y2, -0.03 + 0.16 * (y2 - 0.77)],
      [0, 0, 1],
      [
        [0, w * 0.88, h * 0.88, 0.03],
        [0.55, w, h, 0.03],
        [1, w * (y2 < 0.6 ? 0.66 : 1.02), h * (y2 < 0.6 ? 0.8 : 1.07), 0.03],
      ],
      { cup: [0, 0.016], joint, over: 0.022, paint: CREAM, keel: 0.12 },
    );
  c.solid(shield(), { joint: 'chest', k: 0.002, paint: JADE, flow: [0, -1, -0.2] });
  // The abdomen hangs behind like the tails of a coat.
  for (let i = 0; i < 5; i++) {
    const [a, r] = abdomen[i],
      [b, q] = abdomen[i + 1],
      along = unit(sub(b, a)),
      up = unit([0, -along[2], along[1]]) as V3,
      joint = i < 2 ? 'tail' : 'tail2';
    const over = times(up, up[2] > 0 ? -1 : 1);
    plate(
      c,
      sub(a, times(along, 0.018)),
      i === 4 ? add(b, times(along, 0.03)) : add(b, times(along, 0.022)),
      over,
      i === 4
        ? [
            [0, r * 0.92, r * 0.92],
            [0.5, r * 0.95, r * 0.95],
            [0.85, r * 0.55, r * 0.55],
            [1, r * 0.12, r * 0.12],
          ]
        : [
            [0, r * 0.93, r * 0.9],
            [0.55, (r + q) * 0.515, (r + q) * 0.515],
            [1, q * 1.09 + 0.004, q * 1.09 + 0.004],
          ],
      { cup: [0, i === 4 ? 0 : 0.018], joint, over: -r * 0.32, paint: JADE },
    );
    if (i < 4)
      plate(
        c,
        sub(a, times(along, 0.004)),
        add(b, times(along, 0.012)),
        times(over, -1),
        [
          [0, r * 0.8, r * 0.9],
          [1, q * 0.86, q * 1.02],
        ],
        { cup: [0, 0.01], joint, over: r * 0.45, paint: CREAM },
      );
  }
}

// ── The head ────────────────────────────────────────────────────────────

function skull(c: Clay) {
  const on = { joint: 'head', both: true },
    r = (x: number, y = x, z = x): V3 => [x * BIG, y * BIG, z * BIG],
    b = (...sizes: number[]) => sizes.map((v) => v * BIG);
  c.with({ joint: 'head', k: 0.02, paint: JADE, flow: [0, -1, 0.2] });
  // One capsule, broad at the temples, narrow at the mouth and drawn back to a point.
  c.ball(e(0, 1.392, 0), r(0.085, 0.07, 0.086));
  c.ball(e(0.052, 1.4, 0.012), r(0.037, 0.036, 0.056), { ...on, k: 0.025, turn: [0, 0.2, 0.2] });
  c.limb([e(0, 1.374, 0.04), e(0, 1.305, 0.078)], b(0.057, 0.03), { k: 0.032 });
  c.limb([e(0, 1.42, -0.02), e(0, 1.445, -0.09), e(0, 1.462, -0.142)], b(0.056, 0.032, 0.011), { k: 0.045 });
  c.ball(e(0.043, 1.335, 0.028), r(0.029, 0.045, 0.046), { ...on, k: 0.018, turn: [0.35, 0, 0.35] });
  // The keel starts above the mouth, parts the great eyes and runs out on the crest.
  c.solid(
    cord(
      curve([
        e(0, 1.345, 0.098),
        e(0, 1.4, 0.0965),
        e(0, 1.448, 0.068),
        e(0, 1.474, 0.01),
        e(0, 1.4785, -0.06),
        e(0, 1.468, -0.14),
      ]),
      [0.004, 0.0065, 0.008, 0.0085, 0.008, 0.0055],
    ),
    { joint: 'head', k: 0.014 },
  );
  // A level brow over each row of eyes.
  const brow = curve([
    e(0.012, 1.4295, 0.0835),
    e(0.041, 1.434, 0.073),
    e(0.074, 1.43, 0.039),
    e(0.0875, 1.4235, -0.01),
    e(0.075, 1.4145, -0.056),
  ]);
  put(c, (at) => cord(brow.map(at), [0.003, 0.006, 0.0072, 0.0068, 0.003]), { ...on, k: 0.01 });
  // Every eye sits in a low rim of its own.
  for (const { at, r: wide, look } of eyes) {
    const way = unit(look);
    c.ball(sub(at, times(way, wide * 0.5)), [wide * 1.14, wide * 1.14, wide * 1.14], { ...on, k: wide * 0.55 });
    c.ring(add(at, times(way, wide * 0.38)), way, wide * 0.955, wide * 0.1, { ...on, k: wide * 0.14 });
  }
  // Upper lip, below the end of the keel.
  plate(
    c,
    e(0, 1.332, 0.086),
    e(0, 1.288, 0.0975),
    [0, 0.25, 1],
    [
      [0, 0.019, 0.013],
      [0.65, 0.028, 0.0165],
      [1, 0.03, 0.016],
    ],
    { joint: 'head', paint: JADE, edge: 0.005, keel: 0.2 },
  );
  plate(
    c,
    e(0, 1.294, 0.09),
    e(0, 1.268, 0.093),
    [0, 0.1, 1],
    [
      [0, 0.02, 0.0135],
      [0.5, 0.0205, 0.013],
      [1, 0.009, 0.006],
    ],
    { joint: 'head', paint: PALP, edge: 0.004 },
  );
  // The nape is a plate that goes down into the collar.
  plate(
    c,
    e(0, 1.42, -0.045),
    e(0, 1.318, -0.046),
    [0, 0, -1],
    [
      [0, 0.058, 0.032],
      [0.6, 0.06, 0.034],
      [1, 0.057, 0.034],
    ],
    { joint: 'head', cup: [0, 0.012], paint: JADE },
  );
}

// ── Color ───────────────────────────────────────────────────────────────

const deep: Rgb = [0.007, 0.044, 0.046],
  jade: Rgb = [0.036, 0.185, 0.155],
  pale: Rgb = [0.36, 0.58, 0.47],
  bronze: Rgb = [0.24, 0.15, 0.055],
  buff: Rgb = [0.42, 0.35, 0.2];
let shell: Clay[] = [],
  face: Clay[] = [],
  hand: Clay[] = [];
const onShell = wear(() => shell),
  onFace = wear(() => face, 0.0045),
  onHand = wear(() => hand, 0.004);
/** How far along its piece of a limb a place is, 0 to 1, or undefined on the trunk. */
function reach([x, y, z]: V3): number | undefined {
  let best = 0.062,
    at: number | undefined;
  for (const { from, to } of pieces) {
    const [a, b] = [sub(to, from), sub([Math.abs(x), y, z], from)],
      t = Math.min(1, Math.max(0, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (a[0] ** 2 + a[1] ** 2 + a[2] ** 2))),
      d = Math.hypot(b[0] - a[0] * t, b[1] - a[1] * t, b[2] - a[2] * t);
    if (d < best) [best, at] = [d, t];
  }
  return Math.abs(x) < 0.09 ? undefined : at;
}
function chitin(p: V3, n: V3, color: Rgb, look: { edge: number; deep: number }, limb?: number) {
  const [x, y, z] = p;
  const cloud = noise(x * 13 + 4, y * 13, z * 13) * 0.65 + noise(x * 37, y * 37, z * 37) * 0.35,
    fleck = noise(x * 210, y * 210, z * 210);
  // Buff lumps are high in red.
  const front = step(0.14, 0.42, color[0]);
  let to = mixed(deep, jade, step(0.25, 0.75, cloud));
  // Each length of a limb is dark where it leaves the one before.
  if (limb !== undefined) to = mixed(mixed(deep, jade, 0.9 * step(0.1, 0.75, limb)), to, 0.35);
  to = mixed(to, bronze, 0.3 * step(0.62, 0.8, fleck) + 0.22 * step(0.55, 0.75, cloud));
  to = mixed(to, pale, 0.28 * step(0.35, -0.7, n[1]));
  // The breast is palest in the middle and takes the color of the back toward its edges.
  const breast = mixed(
    mixed(buff, pale, 0.2 + 0.4 * cloud),
    jade,
    0.75 * step(0.045, 0.105, Math.abs(x)) + 0.1 * cloud,
  );
  to = mixed(to, breast, front);
  to = mixed(to, mixed(pale, buff, 0.35), 0.75 * look.edge);
  to = mixed(to, [0.006, 0.013, 0.012], 0.85 * look.deep);
  return { color: to, shine: 0.1 * (cloud - 0.5) - 0.3 * look.deep };
}
/** The head has a dark stripe through each row of eyes, under a pale brow. */
function faceTint(p: V3, n: V3, color: Rgb) {
  const made = chitin(p, n, color, onFace(p, n)),
    [x, y, z] = [Math.abs(p[0]), p[1], p[2]];
  let near = 1;
  for (let i = 0; i < eyes.length; i++) {
    const { at, r } = eyes[i],
      next = eyes[Math.min(i + 1, eyes.length - 1)];
    const [a, b] = [sub(next.at, at), sub([x, y, z], at)],
      t = Math.min(
        1,
        Math.max(0, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (a[0] ** 2 + a[1] ** 2 + a[2] ** 2 || 1)),
      );
    near = Math.min(near, Math.hypot(b[0] - a[0] * t, b[1] - a[1] * t, b[2] - a[2] * t) - (r + (next.r - r) * t));
  }
  let to = mixed(made.color, [0.007, 0.024, 0.024], 0.9 * step(0.013, 0.005, near));
  to = mixed(
    to,
    mixed(pale, buff, 0.4),
    0.6 * step(0.0145, 0.018, near) * step(0.026, 0.0195, near) * step(1.4, 1.42, y),
  );
  return { color: to, shine: made.shine };
}

// ── Life ────────────────────────────────────────────────────────────────

const standing = legs.flatMap((l) =>
  ['.l', '.r'].map((s) => ({
    chain: ['Hip', 'Knee', 'Foot'].map((j) => l.name + j + s),
    foot: [l.toe[0] * (s === '.l' ? 1 : -1), 0, l.toe[2]] as V3,
  })),
);
const idle: Idle[] = [
  // The body glides over feet that stay where they are.
  ...sway(joints, 'pelvis', { move: [0.011, 0, 0], turn: [0, 0, 0.012], every: 9.2 }, standing),
  ...sway(joints, 'pelvis', { move: [0, 0.006, 0.007], every: 6.1, from: 0.2 }, standing),
  ...standing.flatMap((leg, i) =>
    wander(
      joints,
      leg,
      [
        [0.012, 0, 0.02 * (i % 2 ? -1 : 1)],
        [0, 0, 0],
        [0, 0, 0],
      ],
      7.4,
      i * 0.27,
    ),
  ),
  { joint: 'tail', swell: [0.022, 0.02, 0.014], turn: [0.014, 0, 0], every: 3.8 },
  { joint: 'tail2', swell: [0.02, 0.012, 0.02], turn: [0.02, 0, 0], every: 3.8, from: 0.92 },
  { joint: 'waist', turn: [0.012, 0.02, 0], every: 9.2, from: 0.3 },
  { joint: 'chest', turn: [0.01, 0, 0.008], every: 6.1, from: 0.5 },
  { joint: 'neck', turn: [0.02, 0.05, 0.012], every: 10.4 },
  { joint: 'head', turn: [0.025, 0.1, 0.03], every: 10.4, from: 0.93 },
  { joint: 'armUpper.l', turn: [0.02, 0, 0.018], every: 6.1, from: 0.35 },
  { joint: 'armUpper.r', turn: [0.02, 0, -0.018], every: 6.1, from: 0.4 },
  { joint: 'armFore.l', turn: [0.035, 0.02, 0], every: 7.7 },
  { joint: 'fineUpper.l', turn: [0.02, 0, 0.02], every: 5.3 },
  { joint: 'fineUpper.r', turn: [0.02, 0, -0.02], every: 5.3, from: 0.12 },
  // Its habit: the two finer hands brush each other clean.
  { joint: 'fineFore.l', turn: [0.13, -0.08, 0], every: 6.6, sudden: true },
  { joint: 'fineFore.r', turn: [-0.13, 0.08, 0], every: 6.6, sudden: true },
  { joint: 'jaw.l', turn: [0, 0.07, 0.03], every: 4.7 },
  { joint: 'jaw.r', turn: [0, -0.07, -0.03], every: 4.7 },
  { joint: 'palp.l', turn: [0.16, 0, 0.05], every: 2.3 },
  { joint: 'palp.r', turn: [0.16, 0, -0.05], every: 2.3, from: 0.45 },
  { joint: 'palp2.l', turn: [0.22, 0, 0], every: 2.3, from: 0.8 },
  { joint: 'palp2.r', turn: [0.22, 0, 0], every: 2.3, from: 0.25 },
];

export const alumari: Body = {
  height: H,
  box: { lo: [-0.42, 0, -0.5], hi: [0.42, H + 0.01, 0.46] },
  joints,
  layers: [
    {
      name: 'soft',
      surface: 'hide',
      cell: 0.0084,
      gloss: 0.62,
      under: ['plates', 'head'],
      sculpt(c) {
        core(c);
        const on: Look = { both: true, k: 0.012 };
        for (const l of legs) {
          c.ball(l.hip, [0.041, 0.041, 0.041], { ...on, joint: l.name + 'Hip.l' });
          c.limb([mix(l.hip, l.knee, 0.6), l.knee], [0.02, 0.024], { ...on, joint: l.name + 'Hip.l' });
          c.ball(l.knee, [0.0285, 0.0285, 0.0285], { ...on, joint: l.name + 'Knee.l' });
          // Three short joints and a pad make the foot.
          c.limb(
            [l.ankle, mix(l.ankle, [l.toe[0], 0.02, l.toe[2]], 0.45), [l.toe[0], 0.013, l.toe[2]]],
            [0.0155, 0.0145, 0.0125],
            { ...on, joint: l.name + 'Foot.l' },
          );
          c.ball([l.toe[0], 0.009, l.toe[2]], [0.02, 0.011, 0.022], { ...on, joint: l.name + 'Foot.l' });
        }
        for (const [a, r] of [
          [strong, 0.034],
          [finer, 0.0165],
        ] as const) {
          c.ball(a.shoulder, [r * 1.12, r * 1.12, r * 1.12], { ...on, joint: a.name + 'Upper.l', k: 0.02 });
          c.limb([a.shoulder, a.elbow], [r * 0.8, r * 0.8], { ...on, joint: a.name + 'Upper.l' });
          c.ball(a.elbow, [r * 0.92, r * 0.92, r * 0.92], { ...on, joint: a.name + 'Fore.l' });
          c.limb([a.elbow, a.wrist], [r * 0.7, r * 0.72], { ...on, joint: a.name + 'Fore.l' });
          c.ball(a.wrist, [r * 0.86, r * 0.86, r * 0.86], { ...on, joint: a.name + 'Hand.l' });
        }
        c.solid((_, y) => y, { cut: true, k: 0.003 });
      },
      tint(p, n, color) {
        const v = 0.7 + 0.6 * noise(p[0] * 40, p[1] * 40, p[2] * 40);
        return { color: [color[0] * v, color[1] * v, color[2] * v], shine: 0.1 };
      },
    },
    {
      name: 'plates',
      surface: 'chitin',
      cell: 0.0068,
      gloss: 0.55,
      sculpt(c) {
        trunk(c);
        for (const { from, to, up, ribs, joint, cup, bend } of pieces)
          plate(c, from, to, up, ribs, { cup, bend, joint, both: true, paint: JADE, keel: 0.3 });
        shell = [c];
      },
      tint: (p, n, color) => chitin(p, n, color, onShell(p, n), reach(p)),
      trim: `
        // The breast plates are joined down the middle, and so are the plates of the back.
        if(abs(p.x)<.1&&p.y<1.0&&p.z>.02){ float s=line(p.x,.0016); c*=1.-.5*s; raised-=.0009*s; }
        if(p.y<1.0&&p.z<-.06&&abs(p.x)<.13){
          float s=line(abs(p.x)-.034-.012*soft(vec3(p.y*30.,0.,0.)),.0018); c=mix(c,vec3(.3,.4,.27),.55*s); raised+=.0006*s;
        }`,
    },
    {
      name: 'head',
      surface: 'chitin',
      cell: 0.004,
      gloss: 0.55,
      under: ['plates'],
      sculpt(c) {
        skull(c);
        face = [c];
      },
      tint: faceTint,
    },
    {
      name: 'hands',
      surface: 'chitin',
      cell: 0.0044,
      gloss: 0.55,
      thin: true,
      sculpt(c) {
        for (const [a, r] of [
          [strong, 0.029],
          [finer, 0.0142],
        ] as const) {
          // The back of the hand is one plate over a softer palm.
          const along = unit(sub(a.wrist, a.elbow)),
            joint = a.name + 'Hand.l';
          c.limb([a.wrist, add(a.wrist, times(along, r * 1.45))], [r * 0.82, r * 0.92], {
            joint,
            both: true,
            k: 0.01,
            paint: DARK,
          });
          plate(
            c,
            add(a.wrist, times(along, r * 0.1)),
            add(a.wrist, times(along, r * 2)),
            [0, 1, 0.1],
            [
              [0, r * 0.8, r * 0.86, 0.004],
              [0.6, r * 1.2, r * 1.08, 0.004],
              [1, r * 1.22, r * 1.02, 0.004],
            ],
            { joint, both: true, over: -0.001, keel: 0.12, edge: 0.005, paint: JADE },
          );
        }
        for (const { points, thick, joint } of claws) {
          const wrist = joint.startsWith('arm') ? strong.wrist : finer.wrist;
          c.limb([mix(wrist, points[0], 0.25), points[0]], [thick * 0.85, thick * 0.92], {
            joint,
            both: true,
            paint: DARK,
            k: 0.006,
          });
        }
        for (const { points, thick, joint, back } of claws)
          for (let i = 0; i + 1 < points.length; i++) {
            const [from, to] = [points[i], points[i + 1]],
              last = i + 2 === points.length,
              r = thick * (1 - 0.1 * i),
              way = unit(sub(to, from));
            c.ball(from, [r * 0.9, r * 0.9, r * 0.9], { joint, both: true, paint: DARK, k: 0.003 });
            // Every length has a plate that ends in a lip over the next.
            if (!last)
              plate(
                c,
                add(from, times(way, r * 0.35)),
                add(to, times(way, r * 0.35)),
                back,
                [
                  [0, r * 0.84, r * 0.84],
                  [0.5, r * 0.94, r * 0.98],
                  [1, r * 1.12, r * 1.16],
                ],
                { joint, both: true, edge: 0.004, paint: JADE, keel: 0.12 },
              );
          }
        hand = [c];
      },
      tint: (p, n, color) => (color[1] < 0.04 ? { color, shine: 0 } : chitin(p, n, color, onHand(p, n))),
    },
    {
      name: 'claws',
      surface: 'horn',
      cell: 0.0045,
      gloss: 0.6,
      thin: true,
      sculpt(c) {
        c.with({ paint: HORN, k: 0.004 });
        for (const { points, thick, joint } of claws) {
          const [from, to] = points.slice(-2);
          put(
            c,
            (at) => cord(curve([at(from), at(mix(from, to, 0.55)), at(to)], 4), [thick * 0.86, thick * 0.66, 0.0012]),
            { joint, both: true, k: 0.002 },
          );
        }
        for (const l of legs) {
          // Blunt spurs down the outside of the shin.
          for (const t of [0.42, 0.6, 0.76]) {
            const at = add(mix(l.knee, l.ankle, t), times(unit(l.out), 0.026 - 0.012 * (t - 0.42)));
            c.limb([at, add(at, add(times(unit(l.out), 0.011), [0, -0.013, 0]))], [0.0062, 0.0018], {
              joint: l.name + 'Knee.l',
              both: true,
            });
          }
          const ahead = unit(sub([l.toe[0], 0, l.toe[2]], [l.ankle[0], 0, l.ankle[2]]));
          for (const s of [-1, 1]) {
            const side: V3 = [ahead[2] * s * 0.011, 0, -ahead[0] * s * 0.011],
              at = add([l.toe[0], 0.017, l.toe[2]], side);
            c.limb(
              [
                at,
                add(at, add(times(ahead, 0.022), add(times(side, 0.5), [0, 0.003, 0]))),
                add(at, add(times(ahead, 0.04), add(times(side, 0.7), [0, -0.012, 0]))),
              ],
              [0.0085, 0.0068, 0.0025],
              { joint: l.name + 'Foot.l', both: true },
            );
          }
        }
        // Mandibles, two crescent blades with teeth, and the palps that taste before them.
        const bite = [
            jaw,
            e(0.0535, 1.281, 0.083),
            e(0.0475, 1.262, 0.102),
            e(0.027, 1.253, 0.1155),
            e(0.003, 1.2555, 0.118),
          ],
          line = curve(bite);
        put(
          c,
          (at) =>
            cord(
              line.map(at),
              [0.0145, 0.0135, 0.0118, 0.0085, 0.0012],
              [cross(sub(at(bite[1]), at(bite[0])), sub(at(bite[4]), at(bite[2]))), 1.55],
            ),
          { joint: 'jaw.l', both: true, k: 0.002 },
        );
        for (const [from, to] of [
          [e(0.037, 1.259, 0.108), e(0.0275, 1.266, 0.107)],
          [e(0.0245, 1.256, 0.114), e(0.017, 1.2625, 0.1125)],
        ])
          c.limb([from, to], [0.0055, 0.0015], { joint: 'jaw.l', both: true });
        c.limb([palp, palpEnd], [0.0058, 0.0056], { joint: 'palp.l', both: true, paint: PALP });
        c.ball(palpEnd, [0.0066, 0.0066, 0.0066], { joint: 'palp.l', both: true, paint: PALP, k: 0.002 });
        c.limb([palpEnd, e(0.0185, 1.243, 0.0985), e(0.0125, 1.2285, 0.107)], [0.0054, 0.005, 0.0042], {
          joint: 'palp2.l',
          both: true,
          paint: PALP,
        });
      },
      tint(p, n, color) {
        const v = 0.75 + 0.5 * noise(p[0] * 70, p[1] * 70, p[2] * 70);
        // Mandibles are amber at the root and black where they bite.
        const root = p[1] > 1.2 && color[0] < 0.1 ? step(0.03, 0.062, Math.abs(p[0])) * step(1.225, 1.27, p[1]) : 0;
        const to = mixed(color, [0.13, 0.072, 0.028], 0.85 * root);
        return { color: [to[0] * v, to[1] * v, to[2] * v] };
      },
    },
    {
      name: 'pack',
      surface: 'metal',
      cell: 0.0062,
      gloss: 0.35,
      sculpt(c) {
        c.with({ paint: SLATE, joint: 'chest', k: 0.002 });
        c.box([0, 0.965, -0.185], [0.078, 0.098, 0.034], 0.018);
        c.box([0, 0.965, -0.222], [0.05, 0.07, 0.008], 0.007);
        // It is held by a belt under the arms, with a small panel in front.
        plate(
          c,
          [0, 0.917, -0.012],
          [0, 0.887, -0.012],
          [0, 0, 1],
          [
            [0, 0.119, 0.115],
            [1, 0.119, 0.115],
          ],
          { cup: [0.016, 0.016], wall: 0.0075, edge: 0.004, joint: 'chest', paint: 0x2b333d },
        );
        c.box([0, 0.902, 0.104], [0.03, 0.022, 0.009], 0.006);
        // Two hoses run round to the openings in the flanks.
        c.limb(
          curve([
            [0.068, 0.92, -0.185],
            [0.135, 0.885, -0.16],
            [0.152, 0.86, -0.08],
            [0.114, 0.835, -0.02],
          ]),
          Array(19).fill(0.0105),
          { both: true, joint: 'chest', paint: 0x15191e },
        );
        put(c, (at) => disc(at([0.108, 0.832, -0.012]), at([1, 0, 0.35]), 0.024, 0.014, 0.004), {
          joint: 'chest',
          both: true,
        });
      },
      trim: `
        // Slots for the air, a seam round the lid and four bolts.
        if(p.z<-.19&&abs(p.x)<.09){
          vec2 q=vec2(abs(p.x),p.y-.965);
          float slots=step(q.x,.034)*step(-.056,q.y)*step(q.y,-.012)*line(fract(q.y*110.)-.5,.34);
          c*=1.-.8*slots; shine-=.6*slots; raised-=.001*slots;
          float bolt=length(vec2(q.x-.063,abs(q.y)-.083));
          float ring=line(bolt-.0052,.0012),head=1.-smoothstep(.004,.0046,bolt);
          c*=1.-.6*ring; c=mix(c,vec3(.32,.35,.38),.7*head); raised+=.0008*head-.0006*ring;
        }`,
    },
    {
      name: 'light',
      surface: 'glass',
      cell: 0.0034,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0xf2f7ff, joint: 'chest', k: 0.001 });
        c.box([0, 0.99, -0.2305], [0.034, 0.008, 0.003], 0.003);
        c.box([0, 0.9045, 0.1125], [0.02, 0.0065, 0.0025], 0.0025);
      },
      trim: 'c*=2.2;',
    },
  ],
  eyes: eyes.flatMap(({ at, r, look }) =>
    [1, -1].map((side) => ({
      at: [at[0] * side, at[1], at[2]] as V3,
      r,
      look: [look[0] * side, look[1], look[2]] as V3,
      joint: 'head',
      iris: 0x0d0e10,
      white: 0x0d0e10,
      pupil: 'none' as const,
      size: 0.05,
    })),
  ),
  stance: {
    'armUpper.r': [0.18, 0, 0.1],
    'armFore.r': [0.32, 0, 0],
    'armFore.l': [-0.12, 0.1, 0],
    'fineFore.r': [0.1, 0.05, 0],
    head: [0.02, 0.1, 0.04],
  },
  idle,
  views: [
    { label: 'Face', pose: [0, 1.345, 0.05, 0.45, 1.42, 0.72] },
    { label: 'Hands', pose: [0.16, 0.85, 0.2, 0.75, 1.25, 1.0] },
    { label: 'Carapace', pose: [0, 1.0, -0.1, 2.5, 1.2, 1.5] },
  ],
};
