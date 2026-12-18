import { AU_KM, SECONDS_PER_DAY, TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { SystemLayout } from '../astro/layout';
import type { Body, StarSystem } from '../astro/types';

// km³ / (kg s²). Ship coordinates and velocities are heliocentric, in km and km/s.
const G = 6.6743e-20;
const TURN_RATE = 2.6; // radians per real second
const MAX_STEP = 10; // simulated seconds
export const MAX_THRUST = 0.005; // km/s²
export const FORECAST_STEPS = 360;
export const TRAIL_POINTS = 240;
export const FLIGHT_RATES = [1, 30, 120, 600, 3000] as const;
export type Control = 'left' | 'right' | 'thrust' | 'reverse';
export const launchable = (body: Body) => !!body.massKg && (body.kind === 'planet' || body.id === 'moon');

interface State {
  position: Vec3;
  velocity: Vec3;
  elapsed: number;
  impact: string | null;
}

export interface Prediction {
  points: Vec3[];
  impact: string | null;
  seconds: number;
}

const length = (p: Vec3) => Math.hypot(...p);
const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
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

/**
 * Restricted many-body flight. The massive bodies follow the same prescribed
 * Kepler paths as the map. Only the ship is integrated numerically.
 */
export class FlightSimulation {
  readonly reference: Body;
  readonly state: State;
  readonly launchRadius: number;
  readonly period: number;
  readonly trail: Vec3[] = [];
  readonly controls = new Set<Control>();
  heading = Math.PI / 3;
  prograde = true;
  throttle = 0.75;
  rate: number = 120;
  paused = false;

  private readonly layout: SystemLayout;
  private readonly offset: number;
  private readonly mu: number[];
  private readonly previous: Float64Array;
  private lastSample = 0;

  constructor(
    system: StarSystem,
    referenceId: string,
    readonly epoch: number,
  ) {
    this.layout = new SystemLayout(system);
    const index = this.layout.indexOf(referenceId);
    this.reference = this.layout.nodes[index]?.body;
    if (!this.reference || !launchable(this.reference)) throw new Error('Choose a planet or the Moon');
    this.offset = index * 3;
    this.mu = this.layout.nodes.map(({ body }) => (body.massKg ?? 0) * G);
    this.previous = new Float64Array(this.layout.abs.length);
    this.launchRadius = Math.max(2.15 * this.reference.radiusKm, (this.reference.rings?.outerKm ?? 0) * 1.2);
    const speed = Math.sqrt(this.mu[index] / this.launchRadius);
    this.period = (TAU * this.launchRadius) / speed;
    this.layout.updatePositions(epoch);
    const position = positionAt(this.layout.abs, this.offset);
    const velocity = this.referenceVelocity(0);
    position[0] += this.launchRadius * Math.sin(this.heading);
    position[1] -= this.launchRadius * Math.cos(this.heading);
    velocity[0] += speed * Math.cos(this.heading);
    velocity[1] += speed * Math.sin(this.heading);
    this.state = { position, velocity, elapsed: 0, impact: null };
    this.trail.push(this.relativePosition());
  }

  get jd() {
    return this.epoch + this.state.elapsed / SECONDS_PER_DAY;
  }

  get burn() {
    if (this.paused || this.state.impact) return 0;
    return (Number(this.controls.has('thrust')) - Number(this.controls.has('reverse'))) * this.throttle;
  }

  relativePosition(state = this.state) {
    return subtract(state.position, positionAt(this.layout.abs, this.offset));
  }

  relativeVelocity() {
    return subtract(this.state.velocity, this.referenceVelocity(this.state.elapsed));
  }

  /** Estimate the velocity of the launch body from its own ephemeris, including parent motion. */
  private referenceVelocity(elapsed: number): Vec3 {
    const jd = this.epoch + elapsed / SECONDS_PER_DAY;
    const dt = 10 / SECONDS_PER_DAY;
    this.layout.updatePositions(jd - dt);
    const before = positionAt(this.layout.abs, this.offset);
    this.layout.updatePositions(jd + dt);
    const delta = subtract(positionAt(this.layout.abs, this.offset), before);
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
  private step(state: State, seconds: number, thrustX = 0, thrustY = 0) {
    const { position: p, velocity: v } = state;
    const a = this.gravity(p);
    v[0] += (a[0] + thrustX) * seconds * 0.5;
    v[1] += (a[1] + thrustY) * seconds * 0.5;
    v[2] += a[2] * seconds * 0.5;

    const { abs, nodes } = this.layout;
    const old = this.previous;
    old.set(abs);
    this.layout.updatePositions(this.epoch + (state.elapsed + seconds) / SECONDS_PER_DAY);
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
      this.layout.updatePositions(this.epoch + state.elapsed / SECONDS_PER_DAY);
      return;
    }
    const b = this.gravity(p);
    v[0] += (b[0] + thrustX) * seconds * 0.5;
    v[1] += (b[1] + thrustY) * seconds * 0.5;
    v[2] += b[2] * seconds * 0.5;
  }

  /** Real seconds for the controls, simulated seconds for translation. */
  advance(realSeconds: number) {
    if (this.paused || this.state.impact) return;
    const dt = Math.min(0.1, Math.max(0, realSeconds));
    const turn = Number(this.controls.has('left')) - Number(this.controls.has('right'));
    if (turn) this.prograde = false;
    const accel = this.burn * MAX_THRUST;
    const duration = dt * this.rate;
    if (duration <= 0) return;
    const steps = Math.ceil(duration / MAX_STEP);
    const halfTurn = (turn * dt * TURN_RATE) / (2 * steps);
    for (let i = 0; i < steps; i++) {
      // Keep high-warp burns aligned even when several substeps share one frame.
      if (this.prograde && accel) this.alignPrograde();
      this.heading += halfTurn;
      this.step(this.state, duration / steps, accel * Math.cos(this.heading), accel * Math.sin(this.heading));
      this.heading += halfTurn;
      if (this.state.elapsed - this.lastSample >= this.period / FORECAST_STEPS || this.state.impact) {
        this.lastSample = this.state.elapsed;
        this.trail.push(this.relativePosition());
        if (this.trail.length > TRAIL_POINTS) this.trail.shift();
      }
      if (this.state.impact) {
        this.controls.clear();
        break;
      }
    }
    if (this.prograde) this.alignPrograde();
  }

  private alignPrograde() {
    const [vx, vy] = this.relativeVelocity();
    this.heading = Math.atan2(vy, vx);
  }

  /** Forecast one launch period with engines off, in the moving reference frame. */
  predict(): Prediction {
    const state: State = {
      ...this.state,
      position: [...this.state.position],
      velocity: [...this.state.velocity],
    };
    const points = [this.relativePosition(state)];
    for (let i = 0; i < FORECAST_STEPS && !state.impact; i++) {
      this.step(state, this.period / FORECAST_STEPS);
      points.push(this.relativePosition(state));
    }
    this.layout.updatePositions(this.jd);
    return { points, impact: state.impact, seconds: state.elapsed - this.state.elapsed };
  }

  telemetry() {
    const pos = this.relativePosition();
    const velocity = this.relativeVelocity();
    const r = length(pos);
    const speed = length(velocity);
    const mu = this.mu[this.offset / 3];
    // Osculating two-body estimates give immediate feedback while burning.
    const energy = (speed * speed) / 2 - mu / r;
    const rv = pos[0] * velocity[0] + pos[1] * velocity[1] + pos[2] * velocity[2];
    const h2 = Math.max(0, r * r * speed * speed - rv * rv);
    const e = Math.sqrt(Math.max(0, 1 + (2 * energy * h2) / (mu * mu)));
    const radius = this.reference.radiusKm;
    return {
      speed,
      altitude: Math.max(0, r - radius),
      apoapsis: energy >= 0 ? null : (-mu / (2 * energy)) * (1 + e) - radius,
      periapsis: h2 / (mu * (1 + e)) - radius,
      heading: ((((this.heading / TAU) * 360) % 360) + 360) % 360,
      elapsed: this.state.elapsed,
      impact: this.state.impact,
      burn: this.burn,
      paused: this.paused,
      throttle: this.throttle,
      prograde: this.prograde,
      rate: this.rate,
    };
  }
}
