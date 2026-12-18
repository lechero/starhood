import type { Vec3 } from '../astro/kepler';
import { G } from './controls';
import { Propagator, type State, subtract, surfaceCrossing } from './propagator';

// Fictional game units. A missile inherits its launcher's inertial motion,
// then uses its own drive and propellant, independent of the ship's tank.
export const MISSILE_G = 32;
export const MISSILE_FUEL = 200;
export const MISSILE_LIFE = 7200;
export const MISSILE_RANGE = 450_000;
const DRY_MASS = 100;
const EXHAUST = 110;
const HIT_RADIUS = 180;

export interface FlightPoint {
  position: Vec3;
  earth: Vec3;
}

export type Outcome = 'hit' | 'surface' | 'expired';

export class Missile {
  readonly state: State;
  readonly trail: FlightPoint[] = [];
  readonly expires: number;
  fuel = MISSILE_FUEL;
  thrust = 0;
  private aim: Vec3;
  private drift: Vec3;
  private previous: Vec3;
  private observed: number;
  private projection: FlightPoint[] | undefined;

  constructor(
    readonly number: number,
    readonly owner: number,
    readonly target: number,
    start: State,
    aim: Vec3,
    earth: Vec3,
  ) {
    this.state = { ...start, position: [...start.position], velocity: [...start.velocity] };
    this.aim = [...aim];
    this.drift = [...start.velocity];
    this.previous = [...aim];
    this.observed = start.elapsed;
    this.expires = start.elapsed + MISSILE_LIFE;
    this.trail.push({ position: [...start.position], earth });
  }

  /** Two-minute coast preview from the current state. The projection uses
   * a separate gravity cursor and contains no target or guidance information. */
  forecast(gravity: Propagator) {
    if (this.projection) return this.projection;
    const state: State = { ...this.state, position: [...this.state.position], velocity: [...this.state.velocity] };
    const end = Math.min(state.elapsed + 120, this.expires);
    const earth = 3 * gravity.layout.indexOf('earth');
    gravity.seek(state.elapsed);
    const path: FlightPoint[] = [];
    while (!state.impact && state.elapsed < end) {
      gravity.step(state, Math.min(10, end - state.elapsed));
      path.push({ position: [...state.position], earth: gravity.position(earth) });
    }
    this.projection = path;
    return path;
  }

  /** Arcade steering follows reported motion. In the dark the last fix
   * drifts at its measured velocity. The true position is used for impacts. */
  step(gravity: Propagator, now: number, target: Vec3, tracked: boolean, earth: Vec3): Outcome | null {
    const { state } = this;
    const dt = now - state.elapsed;
    if (dt <= 0) return null;
    this.projection = undefined;
    if (tracked) {
      for (let i = 0; i < 3; i++) this.drift[i] = (target[i] - this.aim[i]) / (now - this.observed);
      this.aim = [...target];
      this.observed = now;
    }
    const offset = subtract(this.aim, state.position);
    for (let i = 0; i < 3; i++) offset[i] += this.drift[i] * (state.elapsed - this.observed);
    const distance = Math.max(1, Math.hypot(...offset));
    const drive = subtract(this.drift, state.velocity);
    for (let i = 0; i < 3; i++) drive[i] += (offset[i] * 78) / distance;
    const wanted = Math.hypot(...drive);
    // Coast after the initial boost, retaining fuel for a close approach.
    const coast = distance > 50_000 && wanted < 12;
    const dv = coast ? 0 : Math.min(wanted, MISSILE_G * G * dt, EXHAUST * Math.log1p(this.fuel / DRY_MASS));
    const scale = dv / (dt * Math.max(1e-10, wanted));
    this.thrust = dv / dt / G;
    this.fuel = Math.max(0, this.fuel + (DRY_MASS + this.fuel) * Math.expm1(-dv / EXHAUST));
    if (this.fuel < 1e-8) this.fuel = 0;
    const before = subtract(state.position, this.previous);
    gravity.seek(state.elapsed);
    gravity.step(state, dt, drive[0] * scale, drive[1] * scale, drive[2] * scale);
    const fraction = (state.elapsed - now + dt) / dt;
    const delta = subtract(state.position, target);
    for (let i = 0; i < 3; i++) delta[i] += (1 - fraction) * (target[i] - this.previous[i]) - before[i];
    this.previous = [...target];
    this.trail.push({ position: [...state.position], earth });
    if (this.trail.length > 120) this.trail.shift();
    if (surfaceCrossing(...before, ...delta, HIT_RADIUS) <= 1) return 'hit';
    if (state.impact) return 'surface';
    if (now >= this.expires) return 'expired';
    return null;
  }
}
