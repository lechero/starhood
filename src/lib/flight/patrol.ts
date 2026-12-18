import { solveKepler, type Vec3 } from '../astro/kepler';
import { type Course, sampleCourse } from './navigation';
import { planIntercept, holdAt } from './intercept';
import type { Prediction } from './prediction';
import type { Propagator } from './propagator';
import { driveAt } from './simulation';
import { G } from './controls';
import { availableDeltaV, propellant, TANK_CAPACITY } from './fuel';
import { type Pulse, type Signal, QUIET_RANGE, readSensors, recharge, transmit } from './sensors';

const HOUR = 3600;
const speed = (mu: number, r: number, a = r) => Math.sqrt(mu * (2 / r - 1 / a));

/** A local patrol alternates between two circular orbits using two-impulse
 * Hohmann transfers. The exhaust is visible for the equivalent 1 G burn time.
 * Analytic arcs let distant patrols run even at interplanetary time warp. */
export class Patrol {
  private approach?: Course;
  private start = 0;
  private burnUntil = 0;
  private radius: number;
  private destination: number;
  private pulse: Pulse | null = null;
  private fuel = TANK_CAPACITY;
  private nextSweep: number;
  private lastContact = -Infinity;
  private hadContact = false;
  private leaveAfter = 0;
  arrival = Infinity;

  constructor(
    readonly id: number,
    readonly body: number,
    private readonly mu: number,
    private readonly inner: number,
    private readonly outer: number,
    private angle: number,
    close: boolean,
  ) {
    this.destination = this.radius = close ? inner : outer;
    this.nextSweep = (6 + (Math.abs(id) % 7)) * HOUR;
  }

  /** A patrol commits to a measured lead point. Sensor updates never steer
   * an existing course. New observations are required for another sortie. */
  intercept(gravity: Propagator, number: number, track: Prediction, position: Vec3, slots: Vec3[]) {
    const now = track.time;
    if (this.arrival !== Infinity || this.leaveAfter > now || this.fuel <= 0) return false;
    const velocity = this.velocity(now, gravity.velocity(this.body * 3, now));
    const result = planIntercept(gravity, {
      number,
      body: this.body,
      track,
      start: { elapsed: now, position, velocity, impact: null },
      slots,
      drive: 2,
      separation: 3000,
      fuel: this.fuel,
    });
    if (!('course' in result)) return false;
    this.approach = result.course;
    this.arrival = result.course.arrival;
    this.fuel -= result.course.fuelUsed;
    this.leaveAfter = this.arrival + 2 * HOUR;
    return true;
  }

  private phase(t: number) {
    return this.angle + (t - this.start) * Math.sqrt(this.mu / this.radius ** 3);
  }

  private changeOrbit(t: number, to: number) {
    const a = (this.radius + to) / 2;
    const departure = Math.abs(speed(this.mu, this.radius, a) - speed(this.mu, this.radius));
    const capture = Math.abs(speed(this.mu, to) - speed(this.mu, to, a));
    if (availableDeltaV(this.fuel) < departure + capture) return;
    this.fuel -= propellant(this.fuel, departure + capture);
    this.angle = this.phase(t);
    this.start = t;
    this.destination = to;
    this.arrival = t + Math.PI * Math.sqrt(a ** 3 / this.mu);
    this.burnUntil = t + departure / G;
  }

  velocity(t: number, centreVelocity: Vec3): Vec3 {
    if (this.approach) {
      if (t <= this.approach.arrival) return sampleCourse(this.approach, t).velocity;
      return holdAt(this.approach, t, [0, 0, 0], centreVelocity).velocity;
    }
    const a = (this.radius + this.destination) / 2;
    const e = 1 - this.radius / a;
    const n = Math.sqrt(this.mu / a ** 3);
    const E = solveKepler(n * (t - this.start), e);
    const rate = n / (1 - e * Math.cos(E));
    const u = -a * Math.sin(E) * rate;
    const v = a * Math.sqrt(1 - e * e) * Math.cos(E) * rate;
    const c = Math.cos(this.angle),
      s = Math.sin(this.angle);
    return [centreVelocity[0] + u * c - v * s, centreVelocity[1] + u * s + v * c, centreVelocity[2]];
  }

  signal(t: number, centre: Vec3): Signal {
    if (this.approach) {
      const course = this.approach;
      if (t >= course.arrival) this.arrival = Infinity;
      const state = t < course.arrival ? sampleCourse(course, t) : holdAt(course, t, centre, [0, 0, 0]);
      return { id: this.id, position: state.position, burn: driveAt(course, t), pulse: this.pulse };
    }
    const a = (this.radius + this.destination) / 2;
    if (t >= this.arrival) {
      this.start = this.arrival;
      this.angle += Math.PI;
      this.radius = this.destination;
      this.burnUntil = this.start + Math.abs(speed(this.mu, this.radius, a) - speed(this.mu, this.radius)) / G;
      this.arrival = Infinity;
      this.leaveAfter = this.start + 2 * HOUR;
      if (this.radius === this.outer) this.fuel = TANK_CAPACITY;
    }
    let x, y;
    if (this.arrival === Infinity) {
      const theta = this.phase(t);
      x = this.radius * Math.cos(theta);
      y = this.radius * Math.sin(theta);
    } else {
      // Signed eccentricity places either apsis at the departure point.
      const e = 1 - this.radius / a;
      const E = solveKepler((Math.PI * (t - this.start)) / (this.arrival - this.start), e);
      const u = a * (Math.cos(E) - e);
      const v = a * Math.sqrt(1 - e * e) * Math.sin(E);
      x = u * Math.cos(this.angle) - v * Math.sin(this.angle);
      y = u * Math.sin(this.angle) + v * Math.cos(this.angle);
    }
    return {
      id: this.id,
      position: [centre[0] + x, centre[1] + y, centre[2]],
      burn: t < this.burnUntil ? 1 : 0,
      pulse: this.pulse,
    };
  }

  /** Decisions consume actual sensor returns only. A patrol breaks away
   * from close contacts, investigates distant emissions, and scans after loss. */
  decide(now: number, self: Signal, traffic: Signal[]) {
    const sightings = readSensors(self, traffic, now).contacts;
    const closest = sightings.reduce((range, c) => Math.min(range, c.distance), Infinity);
    const close = closest <= QUIET_RANGE;
    const found = Number.isFinite(closest);
    if (found) this.lastContact = now;
    const lost = this.hadContact && !found;
    this.hadContact = found;
    if (!recharge(this.pulse, now) && (lost || (!found && now >= this.nextSweep))) {
      self.pulse = this.pulse = transmit(self, traffic, now);
      this.nextSweep = now + 18 * HOUR;
    }
    if (this.approach || this.arrival !== Infinity || now < this.leaveAfter) return;
    if (this.radius === this.inner && (close || now - this.lastContact > 6 * HOUR)) {
      this.changeOrbit(now, this.outer);
    } else if (this.radius === this.outer && found && !close) {
      this.changeOrbit(now, this.inner);
    }
    self.burn = now < this.burnUntil ? 1 : 0;
  }
}
