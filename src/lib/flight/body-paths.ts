import type { Vec3 } from '../astro/kepler';
import type { Propagator } from './propagator';

// Three-stage Gauss–Legendre, the same step as Propagator.step.
const root = Math.sqrt(15);
const nodes = [0.5 - root / 10, 0.5, 0.5 + root / 10];
const weights = [5 / 18, 4 / 9, 5 / 18];
const A = [
  [5 / 36, 2 / 9 - root / 15, 5 / 36 - root / 30],
  [5 / 36 + root / 24, 2 / 9, 5 / 36 - root / 24],
  [5 / 36 + root / 30, 2 / 9 + root / 15, 5 / 36],
];
const W = A.map((row) => nodes.map((_, j) => row.reduce((sum, w, k) => sum + w * A[k][j], 0)));

/** A ship on the splines: position and velocity in km and km/s, then the time in seconds. */
export type Fix = Float64Array;

/** The paths of the bodies that pull on a ship, as cubic splines over one trip.
 *
 * A search flies the same trip hundreds of times. Asking the ephemeris where
 * forty worlds are costs far more than their pull does, so ask once per knot
 * and let every trial share the answer. The final course is always flown again
 * on the ephemeris itself. */
export class BodyPaths {
  readonly mu: Float64Array;
  /** Position in the layout of each body that is followed. */
  readonly bodies: number[];
  private readonly count: number;
  private readonly p: Float64Array;
  private readonly v: Float64Array;
  private readonly at: Float64Array[];
  private readonly pull = new Float64Array(9);
  private readonly stage = new Float64Array(9);

  constructor(
    gravity: Propagator,
    readonly from: number,
    readonly until: number,
    keep: readonly number[],
    readonly knot = Math.max(300, Math.min(7200, (until - from) / 240)),
  ) {
    // Small moons and asteroids pull less than the splines are worth here.
    this.bodies = gravity.mu.flatMap((mu, i) => (mu > 1000 || keep.includes(i) ? [i] : []));
    this.mu = Float64Array.from(this.bodies, (i) => gravity.mu[i]);
    const n = this.bodies.length;
    this.count = Math.ceil((until - from) / knot) + 1;
    const width = 3 * n;
    // Two knots beyond each end give every kept knot a central difference.
    const raw = new Float64Array(width * (this.count + 4));
    for (let k = 0; k < this.count + 4; k++) {
      gravity.seek(from + (k - 2) * knot);
      this.bodies.forEach((body, b) => raw.set(gravity.position(3 * body), k * width + 3 * b));
    }
    this.p = raw.subarray(2 * width, (this.count + 2) * width);
    this.v = new Float64Array(width * this.count);
    for (let i = 0; i < this.v.length; i++) {
      const j = i + 2 * width;
      this.v[i] = (raw[j - 2 * width] - 8 * raw[j - width] + 8 * raw[j + width] - raw[j + 2 * width]) / (12 * knot);
    }
    this.at = nodes.map(() => new Float64Array(width));
  }

  index(body: number) {
    return this.bodies.indexOf(body);
  }

  private place(t: number, out: Float64Array, first = 0, last = this.mu.length) {
    const { knot, p, v } = this;
    const width = 3 * this.mu.length;
    const k = Math.max(0, Math.min(this.count - 2, Math.floor((t - this.from) / knot)));
    const u = (t - this.from) / knot - k;
    const w = 1 - u;
    const a = w * w * (1 + 2 * u),
      b = u * w * w * knot,
      c = u * u * (3 - 2 * u),
      d = -u * u * w * knot;
    for (let i = 3 * first; i < 3 * last; i++) {
      const j = k * width + i;
      out[i - 3 * first] = a * p[j] + b * v[j] + c * p[j + width] + d * v[j + width];
    }
  }

  private readonly one = new Float64Array(3);
  position(b: number, t: number): Vec3 {
    this.place(t, this.one, b, b + 1);
    return [this.one[0], this.one[1], this.one[2]];
  }

  velocity(b: number, t: number): Vec3 {
    const { knot, p, v } = this;
    const width = 3 * this.mu.length;
    const k = Math.max(0, Math.min(this.count - 2, Math.floor((t - this.from) / knot)));
    const u = (t - this.from) / knot - k;
    const a = (6 * u * (u - 1)) / knot,
      c = 1 + u * (3 * u - 4),
      d = u * (3 * u - 2);
    const out: Vec3 = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const j = k * width + 3 * b + i;
      out[i] = a * (p[j] - p[j + width]) + c * v[j] + d * v[j + width];
    }
    return out;
  }

  /** The longest step that still follows the tightest curve near a fix. */
  reach(fix: Fix, fraction: number) {
    const here = this.at[0];
    this.place(fix[6], here);
    let least = Infinity;
    for (let b = 0; b < this.mu.length; b++) {
      if (!this.mu[b]) continue;
      const x = fix[0] - here[3 * b],
        y = fix[1] - here[3 * b + 1],
        z = fix[2] - here[3 * b + 2];
      const r2 = x * x + y * y + z * z;
      const rate = (r2 * Math.sqrt(r2)) / this.mu[b];
      if (rate < least) least = rate;
    }
    return fraction * Math.sqrt(least);
  }

  /** One sixth-order step under gravity and a constant thrust in km/s². */
  step(fix: Fix, h: number, tx = 0, ty = 0, tz = 0) {
    const { at, mu, pull, stage } = this;
    const n = mu.length;
    const t = fix[6];
    for (let i = 0; i < 3; i++) {
      this.place(t + nodes[i] * h, at[i]);
      for (let k = 0; k < 3; k++) stage[3 * i + k] = fix[k] + fix[3 + k] * nodes[i] * h;
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < 3; i++) {
        const body = at[i];
        const px = stage[3 * i],
          py = stage[3 * i + 1],
          pz = stage[3 * i + 2];
        let ax = tx,
          ay = ty,
          az = tz;
        for (let b = 0; b < n; b++) {
          const x = body[3 * b] - px,
            y = body[3 * b + 1] - py,
            z = body[3 * b + 2] - pz;
          const r2 = x * x + y * y + z * z + 1e-12;
          const f = mu[b] / (r2 * Math.sqrt(r2));
          ax += x * f;
          ay += y * f;
          az += z * f;
        }
        pull[3 * i] = ax;
        pull[3 * i + 1] = ay;
        pull[3 * i + 2] = az;
      }
      if (pass === 3) break;
      for (let i = 0; i < 3; i++) {
        const w = W[i];
        for (let k = 0; k < 3; k++)
          stage[3 * i + k] =
            fix[k] + fix[3 + k] * nodes[i] * h + h * h * (w[0] * pull[k] + w[1] * pull[3 + k] + w[2] * pull[6 + k]);
      }
    }
    for (let k = 0; k < 3; k++) {
      let dp = 0,
        dv = 0;
      for (let i = 0; i < 3; i++) {
        dp += weights[i] * (1 - nodes[i]) * pull[3 * i + k];
        dv += weights[i] * pull[3 * i + k];
      }
      fix[k] += h * fix[3 + k] + h * h * dp;
      fix[3 + k] += h * dv;
    }
    fix[6] = t + h;
  }
}
