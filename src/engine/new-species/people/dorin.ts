import type { Body, Rgb } from '../../life/body';
import { softMax, add, Clay, mix, sub, unit, type Look, type Solid, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';

// The Dorin. The story never says what they look like: only that few are left,
// on the one world where they began (ch 12, 1:52:19). So no body is shown and
// none is hinted at. This is what one of them wears, not what they are: a robe
// and a veil of ceremony that hide everything. The robe, its colors, the frame
// of ribs that holds the veil and the height of 1.7 m are all ours. The
// ornament on the veil is a pendant and not a face.
const H = 1.7;
// Not the teal of the Republic: the Dorin were never part of it.
const WINE = 0x4d2028,
  DEEP = 0x2a1016,
  OCHER = 0x6e552e,
  LINEN = 0xa89c88,
  BRASS = 0xc9973f;

const softMin = (a: number, b: number, k: number) => -softMax(-a, -b, k);
const chance = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
type Points = readonly (readonly [at: number, value: number])[];
/** A soft line through some points: [at, value]. */
const along =
  (...points: Points) =>
  (at: number) => {
    let i = 0;
    while (i < points.length - 2 && at > points[i + 1][0]) i++;
    const [a, u] = points[i],
      [b, v] = points[i + 1];
    return u + (v - u) * step(0, 1, (at - a) / (b - a));
  };
/** The same line for a trim, over the height. */
const shaded = (points: Points) =>
  points
    .slice(1)
    .map(([b, v], i) => `${(v - points[i][1]).toFixed(5)}*smoothstep(${points[i][0].toFixed(4)},${b.toFixed(4)},p.y)`)
    .reduce((sum, part) => `${sum}+${part}`, points[0][1].toFixed(5));
/** Small parts sculpted as one, which costs nothing where they are not. */
function cluster(at: V3, reach: number, build: (c: Clay) => void): Solid {
  const parts = new Clay({ k: 0.002 });
  build(parts);
  return (x, y, z) => {
    const far = Math.hypot(x - at[0], y - at[1], z - at[2]) - reach;
    return far > 0.03 ? far : parts.at(x, y, z);
  };
}
/** Remembers the last place, since a solid is asked twice when two joints share it. */
const once = (solid: Solid): Solid => {
  let a = NaN,
    b = NaN,
    c = NaN,
    d = 0;
  return (x, y, z) => {
    if (x !== a || y !== b || z !== c) d = solid((a = x), (b = y), (c = z));
    return d;
  };
};
/** Hangs one solid on several joints. Each says how little it holds a place, from 0 to 1, and they share the rest. */
function hang(c: Clay, solid: Solid, holds: Record<string, (x: number, y: number, z: number) => number>, look: Look) {
  const known = once(solid);
  for (const [joint, loose] of Object.entries(holds))
    c.solid((x, y, z) => known(x, y, z) + 0.012 * loose(x, y, z), { k: 0.01, ...look, joint });
}

/**
 * Cloth that falls in tubes, 0 in the valleys and 1 on the ridges. `u` counts
 * the folds across and `v` runs down the cloth. No two folds are as wide or
 * begin at the same height.
 */
function fall(u: number, v: number, seed: number, begin = 0.55) {
  const w = u + 0.32 * Math.sin(u * 1.9 + seed) + 0.17 * Math.sin(u * 0.83 + 2.7 * v + 3 * seed);
  const i = Math.floor(w),
    f = w - i;
  const from = begin * chance(i + seed),
    full = step(from - 0.1, from + 0.45, v) * (0.62 + 0.38 * chance(i * 3.3 + seed));
  // Broad on the ridge and narrow in the valley.
  return Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * f), 0.72) * full;
}
/** A sharp ridge with a wide hollow beside it, as where cloth is pulled. */
const crease = (u: number) => {
  const f = u - Math.floor(u),
    t = f < 0.38 ? f / 0.38 : (1 - f) / 0.62;
  return t * t * (3 - 2 * t);
};

// The coat falls from the shoulders, stays narrow to the knees and then opens.
const wide = along([0, 0.42], [0.14, 0.345], [0.45, 0.266], [0.95, 0.222], [1.2, 0.222], [1.4, 0.14]),
  deep = along([0, 0.39], [0.14, 0.315], [0.45, 0.23], [0.95, 0.18], [1.2, 0.16], [1.4, 0.11]);
/** Half the gap between the front edges of the coat. */
const gap = (y: number) => 0.05 + 0.115 * Math.pow(Math.max(0, 1.05 - y), 1.3);
const GAP = '(.05+.115*pow(max(0.,1.05-p.y),1.3))';
/** How far out the coat is at a height and an angle, 0 to the front and positive to its left. */
const outline = (y: number, x: number, z: number, rho: number) => rho / Math.hypot(x / wide(y), z / deep(y));

// The train lies on the floor behind and sweeps round to its left.
const LONG = 1.13,
  BROAD = 1.02;
/** `margin` is how much farther the cloth reaches, and `sink` how much lower it lies. */
function train(margin: number, sink: number, from = 0): Solid {
  return (x, y, z) => {
    if (y > 0.34) return 0.55 * (y - 0.2);
    const rho = Math.hypot(x, z + 0.02);
    if (rho > LONG + 0.2) return 0.55 * (rho - LONG - 0.08);
    // 0 straight behind, positive toward its left. The train turns as it goes.
    const phi = Math.atan2(x, -(z + 0.02)) - 0.95 * step(0.3, 1.25, rho),
      side = phi / BROAD,
      sides = (Math.abs(side) - 1) * rho * BROAD;
    if (sides > 0.15) return 0.55 * (sides - 0.08);
    const f = fall(phi * 6.2 + 0.25 * noise(rho * 3, phi * 3, 5), 0.9, 2.1);
    const end = LONG * (1 - 0.17 * side * side) + 0.014 * f,
      out = Math.max(rho - end, sides);
    if (from && out < -from - 0.1) return 0.55 * (-from - out);
    const inside = step(0, -0.16, out);
    const small = noise(x * 13, z * 13, 3) * noise(x * 6, 2, z * 6);
    const height =
      0.02 +
      0.125 *
        (0.3 + 0.7 * f) *
        (0.4 + 0.6 * step(0.42, 0.72, rho)) *
        Math.pow(step(1.3 * LONG, 0.25, rho), 1.4) *
        step(1, 0.6, Math.abs(side)) +
      (0.017 * f + 0.02 * small) * inside;
    const d = softMax(y - height + sink, out - margin, 0.008);
    return 0.55 * (from ? Math.max(d, -from - out) : d);
  };
}

const coat: Solid = (x, y, z) => {
  const rho = Math.hypot(x, z),
    r = outline(y, x, z, rho),
    rough = rho - r;
  if (rough > 0.115 || y > 1.5) return 0.62 * Math.max(rough - 0.085, y - 1.38);
  if (rough < -0.06 && y > 0.16 && y < 1.3 && (z < 0 || Math.abs(x) > gap(y) + 0.1)) return 0.62 * rough;
  const a = Math.atan2(x, z),
    v = (1.32 - y) / 1.32;
  // The folds lean toward the train as they come down.
  const u = (a + 0.35 * v * v * Math.sin(a * 0.5)) * 3.5;
  // Under the cloth of the back it lies flatter, or its folds would come through.
  const flat = 1 - 0.75 * step(0.06, -0.16, z);
  const folds = flat * fall(u, v, 4.2) * (0.012 + 0.054 * v) + 0.014 * v * Math.sin(a * 3 + 1.2);
  let d = 0.62 * (rough - folds + 0.02 * v);
  d = softMax(d, y - 1.36, 0.02);
  // It ends above the floor, in a hem that rises and falls with the folds.
  d = softMax(d, 0.082 - 0.018 * Math.cos(a) - 0.2 * folds - y, 0.008);
  if (z > 0) d = softMax(d, 0.8 * (gap(y) - Math.abs(x)), 0.012);
  return d;
};
const longTrain = train(0, 0),
  lining = train(0.045, 0.011, 0.06);

/** Pleats pressed to one side, that open where they meet the floor. */
const gown: Solid = (x, y, z) => {
  const rho = Math.hypot(x, z),
    rough = rho - outline(y, x, z, rho) + 0.044;
  const shown = 0.7 * Math.min(-z, y - 0.16);
  if (rough > 0.075 || y > 1.2 || shown > 0.05) return 0.55 * Math.max(rough - 0.052, y - 1.11, shown);
  if (rough < -0.04 && y > 0.06 && y < 1.04) return Math.max(0.55 * rough, shown);
  const a = Math.atan2(x, z);
  const pleat = crease(a * 5.6 + 0.12 * noise(a * 3, y * 3, 1));
  let d = 0.55 * (rough - 0.022 * Math.exp(-Math.max(0, y) / 0.03) - (0.009 + 0.02 * step(1.1, 0.1, y)) * pleat);
  d = softMax(d, y - 1.1, 0.01);
  // Behind, only its hem can be seen.
  return Math.max(d, -y, shown);
};

// The sleeves meet in front, so that no hand shows.
const top: V3 = [0.17, 1.27, 0.0],
  elbow: V3 = [0.305, 1.045, 0.1],
  meet: V3 = [0.055, 0.985, 0.335];
const arm = new Clay();
arm.limb([top, elbow], [0.08, 0.085], { k: 0.05 });
arm.limb([elbow, mix(elbow, meet, 0.55), meet], [0.084, 0.076, 0.052], { k: 0.05 });
const flat = Math.hypot(meet[0] - elbow[0], meet[2] - elbow[2]),
  ex = (meet[0] - elbow[0]) / flat,
  ez = (meet[2] - elbow[2]) / flat;
/** The lower edge of the bag of a sleeve. `t` is 0 at the elbow and 1 where the sleeves meet. */
const bagLow = (t: number) =>
  0.99 - 0.56 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, 0.16 + 0.76 * t)))), 0.55);
const sleeve: Solid = (sx, y, z) => {
  const x = Math.abs(sx),
    left = sx > 0 ? 0 : 5.3;
  let d = arm.at(x, y, z);
  if (d > 0.62) return 0.62 * (d - 0.5);
  const t = ((x - elbow[0]) * ex + (z - elbow[2]) * ez) / flat;
  if (Math.abs(d) < 0.06) {
    // Creases run from the elbow up the arm and out along the forearm, and
    // die away toward the cuff.
    const wander = noise(x * 8 + left, y * 8, z * 8);
    const s = (x - top[0]) * 0.51 - (y - top[1]) * 0.86;
    const upper =
      crease(s * 15 - 20 * (z - 0.05) * (z - 0.05) + 0.9 * wander) * step(0.05, 0.14, s) * step(0.36, 0.26, s);
    const fore = crease(t * 5.4 + 2.6 * (y - 1.02) + left + 1.1 * wander) * step(-0.1, 0.12, t) * step(0.8, 0.5, t);
    d -= 0.02 * upper + 0.019 * fore * (0.6 + 0.4 * wander);
  }
  // The deep bag of the sleeve hangs from the forearm.
  if (y < 1.06) {
    const v = (1 - y) / 0.55,
      out = (x - elbow[0]) * ez - (z - elbow[2]) * ex; // Positive away from the body.
    let bag = Math.abs(out) - 0.1;
    if (bag < 0.08) {
      const folds = fall(t * 3.9 + left, 0.3 + v, 8.4 + left, 0.4) * (0.01 + 0.034 * step(0, 1, v));
      bag = Math.abs(out - 0.015 - 0.6 * folds) - (0.026 + 0.4 * folds);
    }
    bag = softMax(bag, Math.max(-t - 0.13, t - 0.97) * flat, 0.05);
    bag = softMax(bag, 0.7 * (bagLow(t) - y), 0.02);
    d = softMin(d, 0.8 * softMax(bag, y - 1.02, 0.02), 0.045);
  }
  return 0.62 * d;
};

// Overlapping panels in rows on the shoulders, stiff enough to stand out.
const ROWS = 5,
  AROUND = 26,
  CAPE = 1.115;
const CAPE_WIDE: Points = [
    [CAPE - 0.01, 0.4],
    [1.2, 0.335],
    [1.3, 0.225],
    [1.4, 0.135],
  ],
  CAPE_DEEP: Points = [
    [CAPE - 0.01, 0.262],
    [1.2, 0.232],
    [1.3, 0.175],
    [1.4, 0.12],
  ];
const capeWide = along(...CAPE_WIDE),
  capeDeep = along(...CAPE_DEEP);
const cape: Solid = (x, y, z) => {
  const s = x / capeWide(y),
    t = z / capeDeep(y),
    q = Math.hypot(s, t),
    r = Math.hypot(x, z);
  let d = r - r / (q || 1);
  if (Math.abs(d) < 0.05) {
    const u = (Math.atan2(s, t) / (2 * Math.PI)) * AROUND,
      v = ((1.385 - y) / (1.385 - CAPE)) * ROWS;
    let high = 0;
    // The row above lies over the one below it.
    for (let j = Math.floor(v) - 1; j <= Math.floor(v); j++) {
      const w = u + 0.5 * (j & 1),
        f = 2 * (w - Math.floor(w)) - 1;
      const edge = j + 1.42 - 0.42 * f * f - v,
        lift = 0.004 + 0.014 * ((v - j) / 1.42) * (1 - 0.25 * f * f);
      high = Math.max(high, lift * step(-0.05, 0.06, edge));
    }
    d -= high;
  }
  d = softMax(d, y - 1.385, 0.01);
  return 0.55 * softMax(d, (CAPE - y) * 0.8, 0.008);
};

// Ribs of brass open like a fan from two pins at the shoulders, and the cloth
// hangs between them.
const PIN: V3 = [0, 1.35, 0.0],
  HOOD: V3 = [0.172, 0.345, 0.27],
  RIBS = [0.6, 0.14, -0.36, -0.88, -1.38];
const onHood = (a: number, b: number): V3 => [
  HOOD[0] * Math.cos(b),
  PIN[1] + HOOD[1] * Math.sin(b) * Math.cos(a),
  PIN[2] + HOOD[2] * Math.sin(b) * Math.sin(a),
];
const FRONT = HOOD[2] * Math.sin(RIBS[0]);
const RIB_LINES = RIBS.map((a) => {
  const u = HOOD[1] * Math.cos(a),
    v = HOOD[2] * Math.sin(a);
  return [u / Math.hypot(u, v), v / Math.hypot(u, v)] as const;
});
/** Which side of the first rib a place is, in meters: positive in front of it. */
const ahead = (y: number, z: number) => {
  const u = HOOD[1] * Math.cos(RIBS[0]),
    size = Math.hypot(u, FRONT);
  return ((z - PIN[2]) * u - (y - PIN[1]) * FRONT) / size;
};
const hood: Solid = (x, y, z) => {
  const s = x / HOOD[0],
    b = (y - PIN[1]) / HOOD[1],
    c = (z - PIN[2]) / HOOD[2];
  const k0 = Math.sqrt(s * s + b * b + c * c),
    k1 = Math.hypot(s / HOOD[0], b / HOOD[1], c / HOOD[2]);
  let d = k0 < 0.05 ? -0.15 : (k0 * (k0 - 1)) / k1;
  if (Math.abs(d) < 0.06) {
    const a = Math.atan2(c, b);
    let i = 0;
    while (i < RIBS.length - 2 && a < RIBS[i + 1]) i++;
    const t = (RIBS[i] - a) / (RIBS[i] - RIBS[i + 1]),
      open = Math.sqrt(Math.max(0, 1 - s * s));
    const sag = t > 0 && t < 1 ? Math.pow(4 * t * (1 - t), 0.8) : 0;
    const small = crease(s * 3.1 + 1.7 * noise(a * 4, s * 3, 4) + a * 1.3);
    d += open * sag * (0.024 + 0.006 * small) * (i === 3 ? 0.6 : 1);
  }
  d = softMax(d, ahead(y, z), 0.006);
  return 0.75 * softMax(d, 1.32 - y, 0.02);
};
const ribs: Solid = (x, y, z) => {
  if (y < PIN[1] - 0.06) return PIN[1] - 0.04 - y;
  const s = x / HOOD[0],
    b = (y - PIN[1]) / HOOD[1],
    c = (z - PIN[2]) / HOOD[2];
  const k0 = Math.sqrt(s * s + b * b + c * c);
  const d = (k0 * (k0 - 1)) / (Math.hypot(s / HOOD[0], b / HOOD[1], c / HOOD[2]) || 1);
  if (Math.abs(d) > 0.08) return 0.8 * (Math.abs(d) - 0.01);
  let near = 1;
  for (const [u, v] of RIB_LINES) {
    const run = (y - PIN[1]) * u + (z - PIN[2]) * v;
    near = Math.min(near, Math.hypot(Math.min(0, run), (z - PIN[2]) * u - (y - PIN[1]) * v));
  }
  return 0.85 * (Math.hypot(d, near) - 0.0068);
};
/** From the last rib one broad cloth falls down the back and over the train. */
const backDeep = along([0.03, 0.52], [0.35, 0.385], [0.8, 0.315], [1.43, 0.262]),
  BACK: Points = [
    [0.03, 0.37],
    [0.5, 0.262],
    [1.0, 0.19],
    [1.43, 0.16],
  ],
  backWide = along(...BACK);
const back: Solid = (x, y, z) => {
  const w = backWide(y),
    v = (1.44 - y) / 1.44;
  if (z > 0.1 || Math.abs(x) > w + 0.2) return Math.max(0.6 * z, 0.8 * (Math.abs(x) - w - 0.03));
  const s = x / w;
  const f = fall(s * 2.7 + 0.5, 0.35 + v, 6.6, 0.3);
  const at = -backDeep(y) + 0.1 * s * s * (1 - 0.4 * v) - f * (0.012 + 0.04 * v);
  let d = 0.6 * (at - z);
  d = softMax(d, 0.8 * (Math.abs(x) - w - 0.012 * f), 0.02);
  d = Math.max(d, z + 0.04);
  // At the top it is as round as the hood and hidden under its last rib.
  const round = Math.hypot(x / HOOD[0], (z - PIN[2]) / HOOD[2]) - 1.02;
  d = softMax(d, 0.15 * round - 0.1 * step(1.36, 1.15, y), 0.01);
  d = softMax(d, y - 1.405, 0.016);
  return softMax(d, 0.02 - y, 0.01);
};

/** The veil falls from the first rib and lies over the shoulders like a bib. */
const veilDeep = along([1.16, 0.262], [1.29, 0.2], [1.4, FRONT + 0.012], [1.7, FRONT + 0.004]),
  veilWide = along([1.16, 0.2], [1.35, HOOD[0] + 0.004], [1.7, HOOD[0] + 0.001]);
const veilLow = (x: number) => 1.16 + 4.1 * x * x;
const veil: Solid = (x, y, z) => {
  if (z < -0.12 || y < 1.05) return Math.max(-z - 0.02, 1.12 - y) * 0.6;
  const v = (1.66 - y) / 0.5,
    r = Math.hypot(x, z);
  const own = r - r / (Math.hypot(x / veilWide(y), Math.max(0, z) / veilDeep(y)) || 1),
    under = r - r / (Math.hypot(x / capeWide(y), z / capeDeep(y)) || 1) - 0.03;
  let d = softMin(own, Math.max(under, y - 1.37), 0.045);
  if (Math.abs(d) < 0.05) {
    // Gathered at the crown, so the folds spread as they fall.
    const f = fall((x / (0.1 + 0.085 * step(0, 1.1, v))) * 2.3, 0.3 + v, 3.3, 0.35);
    d -= f * (0.002 + 0.02 * v) * step(0, 0.045, ahead(y, z));
  }
  d = 0.6 * d;
  d = softMax(d, -ahead(y, z) - 0.004, 0.006);
  d = Math.max(d, 0.6 * (-0.005 - z));
  return softMax(d, 0.6 * (veilLow(x) - y), 0.005);
};

/** A long narrow panel hangs under the cuffs, over the pleats. */
const BANNER = [0.2, 0.92] as const;
const bannerAt = (y: number) => deep(y) + 0.012;

const LAMP: V3 = [0, 1.165, 0.325];

/** A pointed leaf of brass with a ridge down the middle. */
function leaf(from: V3, way: V3, face: V3, long: number, half: number): Solid {
  const side: V3 = [
    way[1] * face[2] - way[2] * face[1],
    way[2] * face[0] - way[0] * face[2],
    way[0] * face[1] - way[1] * face[0],
  ];
  return (x, y, z) => {
    const p = [x - from[0], y - from[1], z - from[2]];
    const [u, v, w] = [way, side, face].map((e) => p[0] * e[0] + p[1] * e[1] + p[2] * e[2]);
    const h = Math.min(1, Math.max(0, u / long)),
      edge = Math.abs(v) - half * Math.sin(Math.PI * Math.pow(0.12 + 0.88 * h, 0.8)),
      ridge = 0.0022 * Math.max(0, 1 - Math.abs(v) / 0.004);
    const flat = softMax(edge, Math.abs(w + 0.22 * Math.abs(v)) - 0.0028 - ridge, 0.002);
    return 0.7 * softMax(flat, Math.max(-u - 0.004, u - long), 0.003);
  };
}
/** Leaves along the first rib, from the crown down to both sides. */
const crest = cluster([0, 1.56, 0.13], 0.24, (c) => {
  const face: V3 = [0, -Math.sin(RIBS[0]) * 0.8, Math.cos(RIBS[0])];
  for (let i = 0; i < 13; i++) {
    const t = (i % 2 ? 1 : -1) * Math.ceil(i / 2),
      from = add(onHood(RIBS[0], Math.PI / 2 - t * 0.155), [0, -0.003, 0.004]);
    // Every leaf leans a little away from the crown.
    const way = unit(add(unit(sub(from, PIN)), [0.1 * t, 0, 0]));
    c.solid(leaf(from, way, unit(face), 0.052 - 0.0026 * Math.abs(t), 0.0125));
  }
});
/** A chain from the crown, three leaves on the chest and a small lamp in a cage. */
const pendant = cluster([0, 1.38, 0.24], 0.28, (c) => {
  const at = (y: number, out: number): V3 => [0, y, veilDeep(y) + out];
  for (let y = 1.6; y > 1.37; y -= 0.0145)
    c.ball(at(y, 0.013), Math.round(y / 0.0145) % 2 ? [0.0052, 0.0088, 0.003] : [0.003, 0.0088, 0.0052], { k: 0.001 });
  for (let i = 2; i >= 0; i--) {
    const down: V3 = unit([0, -1, 0.42]);
    c.solid(leaf(at(1.375 - 0.045 * i, 0.012 + 0.003 * i), down, unit([0, 0.42, 1]), 0.075, 0.024 - 0.0015 * i), {
      k: 0,
    });
  }
  const [, y, z] = LAMP;
  c.ring([0, y + 0.03, z], [0, 1, 0], 0.013, 0.005);
  c.ring([0, y - 0.026, z], [0, 1, 0], 0.012, 0.0045);
  c.limb(
    [
      [0, y + 0.075, z - 0.012],
      [0, y + 0.03, z],
    ],
    [0.004, 0.006],
  );
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5 + 0.63,
      ring = (r: number, up: number): V3 => [r * Math.sin(a), y + up, z + r * Math.cos(a)];
    c.limb([ring(0.013, 0.03), ring(0.024, 0.002), ring(0.012, -0.026)], [0.0028, 0.0028, 0.0028]);
  }
  c.limb(
    [
      [0, y - 0.026, z],
      [0, y - 0.06, z],
    ],
    [0.007, 0.002],
  );
});

const patchy = (p: V3, c: Rgb, n: V3): Rgb => {
  const [x, y, z] = p;
  // Large stains of age, dust near the floor, and dark where the cloth turns under.
  const old = noise(x * 5 + 2, y * 4, z * 5) * 0.65 + noise(x * 19, y * 15, z * 19) * 0.35;
  let to = c.map((v) => v * (0.72 + 0.56 * old)) as unknown as Rgb;
  to = mixed(to, [0.11, 0.1, 0.085], 0.4 * step(0.16, 0.0, y) * (0.4 + 0.6 * old));
  const under = step(-0.35, -0.85, n[1]);
  return mixed(to, [0.004, 0.006, 0.007], 0.85 * under);
};
const LINES = 'vec3 gold=vec3(.5,.27,.07);';

export const dorin: Body = {
  height: H,
  box: { lo: [-0.62, 0, -1.2], hi: [1.2, H, 0.46] },
  joints: {
    root: { at: [0, 0, 0] },
    within: { at: [0.02, 0.62, 0.02], parent: 'root' },
    chest: { at: [0, 1.05, 0], parent: 'root' },
    sleeves: { at: [0, 1.25, 0], parent: 'chest' },
    hood: { at: [0, 1.33, 0], parent: 'chest' },
    veil: { at: [0, 1.6, 0.0], parent: 'hood' },
    pendant: { at: [0, 1.63, 0.16], parent: 'hood' },
    banner: { at: [0, 0.93, 0.2], parent: 'root' },
  },
  layers: [
    {
      name: 'gown',
      surface: 'cloth',
      cell: 0.0116,
      gloss: 0.45,
      thin: true,
      under: ['coat', 'sleeves', 'back'],
      sculpt(c) {
        c.with({ paint: OCHER, coat: 0 });
        hang(c, gown, { root: (_, y) => step(0.05, 0.6, y), within: (_, y) => step(0.6, 0.1, y) }, {});
        c.solid(lining, { k: 0.02, joint: 'root' });
        c.keep((_, y) => -y, 0.001);
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0.05 }),
      trim: `${LINES} float h=min(abs(p.y-.05),abs(p.y-.066)); if(p.z>0.){float b=line(h,.004); c=mix(c,gold,b); shine+=.8*b;}`,
    },
    {
      name: 'coat',
      surface: 'cloth',
      cell: 0.0144,
      gloss: 0.4,
      under: ['gown', 'back', 'sleeves', 'cape'],
      sculpt(c) {
        c.with({ paint: WINE, coat: 0 });
        hang(
          c,
          coat,
          {
            root: (_, y) => step(0.05, 0.55, y),
            within: (_, y) => step(0.35, 0.05, y) + step(0.7, 1.05, y),
            chest: (_, y) => step(1.1, 0.75, y),
          },
          {},
        );
        c.solid(longTrain, { k: 0.04, joint: 'root' });
        c.keep((_, y) => -y, 0.001);
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0 }),
      trim: `${LINES}
        if(p.z>0.){
          float e=abs(p.x)-${GAP};
          float b=line(e-.03,.014)+line(e-.047,.0035); c=mix(c,gold,min(1.,b)); shine+=.9*b; raised+=.001*b;
        }`,
    },
    {
      name: 'back',
      surface: 'cloth',
      cell: 0.0135,
      gloss: 0.4,
      sculpt(c) {
        c.with({ paint: DEEP, coat: 0 });
        hang(
          c,
          back,
          {
            root: (_, y) => step(0.05, 0.6, y),
            within: (_, y) => step(0.4, 0.1, y) + step(0.7, 1.05, y),
            hood: (_, y) => step(1.2, 0.8, y),
          },
          {},
        );
        c.keep((_, y) => -y, 0.001);
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0 }),
      trim: `${LINES}
        float e=${shaded(BACK)}-abs(p.x);
        float b=p.y<1.3?line(e-.03,.012)+line(e-.045,.003):0.; c=mix(c,gold,min(1.,b)); shine+=.9*b; raised+=.001*b;`,
    },
    {
      name: 'sleeves',
      surface: 'cloth',
      cell: 0.0112,
      gloss: 0.4,
      under: ['cape'],
      sculpt(c) {
        c.with({ paint: WINE, coat: 0 });
        hang(c, sleeve, { sleeves: (_, y) => step(0.95, 0.5, y), within: (_, y) => step(0.5, 0.95, y) }, {});
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0 }),
      trim: `${LINES}
        float t=((abs(p.x)-${elbow[0]})*${ex.toFixed(4)}+(p.z-${elbow[2]})*${ez.toFixed(4)})/${flat.toFixed(4)};
        float low=.99-.56*pow(max(0.,sin(3.14159*clamp(.16+.76*t,0.,1.))),.55);
        if(p.y<.9&&t>-.12&&t<1.){float b=line(p.y-low-.045,.009)+line(p.y-low-.058,.003); c=mix(c,gold,min(1.,b)); shine+=.9*b; raised+=.001*b;}`,
    },
    {
      name: 'cuff',
      surface: 'cloth',
      cell: 0.04,
      fine: [{ lo: [-0.16, 0.85, 0.2], hi: [0.16, 1.14, 0.48], cell: 0.0066 }],
      gloss: 0.5,
      thin: true,
      sculpt(c) {
        c.with({ paint: OCHER, coat: 0, joint: 'sleeves' });
        c.solid((x, y, z) => {
          const e = Math.abs(x) / 0.088,
            r = Math.hypot(y - meet[1], z - meet[2]);
          return 0.8 * softMax(r - 0.087 - 0.017 * e * e, Math.abs(x) - 0.09, 0.03);
        });
        c.solid(
          (x, y, z) =>
            0.8 * (Math.hypot(Math.max(0, Math.abs(x) - 0.012), Math.hypot(y - meet[1], z - meet[2]) - 0.09) - 0.006),
          { k: 0.004 },
        );
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0.1 }),
      trim: `${LINES}
        float x=abs(p.x),a=atan(p.y-${meet[1]},p.z-${meet[2]})*7.; float b=line(x-.074,.007)+line(x-.024,.003);
        // A braid of small lozenges between the lines.
        vec2 q=vec2(fract(a)-.5,(x-.048)/.034); b+=1.-smoothstep(.0,.12,abs(abs(q.x)+abs(q.y)-.36)-.04);
        b=min(1.,b); c=mix(c,gold,b); shine+=.9*b; raised+=.001*b;`,
    },
    {
      name: 'cape',
      surface: 'cloth',
      cell: 0.0085,
      gloss: 0.55,
      under: ['back', 'hood'],
      sculpt(c) {
        c.with({ paint: WINE, coat: 0 });
        hang(c, cape, { chest: () => 0 }, {});
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0.15 }),
      trim: `${LINES}
        // A rim of brass on every panel.
        float v=(1.385-p.y)/${(1.385 - CAPE).toFixed(4)}*${ROWS}.;
        float u=atan(p.x/(${shaded(CAPE_WIDE)}),p.z/(${shaded(CAPE_DEEP)}))/6.28319*${AROUND}.;
        for(int k=0;k<2;k++){
          float j=floor(v)-1.+float(k),f=2.*fract(u+.5*mod(j,2.))-1.,e=j+1.42-.42*f*f-v;
          if(e<0.)continue;
          float b=smoothstep(.02,.04,e)*(1.-smoothstep(.085,.105,e)); c=mix(c*(.7+.35*smoothstep(1.4,.1,e)),gold,b); shine+=.9*b; raised+=.0006*b;
          break;
        }`,
    },
    {
      name: 'hood',
      surface: 'cloth',
      cell: 0.009,
      gloss: 0.45,
      under: ['veil'],
      sculpt(c) {
        c.with({ paint: DEEP, coat: 0 });
        hang(c, hood, { hood: () => 0 }, {});
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0.05 }),
    },
    {
      name: 'veil',
      surface: 'cloth',
      cell: 0.0078,
      gloss: 0.5,
      sculpt(c) {
        c.with({ paint: LINEN, coat: 0 });
        hang(c, veil, { hood: (_, y) => step(1.55, 1.3, y), veil: (_, y) => step(1.3, 1.55, y) }, {});
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0.1 }),
      trim: `${LINES} float e=p.y-1.16-4.1*p.x*p.x; float b=min(1.,line(e-.014,.006)+line(e-.025,.0025)); c=mix(c,gold,b); shine+=.9*b; raised+=.0008*b;`,
    },
    {
      name: 'banner',
      surface: 'cloth',
      cell: 0.04,
      fine: [{ lo: [-0.16, 0.08, 0.14], hi: [0.16, 1.0, 0.46], cell: 0.0078 }],
      gloss: 0.5,
      thin: true,
      under: ['cuff'],
      sculpt(c) {
        c.with({ paint: WINE, coat: 0, joint: 'banner' });
        c.solid((x, y, z) => {
          const [low, high] = BANNER;
          const w = 0.052 + 0.03 * step(high, low, y),
            v = (high - y) / 0.072,
            j = Math.floor(v),
            f = v - j;
          // Panel over panel, each with a pointed end.
          const tip = f - 0.18 * (1 - Math.abs(x) / w);
          const lift = 0.005 + 0.011 * (tip < 0 ? tip + 1 : tip);
          let d = Math.abs(z - bannerAt(y) - 0.3 * x * x) - lift;
          d = softMax(d, Math.abs(x) - w, 0.005);
          d = softMax(d, y - high, 0.01);
          return 0.5 * softMax(d, 0.8 * (low - 0.05 * (1 - Math.abs(x) / w) - y), 0.005);
        });
      },
      tint: (q, n, color) => ({ color: patchy(q, color, n), shine: 0.15 }),
      trim: `${LINES}
        float w=.052+.03*smoothstep(${BANNER[1]},${BANNER[0]},p.y),x=abs(p.x)/w;
        float f=fract((${BANNER[1]}-p.y)/.072-.18*(1.-x));
        float b=max(smoothstep(.86,.88,f)*(1.-smoothstep(.96,.98,f)),smoothstep(.9,.92,x));
        // A small lozenge on every panel.
        b=max(b,1.-smoothstep(.1,.13,x+abs(f-.5)*.9)); c=mix(c,gold,b); shine+=.9*b; raised+=.0008*b;`,
    },
    {
      name: 'brass',
      surface: 'metal',
      cell: 0.0064,
      fine: [{ lo: [-0.16, 1.07, 0.1], hi: [0.16, 1.71, 0.37], cell: 0.0037 }],
      gloss: 0.65,
      thin: true,
      sculpt(c) {
        c.with({ paint: BRASS, coat: 0, joint: 'hood', k: 0.003 });
        c.solid(ribs);
        c.ball([HOOD[0] + 0.004, PIN[1], 0], [0.012, 0.027, 0.027], { both: true });
        c.solid(crest);
        c.solid(pendant, { joint: 'pendant' });
      },
    },
    {
      name: 'lamp',
      surface: 'glass',
      cell: 0.03,
      fine: [{ lo: [-0.05, 1.11, 0.27], hi: [0.05, 1.22, 0.38], cell: 0.004 }],
      thin: true,
      gloss: 0.4,
      sculpt(c) {
        c.with({ paint: 0xffb070, coat: 0, joint: 'pendant', k: 0.002 });
        c.ball(LAMP, [0.016, 0.024, 0.016]);
      },
      tint: () => ({ color: [3.4, 1.35, 0.4] }),
    },
  ],
  eyes: [],
  idle: [
    { joint: 'chest', swell: [0.012, 0, 0.022], every: 6.8 },
    { joint: 'within', move: [0.007, 0, 0.012], every: 15.5 },
    { joint: 'hood', turn: [0.012, 0.03, 0.006], every: 13 },
    { joint: 'veil', swell: [0, 0, 0.05], every: 6.8, from: 0.15 },
    { joint: 'pendant', turn: [0, 0, 0.022], every: 5.1 },
    { joint: 'sleeves', turn: [0.012, 0, 0], every: 6.8, from: 0.1 },
  ],
  views: [
    { label: 'Veil', pose: [0, 1.45, 0.05, 0.5, 1.42, 1.15] },
    { label: 'Sleeves', pose: [0, 0.9, 0.2, 0.35, 1.35, 1.35] },
    { label: 'Train', pose: [0.3, 0.36, -0.35, 2.3, 1.12, 2.7] },
  ],
};
