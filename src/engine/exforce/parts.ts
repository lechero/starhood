import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import type { Port } from './docking';
import { at, ring, sides, U, type P2 } from '../jung/kit';

// Parts for the Expeditionary Force hulls. The plates, slabs, blades, turrets
// and square drives come from the Jung kit unchanged. What follows is round or
// curved: the shapes the Jung never build.
//
// Positions are thousandths of the ship's length, as in the Jung kit: s runs
// aft from the bow, y to port and z up.
export * from '../jung/kit';
export { HullBuilder } from '../aurora/mesh';

export type P3 = [s: number, y: number, z: number];
export const spot = ([s, y, z]: P3): Vec3 => [at(s), y * U, z * U];

// ---- Outlines for sweep(), as [y, z] points from the keel up the port side.

// A closed curve with its own height above and below the widest line. Power 2
// is an ellipse, 3 or more grows square shoulders, 1.4 sharpens to an edge.
export const oval = (half: number, top: number, bottom: number, n = 32, power = 2, waist = (top + bottom) / 2): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n,
      c = Math.cos(a),
      d = Math.sin(a);
    const y = Math.sign(c) * Math.abs(c) ** (2 / power),
      z = Math.sign(d) * Math.abs(d) ** (2 / power);
    return [half * y, waist + z * (d > 0 ? top - waist : waist - bottom)];
  });

// ---- Solids of revolution about a fore-and-aft axis.

export type Turned = { n?: number; cap?: number; glow?: number; squash?: number };
// A profile of [station, radius] turned about the line at y and z. Use it for
// drums, domes, bells and barrels. Squash below 1 flattens it from above.
export function turned(b: HullBuilder, y: number, z: number, profile: number[][], paint: number, o: Turned = {}) {
  const n = o.n ?? 24;
  b.skin(
    profile.map(([s, r]) =>
      ring(
        s,
        Array.from({ length: n }, (_, i): P2 => {
          const a = ((i + 0.5) * 2 * Math.PI) / n;
          return [Math.max(r, 0.01) * Math.cos(a), Math.max(r, 0.01) * Math.sin(a) * (o.squash ?? 1)];
        }),
        y,
        z,
      ),
    ),
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

// A round drive bell facing aft with its lip at station s. The throat falls
// back into the hull and ends in a bed of light with a hotter core.
export function bell(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  r: number,
  depth: number,
  frame: number,
  glow: number,
  core: number,
  o: { n?: number; squash?: number } = {},
) {
  const t = r * 0.14;
  turned(
    b,
    y,
    z,
    [
      [s - depth, r * 0.78],
      [s - depth * 0.6, r * 0.95],
      [s - depth * 0.15, r],
      [s, r * 0.97],
      [s, r - t],
      [s - depth * 0.3, r * 0.76],
      [s - depth * 0.55, r * 0.66],
    ],
    frame,
    o,
  );
  const bed = s - depth * 0.5;
  turned(b, y, z, [[bed, r * 0.72], [bed + 0.2, r * 0.7]], glow, { ...o, glow: 1.5 });
  turned(b, y, z, [[bed + 0.3, r * 0.44], [bed + 0.6, r * 0.36]], core, { ...o, glow: 2.4 });
}

// ---- Tubes along any path: antennas, booms, claws, limbs, pipes, seams.

// More points along a smooth curve through the ones given.
export function curve(points: P3[], steps = 6): P3[] {
  if (points.length < 3) return points;
  const out: P3[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, p, q, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      out.push(
        [0, 1, 2].map(
          (k) =>
            0.5 *
            (2 * p[k] +
              (q[k] - a[k]) * t +
              (2 * a[k] - 5 * p[k] + 4 * q[k] - d[k]) * t * t +
              (3 * p[k] - a[k] - 3 * q[k] + d[k]) * t * t * t),
        ) as P3,
      );
    }
  }
  return [...out, points.at(-1)!];
}

export type Tube = { n?: number; cap?: number; glow?: number; flat?: number; up?: Vec3 };
// A round tube through a path. The radius may change along it: give a list, and
// it is spread over the whole length. `flat` below 1 squeezes the section along
// `up`, which makes a limb or a fin of it.
export function tube(b: HullBuilder, path: P3[], radius: number | number[], paint: number, o: Tube = {}) {
  strand(b, path.map(spot), typeof radius === 'number' ? radius * U : radius.map((r) => r * U), paint, o);
}

// The same tube through plain points, in whatever unit they are given in.
export function strand(b: HullBuilder, path: Vec3[], radius: number | number[], paint: number, o: Tube = {}) {
  const n = o.n ?? 8,
    points = path.map((p) => new Vector3(...p));
  const size = (t: number) => {
    if (typeof radius === 'number') return radius;
    const u = t * (radius.length - 1),
      i = Math.min(radius.length - 2, Math.floor(u));
    return radius[i] + (radius[i + 1] - radius[i]) * (u - i);
  };
  // Carry one frame along the path, turning it no more than the path turns.
  const along = points.map((_, i) =>
    points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize(),
  );
  const up = new Vector3(...(o.up ?? [0, 0, 1]));
  if (Math.abs(up.dot(along[0])) > 0.96) up.set(0, 1, 0);
  up.addScaledVector(along[0], -up.dot(along[0])).normalize();
  const bend = new Quaternion();
  b.skin(
    points.map((p, i) => {
      if (i) up.applyQuaternion(bend.setFromUnitVectors(along[i - 1], along[i]));
      const side = new Vector3().crossVectors(along[i], up),
        r = Math.max(size(i / (points.length - 1)), 1e-4);
      return Array.from({ length: n }, (_, j): Vec3 => {
        const a = (j * 2 * Math.PI) / n,
          c = r * Math.cos(a),
          d = r * Math.sin(a) * (o.flat ?? 1);
        return [p.x + side.x * c + up.x * d, p.y + side.y * c + up.y * d, p.z + side.z * c + up.z * d];
      });
    }),
    paint,
    o.cap ?? paint,
    o.glow,
  );
}

// A torus, or a part of one. The axis is the line through its hole.
export function hoop(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  radius: number,
  thick: number,
  paint: number,
  o: Tube & { axis?: 's' | 'y' | 'z'; steps?: number; from?: number; to?: number } = {},
) {
  const { from = 0, to = 2 * Math.PI, steps = 36, axis = 's' } = o;
  const path = Array.from({ length: steps + 1 }, (_, i): P3 => {
    const a = from + ((to - from) * i) / steps,
      c = radius * Math.cos(a),
      d = radius * Math.sin(a);
    return axis === 's' ? [s, y + c, z + d] : axis === 'y' ? [s + c, y, z + d] : [s + c, y + d, z];
  });
  tube(b, path, thick, paint, { n: 8, ...o });
}

// A ball: a sensor dome, a ball mount or a rivet of the largest kind.
export function ball(b: HullBuilder, s: number, y: number, z: number, r: number, paint: number, o: Turned = {}) {
  const m = 9;
  turned(
    b,
    y,
    z,
    Array.from({ length: m + 1 }, (_, i) => {
      const a = (Math.PI * i) / m;
      return [s - r * Math.cos(a), r * Math.sin(a)];
    }),
    paint,
    { n: 16, ...o },
  );
}

// ---- Guns. Each returns its muzzle in model units, for the weapons display.

// A straight barrel from station s, pointing at the bow. Reach is its length.
export function barrel(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  r: number,
  reach: number,
  paint: number,
  o: { bore?: number; lit?: number; n?: number } = {},
): Vec3 {
  turned(
    b,
    y,
    z,
    [
      [s, r],
      [s - reach * 0.5, r],
      [s - reach * 0.52, r * 0.72],
      [s - reach * 0.88, r * 0.72],
      [s - reach * 0.9, r * 0.95],
      [s - reach, r * 0.95],
    ],
    paint,
    { n: o.n ?? 10, cap: o.lit ?? o.bore ?? 0x07080c, glow: 0 },
  );
  if (o.lit) turned(b, y, z, [[s - reach - 0.05, r * 0.5], [s - reach - 0.12, r * 0.46]], o.lit, { n: 10, glow: 1.6 });
  return [at(s - reach) + 0.1, y * U, z * U];
}

// A maser in a ball mount: a collar, a ball and a short lens barrel that looks
// forward past the hull. The normal points out of the surface it sits on.
export function maser(
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  size: number,
  normal: P2,
  paint: number,
  metal: number,
  lens: number,
): Vec3 {
  const [ny, nz] = normal,
    cy = y + ny * size * 0.55,
    cz = z + nz * size * 0.55;
  const foot = (lift: number, r: number) =>
    Array.from({ length: 16 }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / 16,
        f = r * Math.cos(a),
        l = r * Math.sin(a);
      return spot([s - f, y + ny * lift - nz * l, z + nz * lift + ny * l]);
    });
  b.skin([foot(-size * 0.5, size * 1.15), foot(size * 0.25, size * 1.12), foot(size * 0.42, size * 0.9)], metal);
  ball(b, s, cy, cz, size * 0.82, paint, { n: 14 });
  return barrel(b, s - size * 0.4, cy, cz, size * 0.34, size * 1.5, metal, { lit: lens });
}

// ---- Structure.

// An open lattice of four chords with braces, for the spine of a star carrier.
export function truss(
  b: HullBuilder,
  s0: number,
  s1: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bays: number,
  paint: number,
  o: { thick?: number; brace?: number } = {},
) {
  const r = o.thick ?? Math.min(w, h) * 0.09,
    thin = r * 0.55,
    trim = o.brace ?? paint,
    pitch = (s1 - s0) / bays;
  const corner = (i: number): P2 => [y + ((i === 0 || i === 3 ? -1 : 1) * w) / 2, z + ((i < 2 ? -1 : 1) * h) / 2];
  for (let i = 0; i < 4; i++) {
    const [cy, cz] = corner(i);
    tube(b, [[s0, cy, cz], [s1, cy, cz]], r, paint, { n: 6 });
  }
  for (let j = 0; j <= bays; j++) {
    const s = s0 + j * pitch;
    for (let i = 0; i < 4; i++) {
      const [ay, az] = corner(i),
        [by, bz] = corner((i + 1) % 4);
      tube(b, [[s, ay, az], [s, by, bz]], thin, trim, { n: 4 });
      if (j < bays)
        tube(b, (j + i) % 2 ? [[s, ay, az], [s + pitch, by, bz]] : [[s, by, bz], [s + pitch, ay, az]], thin, trim, { n: 4 });
    }
  }
}

// The one docking collar of the galaxy. Every ship below star carrier size has
// it, and the clamps of the star carriers close on it. Size is the radius: give
// it as `gauge(metres)`, for it is eight metres on every ship. The normal points
// out of the hull across the keel, as for a turret. The builder remembers where
// the collar is, so draw it on the ship's own builder and not on a loose part.
const noted = new WeakMap<HullBuilder, Port[]>();
export function collar(b: HullBuilder, s: number, y: number, z: number, size: number, normal: P2, paint: number, lit: number) {
  const [ny, nz] = normal;
  const circle = (lift: number, r: number) =>
    Array.from({ length: 20 }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / 20,
        f = r * Math.cos(a),
        l = r * Math.sin(a);
      return spot([s - f, y + ny * lift - nz * l, z + nz * lift + ny * l]);
    });
  b.skin(
    [
      circle(-size * 0.4, size),
      circle(size * 0.3, size),
      circle(size * 0.36, size * 0.94),
      circle(size * 0.36, size * 0.7),
      circle(size * 0.1, size * 0.64),
    ],
    paint,
    0x0b0c11,
  );
  b.skin([circle(size * 0.12, size * 0.62), circle(size * 0.13, size * 0.52)], lit, 0x0b0c11, 1.2);
  const long = Math.hypot(ny, nz);
  const face = spot([s, y + ny * size * 0.36, z + nz * size * 0.36]);
  noted.set(b, [...(noted.get(b) ?? []), { at: face, out: [0, ny / long, nz / long], size: size * U }]);
}

// ---- Copies and the finished mesh.

// Close the builder. The bores and the docking collars go with the mesh, so
// nobody lists them twice.
export function finish(b: HullBuilder, muzzles: Vec3[] = []) {
  const mesh = b.geometry();
  mesh.userData.muzzles = muzzles;
  mesh.userData.ports = noted.get(b) ?? [];
  return mesh;
}

// Build a part once and set it round the keel line n times. The part is drawn
// as it stands at the top, over the line at y = 0 and z = 0.
export function around(b: HullBuilder, n: number, part: (b: HullBuilder) => void, from = 0) {
  const one = new HullBuilder();
  part(one);
  for (let i = 0; i < n; i++) b.graft(one, new Matrix4().makeRotationX(from + (i * 2 * Math.PI) / n));
}

// Build a part about its own middle and set it down anywhere. Position is in
// thousandths. Scale, then roll about the keel, pitch bow up and yaw to port.
export function placed(
  b: HullBuilder,
  part: (b: HullBuilder) => void,
  [s, y, z]: P3,
  o: { roll?: number; pitch?: number; yaw?: number; scale?: number } = {},
) {
  const one = new HullBuilder();
  part(one);
  const turn = new Matrix4()
    .makeRotationZ(o.yaw ?? 0)
    .multiply(new Matrix4().makeRotationY(-(o.pitch ?? 0)))
    .multiply(new Matrix4().makeRotationX(o.roll ?? 0));
  // Parts are drawn round station 500, the middle of the 400 unit frame.
  b.graft(one, new Matrix4().makeTranslation(at(s), y * U, z * U).multiply(turn).scale(new Vector3().setScalar(o.scale ?? 1)));
}

// Repeat something on both sides of the ship.
export const both = (part: (side: number) => void) => sides.forEach(part);
