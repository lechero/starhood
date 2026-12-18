import { SECONDS_PER_DAY, TAU } from '../astro/constants';
import type { Body, StarSystem } from '../astro/types';
import { Attitude } from './attitude';
import { TANK_CAPACITY, fuelAt, availableDeltaV } from './fuel';
import { G, launchable } from './controls';
import { type Course, type Order, norm, sampleCourse, stationAt, stationRadius } from './navigation';
import { Propagator, type State, subtract } from './propagator';

export type Phase = 'parked' | 'waiting' | 'accelerating' | 'coasting' | 'flipping' | 'braking' | 'arrived';

export function phaseAt(c: Course, t: number): Phase {
  if (t < c.departure) return 'waiting';
  if (t < c.cutoff) return 'accelerating';
  if (t < c.flip) return 'coasting';
  if (t < c.brake) return 'flipping';
  if (t < c.arrival) return 'braking';
  return 'arrived';
}

export function orient(attitude: Attitude, c: Course, t: number) {
  attitude.turn(c.outbound, c.inbound, Math.min(1, Math.max(0, (t - c.flip) / (c.brake - c.flip))));
}

export function driveAt(course: Course, elapsed: number) {
  const phase = phaseAt(course, elapsed);
  if (phase === 'accelerating') return norm(course.outbound) / G;
  if (phase === 'braking') return norm(course.inbound) / G;
  return 0;
}

/** One simulation date for every ship. At automatic speed, respect the
 * shortest active leg and each turn, regardless of which ship is selected. */
export class FlightClock {
  paused = true;
  rate = 0;
  elapsed = 0;
  readonly ships = new Set<FlightSimulation>();

  advance(realSeconds: number) {
    if (this.paused || realSeconds <= 0) return;
    const dt = Math.min(realSeconds, 0.1);
    const start = this.elapsed;
    let next = Infinity;
    let lastArrival = start;
    for (const { course: c } of this.ships) {
      if (!c || c.arrival <= start) continue;
      lastArrival = Math.max(lastArrival, c.arrival);
      if (this.rate) {
        next = Math.min(next, start + dt * this.rate);
        continue;
      }
      // Auto preserves the short powered phases at interplanetary scales.
      const stage = (from: number, to: number, screenSeconds: number) =>
        Math.min(to, start + (dt * (to - from)) / screenSeconds);
      if (start < c.departure) next = Math.min(next, stage(c.samples[0].elapsed, c.departure, 2));
      else if (start < c.cutoff) next = Math.min(next, stage(c.departure, c.cutoff, 3));
      else if (start < c.flip) next = Math.min(next, stage(c.cutoff, c.flip, 17));
      else if (start < c.brake) next = Math.min(next, stage(c.flip, c.brake, 1.5));
      else next = Math.min(next, stage(c.brake, c.arrival, 3));
    }
    this.elapsed = Math.min(lastArrival, next);
    for (const ship of this.ships) ship.sync();
    this.paused = this.elapsed >= lastArrival;
  }
}

/** A ship owns its physical state and confirmed course. Selecting a different
 * ship has no effect on the trajectory or the fleet clock. */
export class FlightSimulation {
  reference: Body;
  state: State;
  readonly period: number;
  readonly attitude: Attitude;
  readonly gravity: Propagator;
  course: Course | null = null;
  private remainingFuel = TANK_CAPACITY;

  constructor(
    system: StarSystem,
    readonly launchSite: string,
    readonly epoch: number,
    readonly clock = new FlightClock(),
    private readonly initialHeading = Math.PI / 3,
  ) {
    this.gravity = new Propagator(system, epoch);
    const index = this.gravity.layout.indexOf(launchSite);
    this.reference = this.gravity.layout.nodes[index]?.body;
    if (!this.reference || !launchable(this.reference)) throw new Error('Choose a planet or the Moon');
    this.period = TAU * Math.sqrt(this.launchRadius ** 3 / this.gravity.mu[index]);
    this.attitude = new Attitude(this.orbitHeading(clock.elapsed));
    this.state = this.stateAt(clock.elapsed, this.gravity);
    clock.ships.add(this);
  }

  private orbitHeading(elapsed: number) {
    return this.initialHeading + (TAU * (elapsed % this.period)) / this.period;
  }

  /** Also used with a separate ephemeris for non-mutating fleet previews. */
  stateAt(elapsed: number, gravity: Propagator): State {
    const c = this.course;
    if (c) {
      if (elapsed <= c.arrival) return sampleCourse(c, elapsed);
      return stationAt(gravity, c.target, elapsed, c.samples.at(-1)!.position, c.slot).state;
    }
    // A maintained circular parking orbit follows the parent even at high warp.
    const index = gravity.layout.indexOf(this.launchSite);
    gravity.seek(elapsed);
    const position = gravity.position(index * 3);
    const velocity = gravity.velocity(index * 3, elapsed);
    const speed = (TAU * this.launchRadius) / this.period;
    const heading = this.orbitHeading(elapsed);
    position[0] += this.launchRadius * Math.sin(heading);
    position[1] -= this.launchRadius * Math.cos(heading);
    velocity[0] += speed * Math.cos(heading);
    velocity[1] += speed * Math.sin(heading);
    return { position, velocity, elapsed, impact: null };
  }

  sync() {
    const { elapsed } = this.clock;
    if (this.course && this.state.elapsed < this.course.arrival) {
      this.remainingFuel = fuelAt(this.course, elapsed);
    }
    this.state = this.stateAt(elapsed, this.gravity);
    if (!this.course) {
      const heading = this.orbitHeading(elapsed);
      this.attitude.align([Math.cos(heading), Math.sin(heading), 0]);
      return;
    }
    this.gravity.seek(elapsed);
    orient(this.attitude, this.course, elapsed);
    if (elapsed >= this.course.arrival) {
      this.reference = this.gravity.layout.nodes[this.gravity.layout.indexOf(this.course.target)].body;
    }
  }

  get launchRadius() {
    return stationRadius(this.reference);
  }

  get fuel() {
    return this.remainingFuel;
  }

  refuel() {
    if (this.phase !== 'arrived' || this.remainingFuel >= TANK_CAPACITY) return false;
    this.remainingFuel = TANK_CAPACITY;
    return true;
  }

  get jd() {
    return this.epoch + this.state.elapsed / SECONDS_PER_DAY;
  }

  get phase(): Phase {
    return this.course ? phaseAt(this.course, this.state.elapsed) : 'parked';
  }

  get burn() {
    if (!this.course || (this.clock.paused && this.state.elapsed === this.course.samples[0].elapsed)) return 0;
    return driveAt(this.course, this.state.elapsed);
  }

  relativePosition() {
    const index = this.gravity.layout.indexOf(this.reference.id);
    return subtract(this.state.position, this.gravity.position(index * 3));
  }

  order(target: string, drive: number, longCoast = false): Order {
    return {
      epoch: this.epoch,
      state: this.state,
      origin: this.reference.id,
      target,
      drive,
      longCoast,
      fuel: this.fuel,
      parkingPeriod: this.course ? undefined : this.period,
      stationSlot: this.phase === 'arrived' ? this.course?.slot : undefined,
    };
  }

  execute(course: Course, hold = false) {
    const start = course.samples[0];
    // Multiple ships can leave the same body at the same instant.
    if (
      !this.clock.paused ||
      course.startFuel !== this.fuel ||
      !(course.deltaV <= availableDeltaV(this.fuel)) ||
      this.state.elapsed !== start.elapsed ||
      this.reference.id !== course.origin ||
      start.position.some(
        (value, i) => value !== this.state.position[i] || start.velocity[i] !== this.state.velocity[i],
      )
    )
      return false;
    this.course = course;
    this.clock.paused = hold;
    orient(this.attitude, course, this.state.elapsed);
    return true;
  }
}
