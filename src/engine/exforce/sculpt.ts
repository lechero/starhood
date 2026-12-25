import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';

// A sculptor for living things. A body is a list of soft lumps that melt into
// each other, as clay does. The skin round them is found on a grid and handed
// over as a mesh with a normal, a paint and a kind of surface at every point.
//
// One unit is a metre. A figure stands on z = 0 at its true height, looks
// along +X and has its left hand at +Y.

// What the skin is made of. The shader draws the fine grain of each.
export const stuffs = ['skin', 'fur', 'scales', 'shell', 'cloth', 'metal', 'eye', 'horn'] as const;
export type Stuff = (typeof stuffs)[number];

export type Lump = {
  // A round limb from a to b, with its own radius at each end. With no b it is
  // a ball. With `size` it is an egg round a, with half-axes along x, y and z,
  // turned by `turn` (roll, pitch, yaw in radians) about its middle.
  a: Vec3;
  b?: Vec3;
  ra?: number;
  rb?: number;
  size?: Vec3;
  turn?: Vec3;
  // Metres over which it melts into what is there already. 0 leaves a crease.
  k?: number;
  color: number;
  stuff?: Stuff;
  glow?: number;
  // Carve it out of the body instead: eye sockets, mouths, folds.
  cut?: boolean;
  // Unevenness of the surface in metres, and how many bumps to a metre.
  rough?: number;
  grain?: number;
};

export type Sculpture = {
  lumps: Lump[];
  // Edge of a grid cell in metres. About 1/170 of the height is fine.
  cell?: number;
};

// The same lump on both sides of the body.
export const pair = (lump: Lump): Lump[] => {
  const flip = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
  return [
    lump,
    {
      ...lump,
      a: flip(lump.a),
      ...(lump.b && { b: flip(lump.b) }),
      ...(lump.turn && { turn: [-lump.turn[0], lump.turn[1], -lump.turn[2]] as Vec3 }),
    },
  ];
};

// A chain of limbs through several joints: [x, y, z, radius] each.
export const limb = (joints: [number, number, number, number][], rest: Omit<Lump, 'a' | 'b' | 'ra' | 'rb'>): Lump[] =>
  joints.slice(1).map(([x, y, z, r], i) => {
    const [px, py, pz, pr] = joints[i];
    return { ...rest, a: [px, py, pz], b: [x, y, z], ra: pr, rb: r };
  });

const fract = (v: number) => v - Math.floor(v);
const hash = (x: number, y: number, z: number) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
// Smooth noise in 0..1.
function noise(x: number, y: number, z: number) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - X),
    v = s(y - Y),
    w = s(z - Z);
  let n = 0;
  for (let i = 0; i < 8; i++) {
    const a = i & 1,
      b = (i >> 1) & 1,
      c = i >> 2;
    n += hash(X + a, Y + b, Z + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return n;
}

type Ready = Lump & { inverse?: number[]; reach: number; mid: Vec3; rgb: Vec3 };
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function ready(lump: Lump): Ready {
  const rgb = [16, 8, 0].map((shift) => linear(((lump.color >> shift) & 255) / 255)) as Vec3;
  const soft = (lump.k ?? 0.03) + (lump.rough ?? 0);
  if (lump.size) {
    const [r, p, y] = lump.turn ?? [0, 0, 0];
    const [cr, sr, cp, sp, cy, sy] = [Math.cos(r), Math.sin(r), Math.cos(p), Math.sin(p), Math.cos(y), Math.sin(y)];
    // The rows take a point into the egg's own frame: roll, then pitch, then yaw.
    const inverse = [
      cy * cp, sy * cp, -sp,
      cy * sp * sr - sy * cr, sy * sp * sr + cy * cr, cp * sr,
      cy * sp * cr + sy * sr, sy * sp * cr - cy * sr, cp * cr,
    ];
    return { ...lump, inverse, rgb, mid: lump.a, reach: Math.max(...lump.size) + soft };
  }
  const b = lump.b ?? lump.a;
  const half = Math.hypot(b[0] - lump.a[0], b[1] - lump.a[1], b[2] - lump.a[2]) / 2;
  return {
    ...lump,
    b,
    rgb,
    mid: [(lump.a[0] + b[0]) / 2, (lump.a[1] + b[1]) / 2, (lump.a[2] + b[2]) / 2],
    reach: half + Math.max(lump.ra ?? 0.05, lump.rb ?? lump.ra ?? 0.05) + soft,
  };
}

function distance(l: Ready, x: number, y: number, z: number) {
  const px = x - l.a[0],
    py = y - l.a[1],
    pz = z - l.a[2];
  let d: number;
  if (l.size) {
    const m = l.inverse!,
      [a, b, c] = l.size;
    const u = (m[0] * px + m[1] * py + m[2] * pz) / a,
      v = (m[3] * px + m[4] * py + m[5] * pz) / b,
      w = (m[6] * px + m[7] * py + m[8] * pz) / c;
    const near = Math.hypot(u, v, w),
      steep = Math.hypot(u / a, v / b, w / c);
    d = steep < 1e-9 ? -Math.min(a, b, c) : (near * (near - 1)) / steep;
  } else {
    const b = l.b!,
      dx = b[0] - l.a[0],
      dy = b[1] - l.a[1],
      dz = b[2] - l.a[2],
      long = dx * dx + dy * dy + dz * dz;
    const t = long < 1e-12 ? 0 : Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / long));
    const ra = l.ra ?? 0.05;
    d = Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + ((l.rb ?? ra) - ra) * t);
  }
  return d;
}
const unevenness = (l: Ready, x: number, y: number, z: number) => {
  const g = l.grain ?? 40;
  return l.rough! * (1 - 2 * noise(x * g, y * g, z * g));
};

// The distance to the skin, and on request what it is made of there.
type Mix = { rgb: Vec3; stuff: number; glow: number };
function field(lumps: Ready[], x: number, y: number, z: number, mix?: Mix) {
  let d = 1e3;
  for (const l of lumps) {
    const k = l.k ?? 0.03;
    let e = distance(l, x, y, z);
    // Too far off to touch the clay that is there, however uneven it is.
    const spare = l.rough ?? 0;
    if (l.cut ? e - spare >= k - d : e - spare >= d + k) continue;
    if (l.rough) e += unevenness(l, x, y, z);
    // How much of the new lump shows here, from 0 to 1.
    let h: number;
    if (l.cut) {
      h = k ? Math.min(1, Math.max(0, 0.5 - (0.5 * (d + e)) / k)) : -e > d ? 1 : 0;
      d = d + (-e - d) * h + k * h * (1 - h);
    } else {
      h = k ? Math.min(1, Math.max(0, 0.5 + (0.5 * (d - e)) / k)) : e < d ? 1 : 0;
      d = d + (e - d) * h - k * h * (1 - h);
    }
    if (mix && h > 0) {
      for (let i = 0; i < 3; i++) mix.rgb[i] += (l.rgb[i] - mix.rgb[i]) * h;
      mix.glow += ((l.glow ?? 0) - mix.glow) * h;
      if (h > 0.5) mix.stuff = stuffs.indexOf(l.stuff ?? 'skin');
    }
  }
  return d;
}

function within(lumps: Ready[], x: number, y: number, z: number, more: number) {
  return lumps.filter((l) => {
    const dx = x - l.mid[0],
      dy = y - l.mid[1],
      dz = z - l.mid[2],
      reach = l.reach + more;
    return dx * dx + dy * dy + dz * dz < reach * reach;
  });
}

// Surface nets: one point in every cell the skin passes through, joined to its
// neighbours. Blocks that lie clear of the skin are never looked into.
export function sculpt({ lumps, cell }: Sculpture): BufferGeometry {
  const body = lumps.map(ready),
    solid = body.filter((l) => !l.cut);
  const low = [0, 1, 2].map((i) => Math.min(...solid.map((l) => l.mid[i] - l.reach))),
    high = [0, 1, 2].map((i) => Math.max(...solid.map((l) => l.mid[i] + l.reach)));
  const h = cell ?? (high[2] - low[2]) / 170,
    B = 4;
  const n = [0, 1, 2].map((i) => (Math.ceil((high[i] - low[i]) / h / B) + 1) * B + 1);
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const value = new Float32Array(n[0] * n[1] * n[2]).fill(1e3),
    point = new Int32Array(n[0] * n[1] * n[2]).fill(-1);
  // The lumps that can be felt in a block, kept for the points found in it.
  const blocks: [number, number, number, Ready[]][] = [];
  const wide = h * B * 0.5 * Math.sqrt(3);
  for (let bk = 0; bk + 1 < n[2]; bk += B)
    for (let bj = 0; bj + 1 < n[1]; bj += B)
      for (let bi = 0; bi + 1 < n[0]; bi += B) {
        const x = low[0] + (bi + B / 2) * h,
          y = low[1] + (bj + B / 2) * h,
          z = low[2] + (bk + B / 2) * h;
        const near = within(body, x, y, z, wide + 4 * h);
        if (!near.some((l) => !l.cut)) continue;
        const middle = field(near, x, y, z);
        if (Math.abs(middle) > wide * 2.2) {
          // Deep inside or well clear. The corners still need the right sign.
          if (middle > 0) continue;
          for (let k = bk; k <= bk + B; k++)
            for (let j = bj; j <= bj + B; j++)
              for (let i = bi; i <= bi + B; i++) if (value[at(i, j, k)] > 1e2) value[at(i, j, k)] = -1;
          continue;
        }
        blocks.push([bi, bj, bk, near]);
        for (let k = bk; k <= bk + B; k++)
          for (let j = bj; j <= bj + B; j++)
            for (let i = bi; i <= bi + B; i++)
              value[at(i, j, k)] = field(near, low[0] + i * h, low[1] + j * h, low[2] + k * h);
      }
  const positions: number[] = [],
    normals: number[] = [],
    colors: number[] = [],
    stuff: number[] = [],
    glow: number[] = [];
  const edges = [
    [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const v = new Float32Array(8);
  for (const [bi, bj, bk, around] of blocks)
    for (let k = bk; k < bk + B; k++)
      for (let j = bj; j < bj + B; j++)
        for (let i = bi; i < bi + B; i++) {
          let under = 0;
          for (let c = 0; c < 8; c++) {
            v[c] = value[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
            if (v[c] < 0) under++;
          }
          if (under === 0 || under === 8) continue;
          let count = 0,
            x = 0,
            y = 0,
            z = 0;
          for (const [a, b] of edges) {
            if (v[a] < 0 === v[b] < 0) continue;
            const t = v[a] / (v[a] - v[b]),
              mix = (bit: number) => ((a >> bit) & 1) * (1 - t) + ((b >> bit) & 1) * t;
            x += mix(0);
            y += mix(1);
            z += mix(2);
            count++;
          }
          if (!count) continue;
          const p: Vec3 = [low[0] + (i + x / count) * h, low[1] + (j + y / count) * h, low[2] + (k + z / count) * h];
          const near = within(around, p[0], p[1], p[2], 4 * h);
          const mix: Mix = { rgb: [0, 0, 0], stuff: 0, glow: 0 };
          field(near, ...p, mix);
          const e = h * 0.7;
          const g = [0, 1, 2].map((a) => {
            const [s, t] = [e, -e].map((o) => field(near, p[0] + (a === 0 ? o : 0), p[1] + (a === 1 ? o : 0), p[2] + (a === 2 ? o : 0)));
            return s - t;
          });
          const long = Math.hypot(...g) || 1;
          point[at(i, j, k)] = glow.length;
          positions.push(...p);
          normals.push(g[0] / long, g[1] / long, g[2] / long);
          colors.push(...mix.rgb);
          stuff.push(mix.stuff);
          glow.push(mix.glow);
        }
  const indices: number[] = [];
  // Every grid edge the skin crosses gets the four cells round it as a face.
  const step = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const [bi, bj, bk] of blocks)
    for (let k = bk; k < bk + B; k++)
      for (let j = bj; j < bj + B; j++)
        for (let i = bi; i < bi + B; i++)
          for (let axis = 0; axis < 3; axis++) {
            const [dx, dy, dz] = step[axis],
              a = value[at(i, j, k)],
              b = value[at(i + dx, j + dy, k + dz)];
            if (a < 0 === b < 0) continue;
            const [u, w] = [step[(axis + 1) % 3], step[(axis + 2) % 3]];
            const cellAt = (p: number, q: number) => {
              const [x, y, z] = [i - u[0] * p - w[0] * q, j - u[1] * p - w[1] * q, k - u[2] * p - w[2] * q];
              return x < 0 || y < 0 || z < 0 ? -1 : point[at(x, y, z)];
            };
            const [p, q, r, s] = [cellAt(0, 0), cellAt(1, 0), cellAt(1, 1), cellAt(0, 1)];
            if (p < 0 || q < 0 || r < 0 || s < 0) continue;
            if (a < 0) indices.push(p, q, r, p, r, s);
            else indices.push(p, r, q, p, s, r);
          }
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new Float32BufferAttribute(positions, 3));
  mesh.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  mesh.setAttribute('color', new Float32BufferAttribute(colors, 3));
  mesh.setAttribute('stuff', new Float32BufferAttribute(stuff, 1));
  mesh.setAttribute('glow', new Float32BufferAttribute(glow, 1));
  mesh.setIndex(indices);
  return mesh;
}
