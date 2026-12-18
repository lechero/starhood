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

/** One ephemeris cursor per simulation or forecast. Keep it at the state's time between steps. */
export class Propagator {
  readonly layout: SystemLayout;
  readonly mu: number[];
  private readonly previous: Float64Array;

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
    this.layout.updatePositions(this.epoch + elapsed / SECONDS_PER_DAY);
  }

  position(offset: number) {
    return positionAt(this.layout.abs, offset);
  }

  /** Estimate the velocity of the body from its own ephemeris, including parent motion. */
  velocity(offset: number, elapsed: number): Vec3 {
    const jd = this.epoch + elapsed / SECONDS_PER_DAY;
    const dt = 10 / SECONDS_PER_DAY;
    this.layout.updatePositions(jd - dt);
    const before = positionAt(this.layout.abs, offset);
    this.layout.updatePositions(jd + dt);
    const delta = subtract(positionAt(this.layout.abs, offset), before);
    this.layout.updatePositions(jd);
    const seconds = (jd + dt - (jd - dt)) * SECONDS_PER_DAY;
    return [delta[0] / seconds, delta[1] / seconds, delta[2] / seconds];
  }

  private gravity(p: Vec3): Vec3 {
    const bodies = this.layout.abs;
    const acceleration: Vec3 = [0, 0, 0];
    for (let i = 0; i < this.mu.length; i++) {
      if (!this.mu[i]) continue;
      const x = bodies[3 * i] * AU_KM - p[0];
      const y = bodies[3 * i + 1] * AU_KM - p[1];
      const z = bodies[3 * i + 2] * AU_KM - p[2];
      const r2 = x * x + y * y + z * z;
      const factor = this.mu[i] / (r2 * Math.sqrt(r2));
      acceleration[0] += x * factor;
      acceleration[1] += y * factor;
      acceleration[2] += z * factor;
    }
    return acceleration;
  }

  /** Velocity Verlet with a constant applied acceleration over this substep. */
  step(state: State, seconds: number, thrustX = 0, thrustY = 0, thrustZ = 0) {
    const { position: p, velocity: v } = state;
    const a = this.gravity(p);
    v[0] += (a[0] + thrustX) * seconds * 0.5;
    v[1] += (a[1] + thrustY) * seconds * 0.5;
    v[2] += (a[2] + thrustZ) * seconds * 0.5;

    const { abs, nodes } = this.layout;
    const old = this.previous;
    old.set(abs);
    this.seek(state.elapsed + seconds);
    let fraction = 1;
    for (const { body, index } of nodes) {
      const o = 3 * index;
      const t = surfaceCrossing(
        p[0] - old[o] * AU_KM,
        p[1] - old[o + 1] * AU_KM,
        p[2] - old[o + 2] * AU_KM,
        v[0] * seconds - (abs[o] - old[o]) * AU_KM,
        v[1] * seconds - (abs[o + 1] - old[o + 1]) * AU_KM,
        v[2] * seconds - (abs[o + 2] - old[o + 2]) * AU_KM,
        body.radiusKm,
      );
      if (t <= fraction) {
        fraction = t;
        state.impact = body.name;
      }
    }
    for (let k = 0; k < 3; k++) p[k] += v[k] * seconds * fraction;
    state.elapsed += seconds * fraction;
    if (state.impact) {
      this.seek(state.elapsed);
      return;
    }
    const b = this.gravity(p);
    v[0] += (b[0] + thrustX) * seconds * 0.5;
    v[1] += (b[1] + thrustY) * seconds * 0.5;
    v[2] += (b[2] + thrustZ) * seconds * 0.5;
  }
}
