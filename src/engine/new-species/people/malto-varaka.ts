import type { Body, Rgb } from '../../life/body';
import { softMax, add, Clay, length, mix, sub, times, unit, type Solid, type V3 } from '../../life/clay';
import { folds, noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';

// The Malto Varaka. The story says that they have no head, that the voice
// comes from the torso, that the same two limbs serve to walk and to hold, and
// that perhaps they cannot see (ch 13, 1:59:41). The rest is ours: the height
// of 1.5 m, a warm gray hide, two humps of muscle where others have a neck, a
// voice that hums through folds of the breast which lie over each other like
// shutters, long feeler hairs, a taut skin on each hump that listens, and what
// they wear.
const H = 1.5;
const TEAL = 0x14474d,
  LEATHER = 0x2c2019,
  BRASS = 0xc9973f;

// Where the joints are, on its left.
const shoulder: V3 = [0.255, 1.12, -0.03],
  knee: V3 = [0.415, 0.665, 0.055],
  wrist: V3 = [0.35, 0.185, -0.035];
/** Which way the hand points as it stands, turned out a little. */
const OUT = 0.2;
const onHand = (x: number, y: number, z: number): V3 => [
  wrist[0] + 0.012 + x * Math.cos(OUT) + z * Math.sin(OUT),
  y,
  wrist[2] + 0.02 - x * Math.sin(OUT) + z * Math.cos(OUT),
];
type Finger = { points: V3[]; r: number[]; joint: string };
const FINGERS: Finger[] = [
  { at: -0.072, long: 0.92, joint: 'finger.l' },
  { at: -0.023, long: 1.04, joint: 'hand.l' },
  { at: 0.024, long: 1, joint: 'hand.l' },
  { at: 0.077, long: 0.83, joint: 'hand.l' },
].map(({ at, long, joint }) => {
  const place = (d: number, y: number) => onHand(at * (1 + 0.95 * d), y, 0.1 + 0.172 * d * long - 0.9 * at * at);
  return {
    joint,
    points: [place(0, 0.071), place(0.43, 0.079), place(0.8, 0.05), place(1.02, 0.028)],
    r: [0.037, 0.031, 0.0285, 0.0255],
  };
});
const THUMB: Finger = {
  joint: 'hand.l',
  points: [
    onHand(-0.05, 0.08, -0.005),
    onHand(-0.112, 0.071, 0.03),
    onHand(-0.142, 0.05, 0.08),
    onHand(-0.146, 0.029, 0.122),
  ],
  r: [0.041, 0.036, 0.0315, 0.027],
};

/** The trunk alone: withers like those of a great ox, with a keel of thick hide along the middle. */
const trunk = new Clay({ joint: 'trunk', k: 0.05, coat: 0 });
trunk.ball([0, 1.0, -0.012], [0.24, 0.35, 0.2], { k: 0.02 });
trunk.ball([0, 0.77, 0.012], [0.19, 0.205, 0.17], { k: 0.09 });
trunk.ball([0, 1.26, -0.055], [0.19, 0.185, 0.15], { k: 0.06 });
trunk.ball([0, 1.14, -0.15], [0.2, 0.25, 0.105], { k: 0.07 });
trunk.ball([0.1, 1.32, -0.145], [0.16, 0.145, 0.13], { k: 0.07, both: true });
trunk.ball([0.165, 1.285, -0.045], [0.132, 0.187, 0.15], { k: 0.07, both: true, turn: [-0.08, 0, 0.2] });
trunk.limb(
  [
    [0, 1.405, -0.01],
    [0, 1.43, -0.07],
    [0, 1.41, -0.165],
    [0, 1.3, -0.235],
  ],
  [0.05, 0.062, 0.058, 0.045],
  { k: 0.05 },
);
/** From inside a body along a line to its skin. */
function skinAt(body: Clay, from: V3, way: V3): V3 {
  let a = 0,
    b = 0.6;
  for (let i = 0; i < 18; i++) {
    const t = (a + b) / 2;
    if (body.at(...add(from, times(way, t))) < 0) a = t;
    else b = t;
  }
  return add(from, times(way, a));
}
/** Heavy rolls of hide, each through some places at an angle from the front and a height. */
const ROLLS = [
  [
    [0.95, 1.4],
    [0.9, 1.33],
    [0.86, 1.24],
    [0.86, 1.12],
    [0.8, 1.0],
    [0.7, 0.9],
  ],
  [
    [1.35, 1.4],
    [1.24, 1.32],
    [1.2, 1.24],
    [1.2, 1.15],
  ],
  [
    [2.75, 1.4],
    [2.4, 1.36],
    [2.05, 1.27],
  ],
] as const;

/**
 * The voice: folds of the breast that lie over each other and slope from both
 * sides to the middle. `row` counts down the breast, and the whole number is
 * the fold.
 */
const row = (x: number, y: number) => (1.262 - y + 0.62 * Math.abs(x) - 1.1 * x * x) / 0.058;
const ROWS = 7;
/** Half the width of the breast that the mantle leaves free. */
const opening = (y: number) => 0.125 + 0.46 * Math.max(0, y - 0.96);
/** 1 in the middle of the folds and 0 where they fade into the hide. */
const breast = (x: number, y: number, z: number) => {
  if (z < 0.03) return 0;
  const v = row(x, y);
  const wide = Math.min(0.172, opening(y));
  return step(wide, wide - 0.047, Math.abs(x)) * step(-0.15, 0.25, v) * step(ROWS + 0.1, ROWS - 0.9, v);
};
const shutter = (x: number, y: number) => {
  const v = row(x, y),
    f = v - Math.floor(v);
  // Thin above and thick at its lower lip, then the gap that the voice comes through.
  return f < 0.7 ? 0.2 + 0.8 * step(0, 0.66, f) : step(1.02, 0.7, f);
};
const voice: Solid = (x, y, z) => {
  const beside = Math.max(0.02 - z, Math.abs(x) - 0.18, y - 1.32, 0.78 - y);
  if (beside > 0) return beside + 0.045;
  const d = trunk.at(x, y, z);
  if (d > 0.06) return 0.62 * (d - 0.03);
  const on = breast(x, y, z),
    middle = step(0.002, 0.034, Math.abs(x));
  return 0.62 * (d - 0.028 * on * shutter(x, y) * (0.35 + 0.65 * middle) + 0.031 * (1 - on));
};

/** The body under its creases. */
const flesh = new Clay({ joint: 'trunk', k: 0.05, coat: 0 });
{
  const c = flesh,
    two = { both: true };
  c.lumps.push(...trunk.lumps);
  c.limb([[0.15, 1.24, -0.045], shoulder], [0.15, 0.142], { ...two, k: 0.08 });
  // The great muscle over the joint, and those from the breast and the back to the limb.
  c.ball(add(shoulder, [0.03, -0.035, 0.004]), [0.13, 0.2, 0.146], {
    ...two,
    joint: 'limb.l',
    k: 0.06,
    turn: [0, 0, 0.3],
  });
  c.limb([[0.1, 1.1, 0.11], add(shoulder, [0.035, -0.15, 0.045])], [0.065, 0.08], { ...two, k: 0.05 });
  c.limb([[0.06, 1.0, -0.16], add(shoulder, [0.03, -0.13, -0.05])], [0.075, 0.08], { ...two, k: 0.05 });
  c.limb([shoulder, knee], [0.125, 0.093], { ...two, joint: 'limb.l', k: 0.06 });
  c.ball(add(mix(shoulder, knee, 0.5), [-0.01, 0, 0.036]), [0.088, 0.21, 0.085], {
    ...two,
    joint: 'limb.l',
    k: 0.035,
    turn: [0.12, 0, 0.34],
  });
  c.ball(add(mix(shoulder, knee, 0.52), [0.014, 0, -0.047]), [0.083, 0.19, 0.078], {
    ...two,
    joint: 'limb.l',
    k: 0.035,
    turn: [0.1, 0, 0.34],
  });
  // The knee is an elbow as well: a broad cap in front, a point behind.
  c.ball(add(knee, [0.006, 0.0, 0.036]), [0.071, 0.075, 0.055], { ...two, joint: 'shank.l', k: 0.035 });
  c.ball(add(knee, [0.006, 0.02, -0.06]), [0.05, 0.062, 0.043], { ...two, joint: 'shank.l', k: 0.04 });
  c.limb([knee, wrist], [0.093, 0.074], { ...two, joint: 'shank.l', k: 0.04 });
  c.ball(add(mix(knee, wrist, 0.34), [0.02, 0, -0.014]), [0.085, 0.18, 0.088], {
    ...two,
    joint: 'shank.l',
    k: 0.04,
    turn: [-0.16, 0, -0.12],
  });
  c.ball(add(mix(knee, wrist, 0.38), [-0.03, 0, 0.02]), [0.06, 0.17, 0.066], {
    ...two,
    joint: 'shank.l',
    k: 0.035,
    turn: [-0.18, 0, -0.1],
  });
  // Rolls of loose hide over the wrist, and behind the knee.
  for (const [t, wide, thick] of [
    [0.79, 0.067, 0.021],
    [0.885, 0.067, 0.023],
    [0.98, 0.065, 0.024],
  ] as const)
    c.ring(mix(knee, wrist, t), [0.16 * (t - 0.85) - 0.12, 1, 0.24], wide, thick, {
      ...two,
      joint: 'shank.l',
      k: 0.01,
      squash: 1.1,
    });
  c.ring(add(knee, [0.004, 0.085, -0.008]), [0.4, 1, 0.35], 0.08, 0.025, { ...two, joint: 'limb.l', k: 0.014 });
  c.ring(add(knee, [-0.004, -0.07, -0.002]), [-0.08, 1, -0.3], 0.078, 0.025, { ...two, joint: 'shank.l', k: 0.014 });
  const rolls = ROLLS.map((path) =>
    path.map(([a, y], i) => {
      const way: V3 = [Math.sin(a), 0, Math.cos(a)];
      // It rises out of the hide at its upper end.
      return add(skinAt(c, [0, y, -0.045], way), times(way, i ? -0.007 : -0.026));
    }),
  );
  for (const path of rolls)
    c.limb(
      path,
      path.map((_, i) => (i && i + 1 < path.length ? 0.025 : 0.015)),
      { ...two, k: 0.013 },
    );
  // Hide hangs in folds below the trunk.
  c.ring([0, 0.795, 0.0], [0, 1, 0.1], 0.178, 0.024, { k: 0.016 });
  c.ring([0, 0.705, 0.008], [0, 1, -0.05], 0.152, 0.025, { k: 0.016 });
  // A hand that is a foot: a heel, a broad arch and four fingers that carry.
  const on = { ...two, joint: 'hand.l' };
  c.limb([wrist, onHand(0, 0.095, 0.015)], [0.073, 0.075], { ...on, k: 0.04 });
  c.ball(onHand(0.0, 0.05, -0.058), [0.069, 0.055, 0.062], { ...on, k: 0.035 });
  c.ball(onHand(0.0, 0.064, 0.045), [0.094, 0.052, 0.09], { ...on, k: 0.045, turn: [0.18, OUT, 0] });
  for (const f of [...FINGERS, THUMB]) {
    const whole = new Clay();
    whole.limb([onHand(0, 0.1, 0.01), f.points[0]], [0.034, 0.029]);
    f.points.slice(1).forEach((to, i) => {
      whole.limb([f.points[i], to], [f.r[i], f.r[i + 1]], { k: i ? 0.006 : 0.02 });
      whole.ball(f.points[i], [f.r[i] * 1.12, f.r[i] * 1.1, f.r[i] * 1.12], { k: 0.014 });
    });
    // The pad under the tip.
    whole.ball(add(f.points[3], [0, -0.004, -0.006]), [0.031, 0.022, 0.032], { k: 0.012 });
    // As one lump, so that it costs nothing far from the hand.
    const [mx, my, mz] = mix(onHand(0, 0.1, 0.01), f.points[3], 0.55);
    for (const s of [1, -1])
      c.solid(
        (x, y, z) => {
          const far = Math.hypot(x * s - mx, y - my, z - mz) - 0.19;
          return far > 0.03 ? far : whole.at(x * s, y, z);
        },
        { joint: s > 0 ? f.joint : f.joint.replace('.l', '.r'), k: 0.022 },
      );
  }
  c.solid(voice, { joint: 'voice', k: 0.012 });
  // A dish on each hump for the skin that listens.
  c.ball([0.262, 1.352, -0.035], [0.033, 0.078, 0.064], { ...two, k: 0.022, turn: [0, 0, 0.5] });
  c.ball([0.291, 1.369, -0.035], [0.024, 0.06, 0.047], { ...two, cut: true, k: 0.012, turn: [0, 0, 0.5] });
  c.solid((_, y) => y, { cut: true, k: 0.004, joint: 'root' });
}
/** Only some parts of the body, for the clothes that lie over them. */
const only = (parts: RegExp) => {
  const c = new Clay();
  c.lumps.push(...flesh.lumps.filter((l) => parts.test(l.joint)));
  return c;
};
const upper = only(/trunk|limb/),
  girth = only(/trunk/),
  lower = only(/shank|hand/);

/** 1 on the listening skin and 0 away from it. */
const DRUM: V3 = [0.272, 1.362, -0.035];
const drum = (x: number, y: number, z: number) => {
  const u = Math.abs(x) - DRUM[0],
    v = y - DRUM[1];
  // Up the slope of the hump, and out of it.
  const up = -0.48 * u + 0.877 * v;
  return (
    step(1.1, 0.86, Math.hypot(up / 0.06, (z - DRUM[2]) / 0.047)) * step(0.05, 0.035, Math.abs(0.877 * u + 0.48 * v))
  );
};
const loose = folds(
  0.0085,
  0.04,
  [
    { at: [knee[0], knee[1] + 0.02, 0], reach: 0.2, run: [1, 0.12, 0.2], deep: 1.1 },
    { at: [wrist[0], wrist[1] + 0.06, 0.0], reach: 0.18, run: [1, 0.08, 0], deep: 1 },
    { at: [0.2, 0.85, 0.02], reach: 0.24, run: [0.45, 1, 0], deep: 1.1 },
    { at: [0.12, 1.36, 0.02], reach: 0.22, run: [0.5, -1, 0.3], deep: 0.8 },
  ],
  0.35,
);
const hide: Solid = (x, y, z) => {
  const on = breast(x, y, z),
    taut = y > 1.25 ? drum(x, y, z) : 0;
  // Small wrinkles everywhere, crossed like those of an old hand.
  const small = Math.abs(2 * noise(x * 55, y * 80, z * 55) - 1) * 0.0026;
  // Creases over the joints of the fingers.
  let bent = 0;
  if (y < 0.12) {
    const along = (Math.abs(x) - wrist[0] - 0.012) * Math.sin(OUT) + (z - wrist[2] - 0.02) * Math.cos(OUT);
    const near = Math.max(step(0.034, 0.01, Math.abs(along - 0.172)), step(0.026, 0.008, Math.abs(along - 0.236)));
    bent =
      0.003 *
      near *
      step(0.035, 0.06, y) *
      Math.pow(0.5 + 0.5 * Math.cos(along * 520 + 3 * noise(x * 40, y * 30, z * 40)), 2);
  }
  return Math.min(0.0098, -bent + (loose(x, y, z) * (1 - 0.8 * on) - small * (1 - 0.92 * on)) * (1 - 0.95 * taut));
};

const chance = (n: number) => {
  const v = Math.sin(n * 91.7 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};
/** Long hairs that leave the skin and bow to the ground, on both sides. */
type Hair = { from: V3; way: V3; long: number; bow: number };
function hairs(all: readonly Hair[]): Solid {
  const N = 8;
  const drawn = all.flatMap(({ from, way, long: l, bow }) => {
    const at = (t: number): V3 => add(add(from, times(way, l * t)), [0, -bow * l * t * t, 0]);
    return Array.from({ length: N }, (_, i) => {
      const a = at(i / N),
        run = sub(at((i + 1) / N), a);
      return { a, run, square: length(run) ** 2, i };
    });
  });
  return (sx, y, z) => {
    const sideways = Math.abs(sx);
    let least = 0.3;
    for (const { a, run, square, i } of drawn) {
      const x = sideways - a[0],
        h = y - a[1],
        w = z - a[2];
      // Too far off to be the nearest, whichever way it runs.
      const off = least + 0.055;
      if (x * x + h * h + w * w > off * off) continue;
      const t = Math.min(1, Math.max(0, (x * run[0] + h * run[1] + w * run[2]) / square)),
        s = (i + t) / N;
      const d = Math.hypot(x - t * run[0], h - t * run[1], w - t * run[2]);
      // Thick at the root, where it stands in a small wart.
      least = Math.min(least, d - 0.004 + 0.0012 * s - 0.0024 * Math.max(0, 1 - 14 * s));
    }
    return least;
  };
}
// Feelers along the ridge of each hump, and shorter ones down the outside of the limbs.
const ridge = hairs(
  Array.from({ length: 10 }, (_, i): Hair => {
    const t = i / 9,
      a = 0.95 - 2.1 * t;
    const way = unit([0.32 + 0.2 * (i % 2), Math.cos(a), Math.sin(a)]),
      from = skinAt(flesh, [0.15, 1.27, -0.045], way);
    const lift = Math.min(0.42, Math.max(-0.1, (1.5 - from[1]) * 3));
    return {
      from,
      way: unit([0.95 + 0.25 * chance(i), lift + 0.12, 0.9 * Math.sin(a)]),
      long: 0.2 + 0.11 * chance(i + 2),
      bow: 0.45 + 0.35 * chance(i + 9),
    };
  }),
);
const shins = hairs(
  Array.from({ length: 7 }, (_, i): Hair => {
    const a = 1.25 + 0.8 * (chance(i + 3) - 0.5),
      way = unit([Math.sin(a), 0.1, Math.cos(a) * 0.8]);
    return {
      from: skinAt(flesh, mix(knee, wrist, 0.12 + 0.075 * i), way),
      way: unit([way[0], -0.15, way[2]]),
      long: 0.07 + 0.045 * chance(i + 20),
      bow: 0.5,
    };
  }),
);

// What they wear: a mantle that leaves the crown and the voice free, a stole of
// panels along its edge, a belt, and an apron in front.
const parting = (y: number) => opening(y) + 0.9 * Math.max(0, 0.93 - y);
const PARTING = '(.125+.46*max(0.,p.y-.96)+.9*max(0.,.93-p.y))';
/** The upper edge of the mantle, which leaves the withers free. */
const collar = (z: number) => 1.235 - 0.16 * Math.max(0, -z);
const COLLAR = '(1.235-.16*max(0.,-p.z))';
const mantleEdge: Solid = (x, y, z) => {
  const side = Math.abs(x),
    low = 0.9 - 0.05 * step(0.2, 0.3, side);
  const neck = (y - collar(z)) * 0.94;
  return Math.max(neck, low - y, z > 0 ? (parting(y) - side) * 0.94 : -1);
};
/** The mantle falls round each limb in folds that widen to the hem. */
const bell =
  (s: 1 | -1): Solid =>
  (px, y, z) => {
    const x = px * s;
    if (x < 0.1 || y > 1.16 || y < 0.7) return Math.max(0.13 - x, y - 1.12, 0.74 - y);
    const v = (1.1 - y) / 0.34,
      cx = 0.285 + 0.08 * v,
      cz = -0.03 + 0.05 * v;
    const a = Math.atan2(z - cz, x - cx) + 0.12 * Math.sin(v * 2.2),
      u = (a / (2 * Math.PI)) * 9 + 0.32 * Math.sin(a * 2 + s) + 0.2 * Math.sin(a * 3 + 2 * s);
    const tube = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * u), 0.75) * (0.55 + 0.45 * Math.sin(a * 1.5 + 1 + s) ** 2);
    const wide = 0.118 + 0.03 * v + 0.042 * tube * step(0.0, 0.85, v);
    const out = Math.hypot(x - cx, z - cz);
    let d = 0.66 * (out - wide);
    // Hollow at the hem, so that the limb comes out of cloth and not out of a block.
    d = softMax(d, -Math.max(0.66 * (out - wide + 0.023), y - 0.86), 0.006);
    d = softMax(d, y - 1.1, 0.03);
    return softMax(d, 0.75 * (0.79 + 0.022 * Math.sin(a + 1) - 0.014 * tube - y), 0.008);
  };
/** The cape hangs from the shoulders behind, in deep folds. */
const cape: Solid = (x, y, z) => {
  if (z > 0.05 || y > 1.3 || y < 0.3) return Math.max(0.6 * z, y - 1.26, 0.36 - y);
  const v = (1.22 - y) / 0.82,
    w = 0.25 + 0.125 * step(0, 0.9, v);
  const s = x / w,
    u = s * 3.1 + 0.3 * Math.sin(s * 4 + 1) + 0.2 * Math.sin(v * 3 + s * 2);
  const i = Math.floor(u),
    f = u - i;
  const tube = Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * f), 0.72) * (0.6 + 0.4 * chance(i)) * step(0.06, 0.6, v);
  const at = -0.262 - 0.035 * step(0, 1, v) + 0.09 * s * s - 0.05 * tube;
  let d = Math.abs(z - at - 0.012 - 0.02 * tube) - 0.012 - 0.02 * tube;
  d = softMax(0.62 * d, 0.8 * (Math.abs(x) - w - 0.01 * tube), 0.012);
  d = softMax(d, y - 1.22, 0.02);
  return softMax(d, 0.7 * (0.43 + 0.05 * s * s - 0.012 * tube - y), 0.008);
};
const apron: Solid = (x, y, z) => {
  if (z < -0.05 || Math.abs(x) > 0.25) return Math.max(-z, Math.abs(x) - 0.16) * 0.7;
  const v = (0.94 - y) / 0.46,
    w = 0.088 + 0.02 * step(0, 1, v);
  const f = Math.pow(0.5 - 0.5 * Math.cos((x / 0.047) * Math.PI + 0.6 * Math.sin(v * 3)), 0.7);
  const at = 0.196 + 0.012 * v - 0.7 * x * x + 0.02 * f * step(0.1, 0.8, v);
  let d = 0.62 * (Math.abs(z - at) - 0.0085);
  d = softMax(d, Math.abs(x) - w, 0.01);
  d = softMax(d, y - 0.945, 0.008);
  return softMax(d, 0.7 * (0.47 - 0.045 * (1 - Math.abs(x) / w) - y), 0.007);
};
/** The heights of small panels that lie over each other, `u` across and `v` down. */
const panels = (u: number, v: number) => {
  let high = 0;
  for (let j = Math.floor(v) - 1; j <= Math.floor(v); j++) {
    const w = u + 0.5 * (j & 1),
      f = 2 * (w - Math.floor(w)) - 1,
      edge = j + 1.4 - 0.4 * f * f - v;
    high = Math.max(high, (0.15 + 0.85 * ((v - j) / 1.4)) * step(-0.17, 0.1, edge));
  }
  return high;
};

const back: Rgb = [0.04, 0.038, 0.041],
  side: Rgb = [0.155, 0.135, 0.127],
  pale: Rgb = [0.4, 0.3, 0.25],
  deep: Rgb = [0.05, 0.02, 0.017],
  horny: Rgb = [0.3, 0.245, 0.195];
const LINES = 'vec3 gold=vec3(.5,.27,.07);';
const stained = (p: V3, c: Rgb, n: V3): Rgb => {
  const [x, y, z] = p,
    old = 0.6 * noise(x * 6 + 2, y * 5, z * 6) + 0.4 * noise(x * 21, y * 17, z * 21);
  const to = c.map((v) => v * (0.72 + 0.56 * old)) as unknown as Rgb;
  return mixed(to, [0.004, 0.006, 0.007], 0.8 * step(-0.4, -0.9, n[1]));
};

export const maltoVaraka: Body = {
  height: H,
  box: { lo: [-0.68, 0, -0.42], hi: [0.68, H + 0.02, 0.36] },
  joints: {
    root: { at: [0, 0, 0] },
    trunk: { at: [0, 0.95, 0], parent: 'root' },
    voice: { at: [0, 1.1, 0.06], parent: 'trunk' },
    apron: { at: [0, 0.93, 0.18], parent: 'trunk' },
    ...Object.fromEntries(
      [1, -1].flatMap((s) => {
        const e = s > 0 ? '.l' : '.r',
          at = ([x, y, z]: V3): V3 => [x * s, y, z];
        return [
          ['feel' + e, { at: at([0.17, 1.4, -0.04]), parent: 'trunk' }],
          ['limb' + e, { at: at(shoulder), parent: 'root' }],
          ['shank' + e, { at: at(knee), parent: 'limb' + e }],
          ['hand' + e, { at: at(wrist), parent: 'shank' + e }],
          ['finger' + e, { at: at(FINGERS[0].points[0]), parent: 'hand' + e }],
        ];
      }),
    ),
  },
  layers: [
    {
      name: 'hide',
      surface: 'hide',
      cell: 0.0106,
      gloss: 0.42,
      under: ['brass'],
      fine: [{ lo: [-0.2, 0.8, 0.04], hi: [0.2, 1.3, 0.28], cell: 0.0067 }],
      sculpt: (c) => void c.over(flesh, 0, { crease: hide }),
      tint(p, n) {
        const [x, y, z] = p;
        const patch = 0.6 * noise(x * 8, y * 7, z * 8) + 0.4 * noise(x * 26, y * 22, z * 26);
        // Dark above and behind, warmer and paler in front and inside the limbs.
        let to = mixed(back, side, step(-0.7, 0.75, n[2] * 0.6 - n[1] * 0.75 + (patch - 0.5) * 1.3));
        to = mixed(
          to,
          pale,
          0.35 *
            step(0, 0.9, n[2] * 0.8 - n[1] * 0.4) *
            step(0.35, 0.8, patch + 0.1) *
            step(0.3, 0.8, y) *
            step(1.4, 1.2, y),
        );
        const on = breast(x, y, z);
        if (on > 0) {
          // The folds of the voice are pale at the lip and dark in the gap.
          const v = row(x, y),
            f = v - Math.floor(v);
          const lip = step(0.15, 0.66, f) * step(0.8, 0.72, f);
          to = mixed(to, mixed(mixed(side, pale, 0.35), pale, lip), 0.85 * on);
          to = mixed(to, deep, 0.95 * on * step(0.75, 0.84, f) * step(1.02, 0.95, f));
        }
        // Freckles without color on the humps, as on an old elephant.
        const freckle =
          step(0.62, 0.86, noise(x * 105, y * 105, z * 105)) * step(0.4, 0.66, noise(x * 9 + 5, y * 9, z * 9));
        to = mixed(to, [0.4, 0.27, 0.215], 0.6 * freckle * step(1.1, 1.25, y) * (1 - on));
        // Callus on the knuckles, the knees and the soles.
        const worn =
          step(0.1, 0.02, y) * 0.6 +
          step(0.085, 0.035, length(sub([Math.abs(x), y, z], add(knee, [0.008, 0, 0.085])))) * 0.7;
        to = mixed(to, horny, Math.min(0.75, worn) * (0.4 + 0.7 * patch));
        const taut = drum(x, y, z);
        to = mixed(to, [0.36, 0.17, 0.13], 0.9 * taut);
        return { color: to, shine: 0.5 * taut + 0.12 * on };
      },
      trim: `
        // Fine ribs spread over the skin that listens.
        float u=abs(p.x)-${DRUM[0]},v=p.y-${DRUM[1]}; vec2 q=vec2(p.z-(${DRUM[2]}),-.48*u+.877*v); float r=length(q/vec2(.047,.06));
        if(p.y>1.28&&abs(.877*u+.48*v)<.05&&r<1.2){ float a=atan(q.x,q.y+.066); float rib=1.-smoothstep(.0,.24,abs(fract(a*6.)-.5));
          float on=1.-smoothstep(.75,.98,r); c*=1.+.45*rib*on; raised+=.0011*rib*on; }`,
    },
    {
      name: 'nails',
      surface: 'horn',
      cell: 0.0048,
      gloss: 0.4,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0x5a4a3c, coat: 0 });
        for (const { points, joint } of [...FINGERS, THUMB]) {
          const way = unit(sub(points[3], points[2]));
          c.ball(add(points[3], add(times(way, 0.017), [0, 0.0145, 0])), [0.0215, 0.0135, 0.0265], {
            joint,
            both: true,
            k: 0.002,
            turn: [0.62, Math.atan2(way[0], way[2]), 0],
          });
        }
      },
    },
    {
      name: 'feelers',
      surface: 'horn',
      cell: 0.03,
      fine: [
        { lo: [0.1, 1.1, -0.36], hi: [0.67, 1.53, 0.32], cell: 0.0037 },
        { lo: [-0.67, 1.1, -0.36], hi: [-0.1, 1.53, 0.32], cell: 0.0037 },
        { lo: [0.38, 0.12, -0.14], hi: [0.64, 0.7, 0.24], cell: 0.0037 },
        { lo: [-0.64, 0.12, -0.14], hi: [-0.38, 0.7, 0.24], cell: 0.0037 },
      ],
      gloss: 0.5,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0x8d7a66, coat: 0, k: 0.001 });
        for (const s of [1, -1]) {
          const e = s > 0 ? '.l' : '.r',
            // Nothing grows on the other side, nor in the other's place.
            far = (x: number, off: number) => Math.max(0.1 - x * s, off);
          c.solid((x, y, z) => (x * s < 0.05 || y < 0.95 ? far(x, 1.1 - y) : ridge(x, y, z)), { joint: 'feel' + e });
          c.solid((x, y, z) => (x * s < 0.05 || y > 0.9 ? far(x, y - 0.75) : shins(x, y, z)), { joint: 'shank' + e });
        }
      },
    },
    {
      name: 'mantle',
      surface: 'cloth',
      cell: 0.0112,
      gloss: 0.4,
      sculpt(c) {
        c.with({ paint: TEAL, coat: 0 });
        c.over(upper, 0.019);
        // It hangs from the shoulders and stands off the limbs.
        c.ball([0, 1.05, -0.1], [0.24, 0.24, 0.13], { joint: 'trunk', k: 0.05 });
        c.keep(mantleEdge, 0.008);
        c.solid(bell(1), { joint: 'limb.l', k: 0.055 });
        c.solid(bell(-1), { joint: 'limb.r', k: 0.055 });
        c.solid(cape, { joint: 'trunk', k: 0.03 });
      },
      tint: (p, n, color) => ({ color: stained(p, color, n) }),
      trim: `${LINES}
        // Brass along the hem on the limbs.
        float a=atan(p.z-.015,abs(p.x)-.365)+.12; float low=.79+.022*sin(a+1.);
        float b=p.z>-.12&&abs(p.x)>.2&&length(vec2(abs(p.x)-.365,p.z-.015))<.21?line(p.y-low-.012,.0075)+line(p.y-low-.027,.0028):0.;
        // And two rows along the hem behind, with marks to feel between them.
        if(p.z<-.17&&p.y<.6){ float h=p.y-.43-.35*p.x*p.x; b+=line(h-.024,.0075)+line(h-.075,.003);
          vec2 q=vec2(p.x/.026,(h-.05)/.026); float f=length(fract(q+vec2(0.,.5))-.5);
          b+=(1.-smoothstep(.17,.23,f))*step(abs(h-.05),.012)*step(.4,hash3(vec3(floor(q.x),3.,1.))); }
        b=min(1.,b); c=mix(c,gold,b); shine+=.9*b; raised+=.001*b;`,
    },
    {
      name: 'stole',
      surface: 'cloth',
      cell: 0.0084,
      gloss: 0.6,
      thin: true,
      sculpt(c, under) {
        c.with({ paint: 0x1d5a5f, coat: 0 });
        // Down the front edges, and round behind the withers.
        const front = (x: number, y: number, z: number) => (z > 0.02 ? Math.abs(x) - parting(y) : 9),
          round = (y: number, z: number) => (y > 1.02 ? collar(z) - y : 9);
        c.over(under[3], 0.007, {
          crease: (x, y, z) => {
            const a = front(x, y, z),
              b = round(y, z);
            return (
              0.0085 *
              (a < b ? panels(a / 0.036, (1.4 - y) / 0.05) : panels(b / 0.036, Math.atan2(Math.abs(x), z + 0.04) * 5.4))
            );
          },
        });
        c.keep((x, y, z) => Math.max(Math.abs(Math.min(front(x, y, z), round(y, z)) - 0.031) - 0.04, 0.955 - y), 0.011);
      },
      tint: (p, n, color) => ({ color: stained(p, color, n), shine: 0.2 }),
      trim: `${LINES}
        // A rim of brass on every panel.
        float e0=p.z>.02?abs(p.x)-${PARTING}:9.,e1=p.y>1.02?${COLLAR}-p.y:9.,e_=min(e0,e1);
        float u=e_/.036,v=e0<e1?(1.4-p.y)/.05:atan(abs(p.x),p.z+.04)*5.4;
        for(int k=0;k<2;k++){
          float j=floor(v)-1.+float(k),f=2.*fract(u+.5*mod(j,2.))-1.,e=j+1.4-.4*f*f-v;
          if(e<0.)continue;
          float b=smoothstep(.02,.05,e)*(1.-smoothstep(.12,.15,e)); c=mix(c*(.65+.4*smoothstep(1.4,.1,e)),gold,b); shine+=.9*b; raised+=.0005*b;
          break;
        }
        float cord=1.-smoothstep(.0065,.0085,e_); c=mix(c,gold,cord); shine+=.5*cord;
        // The lining at the edge.
        cord=1.-smoothstep(.0,.0015,e_); c=mix(c,vec3(.035,.022,.016),cord); shine-=1.1*cord;`,
    },
    {
      name: 'belt',
      surface: 'hide',
      cell: 0.0088,
      gloss: 0.55,
      thin: true,
      sculpt(c) {
        c.with({ paint: LEATHER, coat: 0 });
        c.over(girth, 0.013, { joint: 'trunk' });
        c.keep((x, y, z) => Math.max(Math.abs(y - 0.945 + 0.12 * z) - 0.024, Math.abs(x) - 0.2), 0.006);
      },
      trim: `${LINES}
        float b=line(min(abs(p.y-.963+.12*p.z),abs(p.y-.927+.12*p.z)),.0022); c=mix(c,gold,.5*b); shine+=.25*b; raised+=.0009*b;`,
    },
    {
      // Wraps above the rolls of the wrist, where the hide would chafe.
      name: 'wraps',
      surface: 'cloth',
      cell: 0.0086,
      gloss: 0.5,
      thin: true,
      sculpt(c) {
        c.with({ paint: TEAL, coat: 0 });
        c.over(lower, 0.009, { crease: (x, y, z) => 0.004 * Math.abs(Math.sin((y + 0.25 * z) * 190)) });
        c.keep((x, y, z) => Math.max(Math.abs(y - 0.375 + 0.12 * z) - 0.047, 0.22 - Math.abs(x)), 0.006);
      },
      tint: (p, n, color) => ({ color: stained(p, color, n) }),
      trim: `${LINES} float b=line(abs(p.y-.375+.12*p.z)-.036,.008); c=mix(c,gold,b); shine+=.9*b; raised+=.001*b;`,
    },
    {
      name: 'apron',
      surface: 'cloth',
      cell: 0.0078,
      gloss: 0.45,
      thin: true,
      sculpt(c) {
        c.with({ paint: TEAL, coat: 0, joint: 'apron' });
        c.solid(apron);
      },
      tint: (p, n, color) => ({ color: stained(p, color, n) }),
      trim: `${LINES}
        float v=(.94-p.y)/.46,w=.088+.02*smoothstep(0.,1.,v),x=abs(p.x);
        float hem=(p.y-.47+.045*(1.-x/w))*.9;
        float b=line(w-x-.013,.006)*step(.013,hem)+line(hem-.016,.007)+line(hem-.028,.0028)*step(x,w-.013);
        // Marks to feel: raised dots in rows.
        vec2 q=vec2(p.x/.022,(p.y-.63)/.022),i=floor(q),f=fract(q)-.5;
        float dot_=(1.-smoothstep(.2,.26,length(f)))*step(.45,hash3(vec3(i,8.)))*step(x,.055)*step(abs(p.y-.64),.056);
        b=min(1.,b+dot_); c=mix(c,gold,b); shine+=.9*b; raised+=.0009*b+.0011*dot_;`,
    },
    {
      name: 'brass',
      surface: 'metal',
      cell: 0.04,
      fine: [
        { lo: [-0.13, 0.86, 0.12], hi: [0.13, 1.03, 0.3], cell: 0.0048 },
        { lo: [0.225, 1.12, 0.0], hi: [0.35, 1.26, 0.2], cell: 0.0046 },
        { lo: [-0.35, 1.12, 0.0], hi: [-0.225, 1.26, 0.2], cell: 0.0046 },
      ],
      gloss: 0.65,
      thin: true,
      under: ['mantle'],
      sculpt(c, under) {
        c.with({ paint: BRASS, coat: 0, joint: 'trunk', k: 0.0015 });
        // Most of this layer lies just inside the mantle and is never seen. It
        // tells what is under the cloth, so that the hide runs on beneath the edge.
        c.over(under[3], -0.013, { joint: 'inner' });
        // The clasp: panels that lie over each other, as on their ships.
        for (let i = 2; i >= 0; i--)
          for (const s of i ? [1, -1] : [0])
            c.box([0.03 * i * s, 0.924, 0.243 - 0.006 * i], [0.021, 0.034 - 0.005 * i, 0.0045], 0.004, {
              turn: [-0.1, 0.22 * i * s, 0],
            });
        // A boss where the two edges of the mantle meet.
        const at = skinAt(under[3], [0.286, 1.2, -0.02], [0, 0, 1]);
        const turn: V3 = [-0.12, 0.62, 0];
        for (const [i, size] of [0.029, 0.021, 0.012].entries())
          c.ball(add(at, [0.0035 * i, 0.001, 0.007 + 0.0065 * i]), [size, size, 0.0085], { both: true, turn });
      },
    },
  ],
  eyes: [],
  stance: {
    'limb.r': [-0.075, 0, 0],
    'hand.r': [0.075, 0, 0],
    'limb.l': [0.03, 0, 0],
    'hand.l': [-0.03, 0, 0],
    trunk: [0.01, 0.05, 0],
  },
  idle: [
    // A slow, deep breath opens the folds, and a hum trembles in them.
    { joint: 'trunk', swell: [0.012, 0.004, 0.022], turn: [-0.008, 0, 0], every: 7.2 },
    { joint: 'voice', swell: [0.05, 0.01, 0.075], every: 7.2, from: 0.06 },
    { joint: 'voice', swell: [0.004, 0, 0.012], every: 0.9 },
    { joint: 'trunk', turn: [0, 0.035, 0.008], move: [0.005, 0, 0], every: 15 },
    { joint: 'feel.l', turn: [0.05, 0.09, 0.03], every: 5.7 },
    { joint: 'feel.r', turn: [0.05, -0.09, -0.03], every: 6.9, from: 0.4 },
    { joint: 'feel.l', turn: [0, 0.12, 0], every: 8.3, sudden: true },
    { joint: 'apron', turn: [0.012, 0, 0.008], every: 7.2, from: 0.2 },
    // One finger taps the floor and the hide listens for the answer.
    { joint: 'finger.r', turn: [-0.2, 0, 0], every: 7.6, from: 0.3, sudden: true },
  ],
  views: [
    { label: 'Voice', pose: [0, 1.13, 0.1, 0.38, 1.36, 1.15] },
    { label: 'Hands', pose: [0.3, 0.16, 0.08, 0.75, 1.2, 1.05] },
    { label: 'Feelers', pose: [0.06, 1.34, 0.0, 0.95, 1.32, 1.05] },
  ],
};
