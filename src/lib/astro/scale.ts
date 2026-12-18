/**
 * The scale model: how true distances and radii become what is drawn.
 *
 * "Display units" are AU-like: in linear mode one display unit is one AU.
 * Both modes are functions of a blend in [0, 1] so a switch can animate.
 */

/** Logarithmic distance: true scale near the star, compressing outward. Slope 1 at the origin. */
export function logDistance(d: number, d0: number): number {
  return d0 * Math.log1p(d / d0);
}

/** Display distance for a true distance `d` (AU) from the primary. `blend` 0 = linear, 1 = log. */
export function displayDistance(d: number, d0: number, blend: number, edgeAu = Infinity): number {
  if (blend <= 0) return d;
  // Continue the system's radial map linearly from this boundary. This keeps
  // stellar distance ratios intact even on a logarithmic planetary map.
  if (d > edgeAu) return displayDistance(edgeAu, d0, blend) * (d / edgeAu);
  const log = logDistance(d, d0);
  return blend >= 1 ? log : d + blend * (log - d);
}

/** True distance that is drawn at display distance `y`. Inverse of {@link displayDistance}. */
export function trueDistance(y: number, d0: number, blend: number, edgeAu = Infinity): number {
  if (blend <= 0 || y <= 0) return Math.max(0, y);
  if (Number.isFinite(edgeAu)) {
    const edge = displayDistance(edgeAu, d0, blend);
    if (y > edge) return edgeAu * (y / edge);
  }
  if (blend >= 1) return d0 * Math.expm1(y / d0);
  // Monotonic in d, so bisect. The blend lies between its linear part alone
  // and the identity, which brackets the answer tightly: (1 − blend)·d ≤ y ≤ d.
  let lo = y;
  let hi = Math.min(d0 * Math.expm1(y / d0), y / (1 - blend));
  for (let k = 0; k < 100 && hi - lo > 1e-13 * hi; k++) {
    const mid = 0.5 * (lo + hi);
    if (displayDistance(mid, d0, blend) < y) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Display units per AU for things drawn around a body at true distance `d`
 * from the primary (its radius, its moons' orbits).
 *
 * This is the tangential scale of the radial map, `display(d) / d`, so a body
 * keeps its true size relative to its own orbit in either mode.
 */
export function localScale(d: number, d0: number, blend: number): number {
  return d > 1e-12 ? displayDistance(d, d0, blend) / d : 1;
}

/** Radius on the "enlarged" log scale, before the per-system fit is applied. */
export function enlargedUnits(radiusKm: number): number {
  return Math.log10(1 + radiusKm / 1000);
}

/** Moons are drawn a little smaller than this scale alone would make them, to keep moon systems readable. */
export const MOON_ENLARGED_FACTOR = 0.6;

/**
 * Enlarged orbit radius of a moon, in units of its parent's enlarged radius.
 * Log in the true ratio a/R, so Phobos (2.8 R) and Iapetus (61 R) both fit.
 */
export function enlargedMoonOrbit(aKm: number, parentRadiusKm: number): number {
  return 1 + 2.5 * Math.log10(1 + aKm / parentRadiusKm);
}

/** Interpolate across orders of magnitude: geometric rather than arithmetic. */
export function geoLerp(a: number, b: number, t: number): number {
  if (t <= 0 || a === b) return a;
  if (t >= 1) return b;
  if (a <= 0 || b <= 0) return a + (b - a) * t;
  return a * Math.pow(b / a, t);
}

/** Round to 1, 2 or 5 times a power of ten, not exceeding `x`. */
export function niceBelow(x: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const m = x / p;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p;
}
