import { DEG, OBLIQUITY_DEG } from './constants';
import type { Vec3 } from './kepler';

const COS_EPS = Math.cos(OBLIQUITY_DEG * DEG);
const SIN_EPS = Math.sin(OBLIQUITY_DEG * DEG);

/** Rotate a J2000 equatorial vector into the J2000 ecliptic frame. */
export function equatorialToEcliptic(v: Vec3): Vec3 {
  return [v[0], COS_EPS * v[1] + SIN_EPS * v[2], -SIN_EPS * v[1] + COS_EPS * v[2]];
}

/** Ecliptic vector for a right ascension, declination (degrees) and distance. */
export function raDecToEcliptic(raDeg: number, decDeg: number, distance = 1): Vec3 {
  const ra = raDeg * DEG;
  const dec = decDeg * DEG;
  const c = Math.cos(dec) * distance;
  return equatorialToEcliptic([c * Math.cos(ra), c * Math.sin(ra), Math.sin(dec) * distance]);
}

/**
 * The axis a body actually spins around, as an ecliptic unit vector.
 *
 * The IAU "north pole" is whichever pole lies north of the solar system's
 * invariable plane, so retrograde rotators (Venus, Uranus, Pluto) spin
 * backwards around it. Flipping it for those gives the angular-momentum
 * axis, which is what ring planes and regular moon orbits follow.
 */
export function spinAxis(poleRaDec: [number, number] | undefined, rotationHours: number | undefined): Vec3 {
  if (!poleRaDec) return [0, 0, 1];
  const p = raDecToEcliptic(poleRaDec[0], poleRaDec[1]);
  return rotationHours !== undefined && rotationHours < 0 ? [-p[0], -p[1], -p[2]] : p;
}

/** Row-major 3×3: columns are the equatorial X, Y, Z axes in the system frame. */
export type Basis = [Vec3, Vec3, Vec3];

/**
 * Equatorial frame of a body with the given spin axis. X is the ascending
 * node of the equator on the reference plane, Z the spin axis.
 */
export function equatorBasis(axis: Vec3): Basis {
  const [zx, zy, zz] = axis;
  // X = ẑ_ref × Z, the line of nodes.
  let x: Vec3 = [-zy, zx, 0];
  const len = Math.hypot(x[0], x[1]);
  x = len < 1e-9 ? [1, 0, 0] : [x[0] / len, x[1] / len, 0];
  const y: Vec3 = [zy * x[2] - zz * x[1], zz * x[0] - zx * x[2], zx * x[1] - zy * x[0]];
  return [x, y, [zx, zy, zz]];
}

/** Take a vector expressed in `basis` back to the system frame, in place. */
export function fromBasis(b: Basis, v: { [k: number]: number }, offset = 0): void {
  const x = v[offset];
  const y = v[offset + 1];
  const z = v[offset + 2];
  v[offset] = x * b[0][0] + y * b[1][0] + z * b[2][0];
  v[offset + 1] = x * b[0][1] + y * b[1][1] + z * b[2][1];
  v[offset + 2] = x * b[0][2] + y * b[1][2] + z * b[2][2];
}
