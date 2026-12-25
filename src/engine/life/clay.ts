// Living bodies are sculpted, not lofted. A body is a list of lumps, each a
// simple solid with a known distance to its surface, and every lump melts into
// the ones before it. `bake.ts` turns the result into a mesh.
//
// Everything is in meters. Y is up with the floor at 0, the body faces +Z, and
// +X is its own left side.

export type V3 = readonly [x: number, y: number, z: number];
/** Distance to a surface, negative inside. */
export type Solid = (x: number, y: number, z: number) => number;

export type Lump = {
  d: Solid;
  /** How far it melts into what is there, in meters. */
  k: number;
  cut: boolean;
  paint: number;
  joint: string;
  /** Which way fur, feathers and scales lie. */
  flow: V3;
  /** Length of the coat here, 0 for bare and 1 for full. */
  coat: number;
  /** A body inside this one, which can be narrowed to what is near. */
  inner?: { clay: Clay; grow: number; crease?: Solid };
};
export type Look = Partial<Pick<Lump, 'k' | 'paint' | 'joint' | 'flow' | 'coat'>> & {
  /** Draw it on the other side as well. The joint swaps `.l` for `.r`. */
  both?: boolean;
};

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: V3, n: number): V3 => [a[0] * n, a[1] * n, a[2] * n];
export const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const length = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => times(a, 1 / (length(a) || 1));
/** The larger of two distances, with the edge between them rounded by `k`. */
export const softMax = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b));
  return Math.max(a, b) + (h * h) / (4 * k);
};
/** The same place on the other side of the body. */
export const flip = (a: V3): V3 => [-a[0], a[1], a[2]];
const otherSide = (joint: string) =>
  joint.endsWith('.l') ? joint.slice(0, -1) + 'r' : joint.endsWith('.r') ? joint.slice(0, -1) + 'l' : joint;

/** A cone with round ends, exact everywhere. */
function roundCone(a: V3, b: V3, r1: number, r2: number): Solid {
  const [ax, ay, az] = a,
    bx = b[0] - ax,
    by = b[1] - ay,
    bz = b[2] - az;
  const l2 = bx * bx + by * by + bz * bz,
    rr = r1 - r2,
    a2 = l2 - rr * rr;
  // One end swallows the other.
  if (a2 <= 1e-12) {
    const [cx, cy, cz] = r1 > r2 ? a : b,
      r = Math.max(r1, r2);
    return (x, y, z) => Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - r;
  }
  const il2 = 1 / l2,
    sr = Math.sign(rr) * rr * rr;
  return (x, y, z) => {
    const px = x - ax,
      py = y - ay,
      pz = z - az;
    const v = px * bx + py * by + pz * bz,
      w = v - l2;
    const qx = px * l2 - bx * v,
      qy = py * l2 - by * v,
      qz = pz * l2 - bz * v;
    const x2 = qx * qx + qy * qy + qz * qz,
      y2 = v * v * l2,
      z2 = w * w * l2;
    const k = sr * x2;
    if (Math.sign(w) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(v) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + v * rr) * il2 - r1;
  };
}

/** Three axes from turns about x, then y, then z, in radians. */
function axes([rx, ry, rz]: V3) {
  const [sx, cx, sy, cy, sz, cz] = [rx, ry, rz].flatMap((a) => [Math.sin(a), Math.cos(a)]);
  return [
    [cy * cz, cy * sz, -sy],
    [sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy],
    [cx * sy * cz + sx * sz, cx * sy * sz - sx * cz, cx * cy],
  ];
}
function ellipsoid([ox, oy, oz]: V3, [a, b, c]: V3, turn?: V3): Solid {
  const [u, v, w] = axes(turn ?? [0, 0, 0]),
    small = Math.min(a, b, c);
  return (px, py, pz) => {
    const x = px - ox,
      y = py - oy,
      z = pz - oz;
    const p = (x * u[0] + y * u[1] + z * u[2]) / a,
      q = (x * v[0] + y * v[1] + z * v[2]) / b,
      r = (x * w[0] + y * w[1] + z * w[2]) / c;
    const k0 = Math.sqrt(p * p + q * q + r * r);
    if (k0 < 1e-6) return -small;
    const k1 = Math.sqrt((p / a) ** 2 + (q / b) ** 2 + (r / c) ** 2);
    return Math.max((k0 * (k0 - 1)) / k1, -small);
  };
}
function roundBox([ox, oy, oz]: V3, [a, b, c]: V3, round: number, turn?: V3): Solid {
  const [u, v, w] = axes(turn ?? [0, 0, 0]),
    r = Math.min(round, a, b, c);
  return (px, py, pz) => {
    const x = px - ox,
      y = py - oy,
      z = pz - oz;
    const p = Math.abs(x * u[0] + y * u[1] + z * u[2]) - a + r,
      q = Math.abs(x * v[0] + y * v[1] + z * v[2]) - b + r,
      s = Math.abs(x * w[0] + y * w[1] + z * w[2]) - c + r;
    const e = Math.max(p, 0),
      f = Math.max(q, 0),
      g = Math.max(s, 0);
    return Math.sqrt(e * e + f * f + g * g) + Math.min(Math.max(p, q, s), 0) - r;
  };
}
/** A ring about an axis, for collars, cuffs and seals. */
function torus([ox, oy, oz]: V3, axis: V3, radius: number, thick: number, squash = 1): Solid {
  const [ax, ay, az] = unit(axis);
  return (px, py, pz) => {
    const x = px - ox,
      y = py - oy,
      z = pz - oz;
    const h = x * ax + y * ay + z * az;
    const u = x - h * ax,
      v = y - h * ay,
      w = z - h * az;
    const q = Math.sqrt(u * u + v * v + w * w) - radius,
      f = h / squash;
    return (Math.sqrt(q * q + f * f) - thick) * Math.min(1, squash);
  };
}

export type Sample = { d: number; paint: number[]; joints: Map<string, number>; flow: V3; coat: number };

export class Clay {
  readonly lumps: Lump[] = [];
  private look: Required<Omit<Look, 'both'>>;
  constructor(look: Look = {}) {
    this.look = { k: 0.02, paint: 0xffffff, joint: 'root', flow: [0, -1, 0], coat: 1, ...look };
  }
  /** What the next lumps are made of, where they say nothing else. */
  with(look: Look) {
    Object.assign(this.look, look);
    return this;
  }
  private put(d: Solid, cut: boolean, o: Look, flow?: V3, inner?: Lump['inner']) {
    const { k, paint, joint, coat } = { ...this.look, ...o };
    this.lumps.push({ d, k, cut, paint, joint, coat, flow: unit(o.flow ?? flow ?? this.look.flow), inner });
  }

  /** A muscle or a bone through some points, with a radius at each. */
  limb(points: readonly V3[], radii: readonly number[], o: Look & { cut?: boolean; joints?: readonly string[] } = {}) {
    for (const side of o.both ? [false, true] : [false])
      for (let i = 0; i + 1 < points.length; i++) {
        const a = side ? flip(points[i]) : points[i],
          b = side ? flip(points[i + 1]) : points[i + 1];
        const joint = o.joints?.[i] ?? o.joint ?? this.look.joint;
        this.put(
          roundCone(a, b, radii[i], radii[i + 1]),
          !!o.cut,
          { ...o, joint: side ? otherSide(joint) : joint, flow: o.flow && side ? flip(o.flow) : o.flow },
          sub(b, a),
        );
      }
    return this;
  }
  /** A smooth egg. `turn` is about its own x, y and z, in radians. */
  ball(at: V3, radii: V3, o: Look & { cut?: boolean; turn?: V3 } = {}) {
    for (const side of o.both ? [false, true] : [false]) {
      const turn = o.turn && side ? ([o.turn[0], -o.turn[1], -o.turn[2]] as V3) : o.turn;
      const joint = o.joint ?? this.look.joint;
      this.put(ellipsoid(side ? flip(at) : at, radii, turn), !!o.cut, {
        ...o,
        joint: side ? otherSide(joint) : joint,
        flow: o.flow && side ? flip(o.flow) : o.flow,
      });
    }
    return this;
  }
  /** A box by its half sizes, with rounded edges. For plates, packs and buckles. */
  box(at: V3, half: V3, round: number, o: Look & { cut?: boolean; turn?: V3 } = {}) {
    for (const side of o.both ? [false, true] : [false]) {
      const turn = o.turn && side ? ([o.turn[0], -o.turn[1], -o.turn[2]] as V3) : o.turn;
      const joint = o.joint ?? this.look.joint;
      this.put(roundBox(side ? flip(at) : at, half, round, turn), !!o.cut, {
        ...o,
        joint: side ? otherSide(joint) : joint,
      });
    }
    return this;
  }
  ring(at: V3, axis: V3, radius: number, thick: number, o: Look & { cut?: boolean; squash?: number } = {}) {
    for (const side of o.both ? [false, true] : [false]) {
      const joint = o.joint ?? this.look.joint;
      this.put(torus(side ? flip(at) : at, side ? flip(axis) : axis, radius, thick, o.squash), !!o.cut, {
        ...o,
        joint: side ? otherSide(joint) : joint,
      });
    }
    return this;
  }
  /** Any other solid, as long as its distance is never larger than the true one. */
  solid(d: Solid, o: Look & { cut?: boolean } = {}) {
    this.put(d, !!o.cut, o);
    return this;
  }
  /** Cloth or a plate over another body: the same shape grown by `grow`. It
   * moves with that body unless it is given a joint of its own. `crease` adds
   * folds, up to a centimeter high. */
  over(clay: Clay, grow: number, o: Look & { crease?: Solid; cut?: boolean } = {}) {
    const { crease } = o;
    this.put(
      (x, y, z) => worn(clay.at(x, y, z), grow, crease, x, y, z),
      !!o.cut,
      { k: 0, joint: 'inner', ...o },
      undefined,
      {
        clay,
        grow,
        crease,
      },
    );
    return this;
  }
  /** Leaves only what is inside `clip`, with an edge rounded by `k`. */
  keep(clip: Solid, k = 0.006) {
    this.put((x, y, z) => -clip(x, y, z), true, { k });
    return this;
  }

  /** Distance to the finished surface. */
  at(x: number, y: number, z: number): number {
    return melt(this.lumps, x, y, z);
  }

  /** The lumps that matter within `r` of a point, and undefined where the surface cannot be. */
  near(x: number, y: number, z: number, r: number): Lump[] | undefined {
    // The distance of a squashed solid is a little off, so leave some room.
    const reach = 1.2 * r;
    let least = Infinity;
    const far = this.lumps.map((lump) => {
      const d = lump.d(x, y, z);
      if (!lump.cut && d < least) least = d;
      return d;
    });
    // How far the lumps near here can pull at each other.
    let soft = 0;
    this.lumps.forEach((lump, i) => {
      if (!lump.cut && far[i] < least + 2 * reach + lump.k) soft = Math.max(soft, lump.k);
    });
    if (least > reach + soft) return;
    const kept: Lump[] = [];
    this.lumps.forEach((lump, i) => {
      if (far[i] > (lump.cut ? reach + lump.k : least + 2 * reach + Math.max(lump.k, soft / 2))) return;
      if (!lump.inner) return void kept.push(lump);
      const { clay, grow, crease } = lump.inner;
      const inner = clay.near(x, y, z, r + Math.abs(grow) + (crease ? 0.01 : 0));
      if (inner) kept.push({ ...lump, d: (a, b, c) => worn(melt(inner, a, b, c), grow, crease, a, b, c) });
    });
    const d = melt(kept, x, y, z);
    return !kept.length || Math.abs(d) > reach + soft / 4 ? undefined : kept;
  }
}

const worn = (d: number, grow: number, crease: Solid | undefined, x: number, y: number, z: number) =>
  d - grow - (crease && Math.abs(d - grow) < 0.014 ? crease(x, y, z) : 0);

/** All lumps in order: each melts into those before it, or cuts them. */
export function melt(lumps: readonly Lump[], x: number, y: number, z: number): number {
  let d = 1e3;
  for (let i = 0; i < lumps.length; i++) {
    const l = lumps[i],
      e = l.d(x, y, z),
      k = l.k;
    if (l.cut) {
      const h = k - Math.abs(d + e);
      d = Math.max(d, -e) + (h > 0 ? (h * h) / (4 * k) : 0);
    } else {
      const h = k - Math.abs(d - e);
      d = Math.min(d, e) - (h > 0 ? (h * h) / (4 * k) : 0);
    }
  }
  return d;
}

/** Whose surface this is: the share of every lump at a point near the skin. */
export function shares(lumps: readonly Lump[], x: number, y: number, z: number, out: Float64Array) {
  let least = Infinity;
  for (let i = 0; i < lumps.length; i++) {
    out[i] = lumps[i].cut ? Infinity : lumps[i].d(x, y, z);
    if (out[i] < least) least = out[i];
  }
  let sum = 0;
  for (let i = 0; i < lumps.length; i++) {
    const t = 1 - (out[i] - least) / Math.max(lumps[i].k * 1.2, 0.004);
    out[i] = t > 0 ? t * t : 0;
    sum += out[i];
  }
  for (let i = 0; i < lumps.length; i++) out[i] /= sum;
}
