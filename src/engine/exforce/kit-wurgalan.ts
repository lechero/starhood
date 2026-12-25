import { Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { at, collar, curve, spot, tube, turned, U, type HullBuilder, type P3 } from './parts';
import type { Skin } from './kit-bosphuraq';

// The Wurgalan have seven limbs, and so do their ships: a round body that
// leads, and drive arms that trail behind it. Purple-brown plate, mended many
// times in whatever shade was at hand, with violet drives.
export const plum = 0x634858,
  mauve = 0x7d6370,
  wine = 0x4c3541,
  dusk = 0x352a32,
  ink = 0x241d24,
  hollow = 0x0f0b10,
  clay = 0x80604f,
  putty = 0x9d877d,
  bone = 0xc4b0a2,
  violet = 0xa05cff,
  lilac = 0xcfa6ff,
  whitehot = 0xf3e8ff;

// ---- The body: rings of any size about a middle that may rise and fall.

// A knot is a station, the half width, the height above the middle, the depth
// below it and the middle itself. The address u of a place on it counts
// quarter turns from the keel: 0 the keel, 1 the side and 2 the crown.
export function bladder(radius: (s: number) => [half: number, up: number, down: number, z: number], power = 2): Skin {
  const flat = (s: number, u: number, side: number) => {
    const [half, up, down, z] = radius(s),
      a = (u - 1) * (Math.PI / 2),
      [c, d] = [Math.cos(a), Math.sin(a)];
    const v = half * Math.sign(c) * Math.abs(c) ** (2 / power),
      t = Math.sign(d) * Math.abs(d) ** (2 / power) * (d > 0 ? up : down);
    return new Vector3(at(s), side * v * U, (z + t) * U);
  };
  return (s, u, side, lift = 0) => {
    const p = flat(s, u, side);
    if (!lift) return [p.x, p.y, p.z];
    const n = flat(s + 1, u, side)
      .sub(flat(s - 1, u, side))
      .cross(flat(s, u + 0.03, side).sub(flat(s, u - 0.03, side)))
      .normalize();
    if (n.y * p.y + n.z * (p.z - radius(s)[3] * U) < 0) n.negate();
    p.addScaledVector(n, lift * U);
    return [p.x, p.y, p.z];
  };
}

// ---- The arms.

// A place on an arm: along it from 0 at the root to 1 at the drive, round it
// in radians and out from its middle in thousandths.
export type Arm = { path: P3[]; frame: (t: number) => { p: Vector3; along: Vector3; out: Vector3; side: Vector3 } };
// The out direction is kept pointing away from the ship's own axis, so the
// suckers stay on the inside of every arm.
export function arm(points: P3[], steps = 7): Arm {
  const path = curve(points, steps),
    spots = path.map((p) => new Vector3(...spot(p)));
  const n = path.length - 1;
  const outs: Vector3[] = [];
  const runs = spots.map((_, i) => spots[Math.min(n, i + 1)].clone().sub(spots[Math.max(0, i - 1)]).normalize());
  const lead = new Vector3(0, spots[1].y, spots[1].z).normalize();
  runs.forEach((run, i) => {
    const out = (i ? outs[i - 1] : lead).clone();
    out.addScaledVector(run, -out.dot(run)).normalize();
    outs.push(out);
  });
  return {
    path,
    frame: (t) => {
      const f = Math.min(0.99999, Math.max(0, t)) * n,
        i = Math.floor(f),
        k = f - i;
      const blend = (list: Vector3[]) => list[i].clone().lerp(list[i + 1], k);
      const along = blend(runs).normalize(),
        out = blend(outs).normalize();
      return { p: blend(spots), along, out, side: new Vector3().crossVectors(along, out) };
    },
  };
}
export const onArm = (a: Arm, t: number, angle: number, r: number, shift = 0): Vec3 => {
  const { p, along, out, side } = a.frame(t);
  p.addScaledVector(out, r * Math.cos(angle) * U)
    .addScaledVector(side, r * Math.sin(angle) * U)
    .addScaledVector(along, shift * U);
  return [p.x, p.y, p.z];
};

// Armour sleeves over a bending core. Each one flares aft and stops short of
// the next, so the core shows at every joint. They are open along the inside
// of the arm, where the suckers are, and carry a ridge along the back.
export function sleeves(b: HullBuilder, a: Arm, count: number, radius: (t: number) => number, paints: (i: number) => number, o: { from?: number; to?: number } = {}) {
  const { from = 0.02, to = 0.985 } = o,
    pitch = (to - from) / count,
    open = 0.62,
    n = 8;
  const angle = (j: number) => -Math.PI + open + ((2 * Math.PI - 2 * open) * j) / n;
  for (let i = 0; i < count; i++) {
    const t = from + i * pitch,
      r = radius(t),
      paint = paints(i);
    const row = (f: number, grow: number) =>
      Array.from({ length: n + 1 }, (_, j) => {
        // The middle of the aft edge runs on in a tongue over the joint.
        const tongue = f > 0.7 ? 0.3 * Math.max(0, Math.cos(angle(j))) ** 3 : 0;
        return onArm(a, t + pitch * (f + tongue), angle(j), r * grow);
      });
    b.patch([row(0, 0.95), row(0.05, 1.12)], ink);
    b.patch([row(0.05, 1.12), row(0.5, 1.22), row(0.76, 1.38)], paint);
    b.patch([row(0.76, 1.38), row(0.76, 1.0)], ink);
    // A strap round the front half, and the bolts that hold the plate.
    b.patch([row(0.2, 1.12), row(0.21, 1.21), row(0.33, 1.23), row(0.34, 1.14)], i % 3 ? wine : clay);
    for (const v of [-1.5, -0.75, 0.75, 1.5]) {
      const bolt = (f: number, w: number) => onArm(a, t + pitch * f, v + w, r * (1.07 + 0.25 * f + 0.05));
      b.quad(bolt(0.56, -0.07), bolt(0.64, -0.07), bolt(0.64, 0.07), bolt(0.56, 0.07), ink);
    }
    const ridge = (f: number, w: number, grow: number) => [-w, 0, w].map((v) => onArm(a, t + pitch * f, v, r * (v ? grow - 0.08 : grow + 0.1)));
    b.patch([ridge(0.1, 0.12, 1.12), ridge(0.6, 0.2, 1.36), ridge(1.1, 0.08, 1.46)], putty);
  }
}

// Suckers along the inside: grips on a living arm, field coils on this one.
export function suckers(b: HullBuilder, a: Arm, count: number, radius: (t: number) => number, o: { from?: number; to?: number; lit?: number } = {}) {
  const { from = 0.06, to = 0.9, lit = violet } = o;
  for (let i = 0; i < count; i++) {
    const t = from + ((to - from) * (i + 0.5)) / count,
      r = radius(t),
      size = r * 0.36;
    const { p, along, out, side } = a.frame(t);
    const disc = (grow: number, lift: number) =>
      Array.from({ length: 7 }, (_, j): Vec3 => {
        const c = Math.cos((j * 2 * Math.PI) / 7) * size * grow * U,
          d = Math.sin((j * 2 * Math.PI) / 7) * size * grow * U,
          h = -(r * 0.9 + lift * size) * U;
        const q = p.clone().addScaledVector(out, h).addScaledVector(along, c).addScaledVector(side, d);
        return [q.x, q.y, q.z];
      });
    b.skin([disc(1.1, -0.2), disc(1, 0.45), disc(0.62, 0.5)], clay, i % 3 ? lit : lilac, 0);
    b.patch([disc(0.62, 0.52), disc(0.05, 0.36)].map((d) => [...d, d[0]]), i % 3 ? lit : lilac, 1.1);
  }
}

// The small drive at the end of an arm: a gimbal ring, a bell and four vanes.
export function thruster(b: HullBuilder, s: number, y: number, z: number, r: number, paint: number, o: { glow?: number; core?: number } = {}) {
  const { glow = violet, core = whitehot } = o;
  turned(b, y, z, [[s - r * 3.1, r * 0.55], [s - r * 2.6, r * 0.92], [s - r * 2, r], [s - r * 1.86, r * 0.82], [s - r * 1.66, r * 0.82], [s - r * 1.55, r * 1.1], [s - r * 1.2, r * 1.14], [s - r * 1.1, r * 0.95], [s - r * 0.4, r * 1.12], [s, r * 1.04], [s, r * 0.86], [s - r * 0.7, r * 0.66]], paint, { n: 16 });
  turned(b, y, z, [[s - r * 0.62, r * 0.72], [s - r * 0.6, r * 0.6]], glow, { n: 14, glow: 1.6 });
  turned(b, y, z, [[s - r * 0.56, r * 0.4], [s - r * 0.5, r * 0.32]], core, { n: 12, glow: 2.4 });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2,
      [c, d] = [Math.cos(a), Math.sin(a)];
    tube(b, [[s - r * 1.5, y + c * r * 1.1, z + d * r * 1.1], [s - r * 0.5, y + c * r * 1.42, z + d * r * 1.42], [s + r * 0.35, y + c * r * 1.2, z + d * r * 1.2]], [r * 0.2, r * 0.16, r * 0.05], bone, { n: 5 });
  }
}

// The docking place is a sucker, for that is how the Wurgalan hold on to things:
// a flared cup on the crown at height z with the collar in the middle and seven
// pads round it. One eighth of the gauge is a metre.
export function dock(b: HullBuilder, s: number, z: number, size: number) {
  const m = size / 8;
  const circle = (r: number, up: number, wave = 0) =>
    Array.from({ length: 42 }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / 42,
        q = (r + wave * Math.cos(7 * a)) * m;
      return spot([s - q * Math.cos(a), q * Math.sin(a), z + up * m]);
    });
  b.shell([circle(12.6, -8.5), circle(11.8, -3.4, 0.2), circle(13.2, -1.3, 0.5), circle(13.6, -0.5, 0.6), circle(13.2, 0, 0.6), circle(11.9, 0, 0.3), circle(11.4, -0.6), circle(8, -0.6)], (j) => [wine, plum, clay, bone, clay, ink, dusk][j]);
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * Math.PI) / 7;
    const p = (r: number, w: number, up: number): Vec3 => spot([s - (r * Math.cos(a) - w * Math.sin(a)) * m, (r * Math.sin(a) + w * Math.cos(a)) * m, z + up * m]);
    const pad = (grow: number, up: number) => ([[9.1, -1.5], [11.3, -1.9], [11.3, 1.9], [9.1, 1.5]] as const).map(([r, w]) => p(10.2 + (r - 10.2) * grow, w * grow, up));
    b.skin([pad(1, -0.7), pad(1, 0.1), pad(0.8, 0.3)], putty, mauve);
    // Lamps on the lobes, and small ones in the cup between the pads.
    b.quad(p(12.5, -0.8, 0.06), p(13.3, -0.8, 0.06), p(13.3, 0.8, 0.06), p(12.5, 0.8, 0.06), i ? violet : whitehot, 1.7);
    for (const w of [-3.4, 3.4]) b.quad(p(9.4, w - 0.3, -0.54), p(10.6, w - 0.3, -0.54), p(10.6, w + 0.3, -0.54), p(9.4, w + 0.3, -0.54), lilac, 1.5);
    // Seven stays hold the cup to the hull.
    tube(b, [[s - 12.4 * m * Math.cos(a), 12.4 * m * Math.sin(a), z - 1.6 * m], [s - 15 * m * Math.cos(a), 14 * m * Math.sin(a), z - 6 * m]], [0.7 * m, 1.1 * m], putty, { n: 6 });
  }
  collar(b, s, 0, z - 0.6 * m, size, [0, 1], putty, violet);
}

// A point defence barb: a low cone with one short lit barrel, set on a skin.
export function barb(b: HullBuilder, skin: Skin, s: number, u: number, side: number, r: number) {
  const o = new Vector3(...skin(s, u, side)),
    n = new Vector3(...skin(s, u, side, 1)).sub(o).normalize();
  const put = (fore: number, out: number): P3 => {
    const p = o.clone().addScaledVector(n, out * U);
    return [s - fore, p.y / U, p.z / U];
  };
  tube(b, [put(0, -r), put(0, r * 0.5), put(0, r * 1.3)], [r * 1.5, r * 1.1, r * 0.8], clay, { n: 7 });
  tube(b, [put(-r * 0.8, r * 1.1), put(r * 2.4, r * 1.9)], r * 0.3, ink, { n: 5 });
  tube(b, [put(r * 2.4, r * 1.9), put(r * 2.6, r * 1.95)], r * 0.36, lilac, { n: 5, glow: 1.5 });
}
