import { AU_KM, SECONDS_PER_DAY } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { SystemLayout } from '../astro/layout';
import type { StarSystem } from '../astro/types';

// km³ / (kg s²). Ship coordinates and velocities are heliocentric, in km and km/s.
const G = 6.6743e-20;
export interface State {
  position: Vec3;
  velocity: Vec3;
  elapsed: number;
  impact: string | null;
}

export const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const positionAt = (positions: Float64Array, i: number): Vec3 => [
  positions[i] * AU_KM,
  positions[i + 1] * AU_KM,
  positions[i + 2] * AU_KM,
];

/** First intersection of the relative motion segment with a spherical surface. */
export function surfaceCrossing(x: number, y: number, z: number, dx: number, dy: number, dz: number, radius: number) {
  const c = x * x + y * y + z * z - radius * radius;
  if (c <= 0) return 0;
  const b = x * dx + y * dy + z * dz;
  if (b >= 0) return Infinity;
  const a = dx * dx + dy * dy + dz * dz;
  const d = b * b - a * c;
  if (d < 0) return Infinity;
  const t = c / (-b + Math.sqrt(d));
  return t <= 1 ? t : Infinity;
}

// Three-stage Gauss–Legendre collocation. For p''=a(t,p), eliminating the
// stage velocities gives the position coefficients A² and b[j]*(1-c[j]).
const root = Math.sqrt(15);
const nodes = [0.5 - root / 10, 0.5, 0.5 + root / 10];
const weights = [5 / 18, 4 / 9, 5 / 18];
const A = [
  [5 / 36, 2 / 9 - root / 15, 5 / 36 - root / 30],
  [5 / 36 + root / 24, 2 / 9, 5 / 36 - root / 24],
  [5 / 36 + root / 30, 2 / 9 + root / 15, 5 / 36],
];
const positionWeights = A.map((row) => nodes.map((_, j) => row.reduce((sum, w, k) => sum + w * A[k][j], 0)));

export type StepCache = Map<number, { seconds: number; positions: Float64Array[] }>;

/** One ephemeris cursor per simulation or forecast. Keep it at the state's time between steps. */
export class Propagator {
  readonly layout: SystemLayout;
  readonly mu: number[];
  private readonly previous: Float64Array;
  private readonly delta: Vec3 = [0, 0, 0];
  private readonly stages: Vec3[] = nodes.map(() => [0, 0, 0]);
  private readonly positions: Vec3[] = nodes.map(() => [0, 0, 0]);

  constructor(
    system: StarSystem,
    readonly epoch: number,
  ) {
    this.layout = new SystemLayout(system);
    this.mu = this.layout.nodes.map(({ body }) => (body.massKg ?? 0) * G);
    this.previous = new Float64Array(this.layout.abs.length);
    this.seek(0);
  }

  seek(elapsed: number) {
    const jd = this.epoch + elapsed / SECONDS_PER_DAY;
    if (this.layout.jd !== jd) this.layout.updatePositions(jd);
  }

  position(offset: number) {
    return positionAt(this.layout.abs, offset);
  }

  /** Estimate the velocity of the body from its own ephemeris, including parent motion. */
  velocity(offset: number, elapsed: number): Vec3 {
    return this.velocities([offset], elapsed)[0];
  }

  /** Sample any number of bodies at the same instant with one pair of ephemerides. */
  velocities(offsets: readonly number[], elapsed: number): Vec3[] {
    const jd = this.epoch + elapsed / SECONDS_PER_DAY;
    const dt = 10 / SECONDS_PER_DAY;
    this.layout.updatePositions(jd - dt);
    const before = offsets.map((offset) => positionAt(this.layout.abs, offset));
    this.layout.updatePositions(jd + dt);
    const seconds = (jd + dt - (jd - dt)) * SECONDS_PER_DAY;
    const velocities = offsets.map((offset, i): Vec3 => {
      const delta = subtract(positionAt(this.layout.abs, offset), before[i]);
      return [delta[0] / seconds, delta[1] / seconds, delta[2] / seconds];
    });
    this.layout.updatePositions(jd);
    return velocities;
  }

  /** Same inertial acceleration used by every collocation stage, km/s². */
  accelerationAt(position: Vec3, elapsed: number) {
    this.seek(elapsed);
    const acceleration: Vec3 = [0, 0, 0];
    this.gravity(position, this.layout.abs, acceleration);
    return acceleration;
  }

  // A body follows the system ephemeris. Differentiate its own motion
  // (including the parent's) instead of applying self-gravity at its centre.
  bodyAcceleration(offset: number, elapsed: number): Vec3 {
    const dt = 30;
    const before = this.velocity(offset, elapsed - dt);
    const after = this.velocity(offset, elapsed + dt);
    this.seek(elapsed);
    return after.map((v, i) => (v - before[i]) / (2 * dt)) as Vec3;
  }

  private gravity(p: Vec3, bodies: Float64Array, acceleration: Vec3) {
    for (let i = 0; i < this.mu.length; i++) {
      if (!this.mu[i]) continue;
      const x = bodies[3 * i] * AU_KM - p[0];
      const y = bodies[3 * i + 1] * AU_KM - p[1];
      const z = bodies[3 * i + 2] * AU_KM - p[2];
      const r2 = Math.max(1e-12, x * x + y * y + z * z);
      const factor = this.mu[i] / (r2 * Math.sqrt(r2));
      acceleration[0] += x * factor;
      acceleration[1] += y * factor;
      acceleration[2] += z * factor;
    }
  }

  /** Cache only the three interior ephemerides of a fixed step when the
   * shooting solver is revisiting the same dates with different thrusts. */
  private interior(elapsed: number, seconds: number, cache?: StepCache) {
    const prior = cache?.get(elapsed);
    if (prior?.seconds === seconds) return prior.positions;
    const positions = nodes.map((c) => {
      this.seek(elapsed + c * seconds);
      return this.layout.abs.slice();
    });
    cache?.set(elapsed, { seconds, positions });
    return positions;
  }

  /** Test a high-frequency physics tick against the same surfaces as step(). */
  impactAt(position: Vec3) {
    for (const { body, index } of this.layout.nodes) {
      const o = index * 3;
      const x = position[0] - this.layout.abs[o] * AU_KM;
      const y = position[1] - this.layout.abs[o + 1] * AU_KM;
      const z = position[2] - this.layout.abs[o + 2] * AU_KM;
      if (x * x + y * y + z * z <= body.radiusKm ** 2) return body.name;
    }
    return null;
  }

  /** Pick an orbital reference for instruments, never a cutoff for physics.
   * Keep the ephemeris cursor at the time of the supplied position. */
  orbitalHost(position: Vec3, sites: readonly number[]) {
    let strongest = 1e-12;
    let host: number | undefined;
    for (const i of sites) {
      const r = subtract(position, this.position(3 * i));
      const gradient = this.mu[i] / Math.hypot(...r) ** 3;
      if (gradient > strongest) {
        strongest = gradient;
        host = i;
      }
    }
    return host;
  }

  /** Coast a live state to a later simulation time, including after reload.
   * Resolve close approaches on a fraction of the local dynamical time.
   * A fixed large warp step could cut straight through a parking orbit. */
  coast(state: State, until: number) {
    this.seek(state.elapsed);
    while (!state.impact && state.elapsed < until) {
      let dt = Math.min(until - state.elapsed, 3600);
      for (let i = 0; i < this.mu.length; i++) {
        if (!this.mu[i]) continue;
        const r = Math.hypot(
          this.layout.abs[i * 3] * AU_KM - state.position[0],
          this.layout.abs[i * 3 + 1] * AU_KM - state.position[1],
          this.layout.abs[i * 3 + 2] * AU_KM - state.position[2],
        );
        dt = Math.min(dt, Math.max(1, Math.sqrt(r ** 3 / this.mu[i]) * 0.06));
      }
      this.step(state, dt);
    }
    return state;
  }

  /** Sixth-order step with a constant applied acceleration.
   * Position-only forces converge two powers of h per correction. */
  step(state: State, seconds: number, thrustX = 0, thrustY = 0, thrustZ = 0, cache?: StepCache) {
    const { position: p, velocity: v } = state;
    const { abs, nodes: bodies } = this.layout;
    const old = this.previous;
    old.set(abs);
    const times = this.interior(state.elapsed, seconds, cache);
    const h2 = seconds * seconds;
    const { stages, positions, delta } = this;
    for (let i = 0; i < 3; i++) {
      const dt = nodes[i] * seconds;
      for (let k = 0; k < 3; k++) positions[i][k] = p[k] + v[k] * dt;
    }
    for (let iteration = 0; iteration < 4; iteration++) {
      for (let i = 0; i < 3; i++) {
        const a = stages[i];
        a[0] = thrustX;
        a[1] = thrustY;
        a[2] = thrustZ;
        this.gravity(positions[i], times[i], a);
      }
      if (iteration === 3) break;
      for (let i = 0; i < 3; i++) {
        const w = positionWeights[i];
        for (let k = 0; k < 3; k++) {
          const correction = w[0] * stages[0][k] + w[1] * stages[1][k] + w[2] * stages[2][k];
          positions[i][k] = p[k] + v[k] * nodes[i] * seconds + h2 * correction;
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      delta[k] = v[k] * seconds;
      for (let i = 0; i < 3; i++) delta[k] += h2 * weights[i] * (1 - nodes[i]) * stages[i][k];
    }
    this.seek(state.elapsed + seconds);
    let fraction = 1;
    for (const { body, index } of bodies) {
      const o = 3 * index;
      const t = surfaceCrossing(
        p[0] - old[o] * AU_KM,
        p[1] - old[o + 1] * AU_KM,
        p[2] - old[o + 2] * AU_KM,
        delta[0] - (abs[o] - old[o]) * AU_KM,
        delta[1] - (abs[o + 1] - old[o + 1]) * AU_KM,
        delta[2] - (abs[o + 2] - old[o + 2]) * AU_KM,
        body.radiusKm,
      );
      if (t <= fraction) {
        fraction = t;
        state.impact = body.name;
      }
    }
    for (let k = 0; k < 3; k++) {
      p[k] += delta[k] * fraction;
      for (let i = 0; i < 3; i++) v[k] += seconds * fraction * weights[i] * stages[i][k];
    }
    state.elapsed += seconds * fraction;
    if (state.impact) this.seek(state.elapsed);
  }
}
