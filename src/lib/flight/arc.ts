import type { Vec3 } from '../astro/kepler';

// The coast that joins two places about a world in a set time, known as
// Lambert's problem. Solved in universal variables, so that an ellipse and a
// hyperbola are the same case, by halving the interval until the time fits.

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

function stumpff(psi: number): [number, number] {
  if (psi > 1e-4) {
    const s = Math.sqrt(psi);
    return [(1 - Math.cos(s)) / psi, (s - Math.sin(s)) / (psi * s)];
  }
  if (psi < -1e-4) {
    const s = Math.sqrt(-psi);
    return [(1 - Math.cosh(s)) / psi, (Math.sinh(s) - s) / (-psi * s)];
  }
  return [1 / 2 - psi / 24, 1 / 6 - psi / 120];
}

export interface Arc {
  /** Velocity at either end, about the world. */
  leave: Vec3;
  arrive: Vec3;
  /** Closest the coast comes to the middle of the world. */
  lowest: number;
}

/** From `a` to `b` in `seconds`, the short way round or the long one. */
export function arcBetween(a: Vec3, b: Vec3, seconds: number, mu: number, long = false): Arc | undefined {
  const [ra, rb] = [size(a), size(b)];
  const cosine = Math.max(-1, Math.min(1, dot(a, b) / (ra * rb)));
  const A = (long ? -1 : 1) * Math.sqrt(ra * rb * (1 + cosine));
  // Straight across the middle there is no telling which plane it is in.
  if (Math.abs(A) < 1e-6 * ra || !(seconds > 0)) return;
  let low = -1200,
    high = 4 * Math.PI ** 2;
  let y = 0;
  for (let i = 0; i < 70; i++) {
    const psi = (low + high) / 2;
    const [c2, c3] = stumpff(psi);
    y = ra + rb + (A * (psi * c3 - 1)) / Math.sqrt(c2);
    const time = y < 0 ? -1 : (Math.sqrt(y / c2) ** 3 * c3 + A * Math.sqrt(y)) / Math.sqrt(mu);
    if (time < seconds) low = psi;
    else high = psi;
  }
  if (!(y > 0)) return;
  const f = 1 - y / ra;
  const g = A * Math.sqrt(y / mu);
  const gdot = 1 - y / rb;
  const leave = b.map((x, i) => (x - f * a[i]) / g) as Vec3;
  const arrive = b.map((x, i) => (gdot * x - a[i]) / g) as Vec3;
  if (!leave.every(Number.isFinite) || !arrive.every(Number.isFinite)) return;
  // It comes lower than both ends only if it goes past its lowest point.
  const spin = size([
    a[1] * leave[2] - a[2] * leave[1],
    a[2] * leave[0] - a[0] * leave[2],
    a[0] * leave[1] - a[1] * leave[0],
  ]);
  const energy = dot(leave, leave) / 2 - mu / ra;
  const parameter = (spin * spin) / mu;
  const eccentricity = Math.sqrt(Math.max(0, 1 + (2 * energy * spin * spin) / (mu * mu)));
  const turn = 2 * Math.PI;
  const start = (Math.atan2(Math.sqrt(parameter / mu) * dot(a, leave), parameter - ra) + turn) % turn;
  const swept = long ? turn - Math.acos(cosine) : Math.acos(cosine);
  const dips = start + swept >= turn;
  return { leave, arrive, lowest: dips ? parameter / (1 + eccentricity) : Math.min(ra, rb) };
}
