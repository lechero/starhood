import {
  BufferGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
} from 'three';

import { CLAIM, filmAt, type V3 } from './flight-plan';

/** The same numbers every time, so that the film never changes. */
export const dice = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

type Lump = { at: V3; wide: number; deep: number };

/** How far out the skin of a rock is in some direction: long one way, with flats and pits knocked into it. */
function skin(roll: () => number) {
  const place = (): V3 => {
    const y = roll() * 2 - 1,
      a = roll() * Math.PI * 2,
      r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const axes = [1 + roll() * 0.35, 0.72 + roll() * 0.2, 0.8 + roll() * 0.25];
  const flats = Array.from({ length: 9 }, () => ({ at: place(), off: 0.74 + roll() * 0.2 }));
  const pits: Lump[] = Array.from({ length: 11 }, () => ({
    at: place(),
    wide: 0.14 + roll() ** 2 * 0.4,
    deep: 0.3 + roll() * 0.3,
  }));
  const waves = Array.from({ length: 7 }, (_, i) => ({ at: place(), f: 2.2 + i * 1.3, p: roll() * 9 }));
  return ([x, y, z]: V3) => {
    let r = 1 / Math.hypot(x / axes[0], y / axes[1], z / axes[2]);
    for (const w of waves) r += (Math.sin((x * w.at[0] + y * w.at[1] + z * w.at[2]) * w.f * 2 + w.p) * 0.085) / w.f;
    for (const f of flats) {
      const d = x * f.at[0] + y * f.at[1] + z * f.at[2];
      if (d > 0.2) r = Math.min(r, f.off / d + (r - f.off / d) * 0.12);
    }
    for (const p of pits) {
      const d = Math.hypot(x - p.at[0], y - p.at[1], z - p.at[2]) / p.wide;
      r += (d < 1 ? (d * d - 1) * p.deep : 0.16 * Math.exp(-(d - 1) * 6) * p.deep) * p.wide * 0.6;
    }
    return r;
  };
}

/** The ground of one rock: the place on it that lies in some direction from its middle. */
export function groundOf(seed: number, size: number) {
  const out = skin(dice(seed));
  return ([x, y, z]: V3): V3 => {
    const l = Math.hypot(x, y, z),
      r = (out([x / l, y / l, z / l]) * size) / l;
    return [x * r, y * r, z * r];
  };
}

/** One rock of radius 1 or so. `cut` saws it flat at that height, facing z. */
export function rockShape(seed: number, fine: number, size = 1, cut = Infinity) {
  const roll = dice(seed),
    out = skin(roll);
  const ball = new IcosahedronGeometry(1, fine),
    from = ball.getAttribute('position');
  const n = from.count,
    at = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    tint = new Float32Array(n * 3),
    mark = new Float32Array(n * 3);
  const spot = (x: number, y: number, z: number): V3 => {
    const l = Math.hypot(x, y, z);
    let r = (out([x / l, y / l, z / l]) * size) / l;
    if (cut < Infinity && z > 0) {
      // The face is as wide as the logo needs, whatever the rock was like there.
      const k = cut / z,
        e = Math.hypot((x * k) / 9.4, (y * k) / 6.2);
      if (e < 1.6) r = Math.max(r, k * (1.0001 - Math.max(0, e - 1.1) * 0.5));
    }
    return [x * r, y * r, Math.min(cut, z * r)];
  };
  const warm = roll();
  const tone = [0.5 + warm * 0.1, 0.52 + warm * 0.03, 0.58 - warm * 0.06];
  // Five or six triangles meet in every corner, and it is worked out for one of them.
  const corners = new Map<number, number>();
  const cell = (v: number) => Math.round((v + 1) * 8192);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [from.getX(i), from.getY(i), from.getZ(i)];
    const key = (cell(x) * 16385 + cell(y)) * 16385 + cell(z),
      twin = corners.get(key);
    tint.set(tone, i * 3);
    mark.set([seed, 0, size * 0.11], i * 3);
    if (twin !== undefined) {
      at.copyWithin(i * 3, twin * 3, twin * 3 + 3);
      normal.copyWithin(i * 3, twin * 3, twin * 3 + 3);
      continue;
    }
    corners.set(key, i);
    const p = spot(x, y, z);
    // Two steps along the skin give the way it faces.
    const side = Math.abs(y) < 0.8 ? [z, 0, -x] : [0, -z, y],
      sl = Math.hypot(side[0], side[1], side[2]),
      e = 0.012;
    const [ux, uy, uz] = side.map((v) => (v / sl) * e),
      [vx, vy, vz] = [y * uz - z * uy, z * ux - x * uz, x * uy - y * ux];
    const a = spot(x + ux, y + uy, z + uz),
      b = spot(x + vx, y + vy, z + vz);
    const [ax, ay, az] = [a[0] - p[0], a[1] - p[1], a[2] - p[2]],
      [bx, by, bz] = [b[0] - p[0], b[1] - p[1], b[2] - p[2]];
    let [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    const flat = p[2] >= cut - 1e-6;
    if (flat) [nx, ny, nz] = [0, 0, 1];
    const s = (nx * x + ny * y + nz * z < 0 && !flat ? -1 : 1) / (Math.hypot(nx, ny, nz) || 1);
    at.set(p, i * 3);
    normal.set([nx * s, ny * s, nz * s], i * 3);
  }
  ball.dispose();
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(at, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  shape.setAttribute('tint', new Float32BufferAttribute(tint, 3));
  shape.setAttribute('mark', new Float32BufferAttribute(mark, 3));
  return shape;
}

export interface Rock {
  at: V3;
  r: number;
}

/** Every rock she passes: thick round her way, but never on it, nor between the camera and what it looks at. */
export function strewn(count: number, known: readonly Rock[] = []): Rock[] {
  const roll = dice(41),
    rocks: Rock[] = [...known];
  const beats = Array.from({ length: 401 }, (_, i) => 9.2 + i / 80);
  const track = beats.map((beat) => filmAt(beat));
  // While she listens, every rock that answers is in plain sight, and so is she.
  const looks = track.flatMap(({ eye, ship }, i) => {
    const listens = beats[i] > 10 && beats[i] < 11.1,
      // And behind the glass there is nothing that could be taken for ore.
      glass = beats[i] > 12.5 && beats[i] < 13.3;
    if (i % 8 || !(listens || glass)) return [];
    return (glass ? [CLAIM.at] : [ship, CLAIM.at, ...known.map((one) => one.at)]).map((to) => {
      const way = to.map((v, k) => v - eye[k]);
      return { eye, way, long: way.reduce((sum, v) => sum + v * v, 0) };
    });
  });
  const hides = (at: V3, r: number) =>
    looks.some(({ eye, way, long }) => {
      const k = way.reduce((sum, v, j) => sum + v * (at[j] - eye[j]), 0) / long;
      return (
        k > 0 && k < 7 && Math.hypot(...way.map((v, j) => eye[j] + v * k - at[j])) < r * 1.5 + 9 * Math.min(k, 1.4) + 2
      );
    });
  while (rocks.length < count) {
    const z = CLAIM.at[2] + 1560 - roll() * 1900,
      r = 0.7 + roll() ** 3 * 13,
      a = roll() * Math.PI * 2,
      off = 7 + roll() ** 1.7 * 210;
    let near = track[0];
    for (const shot of track) if (Math.abs(shot.ship[2] - z) < Math.abs(near.ship[2] - z)) near = shot;
    const at: V3 = [near.ship[0] + Math.cos(a) * off, near.ship[1] + Math.sin(a) * off * 0.6, z];
    const clear = track.every(
      ({ ship, eye }) =>
        Math.hypot(at[0] - ship[0], at[1] - ship[1], at[2] - ship[2]) > r * 1.5 + 13 &&
        Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]) > r * 1.5 + 3.5,
    );
    // The claim has room round it, and nothing stands before its face.
    const [dx, dy, dz] = [at[0] - CLAIM.at[0], at[1] - CLAIM.at[1], at[2] - CLAIM.at[2]];
    const wall = Math.hypot(dx, dy) < 26 + r + Math.max(0, dz) * 0.5 && dz > -60 && dz < 90;
    const free = known.every((one) => Math.hypot(...at.map((v, k) => v - one.at[k])) > one.r * 1.4 + r * 1.5 + 6);
    if (clear && free && !wall && !hides(at, r) && Math.hypot(dx, dy, dz) > CLAIM.r + r * 1.5 + 8)
      rocks.push({ at, r });
  }
  return rocks;
}

/** One rock drawn many times, each with its own place, size and tumble. */
export function field(shape: BufferGeometry, rocks: Rock[], seed: number) {
  const roll = dice(seed),
    many = new InstancedBufferGeometry();
  for (const name of ['position', 'normal', 'tint', 'mark']) many.setAttribute(name, shape.getAttribute(name));
  const seat = new Float32Array(rocks.length * 4),
    tumble = new Float32Array(rocks.length * 4);
  rocks.forEach(({ at, r }, i) => {
    seat.set([at[0] - CLAIM.at[0], at[1] - CLAIM.at[1], at[2] - CLAIM.at[2], r], i * 4);
    const y = roll() * 2 - 1,
      a = roll() * Math.PI * 2,
      s = Math.sqrt(1 - y * y);
    tumble.set([Math.cos(a) * s, y, Math.sin(a) * s, ((roll() - 0.5) * 1.3) / (1 + r * 0.35)], i * 4);
  });
  many.setAttribute('seat', new InstancedBufferAttribute(seat, 4));
  many.setAttribute('tumble', new InstancedBufferAttribute(tumble, 4));
  many.instanceCount = rocks.length;
  return many;
}
