import { SECONDS_PER_DAY, TAU } from '../astro/constants';
import type { Body, StarSystem } from '../astro/types';
import { Attitude } from './attitude';
import { G, launchable } from './controls';
import { type Course, type Order, norm, sampleCourse, stationRadius } from './navigation';
import { Propagator, type State, subtract } from './propagator';

export type Phase = 'parked' | 'waiting' | 'accelerating' | 'flipping' | 'braking' | 'arrived';

export function phaseAt(c: Course, t: number): Phase {
  if (t < c.departure) return 'waiting';
  if (t < c.flip) return 'accelerating';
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

/** The clock advances only under a confirmed order. All positions, including
 * those on the 2D chart, are sampled from the solver's three-dimensional path. */
export class FlightSimulation {
  reference: Body;
  state: State;
  readonly period: number;
  readonly attitude = new Attitude(Math.PI / 3);
  readonly gravity: Propagator;
  course: Course | null = null;
  paused = true;
  rate = 0; // Auto fits a trip into roughly 24 real seconds.

  constructor(
    system: StarSystem,
    referenceId: string,
    readonly epoch: number,
  ) {
    this.gravity = new Propagator(system, epoch);
    const index = this.gravity.layout.indexOf(referenceId);
    this.reference = this.gravity.layout.nodes[index]?.body;
    if (!this.reference || !launchable(this.reference)) throw new Error('Choose a planet or the Moon');
    const speed = Math.sqrt(this.gravity.mu[index] / this.launchRadius);
    this.period = (TAU * this.launchRadius) / speed;
    const position = this.gravity.position(index * 3);
    const velocity = this.gravity.velocity(index * 3, 0);
    position[0] += this.launchRadius * Math.sin(this.attitude.heading);
    position[1] -= this.launchRadius * Math.cos(this.attitude.heading);
    velocity[0] += speed * Math.cos(this.attitude.heading);
    velocity[1] += speed * Math.sin(this.attitude.heading);
    this.state = { position, velocity, elapsed: 0, impact: null };
  }

  get launchRadius() {
    return stationRadius(this.reference);
  }

  get jd() {
    return this.epoch + this.state.elapsed / SECONDS_PER_DAY;
  }

  get phase(): Phase {
    return this.course ? phaseAt(this.course, this.state.elapsed) : 'parked';
  }

  get burn() {
    return this.course ? driveAt(this.course, this.state.elapsed) : 0;
  }

  relativePosition() {
    const index = this.gravity.layout.indexOf(this.reference.id);
    return subtract(this.state.position, this.gravity.position(index * 3));
  }

  order(target: string, drive: number): Order {
    return {
      epoch: this.epoch,
      state: this.state,
      origin: this.reference.id,
      target,
      drive,
      parkingPeriod: this.course ? undefined : this.period,
      stationLongitude: this.phase === 'arrived' ? this.course?.longitude : undefined,
    };
  }

  execute(course: Course) {
    if (!this.paused || this.state.elapsed !== course.samples[0].elapsed || this.reference.id !== course.origin) return;
    this.course = course;
    this.paused = false;
    orient(this.attitude, course, this.state.elapsed);
  }

  advance(realSeconds: number) {
    const c = this.course;
    if (this.paused || !c || this.phase === 'arrived' || realSeconds <= 0) return;
    const start = this.state.elapsed;
    let elapsed = start + Math.min(realSeconds, 0.1) * (this.rate || (c.arrival - c.departure) / 24);
    if (!this.rate) {
      // Auto makes the unpowered turn visible even on interplanetary journeys.
      if (start < c.departure) {
        const waitRate = Math.max((c.departure - c.samples[0].elapsed) / 3, (c.arrival - c.departure) / 24);
        elapsed = Math.min(c.departure, start + Math.min(realSeconds, 0.1) * waitRate);
      } else if (start < c.flip) elapsed = Math.min(elapsed, c.flip);
      else if (start < c.brake) elapsed = Math.min(start + Math.min(realSeconds, 0.1) * 40, c.brake);
    }
    this.state = sampleCourse(c, Math.min(c.arrival, elapsed));
    this.gravity.seek(this.state.elapsed);
    orient(this.attitude, c, this.state.elapsed);
    if (elapsed >= c.arrival) {
      this.reference = this.gravity.layout.nodes[this.gravity.layout.indexOf(c.target)].body;
      this.paused = true;
    }
  }
}
