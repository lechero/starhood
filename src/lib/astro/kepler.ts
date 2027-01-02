import { DAYS_PER_CENTURY, DEG, GAUSS_DEG_PER_DAY, TAU } from './constants';
import type { Orbit } from './types';

/** Orbital elements at one instant, angles in radians. */
export interface Elements {
  a: number;
  e: number;
  i: number;
  node: number;
  peri: number;
  /** Mean anomaly, wrapped to [-π, π]. */
  M: number;
}

export type Vec3 = [number, number, number];

function wrapPi(x: number): number {
  x %= TAU;
  if (x > Math.PI) x -= TAU;
  else if (x < -Math.PI) x += TAU;
  return x;
}

/** A start for a comet from far out: `sin E` as far as its cube, which has an exact solution. It lies at or under the root of the whole equation, and never past π. */
function nearParabola(M: number, e: number): number {
  const p = (2 * (1 - e)) / e, q = (3 * M) / e;
  const s = Math.cbrt(q + Math.sqrt(q * q + p * p * p));
  return s ? Math.min(Math.PI, s - p / s) : 0;
}

/**
 * Solve Kepler's equation `M = E − e·sin E` for the eccentric anomaly.
 * Newton's method, started at π for high eccentricity where it is
 * unconditionally convergent. Good to machine precision for e < 1.
 */
export function solveKepler(M: number, e: number): number {
  const m = wrapPi(M);
  const sign = m < 0 ? -1 : 1;
  const target = Math.abs(m);
  let E = e < 0.8 ? target + e * Math.sin(target) : e > 0.99 ? nearParabola(target, e) : Math.PI;
  for (let k = 0; k < 60; k++) {
    const dE = (E - e * Math.sin(E) - target) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-13) break;
  }
  return sign * E;
}

/** Mean motion in degrees per day from Kepler's third law (a in AU, mass in solar masses). */
export function meanMotion(aAu: number, centralMassSolar = 1): number {
  return (GAUSS_DEG_PER_DAY * Math.sqrt(centralMassSolar)) / Math.pow(aAu, 1.5);
}

/** Apply secular rates and advance the mean anomaly to `jd`. */
export function elementsAt(o: Orbit, jd: number, out?: Elements): Elements {
  const dt = jd - o.epochJd;
  const T = dt / DAYS_PER_CENTURY;
  const r = o.rates;
  const el = out ?? { a: 0, e: 0, i: 0, node: 0, peri: 0, M: 0 };
  el.a = o.a + (r?.a ?? 0) * T;
  el.e = Math.min(0.999, Math.max(0, o.e + (r?.e ?? 0) * T));
  el.i = (o.i + (r?.i ?? 0) * T) * DEG;
  el.node = (o.node + (r?.node ?? 0) * T) * DEG;
  el.peri = (o.peri + (r?.peri ?? 0) * T) * DEG;
  let M = (o.m0 + o.n * dt) * DEG;
  if (o.anomalyTerms) {
    for (const term of o.anomalyTerms) {
      M += term.amplitude * DEG * Math.cos(term.phase * DEG + TAU * dt / term.periodDays);
    }
  }
  el.M = wrapPi(M);
  return el;
}

/**
 * Perifocal basis in the orbit's reference frame: `P` points at periapsis,
 * `Q` is 90° ahead in the direction of motion. A point on the orbit is
 * `a(cos E − e)·P + a√(1−e²)·sin E·Q`.
 */
export function perifocalBasis(el: Elements, P: Vec3, Q: Vec3): void {
  const co = Math.cos(el.node);
  const so = Math.sin(el.node);
  const cw = Math.cos(el.peri);
  const sw = Math.sin(el.peri);
  const ci = Math.cos(el.i);
  const si = Math.sin(el.i);
  P[0] = co * cw - so * sw * ci;
  P[1] = so * cw + co * sw * ci;
  P[2] = sw * si;
  Q[0] = -co * sw - so * cw * ci;
  Q[1] = -so * sw + co * cw * ci;
  Q[2] = cw * si;
}

/** Position on the orbit at eccentric anomaly `E`, written into `out` at `offset`. */
export function pointAtE(
  el: Elements,
  P: Vec3,
  Q: Vec3,
  E: number,
  out: ArrayLike<number> & { [k: number]: number },
  offset = 0,
): void {
  const x = el.a * (Math.cos(E) - el.e);
  const y = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  out[offset] = x * P[0] + y * Q[0];
  out[offset + 1] = x * P[1] + y * Q[1];
  out[offset + 2] = x * P[2] + y * Q[2];
}

/** Position at `jd` in the orbit's reference frame, AU. */
export function orbitPosition(o: Orbit, jd: number): Vec3 {
  const el = elementsAt(o, jd);
  const P: Vec3 = [0, 0, 0];
  const Q: Vec3 = [0, 0, 0];
  perifocalBasis(el, P, Q);
  const out: Vec3 = [0, 0, 0];
  pointAtE(el, P, Q, solveKepler(el.M, el.e), out);
  return out;
}

/** Mean sidereal period. Apsidal motion changes the time to return to a
 * fixed longitude. For retrograde orbits the node counts in reverse. */
export function periodDays(o: Orbit): number {
  const node = o.rates?.node ?? 0;
  const apsidalRate = (o.rates?.peri ?? 0) + (o.i > 90 ? -node : node);
  return 360 / Math.abs(o.n + apsidalRate / DAYS_PER_CENTURY);
}
