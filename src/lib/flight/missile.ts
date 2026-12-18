import type { Vec3 } from '../astro/kepler';
import type { Battery } from './shipyard';
import { G } from './controls';
import { Propagator, type State, subtract, surfaceCrossing } from './propagator';

// Fictional game units. A missile inherits its launcher's inertial motion,
// then uses its own drive and propellant, independent of the ship's tank.
export const MISSILE_G = 32;
export const MISSILE_FUEL = 200;
export const MISSILE_LIFE = 7200;
export const MISSILE_RANGE = 450_000;
export const MISSILE_SPEED = 78;
const DRY_MASS = 100;
const EXHAUST = 110;
const HIT_RADIUS = 180;
export const MAC_SPEED = 420;
export const ENGINES = {
  missile: { g: MISSILE_G, speed: MISSILE_SPEED, life: MISSILE_LIFE, fuel: MISSILE_FUEL },
  mac: { g: 0, speed: MAC_SPEED, life: 130, fuel: 0 },
  torpedo: { g: 15, speed: 54, life: 4600, fuel: 160 },
  drone: { g: 46, speed: 92, life: 1800, fuel: 240 },
};

export type Weapon = 'missile' | Battery;
export const ordnance = { missile: 'Missile', mac: 'MAC', drone: 'Drone', torpedo: 'Torpedo' };

export interface FlightPoint {
  position: Vec3;
  earth: Vec3;
}

export type Outcome = 'hit' | 'surface' | 'expired' | 'evaded';

type Payload =
  | { kind: 'missile'; salvo?: number }
  | { kind: 'mac'; damage: number; targetVelocity: Vec3 }
  | { kind: 'torpedo' | 'drone'; damage: number; spread: number };

export class Missile {
  readonly kind: Weapon;
  readonly damage: number;
  readonly salvo?: number;
  readonly state: State;
  readonly trail: FlightPoint[] = [];
  readonly expires: number;
  fuel: number;
  thrust = 0;
  private aim: Vec3;
  private drift: Vec3;
  private previous: Vec3;
  private previousDecoy?: Vec3;
  private observed: number;
  private projection: FlightPoint[] | undefined;

  constructor(
    readonly number: number,
    readonly owner: number,
    readonly target: number,
    start: State,
    aim: Vec3,
    earth: Vec3,
    payload: Payload = { kind: 'missile' },
  ) {
    const { kind } = payload;
    this.kind = kind;
    this.damage = kind === 'missile' ? (owner < 0 ? 35 : 50) : payload.damage;
    if (kind === 'missile') this.salvo = payload.salvo;
    this.state = { ...start, position: [...start.position], velocity: [...start.velocity] };
    this.aim = [...aim];
    this.drift = [...start.velocity];
    this.previous = [...aim];
    this.observed = start.elapsed;
    const engine = ENGINES[kind];
    this.fuel = engine.fuel;
    this.expires = start.elapsed + engine.life;
    if (kind === 'mac') {
      // Freeze a linear lead at release. The round subsequently falls under
      // gravity alone and can miss a turning ship or strike an intervening body.
      const offset = subtract(aim, start.position);
      const drift = subtract(payload.targetVelocity, start.velocity);
      let seconds = Math.hypot(...offset) / MAC_SPEED;
      for (let j = 0; j < 3; j++) {
        const lead = offset.map((x, i) => x + seconds * drift[i]);
        seconds = Math.max(1e-8, Math.hypot(...lead) / MAC_SPEED);
        for (let i = 0; i < 3; i++) this.state.velocity[i] = start.velocity[i] + lead[i] / seconds;
      }
    }
    if (kind === 'drone' && payload.spread) {
      const [x, y] = subtract(aim, start.position);
      const scale = payload.spread / Math.max(1, Math.hypot(x, y));
      this.state.velocity[0] -= y * scale;
      this.state.velocity[1] += x * scale;
    }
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
  step(gravity: Propagator, now: number, target: Vec3, tracked: boolean, earth: Vec3, decoy?: Vec3): Outcome | null {
    const { state } = this;
    const dt = now - state.elapsed;
    if (dt <= 0) return null;
    this.projection = undefined;
    if (this.kind !== 'mac' && (tracked || decoy)) {
      const fix = decoy ?? target;
      for (let i = 0; i < 3; i++) this.drift[i] = (fix[i] - this.aim[i]) / (now - this.observed);
      this.aim = [...fix];
      this.observed = now;
    }
    const engine = ENGINES[this.kind];
    const offset = subtract(this.aim, state.position);
    for (let i = 0; i < 3; i++) offset[i] += this.drift[i] * (state.elapsed - this.observed);
    const distance = Math.max(1, Math.hypot(...offset));
    const drive = subtract(this.drift, state.velocity);
    for (let i = 0; i < 3; i++) drive[i] += (offset[i] * engine.speed) / distance;
    const wanted = Math.hypot(...drive);
    // Coast after the initial boost, retaining fuel for a close approach.
    const coast = distance > 50_000 && wanted < 12;
    const dv = coast ? 0 : Math.min(wanted, engine.g * G * dt, EXHAUST * Math.log1p(this.fuel / DRY_MASS));
    const scale = dv / (dt * Math.max(1e-10, wanted));
    this.thrust = dv / dt / G;
    this.fuel = Math.max(0, this.fuel + (DRY_MASS + this.fuel) * Math.expm1(-dv / EXHAUST));
    if (this.fuel < 1e-8) this.fuel = 0;
    const start: Vec3 = [...state.position];
    gravity.seek(state.elapsed);
    gravity.step(state, dt, drive[0] * scale, drive[1] * scale, drive[2] * scale);
    const fraction = (state.elapsed - now + dt) / dt;
    const crosses = (from: Vec3, to: Vec3) => {
      const before = subtract(start, from);
      const delta = subtract(state.position, to);
      for (let i = 0; i < 3; i++) delta[i] += (1 - fraction) * (to[i] - from[i]) - before[i];
      return surfaceCrossing(...before, ...delta, HIT_RADIUS) <= 1;
    };
    // A pack draws one seeker onto the original track. A late sidestep
    // still takes damage if the sweep overlaps the real hull.
    const hit = crosses(this.previous, target);
    const diverted = decoy && crosses(this.previousDecoy ?? this.previous, decoy);
    this.previousDecoy = decoy;
    this.previous = [...target];
    this.trail.push({ position: [...state.position], earth });
    if (this.trail.length > 120) this.trail.shift();
    if (hit) return 'hit';
    if (diverted) return 'evaded';
    if (state.impact) return 'surface';
    if (now >= this.expires) return 'expired';
    return null;
  }
}
