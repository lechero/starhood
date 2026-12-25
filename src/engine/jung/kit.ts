import type { Vec3 } from '../../lib/astro/kepler';
import type { HullBuilder } from '../aurora/mesh';
import * as kit from '../hull-kit';
import { U, at, fillet, sides, type P2 } from '../hull-kit';

export {
  U,
  armored,
  at,
  blade,
  ease,
  face,
  fillet,
  mirror,
  pillar,
  plate,
  ring,
  sides,
  slab,
  stops,
  sweep,
  type Level,
  type P2,
  type Rib,
} from '../hull-kit';

// Gunmetal under crimson plates: the Jung livery. The ash, crimson and ember
// match the Jung fighter in jung-fighter.ts.
export const pale = 0xb9bcc2,
  ash = 0x858a92,
  lead = 0x666a72,
  gun = 0x4a4e57,
  soot = 0x26272e,
  pit = 0x0b0c11,
  crimson = 0xa8361f,
  blood = 0x6f1d12,
  ember = 0xff6a2a,
  flame = 0xffa64a,
  lamp = 0xffd9a0,
  glass = 0x1b2230;

// The shared pieces in the Jung colors.
export const nozzle = (
  b: HullBuilder,
  s: number,
  y: number,
  z: number,
  w: number,
  h: number,
  depth: number,
  frame = lead,
  glow = ember,
) => kit.nozzle(b, s, y, z, w, h, depth, { frame, throat: soot, glow, core: lamp, vane: gun });
export const lights = (
  b: HullBuilder,
  s0: number,
  s1: number,
  y: number,
  z: number,
  n: number,
  size = 1.4,
  tint = flame,
  skip = 5,
) => kit.lights(b, s0, s1, y, z, n, size, tint, lamp, skip);
export const porthole = (b: HullBuilder, s: number, y: number, z: number, r: number, tint = lamp) =>
  kit.porthole(b, s, y, z, r, ash, soot, tint);
export const windows = (
  b: HullBuilder,
  knots: number[][],
  s0: number,
  s1: number,
  z: number,
  n: number,
  o: { size?: number; tint?: number; skip?: number; y?: number } = {},
) => kit.windows(b, knots, s0, s1, z, n, { tint: flame, accent: lamp, ...o });

// A twin mount in the Jung pattern: a low wedge housing on a barbette, with
// two barrels. The normal points out of the surface it sits on, in the plane
// across the keel: [0, 1] on a deck, [0, -1] under the keel, [1, 0] on the
// port wall. Aim is 1 for the bow. Sizes and positions are in thousandths.
export type Mount = { normal?: P2; aim?: number; paint?: number; trim?: number; reach?: number };
// Forward, across and out from the mount, in turret sizes.
const mounted =
  (s: number, y: number, z: number, size: number, { normal = [0, 1], aim = 1 }: Mount) =>
  (f: number, l: number, u: number): Vec3 => [
    at(s) + aim * f * size * U,
    (y + (l * normal[1] + u * normal[0]) * size) * U,
    (z + (u * normal[1] - l * normal[0]) * size) * U,
  ];
// The two muzzles of a mount in model units, without building it.
export const muzzles = (s: number, y: number, z: number, size: number, o: Mount = {}): Vec3[] =>
  sides.map((side) => mounted(s, y, z, size, o)(0.8 + (o.reach ?? 1.7), side * 0.3, 0.46));
export function turret(b: HullBuilder, s: number, y: number, z: number, size: number, o: Mount = {}): Vec3[] {
  const paint = o.paint ?? crimson,
    trim = o.trim ?? blood,
    reach = o.reach ?? 1.7,
    local = mounted(s, y, z, size, o);
  const circle = (f: number, l: number, u: number, r: number, n: number, axial: boolean) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * Math.PI * 2) / n,
        c = r * Math.cos(a),
        d = r * Math.sin(a);
      return axial ? local(f, l + c, u + d) : local(f + c, l + d, u);
    });
  b.skin(
    [circle(0, 0, 0, 0.98, 14, false), circle(0, 0, 0.16, 0.98, 14, false), circle(0, 0, 0.26, 0.8, 14, false)],
    gun,
  );
  // The housing is a wedge in plan, narrow at the gun face.
  const plan = (u: number, grow: number, back: number, nose = 0.95) =>
    fillet(
      [
        [nose, -0.34 * grow],
        [Math.min(0.3, nose - 0.2), -0.74 * grow],
        [-back, -0.66 * grow],
        [-back, 0.66 * grow],
        [Math.min(0.3, nose - 0.2), 0.74 * grow],
        [nose, 0.34 * grow],
      ],
      0.14,
      2,
    ).map(([f, l]) => local(f, l, u));
  b.skin([plan(0.2, 1, 0.9), plan(0.52, 1, 0.9), plan(0.78, 0.72, 0.62, 0.66)], paint, trim);
  // A sight hood on the roof.
  b.skin([plan(0.78, 0.4, 0.34, 0.3), plan(0.9, 0.32, 0.26, 0.22)], trim);
  return sides.map((side) => {
    const l = side * 0.3,
      u = 0.46;
    b.skin(
      [
        circle(0.7, l, u, 0.17, 8, true),
        circle(0.8 + reach * 0.34, l, u, 0.17, 8, true),
        circle(0.8 + reach * 0.4, l, u, 0.1, 8, true),
        circle(0.8 + reach * 0.92, l, u, 0.1, 8, true),
        circle(0.8 + reach * 0.94, l, u, 0.13, 8, true),
        circle(0.8 + reach, l, u, 0.13, 8, true),
      ],
      gun,
      pit,
    );
    return local(0.8 + reach, l, u);
  });
}
