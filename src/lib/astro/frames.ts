import { DEG, OBLIQUITY_DEG } from './constants';
import type { Elements, Vec3 } from './kepler';
import type { Orbit } from './types';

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
 * We store the pole north of the solar system's invariable plane. Flipping
 * it for retrograde rotators (Venus, Uranus, Pluto) gives the angular-momentum
 * axis followed by ring planes and regular moon orbits.
 */
export function spinAxis(poleRaDec: [number, number] | undefined, rotationHours: number | undefined): Vec3 {
  if (!poleRaDec) return [0, 0, 1];
  const p = raDecToEcliptic(poleRaDec[0], poleRaDec[1]);
  return rotationHours !== undefined && rotationHours < 0 ? [-p[0], -p[1], -p[2]] : p;
}

/** Local X, Y, Z unit vectors expressed in the system frame. */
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

/** The same orientation for the body, its plotted path and its inclination readout. */
export function orbitBasis(plane: Orbit['plane'], parentAxis: Vec3): Basis | null {
  if (plane === 'system') return null;
  return equatorBasis(plane === 'parent-equator' ? parentAxis : raDecToEcliptic(...plane.poleRaDec));
}

/** Unit angular momentum vector. Its sign distinguishes prograde and retrograde motion. */
export function orbitNormal(el: Elements, basis: Basis | null): Vec3 {
  const s = Math.sin(el.i);
  const normal: Vec3 = [s * Math.sin(el.node), -s * Math.cos(el.node), Math.cos(el.i)];
  if (basis) fromBasis(basis, normal);
  return normal;
}

/** Angle between two unit normals in degrees. */
export function inclination(a: Vec3, b: Vec3): number {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.max(-1, Math.min(1, dot))) / DEG;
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
