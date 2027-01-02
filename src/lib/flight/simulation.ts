import type { Vec3 } from '../astro/kepler';
import { SECONDS_PER_DAY, TAU } from '../astro/constants';
import type { Body, StarSystem } from '../astro/types';
import { advanceCourse } from './playback';
import { holdAt } from './intercept';
import { Attitude } from './attitude';
import { afterStop, changeRefuel, legIndexAt, matchesDeparture, onwardOrder, reserve, type Leg } from './route';
import { TANK_CAPACITY, availableDeltaV, fuelAt, propellant, type MassProfile } from './fuel';
import { waypointState, type Waypoint } from '../vessel/waypoint';
import { thrustAt } from './terminal';
import { coursePose } from './steering';
import { G, launchable } from './controls';
import { sitesIn } from './ship-belt';
import { type Course, type Order, norm, sampleCourse, stationAt, stationOrbitAt, stationRadius } from './navigation';
import { Propagator, type State, subtract } from './propagator';
import { CAST_OFF_SPEED, flyHand, type HandBurn } from './hand-helm';

export type Phase = 'parked' | 'waiting' | 'accelerating' | 'coasting' | 'flipping' | 'braking' | 'arrived';

export function phaseAt(c: Course, t: number): Phase {
  if (t < c.departure) return 'waiting';
  if (t < c.cutoff) return 'accelerating';
  if (c.burns?.some(b => t >= b.start && t < b.end)) return 'accelerating';
  if (t < c.flip) return 'coasting';
  if (t < c.brake) return 'flipping';
  if (t < c.arrival) return 'braking';
  return 'arrived';
}

export function orient(attitude: Attitude, c: Course, t: number) {
  coursePose(c, t, attitude.orientation);
}

export function driveAt(course: Course, elapsed: number) {
  return norm(thrustAt(course, elapsed)) / G;
}

/** One simulation date for every ship. At automatic speed, respect the
 * shortest active leg and each turn, regardless of which ship is selected. */
export class FlightClock {
  paused = true;
  rate = 0;
  elapsed = 0;
  readonly ships = new Set<FlightSimulation>();

  constructor(
    private readonly onAdvance?: (from: number, to: number) => void,
    private readonly fighting: () => boolean = () => false,
    private readonly rendezvous: () => { end: number; duration: number } | undefined = () => undefined,
  ) {}

  advance(realSeconds: number) {
    if (this.paused || realSeconds <= 0) return;
    const dt = Math.min(realSeconds, 0.1);
    const start = this.elapsed;
    let next = Infinity;
    let lastArrival = start;
    for (const ship of this.ships) {
      const c = ship.course;
      if (!c || c.arrival <= start) continue;
      lastArrival = Math.max(lastArrival, ship.route.at(-1)!.course.arrival);
      // Take a sensor fix at the exact pass even with another, longer route running.
      if (c.intercept || c.approach) next = Math.min(next, c.arrival);
      if (this.rate) {
        next = Math.min(next, start + dt * this.rate);
        continue;
      }
      next = Math.min(next, advanceCourse(c, start, dt));
    }
    // Parked ships can fight without a navigation order. Keep automatic
    // playback slow enough to see the exchange and honor fixed warp rates.
    const battle = this.fighting();
    const rally = this.rendezvous();
    if (rally) {
      lastArrival = Math.max(lastArrival, rally.end);
      next = Math.min(next, rally.end, start + dt * (this.rate || rally.duration / 6));
    }
    if (battle) next = Math.min(next, start + Math.min(90, dt * (this.rate || 45)));
    this.elapsed = battle && lastArrival <= start ? next : Math.min(lastArrival, next);
    for (const ship of this.ships) ship.sync();
    this.onAdvance?.(start, this.elapsed);
    this.paused =
      !this.fighting() &&
      !this.rendezvous() &&
      !Array.from(this.ships).some((ship) => (ship.route.at(-1)?.course.arrival ?? 0) > this.elapsed);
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
  readonly references: number[];
  route: readonly Leg[] = [];
  get legIndex() {
    return legIndexAt(this.route, this.state.elapsed);
  }

  get course() {
    const leg = this.route[this.legIndex]?.course;
    return leg?.intercept && this.state.elapsed >= leg.arrival ? null : (leg ?? null);
  }

  courseAt(elapsed: number) {
    return this.route[legIndexAt(this.route, elapsed)]?.course ?? null;
  }
  private remainingFuel = TANK_CAPACITY;
  /** What another ship than Aurora weighs: her frame, her tank and what she
   * carries just now. Aurora has none, and flies on the numbers of fuel.ts. */
  private weighs?: () => MassProfile;
  get mass() {
    return this.weighs?.();
  }
  /** How much her tank holds, in kg. */
  get tank() {
    return this.mass?.tankKg ?? TANK_CAPACITY;
  }
  /** Fly as a ship of this mass from now on. A fresh flight starts with her tank full. */
  weigh(mass: () => MassProfile, fill = false) {
    this.weighs = mass;
    if (fill) this.remainingFuel = mass().tankKg;
  }
  deckReserves?: number[];
  escort?: { state: State; deltaV: number };
  // In free flight, sync advances the last inertial state under gravity.
  // `burn` is the drive in the captain's own hand, and `turning` says she is
  // still coming about onto it. Neither is saved: a flight opens with the drive dark.
  freeFlight?: {
    acceleration: Vec3;
    fromSlot?: number | null;
    startFuel: number;
    waypoint?: Waypoint;
    burn?: HandBurn;
    turning?: boolean;
  };
  /** Counts every change of her free flight that was no coast: a push, a burn,
   * a new order. A path predicted before the last of them is out of date. */
  maneuvers = 0;

  // The carrier owns her own tank and save. Navigation and AdmiralOrbit
  // replace freeFlight when they take the helm, retiring the Local course.
  flyLocal(waypoint: Waypoint, restoredFuel?: number) {
    const startFuel = this.freeFlight?.startFuel ?? this.fuel;
    this.remainingFuel = restoredFuel ?? Math.max(0, this.fuel - propellant(this.fuel, waypoint.burn, this.mass));
    this.reference = this.gravity.layout.nodes[this.gravity.layout.indexOf(waypoint.host)].body;
    this.route = [];
    this.freeFlight = { waypoint, startFuel, acceleration: [0, 0, 0] };
    this.maneuvers++;
    this.sync();
  }

  restoreParkedFuel(fuel: number) {
    this.remainingFuel = fuel;
  }

  /** Let go of a berth, or of the ship she keeps company with, and fly on
   * from there in her own hand. A push along the bow carries her clear.
   * `fromSlot` is the berth she leaves: null for the yard. */
  castOff(fromSlot?: number | null) {
    if (this.freeFlight || this.state.impact || (this.course && this.phase !== 'arrived')) return false;
    const bow = this.attitude.forward;
    const state = structuredClone(this.state);
    state.velocity[0] += bow.x * CAST_OFF_SPEED;
    state.velocity[1] += bow.y * CAST_OFF_SPEED;
    state.velocity[2] += bow.z * CAST_OFF_SPEED;
    this.setFlight(
      state,
      Math.max(0, this.fuel - propellant(this.fuel, CAST_OFF_SPEED, this.mass)),
      fromSlot,
      [0, 0, 0],
      this.fuel,
    );
    return true;
  }

  /** Light the drive along a direction of her orbit, or let it go dark. */
  setBurn(burn?: HandBurn) {
    const flight = this.freeFlight;
    if (!flight || flight.waypoint) return false;
    flight.burn = burn && this.fuel > 0 && !this.state.impact ? burn : undefined;
    if (!flight.burn) {
      flight.acceleration = [0, 0, 0];
      flight.turning = false;
    }
    return !!flight.burn === !!burn;
  }
  setFlight(
    state: State,
    fuel: number,
    fromSlot?: number | null,
    acceleration: Vec3 = [0, 0, 0],
    startFuel = this.freeFlight?.startFuel ?? this.fuel,
  ) {
    this.route = [];
    this.freeFlight = { acceleration, fromSlot, startFuel };
    // A state given from outside is a new flight to whoever read the old one.
    this.maneuvers++;
    this.clock.elapsed = state.elapsed;
    this.state = state;
    this.remainingFuel = fuel;
    this.gravity.seek(state.elapsed);
    const host = this.gravity.orbitalHost(state.position, this.references);
    if (host !== undefined && this.reference.id !== this.gravity.layout.nodes[host].body.id) {
      this.reference = this.gravity.layout.nodes[host].body;
      this.freeFlight.fromSlot = undefined;
    }
    if (state.impact) this.clock.paused = true;
  }

  constructor(
    system: StarSystem,
    readonly launchSite: string,
    readonly epoch: number,
    readonly clock = new FlightClock(),
    private readonly initialHeading = Math.PI / 3,
  ) {
    this.gravity = new Propagator(system, epoch);
    // Every world she can sail to, the belt sites too, is one she can circle.
    const site = sitesIn(system);
    this.references = this.gravity.layout.nodes.filter((n) => site(n.body)).map((n) => n.index);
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

  /** Sensor sweeps at high warp only need positions. Avoid three extra
   * ephemeris evaluations per parked ship to derive its velocity. */
  positionAt(elapsed: number, gravity: Propagator) {
    const leg = this.onLocalCourse(elapsed);
    if (leg) return waypointState(leg, elapsed, gravity).position;
    if (this.freeFlight && !this.freeFlight.waypoint) return this.stateAt(elapsed, gravity).position;
    const c = this.courseAt(elapsed);
    if (c) {
      if (elapsed <= c.arrival) return sampleCourse(c, elapsed).position;
      if (c.approach) return this.stateAt(elapsed, gravity).position;
      if (c.intercept) {
        gravity.seek(elapsed);
        return holdAt(c, elapsed, gravity.position(gravity.layout.indexOf(c.target) * 3), [0, 0, 0]).position;
      }
      return stationOrbitAt(gravity, c.target, elapsed, c.samples.at(-1)!.position, c.slot).position;
    }
    gravity.seek(elapsed);
    const position = gravity.position(gravity.layout.indexOf(this.launchSite) * 3);
    const heading = this.orbitHeading(elapsed);
    position[0] += this.launchRadius * Math.sin(heading);
    position[1] -= this.launchRadius * Math.cos(heading);
    return position;
  }

  private onLocalCourse(elapsed: number) {
    const leg = this.freeFlight?.waypoint;
    return leg && (!leg.returning || elapsed < leg.end) ? leg : undefined;
  }

  /** Also used with a separate ephemeris for non-mutating fleet previews. */
  stateAt(elapsed: number, gravity: Propagator): State {
    const leg = this.onLocalCourse(elapsed);
    if (leg) return waypointState(leg, elapsed, gravity);
    if (this.freeFlight && !this.freeFlight.waypoint) return gravity.coast(structuredClone(this.state), elapsed);
    const c = this.courseAt(elapsed);
    if (c) {
      if (elapsed <= c.arrival) return sampleCourse(c, elapsed);
      if (c.approach) return gravity.coast({ ...structuredClone(c.samples.at(-1)!), impact: null }, elapsed);
      if (c.intercept) {
        const index = gravity.layout.indexOf(c.target) * 3;
        const velocity = gravity.velocity(index, elapsed);
        return holdAt(c, elapsed, gravity.position(index), velocity);
      }
      return stationAt(gravity, c.target, elapsed, c.samples.at(-1)!.position, c.slot).state;
    }
    // A maintained circular parking orbit follows the parent even at high warp.
    const index = gravity.layout.indexOf(this.launchSite);
    const position = this.positionAt(elapsed, gravity);
    const velocity = gravity.velocity(index * 3, elapsed);
    const speed = (TAU * this.launchRadius) / this.period;
    const heading = this.orbitHeading(elapsed);
    velocity[0] += speed * Math.cos(heading);
    velocity[1] += speed * Math.sin(heading);
    return { position, velocity, elapsed, impact: null };
  }

  sync() {
    const { elapsed } = this.clock;
    // Once released from formation the escort coasts independently, even
    // when Aurora executes a transfer or the player advances voyage time.
    if (this.escort && this.escort.state.elapsed < elapsed) {
      this.escort.state = this.gravity.coast(structuredClone(this.escort.state), elapsed);
    }
    if (this.freeFlight?.waypoint) {
      if (this.onLocalCourse(elapsed)) {
        this.state = this.stateAt(elapsed, this.gravity);
        return;
      }
      // Recall meets the launch yard at its future orbital phase. A large
      // warp step may already be well beyond that rendezvous.
      this.freeFlight = undefined;
    }
    if (this.freeFlight) {
      const { burn, fromSlot, turning, acceleration } = this.freeFlight;
      if (!burn || this.state.impact || elapsed <= this.state.elapsed) {
        // Coasting on is the same flight.
        const { maneuvers } = this;
        this.setFlight(this.stateAt(elapsed, this.gravity), this.fuel, fromSlot);
        this.maneuvers = maneuvers;
        // A reading taken while the clock stands still leaves the drive as it was.
        if (burn && !this.state.impact) Object.assign(this.freeFlight, { burn, turning, acceleration });
        return;
      }
      const state = structuredClone(this.state);
      const bow = this.attitude.forward.toArray() as Vec3;
      const flown = flyHand(this.gravity, state, this.fuel, burn, elapsed, this.references, bow, this.mass);
      const { maneuvers } = this;
      this.setFlight(state, flown.fuel, fromSlot, flown.acceleration);
      this.maneuvers = maneuvers + (flown.spent > 0 ? 1 : 0);
      // A dry tank or the ground puts the drive out.
      if (flown.fuel > 0 && !state.impact) Object.assign(this.freeFlight, { burn, turning: flown.turning });
      this.attitude.align(flown.bow);
      return;
    }
    const last = this.route.at(-1);
    // Warp can cross several stops in a single frame. Each departure already
    // includes the exact remaining fuel and any scheduled refill.
    if (last && this.state.elapsed < last.course.arrival) {
      this.remainingFuel = elapsed >= last.course.arrival ? afterStop(last) : fuelAt(this.courseAt(elapsed)!, elapsed);
    }
    if (last?.course.approach && elapsed >= last.course.arrival) {
      // Capture and hyperbolic passes have no collar. Hand the actual
      // endpoint to the same integrator as manual burns, without a push.
      const end = last.course.samples.at(-1)!;
      this.reference = this.gravity.layout.nodes[this.gravity.layout.indexOf(last.course.target)].body;
      orient(this.attitude, last.course, end.elapsed);
      this.setFlight({ ...end, impact: null }, afterStop(last));
      if (elapsed > end.elapsed) {
        this.clock.elapsed = elapsed;
        this.sync();
      }
      return;
    }
    this.state = this.stateAt(elapsed, this.gravity);
    if (!this.course) {
      if (last?.course.intercept) {
        const index = this.gravity.layout.indexOf(last.course.target);
        const velocity = this.gravity.velocity(3 * index, elapsed);
        // A flight opened from a save has not flown there, and would take Earth for it.
        this.reference = this.gravity.layout.nodes[index].body;
        this.attitude.align(subtract(this.state.velocity, velocity));
        return;
      }
      const heading = this.orbitHeading(elapsed);
      this.attitude.align([Math.cos(heading), Math.sin(heading), 0]);
      return;
    }
    this.gravity.seek(elapsed);
    orient(this.attitude, this.course, elapsed);
    const body = elapsed >= this.course.arrival ? this.course.target : this.course.origin;
    this.reference = this.gravity.layout.nodes[this.gravity.layout.indexOf(body)].body;
  }

  get launchRadius() {
    return stationRadius(this.reference);
  }

  get fuel() {
    return this.remainingFuel;
  }

  /** After splitting, keep the same reference trajectory and remaining
   * propellant. Subsequent route edits affect only the detached ship. */
  fork() {
    const copy = new FlightSimulation(
      this.gravity.layout.system,
      this.launchSite,
      this.epoch,
      this.clock,
      this.initialHeading,
    );
    copy.weighs = this.weighs;
    copy.route = this.route.slice();
    if (this.freeFlight) {
      copy.setFlight(
        structuredClone(this.state),
        this.fuel,
        this.freeFlight.fromSlot,
        [...this.freeFlight.acceleration],
        this.freeFlight.startFuel,
      );
      copy.reference = this.reference;
      if (this.freeFlight.waypoint) copy.flyLocal(this.freeFlight.waypoint, this.fuel);
      copy.attitude.orientation.copy(this.attitude.orientation);
      return copy;
    }
    copy.remainingFuel = this.remainingFuel;
    copy.sync();
    return copy;
  }

  /** Take on so many kilograms at a berth, up to the tank. Says what came aboard. */
  bunker(kg: number) {
    if (this.phase !== 'arrived' && this.phase !== 'parked') return 0;
    const taken = Math.max(0, Math.min(kg, this.tank - this.remainingFuel));
    this.remainingFuel += taken;
    return taken;
  }

  refuel() {
    if (this.phase !== 'arrived' || this.remainingFuel >= this.tank) return false;
    this.remainingFuel = this.tank;
    return true;
  }

  get jd() {
    return this.epoch + this.state.elapsed / SECONDS_PER_DAY;
  }

  get phase(): Phase {
    if (this.freeFlight) return 'coasting';
    return this.course ? phaseAt(this.course, this.state.elapsed) : 'parked';
  }

  get burn() {
    if (this.freeFlight) return norm(this.freeFlight.acceleration) / G;
    if (!this.course || (this.clock.paused && this.state.elapsed === this.course.samples[0].elapsed)) return 0;
    return driveAt(this.course, this.state.elapsed);
  }

  relativePosition() {
    const index = this.gravity.layout.indexOf(this.reference.id);
    return subtract(this.state.position, this.gravity.position(index * 3));
  }

  order(target: string, drive: number, longCoast = false): Order {
    // At the end of a fleet passage the route still records the circle
    // we hold. The next transfer can wait for a clear launch window on it.
    const last = this.route.at(-1)?.course;
    const holding = last?.passage?.to.startsWith('fleet/') && last.intercept && this.phase === 'parked'
      ? { arrival: last.arrival, intercept: last.intercept }
      : undefined;
    return {
      epoch: this.epoch,
      state: this.state,
      origin: this.reference.id,
      target,
      drive,
      longCoast,
      fuel: this.fuel,
      ...(this.mass ? { mass: this.mass } : {}),
      parkingPeriod: holding ? TAU / holding.intercept.rate : this.route.length || this.freeFlight ? undefined : this.period,
      holding,
      stationSlot: this.phase === 'arrived' ? this.course?.slot : undefined,
    };
  }

  execute(course: Course, hold = false) {
    if (!this.clock.paused || !matchesDeparture(course, this.order(course.target, course.drive))) return false;
    this.freeFlight = undefined;
    this.route = [{ course, refuel: false }];
    this.clock.paused = hold;
    orient(this.attitude, course, this.state.elapsed);
    return true;
  }

  /** Fly a passage planned from where she is now, in one leg or more. It
   * leaves her berth, so the route she arrived on is done with. The clock
   * may be running. */
  embark(legs: readonly Course[], hold = false) {
    const { elapsed } = this.state;
    if (!legs.length || (this.course && this.phase !== 'arrived')) return false;
    let from: Pick<State, 'position' | 'velocity' | 'elapsed'> = this.state;
    let fuel = this.fuel;
    for (const course of legs) {
      const start = course.samples[0];
      if (
        !course.passage ||
        course.origin !== this.reference.id ||
        course.target !== this.reference.id ||
        start.elapsed !== from.elapsed ||
        course.startFuel !== fuel ||
        course.deltaV > availableDeltaV(fuel, this.mass) ||
        !start.position.every((value, i) => value === from.position[i] && start.velocity[i] === from.velocity[i])
      )
        return false;
      from = course.samples.at(-1)!;
      fuel = reserve(course);
    }
    this.freeFlight = undefined;
    this.route = legs.map((course) => ({ course, refuel: false }));
    this.clock.paused = hold;
    orient(this.attitude, legs[0], elapsed);
    return true;
  }

  append(course: Course, refuel: boolean, hold = false) {
    const last = this.route.at(-1);
    if (!last || last.course.intercept || last.course.approach || !this.clock.paused || this.phase === 'arrived') return false;
    const stop = { ...last, refuel };
    const order = onwardOrder(this.epoch, stop, course.target, course.drive, course.longCoast);
    if (!matchesDeparture(course, order)) return false;
    this.route = [...this.route.slice(0, -1), stop, { course, refuel: false }];
    this.clock.paused = hold;
    return true;
  }

  setRefuel(index: number, enabled: boolean) {
    if (
      !this.clock.paused ||
      !this.route[index] ||
      this.route[index].course.intercept ||
      this.route[index].course.arrival <= this.clock.elapsed
    )
      return false;
    const route = changeRefuel(this.route, index, enabled);
    if (!route) return false;
    this.route = route;
    return true;
  }

  removeLast() {
    if (!this.clock.paused || this.legIndex >= this.route.length - 1) return false;
    this.route = this.route.slice(0, -1);
    return true;
  }
}
