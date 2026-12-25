import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hollows } from './hollows';

// What stands on a hull: hatches, vents, masts, tanks and deckhouses, each in
// its true size. They stand in groups and leave clean armor between, on both
// sides of the keel alike. Nothing stands on a lamp, a letter, a gun or an edge.

const kinds = {
  hatch: () => [
    box(1, 0.7, 0.05, 0.7),
    box(0.86, 0.56, 0.1),
    box(0.1, 0.16, 0.15, 0.6, -0.4, 0.2),
    box(0.1, 0.16, 0.15, 0.6, -0.4, -0.2),
  ],
  vent: () => [
    box(1, 0.62, 0.1, 0.7),
    ...[0, 1, 2, 3, 4, 5].map((i) => box(0.07, 0.5, 0.2, 0.95, -0.4 + 0.16 * i)),
    box(0.94, 0.05, 0.2, 0.8, 0, 0.28),
    box(0.94, 0.05, 0.2, 0.8, 0, -0.28),
  ],
  house: () => [
    box(1, 0.62, 0.22),
    box(0.62, 0.44, 0.38, 0.85, -0.1),
    box(0.2, 0.3, 0.5, 0.7, -0.24),
    box(0.3, 0.12, 0.3, 0.6, 0.3, 0.2),
    box(0.3, 0.12, 0.3, 0.6, 0.3, -0.2),
    tube(0.018, 0.34, 0.6, -0.24, 0.06, 0.62),
  ],
  // A bridge or a command post, in steps, with its mast.
  citadel: () => [
    box(1, 0.6, 0.2, 0.9),
    box(0.74, 0.46, 0.42, 1, -0.06),
    box(0.4, 0.34, 0.64, 0.92, -0.14),
    box(0.16, 0.5, 0.56, 0.8, -0.1),
    box(0.3, 0.16, 0.34, 0.75, 0.3),
    ...[0.12, -0.12].map((y) => tube(0.014, 0.4, 0.7, -0.22, y, 0.82)),
    ...[-0.3, -0.1, 0.1, 0.3].flatMap((x) => [-0.31, 0.31].map((y) => box(0.06, 0.04, 0.16, 0.6, x, y))),
  ],
  pipes: () => [
    ...[-0.14, 0, 0.14].map((y, i) => along(0.045 - 0.008 * i, 1, 0.9 - 0.15 * i, y, 0.09)),
    ...[-0.42, -0.14, 0.14, 0.42].map((x) => box(0.05, 0.42, 0.12, 0.6, x)),
  ],
  tank: () => [
    ...[-0.16, 0.16].flatMap((y) => [
      along(0.13, 0.72, 1, y, 0.15),
      ball(0.13, 0.36, y, 0.15),
      ball(0.13, -0.36, y, 0.15),
    ]),
    box(0.08, 0.66, 0.2, 0.6, -0.22),
    box(0.08, 0.66, 0.2, 0.6, 0.22),
  ],
  fins: () => [box(1, 0.6, 0.06, 0.6), ...[0, 1, 2, 3, 4, 5, 6].map((i) => box(0.03, 0.56, 0.42, 1, -0.45 + 0.15 * i))],
  dome: () => [disc(0.42, 0.1, 0.7), disc(0.36, 0.17, 0.85), ball(0.31, 0, 0, 0.17)],
  mast: () => [
    box(0.5, 0.5, 0.12, 0.7),
    box(0.24, 0.24, 0.4, 0.85),
    tube(0.03, 1.5, 0.9, 0, 0, 0.75),
    box(0.03, 0.6, 0.03, 0.8, 0, 0, 1),
    box(0.03, 0.4, 0.03, 0.8, 0, 0, 1.24),
    ball(0.06, 0, 0, 1.5),
  ],
  slab: () => [box(1, 1, 0.07, 0.85), box(0.78, 0.78, 0.15), box(0.3, 0.3, 0.2, 0.8, 0.18, 0.18)],
  stack: () => [
    box(1, 0.5, 0.16, 0.9),
    box(0.44, 0.44, 0.44, 1, -0.24),
    box(0.3, 0.4, 0.3, 0.85, 0.2),
    box(0.1, 0.46, 0.24, 0.7, 0.42),
  ],
  blister: () => [ball(0.5, 0, 0, 0, 0.5, 0.36), disc(0.12, 0.2, 0.7)],
  keelson: () => [ball(0.5, 0, 0, 0, 0.12, 0.3), box(0.5, 0.05, 0.2, 0.8, -0.1)],
  patch: () => [
    box(1, 0.7, 0.045),
    ...[-0.44, 0, 0.44].flatMap((x) => [-0.29, 0.29].map((y) => box(0.05, 0.05, 0.08, 0.6, x, y))),
  ],
} satisfies Record<string, () => BufferGeometry[]>;
type Kind = keyof typeof kinds;

/** How tall each stands, as a share of its length. */
const tall: Partial<Record<Kind, number>> = { mast: 1.6, house: 0.8, citadel: 1, stack: 0.45, fins: 0.45, dome: 0.5 };
/** Those that stay small, however large the ship. */
const small = new Set<Kind>(['hatch', 'pipes', 'mast', 'tank', 'patch']);

export type Clutter = {
  /** Which things, and how often each: [kind, share]. */
  kinds: readonly (readonly [Kind, number])[];
  /** How much of it: 1 is a warship. */
  much: number;
  /** More of the large things. They stand across the borders of the paint. */
  bold?: boolean;
};
export const clutters = {
  navy: {
    kinds: [
      ['hatch', 3],
      ['vent', 3],
      ['house', 2],
      ['pipes', 3],
      ['tank', 1],
      ['fins', 1],
      ['dome', 0.7],
      ['mast', 1],
    ],
    much: 1,
  },
  // A ship of several kilometers carries whole buildings.
  giant: {
    kinds: [
      ['citadel', 2],
      ['house', 4],
      ['stack', 3],
      ['vent', 3],
      ['fins', 2],
      ['pipes', 3],
      ['dome', 1],
      ['tank', 1],
      ['mast', 1.4],
      ['hatch', 1],
    ],
    much: 1.7,
    bold: true,
  },
  republic: {
    kinds: [
      ['blister', 3],
      ['keelson', 1.4],
      ['hatch', 1],
      ['dome', 0.8],
    ],
    much: 0.3,
  },
  machine: {
    kinds: [
      ['slab', 4],
      ['stack', 3],
      ['vent', 1],
    ],
    much: 1.6,
    bold: true,
  },
  patched: {
    kinds: [
      ['patch', 4],
      ['pipes', 3],
      ['house', 2],
      ['tank', 2],
      ['vent', 2],
      ['mast', 1.5],
    ],
    much: 1.3,
  },
} satisfies Record<string, Clutter>;

const painted = (g: BufferGeometry, shade: number) => {
  const n = g.getAttribute('position').count;
  g.deleteAttribute('uv');
  g.setAttribute('color', new BufferAttribute(new Float32Array(3 * n).fill(shade), 3));
  g.setAttribute('glow', new BufferAttribute(new Float32Array(n), 1));
  return g;
};
/** A box that stands on the hull, `up` high. A small foot goes into the plating. */
const box = (long: number, wide: number, up: number, shade = 1, x = 0, y = 0, z = 0) =>
  painted(new BoxGeometry(long, wide, up + (z ? 0 : 0.1)).translate(x, y, z || up / 2 - 0.05), shade);
const tube = (r: number, up: number, shade: number, x: number, y: number, z: number) =>
  painted(new CylinderGeometry(r * 0.6, r, up, 7).rotateX(Math.PI / 2).translate(x, y, z), shade);
const along = (r: number, long: number, shade: number, y: number, z: number) =>
  painted(new CylinderGeometry(r, r, long, 10).rotateZ(Math.PI / 2).translate(0, y, z), shade);
const disc = (r: number, up: number, shade: number) =>
  painted(new CylinderGeometry(r * 0.94, r, up + 0.1, 18).rotateX(Math.PI / 2).translate(0, 0, up / 2 - 0.05), shade);
const ball = (r: number, x: number, y: number, z: number, wide = 1, high = 1) =>
  painted(new SphereGeometry(r, 14, 10).scale(1, wide, high).translate(x, y, z), 1);

/** Finds the plating under a point: which triangle, if one lies there face up. */
function plating(p: ArrayLike<number>, n: ArrayLike<number>, index: ArrayLike<number>) {
  const step = 7,
    cells = new Map<number, number[]>(),
    key = (x: number, y: number, z: number) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [3 * index[t], 3 * index[t + 1], 3 * index[t + 2]];
    const span = [0, 1, 2].map((k) => [
      Math.floor(Math.min(p[a + k], p[b + k], p[c + k]) / step),
      Math.floor(Math.max(p[a + k], p[b + k], p[c + k]) / step),
    ]);
    for (let x = span[0][0]; x <= span[0][1]; x++)
      for (let y = span[1][0]; y <= span[1][1]; y++)
        for (let z = span[2][0]; z <= span[2][1]; z++) {
          const at = key(x, y, z),
            list = cells.get(at);
          if (list) list.push(t);
          else cells.set(at, [t]);
        }
  }
  const u = new Vector3(),
    v = new Vector3(),
    w = new Vector3(),
    face = new Vector3();
  /** The triangle within `off` of a place, turned at most a little from `up`. */
  return (at: Vector3, up: Vector3, off: number) => {
    const list = cells.get(key(Math.floor(at.x / step), Math.floor(at.y / step), Math.floor(at.z / step)));
    if (!list) return -1;
    for (const t of list) {
      const [a, b, c] = [3 * index[t], 3 * index[t + 1], 3 * index[t + 2]];
      if (n[a] * up.x + n[a + 1] * up.y + n[a + 2] * up.z < 0.93) continue;
      u.set(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
      v.set(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]);
      w.set(at.x - p[a], at.y - p[a + 1], at.z - p[a + 2]);
      face.crossVectors(u, v);
      const all = face.lengthSq();
      if (all < 1e-9 || Math.abs(w.dot(face)) > off * Math.sqrt(all)) continue;
      const s = u.clone().cross(w).dot(face) / all,
        r = w.clone().cross(v).dot(face) / all;
      if (s >= -0.001 && r >= -0.001 && s + r <= 1.001) return t;
    }
    return -1;
  };
}

/** Fits out a hull. `most` caps the number of things, for small screens, and
 * `kept` says whether a place must stay empty: from its foot, up to its top,
 * and so far round it. A guest on her way to a bay needs the room. */
export function clutter(
  hull: BufferGeometry,
  { open }: Pick<Hollows, 'open'>,
  metres: number,
  { kinds: choice, much, bold }: Clutter,
  material: Material,
  most = 2400,
  kept?: (foot: Vector3, top: Vector3, round: number) => boolean,
) {
  const p = hull.getAttribute('position').array,
    n = hull.getAttribute('normal').array,
    paint = hull.getAttribute('color').array,
    glow = hull.getAttribute('glow').array,
    index = hull.index?.array ?? Uint32Array.from({ length: p.length / 3 }, (_, i) => i);
  let state = Math.round(metres) + index.length;
  const dice = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const under = plating(p, n, index);
  // Places by area: a running sum over the bare armor of one side.
  const sums = new Float64Array(index.length / 3);
  let area = 0;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = [index[t], index[t + 1], index[t + 2]];
    a.fromArray(p, 3 * i);
    b.fromArray(p, 3 * j).sub(a);
    c.fromArray(p, 3 * k).sub(a);
    const bare = Math.abs(glow[i]) < 0.02 && a.y > -0.5;
    if (bare) area += b.cross(c).length() / 2;
    sums[t / 3] = area;
  }
  const group = new Group();
  if (!area) return group;
  // Clean armor and crowded armor, by a slow noise over the ship.
  const waves = Array.from({ length: 5 }, () => [dice(), dice(), dice(), dice()].map((r) => (r - 0.5) * 0.17));
  const crowd = (at: Vector3) =>
    waves.reduce((sum, [x, y, z, o]) => sum + Math.sin(at.x * x + Math.abs(at.y) * y + at.z * z + 60 * o), 0) / 5;

  const unit = 400 / metres,
    least = Math.max(0.9, metres / 420) * unit,
    large = (metres / (bold ? 20 : 26)) * unit,
    total = choice.reduce((sum, [, share]) => sum + share, 0);
  const made = new Map<Kind, { at: Matrix4; color: Color }[]>(),
    stood: { at: Vector3; r: number }[] = [];
  const at = new Vector3(),
    up = new Vector3(),
    ahead = new Vector3(),
    side = new Vector3(),
    corner = new Vector3(),
    flip = new Vector3(1, -1, 1);
  const want = Math.min(most, Math.round(area * 0.036 * much));
  // The largest choose their place first, and the small things fill in round them.
  const orders = Array.from({ length: want }, () => {
    let pick = dice() * total,
      kind = choice[0][0];
    for (const [name, share] of choice) {
      kind = name;
      if ((pick -= share) < 0) break;
    }
    const span = (small.has(kind) ? 0.3 : 1) * (large / least);
    return { kind, size: least * Math.max(1, span) ** (dice() ** (bold ? 1.15 : 1.7)) };
  }).sort((one, two) => two.size - one.size);
  let count = 0;
  for (let tries = 0, order = 0; order < want && count < want; tries++) {
    const { kind, size } = orders[order];
    // A thing that finds no room in a few places is left out.
    if (tries >= (size > 4 * least ? 40 : 16)) {
      order++;
      tries = -1;
      continue;
    }
    const where = dice() * area;
    let lo = 0,
      hi = sums.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sums[mid] < where) lo = mid + 1;
      else hi = mid;
    }
    const [i, j, k] = [index[3 * lo], index[3 * lo + 1], index[3 * lo + 2]];
    let s = dice(),
      r = dice();
    if (s + r > 1) [s, r] = [1 - s, 1 - r];
    for (const m of [0, 1, 2] as const)
      at.setComponent(m, p[3 * i + m] * (1 - s - r) + p[3 * j + m] * s + p[3 * k + m] * r);
    const busy = crowd(at);
    if (busy < -0.08 + 0.25 * dice()) continue;
    up.fromArray(n, 3 * i).normalize();
    // The long side runs with the keel, or now and then across it.
    ahead.set(1, 0, 0).addScaledVector(up, -up.x);
    if (ahead.lengthSq() < 0.05) ahead.set(0, 0, 1).addScaledVector(up, -up.z);
    ahead.normalize();
    side.crossVectors(up, ahead);
    if (dice() < 0.25) {
      corner.copy(ahead);
      ahead.copy(side);
      side.copy(corner).negate();
    }
    const colorOf = (t: number) => {
      const o = 3 * index[t];
      return paint[o] + paint[o + 1] + paint[o + 2];
    };
    const own = colorOf(3 * lo);
    const stands = (mirror: boolean) => {
      const put = (v: Vector3) => (mirror ? v.multiply(flip) : v);
      const face = put(up.clone()),
        foot = put(at.clone());
      if (!open(foot, face, 1.6) || !open(foot, face, 1.6 + (size * (tall[kind] ?? 0.3)) / 1.7)) return false;
      for (const [x, y] of [
        [0.5, 0.5],
        [0.5, -0.5],
        [-0.5, 0.5],
        [-0.5, -0.5],
        [0, 0],
      ]) {
        put(
          corner
            .copy(at)
            .addScaledVector(ahead, x * size)
            .addScaledVector(side, y * size * 0.8),
        );
        const t = under(corner, face, 0.07 * size + 0.02);
        if (t < 0 || Math.abs(glow[index[t]]) > 0.02 || Math.abs(colorOf(t) - own) > (bold ? 0.6 : 0.16)) return false;
      }
      if (stood.some((other) => other.at.distanceTo(foot) < 0.62 * (other.r + size))) return false;
      return !kept?.(foot, foot.clone().addScaledVector(face, size * (tall[kind] ?? 0.3)), 0.62 * size);
    };
    if (!stands(false)) continue;
    order++;
    tries = -1;
    const twin = at.y > size && stands(true),
      shade = 0.72 + 0.6 * dice();
    for (const mirror of twin ? [false, true] : [false]) {
      const foot = at.clone(),
        [x, y, z] = [ahead, side, up].map((v) => v.clone());
      if (mirror) for (const v of [foot, x, y, z]) v.multiply(flip);
      // A mirrored frame turns inside out, so its width runs the other way.
      if (mirror) y.negate();
      const place = new Matrix4()
        .makeBasis(x, y, z)
        .scale(new Vector3(size, size, size))
        .setPosition(foot);
      const color = new Color().fromArray(paint, 3 * i).multiplyScalar(shade);
      const list = made.get(kind);
      if (list) list.push({ at: place, color });
      else made.set(kind, [{ at: place, color }]);
      stood.push({ at: foot, r: size });
      count++;
    }
  }
  for (const [kind, list] of made) {
    const pieces = kinds[kind](),
      mesh = new InstancedMesh(mergeGeometries(pieces)!, material, list.length);
    for (const piece of pieces) piece.dispose();
    list.forEach((one, i) => {
      mesh.setMatrixAt(i, one.at);
      mesh.setColorAt(i, one.color);
    });
    mesh.name = kind;
    group.add(mesh);
  }
  return group;
}
