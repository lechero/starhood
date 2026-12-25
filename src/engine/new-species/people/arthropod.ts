import type { Body, Idle } from '../../life/body';
import {
  softMax,
  add,
  Clay,
  flip,
  length,
  melt,
  sub,
  times,
  unit,
  type Look,
  type Lump,
  type Solid,
  type V3,
} from '../../life/clay';
import { step } from '../../life/paint';

// What bodies in armor and built bodies share: plates that lap over each other
// with a true gap below the lip, beams, bearings and hoses, legs whose feet
// stay where they stand while the body above them sways, and wear on edges.

export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A place for a trim. */
export const vec = (v: V3) => `vec3(${v.map((n) => n.toFixed(4)).join()})`;

/** Points on a smooth line through all of these, for a hose or a tail. */
export function curve(points: readonly V3[], each = 6): V3[] {
  const out: V3[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [p, a, b, q] = [
      points[Math.max(0, i - 1)],
      points[i],
      points[i + 1],
      points[Math.min(points.length - 1, i + 2)],
    ];
    for (let s = 0; s < each; s++) {
      const t = s / each;
      out.push(
        [0, 1, 2].map(
          (n) =>
            0.5 *
            (2 * a[n] +
              (b[n] - p[n]) * t +
              (2 * p[n] - 5 * a[n] + 4 * b[n] - q[n]) * t * t +
              (3 * a[n] - p[n] - 3 * b[n] + q[n]) * t * t * t),
        ) as unknown as V3,
      );
    }
  }
  return [...out, points[points.length - 1]];
}

/**
 * An even cord through points: a ridge, a hose or a mandible. As a limb it
 * would swell at every point where two pieces melt. `flat` presses it into a
 * blade: which way, and how many times thinner.
 */
export function cord(points: readonly V3[], radii: readonly number[], flat?: readonly [way: V3, by: number]): Solid {
  const c = new Clay({ k: 0 }),
    [way, by] = flat ?? [[0, 1, 0] as V3, 1],
    n = unit(way),
    o = points[Math.floor(points.length / 2)];
  const press = (p: V3) => add(p, times(n, dot(sub(p, o), n) * (by - 1)));
  // Radii are spread evenly over the points.
  const size = points.map((_, i) => {
    const at = (i / Math.max(1, points.length - 1)) * (radii.length - 1),
      j = Math.min(radii.length - 2, Math.floor(at));
    return radii[j] + (radii[j + 1] - radii[j]) * (at - j);
  });
  c.limb(points.map(press), size);
  // Far away, the distance to a ball about all of it will do.
  const middle = times(
    points.reduce((sum, p) => add(sum, p)),
    1 / points.length,
  );
  const reach = Math.max(...points.map((p, i) => length(sub(p, middle)) + size[i]));
  return (x, y, z) => {
    const far = Math.hypot(x - middle[0], y - middle[1], z - middle[2]) - reach;
    if (far > 0.04) return far;
    return by === 1 ? c.at(x, y, z) : c.at(...press([x, y, z])) / by;
  };
}

/** How wide a plate is at a share of its length: half its width, its height above the line and below it. */
export type Rib = readonly [at: number, wide: number, above: number, below?: number];
export type HuskOptions = {
  /** Meters that the plate is hollow at its first and its last end, so that the next part goes inside. */
  cup?: readonly [number, number];
  /** How thick it is there. */
  wall?: number;
  /** Leaves out what lies lower than this over the line, in meters. */
  over?: number;
  /** How far the middle rises off the straight line. */
  bend?: number;
  /** How round the lips are. */
  edge?: number;
  /** Makes it a beam with four sides and corners this round. */
  square?: number;
  /** 0 is an egg. Up to 1, a keel grows above, below and on both sides. */
  keel?: number;
};

/** One hollow plate or segment about the line from `a` to `b`. `up` says which way its back is. */
export function husk(a: V3, b: V3, up: V3, ribs: readonly Rib[], o: HuskOptions = {}): Solid {
  const { cup = [0, 0], wall = 0.011, over, bend = 0, edge = 0.008, square, keel = 0 } = o;
  const long = length(sub(b, a)),
    [wx, wy, wz] = unit(sub(b, a)),
    [sx, sy, sz] = unit(cross(up, [wx, wy, wz])),
    [tx, ty, tz] = cross([wx, wy, wz], [sx, sy, sz]);
  // The outline is looked up in a table, with an easy curve from rib to rib.
  const N = 40,
    table = new Float64Array((N + 2) * 3);
  let steep = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    let r = 0;
    while (r + 2 < ribs.length && ribs[r + 1][0] < t) r++;
    const p = ribs[r],
      q = ribs[Math.min(r + 1, ribs.length - 1)],
      e = step(p[0], q[0] + 1e-9, t);
    const width = [1, 2, 3].map((n) => (p[n] ?? p[2]!) + ((q[n] ?? q[2]!) - (p[n] ?? p[2]!)) * e);
    for (let n = 0; n < 3; n++) {
      table[i * 3 + n] = Math.max(1e-3, width[n]);
      if (i) steep = Math.max(steep, (Math.abs(table[i * 3 + n] - table[i * 3 - 3 + n]) * N) / long);
    }
  }
  for (let n = 0; n < 3; n++) table[(N + 1) * 3 + n] = table[N * 3 + n];
  const slope = 1 / Math.sqrt(1 + Math.min(1.5, steep) ** 2),
    girth = Math.max(...table) * (square === undefined ? 1 : 1.42) + Math.abs(bend);
  return (x, y, z) => {
    const px = x - a[0],
      py = y - a[1],
      pz = z - a[2];
    const s = px * wx + py * wy + pz * wz,
      u = px * sx + py * sy + pz * sz,
      t = Math.min(1, Math.max(0, s / long)),
      v = px * tx + py * ty + pz * tz - bend * 4 * t * (1 - t);
    // Far away, the distance to a rod about all of it will do.
    const beside = Math.sqrt(u * u + v * v) - girth;
    if (beside > 0.04) return beside;
    const at = t * N,
      i = Math.floor(at),
      f = at - i,
      side = v > 0 ? 1 : 2;
    const w = table[i * 3] * (1 - f) + table[i * 3 + 3] * f,
      h = table[i * 3 + side] * (1 - f) + table[i * 3 + 3 + side] * f;
    let d: number;
    if (square !== undefined) {
      const r = Math.min(square, w, h),
        p = Math.abs(u) - w + r,
        q = Math.abs(v) - h + r;
      d = Math.sqrt(Math.max(p, 0) ** 2 + Math.max(q, 0) ** 2) + Math.min(Math.max(p, q), 0) - r;
    } else {
      // An egg, mixed with a diamond for the keels.
      const p = Math.abs(u) / w,
        q = Math.abs(v) / h,
        r = Math.sqrt(p * p + q * q);
      if (r < 1e-4) d = -Math.min(w, h);
      else {
        const k = (1 - keel) * r + keel * (p + q),
          gx = (((1 - keel) * p) / r + keel) / w,
          gy = (((1 - keel) * q) / r + keel) / h;
        d = Math.max((k - 1) / Math.sqrt(gx * gx + gy * gy), -Math.min(w, h));
      }
    }
    d *= slope;
    const inner = d + wall;
    d = softMax(d, Math.max(-s, s - long), edge);
    if (cup[0]) d = softMax(d, -Math.max(inner, s - cup[0]), edge * 0.7);
    if (cup[1]) d = softMax(d, -Math.max(inner, long - cup[1] - s), edge * 0.7);
    if (over !== undefined) d = softMax(d, over - v, edge);
    return d;
  };
}

const other = (joint: string) => joint.replace(/\.[lr]$/, (s) => (s === '.l' ? '.r' : '.l'));
/** Adds a solid that is made from places, on the other side as well where `both` says so. */
export function put(c: Clay, make: (at: (v: V3) => V3) => Solid, look: Look & { joint: string; cut?: boolean }) {
  const { both, ...o } = look;
  c.solid(
    make((v) => v),
    o,
  );
  if (both) c.solid(make(flip), { ...o, joint: other(o.joint), ...(o.flow ? { flow: flip(o.flow) } : {}) });
}
/** A husk as a lump. Its grain runs from `a` to `b`. */
export const plate = (
  c: Clay,
  a: V3,
  b: V3,
  up: V3,
  ribs: readonly Rib[],
  { joint, both, k = 0.002, paint, flow, ...o }: HuskOptions & Look & { joint: string },
) =>
  put(c, (at) => husk(at(a), at(b), at(up), ribs, o), {
    joint,
    both,
    k,
    flow: flow ?? sub(b, a),
    ...(paint === undefined ? {} : { paint }),
  });

/** A round plate, a bolt or a bearing. With `hole` it is a washer. */
export function disc(at: V3, axis: V3, r: number, half: number, round = 0.002, hole = 0): Solid {
  const [ax, ay, az] = unit(axis),
    e = Math.min(round, half, (r - hole) / 2),
    middle = (r + hole) / 2,
    wide = (r - hole) / 2;
  return (x, y, z) => {
    const px = x - at[0],
      py = y - at[1],
      pz = z - at[2],
      h = px * ax + py * ay + pz * az;
    const far = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - h * h));
    const p = (hole ? Math.abs(far - middle) - wide : far - r) + e,
      q = Math.abs(h) - half + e;
    return Math.sqrt(Math.max(p, 0) ** 2 + Math.max(q, 0) ** 2) + Math.min(Math.max(p, q), 0) - e;
  };
}

/**
 * The same solid many times round an upright line, for petals, tiles or bolts.
 * Make it once, in front. Only the nearest one is looked at, so ten cost as
 * much as one. Each must be the same on its left and right.
 */
export function spokes(turns: readonly number[], one: Solid, [ox, , oz]: V3 = [0, 0, 0]): Solid {
  const ways = turns.map((t) => [Math.sin(t), Math.cos(t)] as const);
  return (x, y, z) => {
    const px = x - ox,
      pz = z - oz;
    let best = -Infinity,
      s = 0,
      c = 1;
    for (const [i, j] of ways) {
      const d = px * i + pz * j;
      if (d > best) [best, s, c] = [d, i, j];
    }
    return one(px * c - pz * s + ox, y, best + oz);
  };
}

/** Parts that are bolted together: one lump in a ball of size `reach`, which saves time for all that is far from it. */
export function joined(at: V3, reach: number, ...parts: readonly Solid[]): Solid {
  return (x, y, z) => {
    const far = Math.hypot(x - at[0], y - at[1], z - at[2]) - reach;
    if (far > 0.03) return far;
    let d = Infinity;
    for (const part of parts) d = Math.min(d, part(x, y, z));
    return d;
  };
}

/**
 * Reads how sharp an edge and how deep a corner is at a place on the skin,
 * both from 0 to 1. Edges wear and corners keep the dark.
 */
export function wear(clays: () => readonly Clay[], reach = 0.007) {
  const block = 0.045,
    kept = new Map<string, readonly Lump[]>();
  let of: Clay | undefined;
  return (p: V3, n: V3): { edge: number; deep: number } => {
    const all = clays();
    if (all[0] !== of) {
      kept.clear();
      of = all[0];
    }
    const cell = p.map((v) => Math.floor(v / block)),
      key = cell.join();
    let near = kept.get(key);
    if (!near) {
      const middle = cell.map((v) => (v + 0.5) * block) as unknown as V3;
      near = all.flatMap((c) => c.near(...middle, block * 0.87 + reach) ?? []);
      kept.set(key, near);
    }
    const out = melt(near, p[0] + n[0] * reach, p[1] + n[1] * reach, p[2] + n[2] * reach) / reach,
      into = -melt(near, p[0] - n[0] * reach, p[1] - n[1] * reach, p[2] - n[2] * reach) / reach;
    return { edge: step(0.2, 0.75, 1 - into), deep: step(0.15, 0.95, 1 - out) };
  };
}

/**
 * Cells for a layer that fills only a small part of the body. The rest of the
 * room is looked through in large steps, which saves much of the time.
 */
export const close = (cell: number, ...boxes: readonly (readonly [lo: V3, hi: V3])[]) => ({
  cell: 0.03,
  fine: boxes.map(([lo, hi]) => ({
    lo: add(lo, times([1, 1, 1], -5 * cell)),
    hi: add(hi, times([1, 1, 1], 5 * cell + 0.03)),
    cell,
  })),
});

export type Joints = Body['joints'];
type Sway = { turn?: V3; move?: V3; every: number; from?: number };

/**
 * Turns for the joints of a limb that keep its foot still, place and slant,
 * while the body it hangs from moves. They are as small as can be. With `wish`
 * they stay close to those turns instead, which lets a knee wander over a foot
 * that stands.
 */
export function hold(
  joints: Joints,
  limb: readonly string[],
  foot: V3,
  pivot: V3,
  { turn = [0, 0, 0], move = [0, 0, 0] }: { turn?: V3; move?: V3 },
  wish?: readonly V3[],
): V3[] {
  const arms = limb.map((name) => sub(foot, joints[name].at));
  // What the foot does: how it turns, and where it goes.
  const effect = (turns: readonly V3[]) => {
    let spin: V3 = [0, 0, 0],
      go: V3 = [0, 0, 0];
    turns.forEach((t, i) => {
      spin = add(spin, t);
      go = add(go, cross(t, arms[i]));
    });
    return [...spin, ...go];
  };
  const spread = (l: readonly number[]) => arms.map((r) => add([l[0], l[1], l[2]], cross(r, [l[3], l[4], l[5]])));
  const start = wish ?? limb.map((): V3 => [0, 0, 0]),
    now = effect(start);
  const need = [...turn, ...add(move, cross(turn, sub(foot, pivot)))].map((v, i) => -v - now[i]);
  // Six numbers from six conditions.
  const rows = Array.from({ length: 6 }, (_, c) => effect(spread([0, 1, 2, 3, 4, 5].map((i) => (i === c ? 1 : 0)))));
  const m = need.map((v, r) => [...rows.map((column) => column[r]), v]);
  for (let c = 0; c < 6; c++) {
    let best = c;
    for (let r = c + 1; r < 6; r++) if (Math.abs(m[r][c]) > Math.abs(m[best][c])) best = r;
    [m[c], m[best]] = [m[best], m[c]];
    for (let r = 0; r < 6; r++) {
      if (r === c) continue;
      const k = m[r][c] / (m[c][c] || 1e-9);
      for (let i = c; i < 7; i++) m[r][i] -= k * m[c][i];
    }
  }
  const more = spread(m.map((row, i) => row[6] / (row[i] || 1e-9)));
  return start.map((t, i) => add(t, more[i]));
}

/** The body sways on `joint` and every limb that stands gives way, so that no foot slides. */
export function sway(
  joints: Joints,
  joint: string,
  motion: Sway,
  limbs: readonly { chain: readonly string[]; foot: V3 }[],
): Idle[] {
  const { every, from } = motion;
  return [
    { joint, ...motion },
    ...limbs.flatMap(({ chain, foot }) =>
      hold(joints, chain, foot, joints[joint].at, motion).map((turn, i) => ({ joint: chain[i], turn, every, from })),
    ),
  ];
}
/** A knee that wanders while its foot stands. */
export function wander(
  joints: Joints,
  { chain, foot }: { chain: readonly string[]; foot: V3 },
  wish: readonly V3[],
  every: number,
  from = 0,
  sudden?: true,
): Idle[] {
  return hold(joints, chain, foot, foot, {}, wish).map((turn, i) => ({ joint: chain[i], turn, every, from, sudden }));
}
/** The middle joint of two lengths that reach from `a` to `b`. It bends toward `pole`. */
export function elbow(a: V3, b: V3, first: number, second: number, pole: V3): V3 {
  const way = sub(b, a),
    d = Math.min(length(way), (first + second) * 0.999),
    w = unit(way);
  const along = (first ** 2 - second ** 2 + d * d) / (2 * d),
    out = Math.sqrt(Math.max(0, first ** 2 - along ** 2));
  return add(add(a, times(w, along)), times(unit(sub(pole, times(w, dot(pole, w)))), out));
}
