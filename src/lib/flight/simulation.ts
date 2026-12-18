import { SECONDS_PER_DAY, TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import type { Body, StarSystem } from '../astro/types';
import { Attitude } from './attitude';
import { type Control, FORECAST_STEPS, MAX_THRUST, TRAIL_POINTS, launchable } from './controls';
import type { LunarPlan } from './lunar';
import { Propagator, type State, subtract } from './propagator';

const TURN_RATE = 2.6; // radians per real second
const MAX_STEP = 10; // simulated seconds
export interface Prediction {
  points: Vec3[];
  impact: string | null;
  seconds: number;
}

const length = (p: Vec3) => Math.hypot(...p);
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
  readonly lunarTrail: Vec3[] = [];
  readonly controls = new Set<Control>();
  readonly attitude = new Attitude(Math.PI / 3);
  get heading() {
    return this.attitude.heading;
  }
  prograde = true;
  throttle = 0.75;
  rate: number = 120;
  paused = false;

  readonly gravity: Propagator;
  private readonly offset: number;
  private lastSample = 0;
  private previousRate = 120;
  transfer: { plan: LunarPlan; phase: 'waiting' | 'coasting' | 'arrived' } | null = null;

  constructor(
    system: StarSystem,
    referenceId: string,
    readonly epoch: number,
  ) {
    this.gravity = new Propagator(system, epoch);
    const index = this.gravity.layout.indexOf(referenceId);
    this.reference = this.gravity.layout.nodes[index]?.body;
    if (!this.reference || !launchable(this.reference)) throw new Error('Choose a planet or the Moon');
    this.offset = index * 3;
    this.launchRadius = Math.max(2.15 * this.reference.radiusKm, (this.reference.rings?.outerKm ?? 0) * 1.2);
    const speed = Math.sqrt(this.gravity.mu[index] / this.launchRadius);
    this.period = (TAU * this.launchRadius) / speed;
    const position = this.gravity.position(this.offset);
    const velocity = this.gravity.velocity(this.offset, 0);
    position[0] += this.launchRadius * Math.sin(this.heading);
    position[1] -= this.launchRadius * Math.cos(this.heading);
    velocity[0] += speed * Math.cos(this.heading);
    velocity[1] += speed * Math.sin(this.heading);
    this.state = { position, velocity, elapsed: 0, impact: null };
    this.recordPosition();
  }

  get jd() {
    return this.epoch + this.state.elapsed / SECONDS_PER_DAY;
  }

  get burn() {
    if (this.paused || this.state.impact) return 0;
    return (Number(this.controls.has('thrust')) - Number(this.controls.has('reverse'))) * this.throttle;
  }

  relativePosition(state = this.state) {
    return subtract(state.position, this.gravity.position(this.offset));
  }

  relativeVelocity() {
    return subtract(this.state.velocity, this.gravity.velocity(this.offset, this.state.elapsed));
  }

  moonRelative(state = this.state) {
    const index = this.gravity.layout.indexOf('moon');
    return subtract(state.position, this.gravity.position(index * 3));
  }

  private recordPosition() {
    this.trail.push(this.relativePosition());
    if (this.reference.id === 'earth') this.lunarTrail.push(this.moonRelative());
    if (this.trail.length > TRAIL_POINTS) {
      this.trail.shift();
      this.lunarTrail.shift();
    }
  }

  execute(plan: LunarPlan) {
    if (this.reference.id !== 'earth' || this.state.impact || plan.departure < this.state.elapsed) return;
    this.previousRate = this.rate;
    this.controls.clear();
    this.transfer = { plan, phase: 'waiting' };
    this.prograde = true;
    this.paused = false;
    this.rate = 18000;
  }

  cancelTransfer() {
    if (this.transfer) this.rate = this.previousRate;
    this.transfer = null;
  }

  /** Resolve the scheduled impulse and the end of the coast at exact simulated times. */
  private transferEvents() {
    const transfer = this.transfer;
    if (!transfer || this.state.impact) return;
    const { plan } = transfer;
    if (transfer.phase === 'waiting' && this.state.elapsed >= plan.departure) {
      for (let k = 0; k < 3; k++) this.state.velocity[k] += plan.deltaV[k];
      transfer.phase = 'coasting';
    }
    if (transfer.phase === 'coasting' && this.state.elapsed >= plan.encounter) {
      transfer.phase = 'arrived';
      this.rate = this.previousRate;
      this.paused = true;
      this.controls.clear();
    }
  }

  /** Real seconds for the controls, simulated seconds for translation. */
  advance(realSeconds: number) {
    if (this.paused || this.state.impact) return;
    const dt = Math.min(0.1, Math.max(0, realSeconds));
    const axis = (plus: Control, minus: Control) => Number(this.controls.has(plus)) - Number(this.controls.has(minus));
    const yaw = axis('left', 'right');
    const pitch = axis('pitchUp', 'pitchDown');
    const roll = axis('rollRight', 'rollLeft');
    if (yaw || pitch) this.prograde = false;
    const accel = this.burn * MAX_THRUST;
    if (accel || this.transfer?.phase === 'arrived') this.cancelTransfer();
    const finish = this.state.elapsed + dt * this.rate;
    this.transferEvents();
    while (this.state.elapsed < finish && !this.paused) {
      const t = this.transfer;
      const event = t ? (t.phase === 'waiting' ? t.plan.departure : t.plan.encounter) : Infinity;
      const seconds = Math.min(MAX_STEP, Math.min(event, finish) - this.state.elapsed);
      const halfTurn = (seconds * TURN_RATE) / (2 * this.rate);
      // Keep high-warp burns aligned even when several substeps share one frame.
      if (this.prograde && accel) this.alignPrograde();
      this.attitude.rotate(pitch * halfTurn, yaw * halfTurn, roll * halfTurn);
      const nose = this.attitude.forward;
      this.gravity.step(this.state, seconds, accel * nose.x, accel * nose.y, accel * nose.z);
      this.attitude.rotate(pitch * halfTurn, yaw * halfTurn, roll * halfTurn);
      this.transferEvents();
      if (this.state.elapsed - this.lastSample >= this.period / FORECAST_STEPS || this.state.impact) {
        this.lastSample = this.state.elapsed;
        this.recordPosition();
      }
      if (this.state.impact) {
        this.controls.clear();
        this.cancelTransfer();
        break;
      }
    }
    if (this.prograde) this.alignPrograde();
  }

  private alignPrograde() {
    this.attitude.align(this.relativeVelocity());
  }

  /** Forecast one launch period with engines off, in the moving reference frame. */
  predict(lunar = false): Prediction {
    const state: State = {
      ...this.state,
      position: [...this.state.position],
      velocity: [...this.state.velocity],
    };
    const sample = () => (lunar ? this.moonRelative(state) : this.relativePosition(state));
    const points = [sample()];
    for (let i = 0; i < FORECAST_STEPS && !state.impact; i++) {
      this.gravity.step(state, this.period / FORECAST_STEPS);
      points.push(sample());
    }
    this.gravity.seek(this.state.elapsed);
    return { points, impact: state.impact, seconds: state.elapsed - this.state.elapsed };
  }

  telemetry() {
    const pos = this.relativePosition();
    const velocity = this.relativeVelocity();
    const r = length(pos);
    const speed = length(velocity);
    const mu = this.gravity.mu[this.offset / 3];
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
      ...this.attitude.angles(),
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
