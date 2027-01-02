import type { Vec3 } from '../../../lib/astro/kepler';
import { block, foil, level, oval, spin, type Form, type P2, type Rib } from '../../aurora/surfaces';
import type { HullBuilder } from '../../aurora/mesh';
import { ease } from '../../hull-kit';
import { gunLength } from '../../gun-points';
import type { WeaponBay } from '../types';

// What the Dragon and the Super Dragon are made of: plates that follow a
// curved hull, wings that are radiators, layered drives, heavy guns, clawed
// landing shoes and an open cockpit. One unit is two meters on both craft.

export const graphite = 0x444d59,
  iron = 0x2a313b,
  coal = 0x11161d,
  pitch = 0x06080b,
  copper = 0x9a4a26,
  rust = 0x6e3320,
  brass = 0xc08a42,
  straw = 0xb9934f,
  plum = 0x56354f,
  blued = 0x35497a,
  bone = 0xd8d2c2,
  ember = 0xff5a1f,
  flame = 0xff9a35,
  lamp = 0xffe3ae,
  amber = 0xffb347;

export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, add(b, a, -1), t);
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** The same figure for a place on every build, so no two plates look alike and no build differs. */
export const chance = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A paint between two others, a little lighter or darker than both if asked. */
export const blend = (a: number, c: number, t: number, light = 1) =>
  [16, 8, 0].reduce((hex, k) => {
    const v = (((a >> k) & 255) * (1 - t) + ((c >> k) & 255) * t) * light;
    return hex | (Math.min(255, Math.round(v)) << k);
  }, 0);
/** A paint off a row of paints, for a place from 0 to 1. */
export const ramp = (paints: number[], t: number, light = 1) => {
  const at = Math.min(0.9999, Math.max(0, t)) * (paints.length - 1),
    i = Math.floor(at);
  return blend(paints[i], paints[i + 1], at - i, light);
};

/**
 * The surface a body was swept from, to lay plates and markings on. `u` runs
 * from the keel at 0 up the side to the crown at 1 by length, and past either
 * end it goes on down the other side.
 */
export type Skin = (x: number, u: number, side: number, lift?: number) => Vec3;
export function skinOf(knots: number[][], form: Form = {}): Skin {
  const half = 48;
  const rings = new Map<number, { outline: P2[]; run: number[] }>();
  const ring = (x: number) => {
    const key = Math.round(x * 1e4);
    let found = rings.get(key);
    if (!found) {
      const k = ease(knots, x);
      const outline = oval(k[1], k[2], k[3], {
        n: 2 * half,
        crown: k[4] ?? form.crown,
        belly: k[5] ?? k[4] ?? form.belly ?? form.crown,
        waist: k[6] ?? form.waist,
      }).slice(0, half + 1);
      const run = [0];
      for (let i = 1; i <= half; i++)
        run.push(run[i - 1] + Math.hypot(outline[i][0] - outline[i - 1][0], outline[i][1] - outline[i - 1][1]));
      rings.set(key, (found = { outline, run }));
    }
    return found;
  };
  const point = (x: number, u: number, side: number): Vec3 => {
    if (u > 1) return point(x, 2 - u, -side);
    if (u < 0) return point(x, -u, -side);
    const { outline, run } = ring(x),
      want = u * run[half];
    let i = 1;
    while (i < half && run[i] < want) i++;
    const t = Math.min(1, Math.max(0, (want - run[i - 1]) / (run[i] - run[i - 1] || 1))),
      [a, c] = [outline[i - 1], outline[i]];
    return [x, side * (a[0] + (c[0] - a[0]) * t), a[1] + (c[1] - a[1]) * t];
  };
  return (x, u, side, lift = 0) => {
    const at = point(x, u, side);
    if (!lift) return at;
    const along = add(point(x + 0.03, u, side), point(x - 0.03, u, side), -1),
      up = add(point(x, u + 0.01, side), point(x, u - 0.01, side), -1);
    return add(at, unit(cross(up, along)), lift * side);
  };
}

// A plate that follows a skin. Its edges are beveled and run down under the
// surface, so it is solid from every side.
export type Plate = {
  lift: number;
  /** How high it stands at its fore edge, when that differs. */
  fore?: number;
  /** How far the middle of the aft edge reaches past its corners. */
  round?: number;
  /** Cells along and across. */
  nx?: number;
  nu?: number;
  edge?: number;
  glow?: number;
  sink?: number;
  /** The aft edge, when what lies under the plate shines out below it. */
  rim?: { paint: number; glow: number };
  /** The fore edge lies under another plate, so it is left open. */
  tuck?: boolean;
};
export function plate(
  b: HullBuilder,
  skin: Skin,
  side: number,
  [x0, x1]: [aft: number, fore: number],
  [u0, u1]: [low: number, high: number],
  paint: number,
  o: Plate,
) {
  const { lift, fore = lift, round = 0, nx = 1, nu = 2, edge = 0.07, glow = 0, sink = -0.03, rim, tuck } = o;
  const inner = (n: number, e: number) => Array.from({ length: n + 1 }, (_, i) => e + ((1 - 2 * e) * i) / n);
  const e = Math.min(0.3, edge / Math.max(0.05, x1 - x0));
  // Share of the way across, and of the full height.
  const across: [number, number][] = [
    [0, -1],
    [0.004, 0.6],
    ...inner(nu, 0.08).map((v): [number, number] => [v, 1]),
    [0.996, 0.6],
    [1, -1],
  ];
  const along: [number, number][] = [
    [0, -1],
    [0.004, 0.6],
    ...(tuck
      ? [e, 1].map((v): [number, number] => [v, 1])
      : [
          ...inner(nx, e).map((v): [number, number] => [v, 1]),
          ...([
            [0.996, 0.6],
            [1, -1],
          ] as [number, number][]),
        ]),
  ];
  const rings = along.map(([t, h]) =>
    across.map(([v, w]): Vec3 => {
      const bulge = round * (1 - (2 * v - 1) ** 2) * (1 - t),
        high = lift + (fore - lift) * t,
        share = Math.min(h, w);
      return skin(x0 + (x1 - x0) * t - bulge, u0 + (u1 - u0) * v, side, share < 0 ? sink : high * share);
    }),
  );
  b.shell(rings, rim ? (j) => (j ? paint : rim.paint) : paint, {
    open: true,
    glow: rim ? (j) => (j ? glow : rim.glow) : glow,
  });
}

/** Paint on a skin: a panel too thin to see from the side. */
export function decal(
  b: HullBuilder,
  skin: Skin,
  side: number,
  [x0, x1]: [number, number],
  [u0, u1]: [number, number],
  paint: number,
  o: { glow?: number; lift?: number; rake?: number; nx?: number; nu?: number } = {},
) {
  const nx = o.nx ?? Math.max(1, Math.ceil(Math.abs(x1 - x0) / 0.5)),
    nu = o.nu ?? Math.max(1, Math.ceil(Math.abs(u1 - u0) / 0.06));
  b.patch(
    Array.from({ length: nx + 1 }, (_, j) =>
      Array.from({ length: nu + 1 }, (_, i) =>
        skin(x0 + ((x1 - x0) * j) / nx + ((o.rake ?? 0) * i) / nu, u0 + ((u1 - u0) * i) / nu, side, o.lift ?? 0.016),
      ),
    ),
    paint,
    o.glow,
  );
}

/**
 * A pipe, a spar or a horn along a path. `flat` squeezes it along `up`. One
 * that is half sunk in a skin says which `half` shows: 1 is up and -1 down.
 */
export function tube(
  b: HullBuilder,
  path: Vec3[],
  radii: number[],
  paint: number | ((k: number, i: number) => number),
  o: { n?: number; flat?: number; half?: number; up?: Vec3; glow?: number | ((k: number, i: number) => number) } = {},
) {
  const n = 2 * Math.max(3, Math.round(((o.n ?? 10) / 2) * Math.min(1, level() + 0.2))),
    up = o.up ?? [0, 0, 1];
  const rings = path.map((p, k) => {
    const way = unit(add(path[Math.min(path.length - 1, k + 1)], path[Math.max(0, k - 1)], -1)),
      side = unit(cross(up, way)),
      top = cross(way, side);
    return Array.from({ length: o.half ? n / 2 + 2 : n }, (_, i): Vec3 => {
      // A half pipe reaches a little past level on both sides.
      const a = o.half ? o.half * ((Math.PI * 1.2 * i) / (n / 2 + 1) - Math.PI * 0.1) : (2 * Math.PI * i) / n;
      return add(add(p, side, radii[k] * Math.cos(a)), top, radii[k] * Math.sin(a) * (o.flat ?? 1));
    });
  });
  b.shell(rings, paint, { open: !!o.half, glow: o.glow });
}

/** A ball, for helmets, joints and sensor eyes. */
export function ball(b: HullBuilder, at: Vec3, r: number, paint: number, glow = 0, n = 10) {
  const steps = 6;
  spin(
    b,
    at,
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = (Math.PI * k) / steps;
      return [k % steps ? r * Math.sin(a) : 0, -r * Math.cos(a)];
    }),
    paint,
    { axis: 'z', n, glow },
  );
}

// A wing in figures: for every distance from the centre line its leading
// edge, its height and its thickness. The trailing edge runs from one finger
// tip to the next and scoops forward between them.
export type Sail = {
  /** y, leading edge, height, thickness. */
  edge: number[][];
  /** y and x of each finger tip, from the root out, and how deep the scoop inboard of it is. */
  tips: [y: number, x: number, scoop: number][];
};
export function sailOf({ edge, tips }: Sail, s: number) {
  const trail = (y: number) => {
    let i = 1;
    while (i < tips.length - 1 && tips[i][0] < y) i++;
    const [y0, x0] = tips[i - 1],
      [y1, x1, scoop] = tips[i],
      t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    return x0 + (x1 - x0) * t + scoop * Math.sin(Math.PI * t) ** 0.8;
  };
  const rib = (y: number): Rib => {
    const [, le, z, t] = ease(edge, y);
    return { le: [le, s * y, z], te: [trail(y), s * y, z], t };
  };
  /** A point on the wing over a place in the plan view: `face` is 1 on top and -1 below. */
  const on = (x: number, y: number, face: number, lift = 0): Vec3 => {
    const { le, te, t } = rib(y),
      c = Math.min(1, Math.max(0, (le[0] - x) / (le[0] - te[0])));
    return [x, s * y, le[2] + face * (t * foil(c) + lift)];
  };
  return { rib, trail, on, lead: (y: number) => ease(edge, y)[1] };
}

/** A line over a wing between two places in the plan view, as points on its skin. */
export const across = (
  on: (x: number, y: number, face: number, lift?: number) => Vec3,
  from: P2,
  to: P2,
  face: number,
  n: number,
  lift = 0,
) =>
  Array.from({ length: n + 1 }, (_, i) =>
    on(from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n, face, lift),
  );

// The hot side of a radiator: thin pipes that fan out from a wrist between
// two fingers. Coolant comes in at the wrist, so they glow there and go dark
// on their way to the trailing edge.
export function veins(
  b: HullBuilder,
  on: (x: number, y: number, face: number, lift?: number) => Vec3,
  a: [P2, P2],
  c: [P2, P2],
  face: number,
  n: number,
  o: { from?: number; to?: number; width?: number; heat?: number } = {},
) {
  const { from = 0.16, to = 0.93, width = 0.05, heat = 1 } = o,
    steps = face > 0 ? 6 : 3;
  const at = (p: number, q: number): P2 => {
    const u = [0, 1].map((k) => a[0][k] + (a[1][k] - a[0][k]) * q),
      v = [0, 1].map((k) => c[0][k] + (c[1][k] - c[0][k]) * q);
    return [u[0] + (v[0] - u[0]) * p, u[1] + (v[1] - u[1]) * p];
  };
  for (let i = 0; i < n; i++) {
    const p = (i + 0.5) / n;
    for (let j = 0; j < steps; j++) {
      const q = (k: number) => from + ((to - from) * k) / steps;
      const ends = [q(j), q(j + 1)].map((v) => {
        const [x, y] = at(p, v),
          w = width * (0.35 + v);
        // The cooler pipes below lie flat.
        return [on(x, y - w, face, 0.012), ...(face > 0 ? [on(x, y, face, 0.045)] : []), on(x, y + w, face, 0.012)];
      });
      const warm = heat * Math.max(0, 1 - q(j + 0.5) * 1.1);
      b.patch(ends, ramp([0x3a2018, 0x8a3212, ember, flame], warm), 1.3 * warm ** 1.4);
    }
  }
}

// A drive, in layers from the outside in: a brass band, a shroud of petals
// with a toothed lip, a hot lining, a ring of vanes, the plasma and the plug
// that stands in it.
export function drive(b: HullBuilder, [x, y, z]: Vec3, r: number, { petals = 11, length = 1.25 } = {}) {
  const fine = level() > 0.6,
    n = fine ? petals * 4 : 12;
  spin(
    b,
    [x, y, z],
    [
      [r * 1.02, 0.46],
      [r * 1.08, 0.42],
      [r * 1.08, 0.18],
      [r * 1.01, 0.1],
      [r * 1.01, 0.02],
    ],
    (k) => (k < 2 ? brass : coal),
    { n: 20 },
  );
  // The shroud. Every petal is one tooth of the lip, with a dark slot beside it.
  const ring = (radius: number, at: number, tooth: number): Vec3[] =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (2 * Math.PI * i) / n,
        t = fine ? [0, 0.75, 1, 0.75][i % 4] : 0.6;
      return [x - at - tooth * t, y + radius * Math.cos(a), z + radius * Math.sin(a)];
    });
  const shroud = [
    ring(r * 1.01, 0.02, 0),
    ring(r * 1.03, length * 0.3, 0),
    ring(r * 0.96, length * 0.7, 0.05),
    ring(r * 0.84, length, 0.16),
    ring(r * 0.84, length, 0.16),
    ring(r * 0.79, length - 0.02, 0.15),
    ring(r * 0.79, length - 0.02, 0.15),
    ring(r * 0.76, length * 0.6, 0.02),
    ring(r * 0.66, length * 0.3, 0),
  ];
  b.shell(
    shroud,
    (k, i) =>
      k === 4
        ? straw
        : k > 5
          ? k === 6
            ? rust
            : ember
          : fine && i % 4 === 3
            ? pitch
            : k > 1
              ? plum
              : k
                ? blued
                : iron,
    { glow: (k) => (k === 6 ? 0.25 : k === 7 ? 0.8 : 0) },
  );
  const floor = x - length * 0.3;
  spin(
    b,
    [floor, y, z],
    [
      [r * 0.66, 0],
      [r * 0.52, -0.02],
      [r * 0.36, -0.05],
      [r * 0.2, -0.08],
    ],
    (k) => [flame, amber, lamp][k],
    { n: 16, glow: (k) => 1.1 + 0.45 * k },
  );
  if (!fine) return;
  spin(
    b,
    [floor, y, z],
    [
      [r * 0.2, -0.02],
      [r * 0.19, -0.22],
      [r * 0.1, -0.44],
      [0, -0.52],
    ],
    (k) => (k ? ember : iron),
    { n: 12, glow: (k) => k * 0.45 },
  );
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * (i + 0.5)) / 3,
      c = Math.cos(a),
      d = Math.sin(a);
    const at = (radius: number, back: number, off: number): Vec3 => [
      floor - back,
      y + radius * c - off * d,
      z + radius * d + off * c,
    ];
    for (const off of [-0.018, 0.018])
      b.quad(at(r * 0.16, 0.16, off), at(r * 0.72, 0.16, off), at(r * 0.74, 0.34, off), at(r * 0.16, 0.26, off), coal);
  }
}

// A heavy gun. The breech stands at the point the plan names and the muzzle
// one gun's length ahead of it, where the weapons range lets a shot begin.
export function cannon(b: HullBuilder, [x, y, z]: Vec3, { r = 0.3, trim = brass, coil = flame, n = 20 } = {}) {
  const fine = level() > 0.6,
    L = gunLength;
  if (!fine) {
    spin(b, [x, y, z], [[r, -0.6], [r, 0.9], [r * 0.6, 1], [r * 0.6, L - 0.4], [r * 0.95, L - 0.36], [r * 0.95, L], [0, L - 0.1]], iron, { n: 8 }); // prettier-ignore
    return;
  }
  spin(
    b,
    [x, y, z],
    [
      [r * 1.05, -0.7],
      [r * 1.05, 0.1],
      [r * 1.05, 0.1],
      [r * 1.18, 0.14],
      [r * 1.18, 0.26],
      [r * 1.05, 0.3],
      [r * 1.05, 0.3],
      [r, 0.92],
      [r * 0.74, 1],
      [r * 0.74, 1],
      [r * 0.58, 1.04],
      [r * 0.54, L - 0.52],
      [r * 0.54, L - 0.52],
      [r * 0.92, L - 0.46],
      [r * 0.98, L - 0.3],
      [r * 0.98, L - 0.3],
      [r * 0.98, L - 0.06],
      [r * 0.9, L],
      [r * 0.9, L],
      [r * 0.5, L],
      // A shallow bore: the range looks for the gun right behind each muzzle.
      [r * 0.46, L - 0.1],
      [r * 0.42, L - 0.25],
      [0, L - 0.25],
    ],
    (k, i) =>
      k >= 2 && k < 6
        ? trim
        : k < 8
          ? i % 4
            ? graphite
            : coal
          : k === 15 || k === 16
            ? trim
            : k > 19
              ? coil
              : k > 11
                ? iron
                : graphite,
    { n, glow: (k) => (k > 19 ? 0.5 * (k - 19) : 0) },
  );
  // The coils round the barrel, hot between shots.
  for (let i = 0; i < 4; i++)
    spin(
      b,
      [x + 1.16 + i * 0.145, y, z],
      [
        [r * 0.56, -0.035],
        [r * 0.72, -0.02],
        [r * 0.72, 0.02],
        [r * 0.56, 0.035],
      ],
      i % 2 ? coil : iron,
      { n: n - 4, glow: i % 2 ? 1.1 : 0 },
    );
}

// A landing shoe on a short, thick leg. The leg is drawn up as far as it goes
// in flight, and she stands on it as it is. The pad is split ahead into two
// blunt prongs, so that it grips a deck rail.
export function shoe(b: HullBuilder, [x, y, top]: Vec3, ground: number, s: number, size = 1) {
  const k = size,
    sole = ground + 0.09 * k;
  tube(b, [[x, y, top + 0.35], [x, y, top - 0.02], [x, y, sole + 0.1 * k]], [0.34 * k, 0.3 * k, 0.24 * k], iron, { n: 12, up: [1, 0, 0] }); // prettier-ignore
  spin(
    b,
    [x, y, (top + sole) / 2],
    [
      [0.28 * k, 0.1],
      [0.33 * k, 0.07],
      [0.33 * k, -0.05],
      [0.28 * k, -0.08],
    ],
    brass,
    { axis: 'z', n: 12 },
  );
  // The brace that takes the push of a hard stop.
  tube(
    b,
    [
      [x - 0.95 * k, y, top + 0.06],
      [x - 0.12 * k, y, sole + 0.16 * k],
    ],
    [0.1 * k, 0.1 * k],
    graphite,
    { n: 8 },
  );
  block(b, x - 0.22 * k, y, sole, 1.25 * k, 0.72 * k, 0.18 * k, graphite, { n: 12, round: 5 });
  for (const w of [-0.2, 0.2]) {
    tube(
      b,
      [
        [x + 0.1 * k, y + w * k, sole + 0.02 * k],
        [x + 0.62 * k, y + w * 1.15 * k, sole + 0.02 * k],
        [x + 0.9 * k, y + w * 1.25 * k, sole + 0.05 * k],
        [x + 1.06 * k, y + w * 1.25 * k, sole + 0.12 * k],
      ],
      [0.16 * k, 0.15 * k, 0.1 * k, 0],
      (j) => (j > 1 ? bone : graphite),
      { n: 8, flat: 0.6 },
    );
  }
  block(b, x - 0.22 * k, y + s * 0.37 * k, sole, 0.8 * k, 0.06, 0.1 * k, amber, { n: 6 });
}

/** Someone in a chair, looking ahead: a helmet, shoulders, arms and the seat behind. */
export function crew(b: HullBuilder, [x, y, z]: Vec3, suit: number, visor = amber) {
  b.box(x - 0.2, y, z + 0.28, 0.1, 0.34, 0.66, coal);
  b.box(x, y, z + 0.02, 0.46, 0.36, 0.1, coal);
  tube(b, [[x - 0.05, y, z + 0.04], [x - 0.06, y, z + 0.24], [x - 0.06, y, z + 0.4], [x - 0.05, y, z + 0.47]], [0.11, 0.14, 0.15, 0.05], suit, { n: 10, up: [1, 0, 0], flat: 1.15 }); // prettier-ignore
  for (const s of [-1, 1])
    tube(b, [[x - 0.06, y + s * 0.15, z + 0.38], [x + 0.04, y + s * 0.18, z + 0.2], [x + 0.26, y + s * 0.11, z + 0.22]], [0.05, 0.046, 0.036], suit, { n: 6 }); // prettier-ignore
  ball(b, [x - 0.03, y, z + 0.57], 0.115, bone, 0, 12);
  b.box(x + 0.055, y, z + 0.57, 0.07, 0.15, 0.075, visor, 0.55);
}

/** The opening of a bay, cut out of the skin. Every cut comes before any later part of the hull. */
export function openBay(b: HullBuilder, { at, out, length, width, depth }: WeaponBay) {
  const across: Vec3 = [1, 0, 0];
  b.cutRoom(at, across, cross(out, across), out, length, width, depth);
}

// Stencil figures, three wide and five high. Each row is read from the bow
// side of the craft, so they come out right on both flanks.
const figures: Record<string, string> = {
  '0': '111101101101111',
  '1': '010110010010111',
  '2': '111001111100111',
  '3': '111001011001111',
  '4': '101101111001001',
  '5': '111100111001111',
  '6': '111100111101111',
  '7': '111001001010010',
  '8': '111101111101111',
  '9': '111101111001111',
  D: '110101101101110',
  S: '011100010001110',
};
/**
 * Lay a number on any surface: `at` turns a place in the text, along it and
 * up it in heights of a letter, into a point of the model.
 */
export function stencil(b: HullBuilder, text: string, at: (along: number, up: number) => Vec3, paint: number) {
  const cell = 0.2;
  [...text].forEach((letter, n) => {
    const bits = figures[letter];
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 3; col++) {
        if (bits[row * 3 + col] !== '1') continue;
        const u = n * 0.78 + col * cell,
          v = 1 - (row + 1) * cell;
        b.quad(at(u, v), at(u + cell, v), at(u + cell, v + cell), at(u, v + cell), paint);
      }
  });
}
