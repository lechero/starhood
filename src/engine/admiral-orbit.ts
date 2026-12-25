import { Quaternion, Vector3 } from 'three';
import { SECONDS_PER_DAY } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { availableDeltaV, fuelAt, propellant } from '../lib/flight/fuel';
import { Propagator, type State, type StepCache, subtract } from '../lib/flight/propagator';
import type { FlightSimulation } from '../lib/flight/simulation';
import { openFleetBook } from '../lib/vessel/fleet-book';
import { waypointState, type Waypoint } from '../lib/vessel/waypoint';
import { BattleField, type Primary } from './battle-field';
import type { DeckStatus } from './ship-ports';
import type { Unit, VesselBattle } from './vessel-battle';

type Motion = Pick<Unit, 'position' | 'velocity'>;

// Keep metre-scale formation coordinates for precision. The freely falling
// origin and the contacts together represent ONE inertial state per ship.
// Axes stay fixed in space even when the camera or the carrier turns.
export class AdmiralOrbit extends BattleField {
  private readonly gravity: Propagator;
  private readonly frame: State;
  private readonly pose: Quaternion;
  private readonly inverse: Quaternion;
  private readonly scratch = new Vector3();
  private readonly hosts = new Map<number, Primary>();
  private start: number;
  private acceleration: Vec3;
  private tank: number;
  private fromSlot?: number | null;
  private ticks = 0;
  private manual: boolean;
  private escortCourse?: Waypoint;
  impact: string | null = null;

  constructor(
    status: DeckStatus,
    private readonly ship: FlightSimulation,
  ) {
    super();
    this.gravity = new Propagator(ship.gravity.layout.system, ship.epoch);
    this.frame = structuredClone(ship.state);
    this.start = this.frame.elapsed;
    this.pose = status.motion.pose.clone();
    this.inverse = this.pose.clone().invert();
    this.acceleration = this.gravity.accelerationAt(this.frame.position, this.start);
    this.tank = ship.fuel;
    this.manual = !!ship.freeFlight;
    this.fromSlot = ship.freeFlight ? ship.freeFlight.fromSlot : status.berth?.slot;
  }

  checkpoint() {
    return {
      frame: this.frame,
      pose: this.pose.toArray(),
      tank: this.tank,
      fromSlot: this.fromSlot,
      manual: this.manual,
    };
  }

  resume(saved: ReturnType<AdmiralOrbit['checkpoint']>) {
    if (Math.abs(saved.frame.elapsed - this.ship.clock.elapsed) > 0.001) throw new Error('Flight has moved');
    this.frame.position = saved.frame.position;
    this.frame.velocity = saved.frame.velocity;
    this.frame.elapsed = saved.frame.elapsed;
    this.start = this.frame.elapsed;
    this.pose.fromArray(saved.pose);
    this.inverse.copy(this.pose).invert();
    this.acceleration = this.gravity.accelerationAt(this.frame.position, this.start);
    this.hosts.clear();
    this.tank = saved.tank;
    this.manual = saved.manual;
    this.fromSlot = saved.fromSlot;
    // The grid may have been left before Vigil was flown. Her order still
    // stands, and is taken over with her once the fight runs.
    const book = openFleetBook();
    book.sight(this.ship.epoch);
    this.escortCourse = (!this.ship.escort && book.waypoint('vigil', this.frame.elapsed)) || undefined;
  }

  get deckReserves() {
    return this.ship.deckReserves;
  }
  set deckReserves(reserves: number[] | undefined) {
    this.ship.deckReserves = reserves;
  }

  get deltaV() {
    return 1000 * availableDeltaV(this.ship.fuel);
  }

  private local(vector: Vec3): Vec3 {
    return this.scratch.fromArray(vector).applyQuaternion(this.inverse).multiplyScalar(1000).toArray();
  }

  private absolute(base: Vec3, vector: Vec3): Vec3 {
    const v = this.scratch.fromArray(vector).applyQuaternion(this.pose).multiplyScalar(0.001);
    return [base[0] + v.x, base[1] + v.y, base[2] + v.z];
  }

  state(unit: Motion, origin: Vec3): State {
    return {
      position: this.absolute(this.frame.position, subtract(unit.position, origin)),
      velocity: this.absolute(this.frame.velocity, unit.velocity),
      elapsed: this.frame.elapsed,
      impact: null,
    };
  }

  // Aurora and Vigil can be in different gravity wells after a transfer.
  // Choose the reference per contact, independently of camera focus.
  override primaryFor(position?: Vec3, origin?: Vec3) {
    const p = position && origin ? this.absolute(this.frame.position, subtract(position, origin)) : this.frame.position;
    this.gravity.seek(this.frame.elapsed);
    const host = this.gravity.orbitalHost(p, this.ship.references);
    if (host === undefined) return;
    let primary = this.hosts.get(host);
    if (!primary) {
      const { body } = this.gravity.layout.nodes[host];
      primary = {
        id: body.id,
        name: body.name,
        pose: this.pose,
        radius: body.radiusKm * 1000,
        mu: this.gravity.mu[host] * 1e9,
        position: this.local(subtract(this.frame.position, this.gravity.position(3 * host))),
        velocity: this.local(subtract(this.frame.velocity, this.gravity.velocity(3 * host, this.frame.elapsed))),
      };
      this.hosts.set(host, primary);
    }
    return primary;
  }

  track(unit: Unit, origin: Vec3) {
    const body = this.primaryFor(unit.position, origin);
    const velocity = body
      ? this.absolute([0, 0, 0], body.velocity.map((v, i) => v + unit.velocity[i]) as Vec3)
      : this.absolute(this.frame.velocity, unit.velocity);
    return {
      frame: body?.name ?? 'Sun',
      reference: body?.id ?? 'sun',
      velocity,
      speed: Math.hypot(...velocity),
      state: this.state(unit, origin),
      acceleration: this.absolute([0, 0, 0], unit.acceleration ?? [0, 0, 0]),
    };
  }

  private place(unit: Motion, origin: Vec3, state: State) {
    unit.position = this.local(subtract(state.position, this.frame.position));
    for (let i = 0; i < 3; i++) unit.position[i] += origin[i];
    unit.velocity = this.local(subtract(state.velocity, this.frame.velocity));
  }

  restoreEscort(unit: Unit, origin: Vec3) {
    const saved = this.ship.escort;
    const book = openFleetBook();
    book.sight(this.ship.epoch);
    const leg = !saved && book.waypoint('vigil', this.frame.elapsed);
    if (!saved && !leg) return;
    this.escortCourse = leg || undefined;
    const state = leg ? waypointState(leg, this.frame.elapsed, this.gravity)
      : this.gravity.coast(structuredClone(saved!.state), this.frame.elapsed);
    this.place(unit, origin, state);
    unit.previous = [...unit.position];
    unit.trail = [[...unit.position]];
    unit.deltaV = saved?.deltaV ?? this.escortCourse?.escortDeltaV ?? unit.deltaV;
    if (state.impact) unit.hp = 0;
  }

  begin(game: VesselBattle) {
    if (this.manual || !(game.fighting || game.commands?.tasks.has(game.flag.id))) return;
    this.manual = true;
    this.tank = this.ship.fuel;
    this.fromSlot =
      this.ship.phase === 'arrived' ? this.ship.course?.slot : this.ship.phase === 'parked' ? null : undefined;
  }

  // While only other craft manoeuvre, the original navigation solution
  // (including any ongoing powered transfer) still guides Aurora.
  guide(game: VesselBattle) {
    if (this.manual) {
      const { flag, origin } = game;
      this.impact = this.gravity.impactAt(this.absolute(this.frame.position, subtract(flag.position, origin)));
      return;
    }
    const { elapsed } = this.frame;
    const state = this.ship.stateAt(elapsed, this.gravity);
    const course = this.ship.courseAt(elapsed);
    if (!course || elapsed > course.arrival) {
      // A double-precision Julian date changes in ~40 μs increments. At
      // Earth's orbital speed that quantisation is larger than a landing
      // pad's capture tolerance. Transport the host to the exact tick.
      const id = course?.target ?? this.ship.launchSite;
      const v = this.gravity.velocity(3 * this.gravity.layout.indexOf(id), elapsed);
      const residual = elapsed - (this.gravity.layout.jd - this.ship.epoch) * SECONDS_PER_DAY;
      for (let i = 0; i < 3; i++) state.position[i] += residual * v[i];
    }
    this.place(game.flag, game.origin, state);
  }

  // Plot a free drift against the moving origin. Use the same ephemerides
  // for both arcs and leave the integrator's live cursor untouched.
  private forecast?: { cursor: Propagator; elapsed: number; cache: StepCache; path: Vec3[] };
  override coast(position: Vec3, velocity: Vec3, origin: Vec3) {
    const { elapsed } = this.frame;
    if (this.forecast?.elapsed !== elapsed) {
      const cursor = this.forecast?.cursor ?? new Propagator(this.gravity.layout.system, this.ship.epoch);
      const cache: StepCache = new Map();
      const state = structuredClone(this.frame);
      const path: Vec3[] = [];
      cursor.seek(elapsed);
      for (let i = 0; i < 15 && !state.impact; i++) {
        cursor.step(state, 2, 0, 0, 0, cache);
        path.push([...state.position]);
      }
      this.forecast = { cursor, elapsed, cache, path };
    }
    const { cursor, cache, path: base } = this.forecast;
    const state = this.state({ position, velocity }, origin);
    const path: Vec3[] = [];
    cursor.seek(elapsed);
    for (const centre of base) {
      cursor.step(state, 2, 0, 0, 0, cache);
      const point = this.local(subtract(state.position, centre));
      for (let i = 0; i < 3; i++) point[i] += origin[i];
      path.push(point);
      if (state.impact) break;
    }
    const end = path.at(-1) ?? position;
    const offset = Math.hypot(...end.map((p, i) => p - position[i] - (state.elapsed - elapsed) * velocity[i]));
    return { path, offset };
  }

  override tide(position: Vec3, origin: Vec3): Vec3 {
    const p = this.absolute(this.frame.position, subtract(position, origin));
    return this.local(subtract(this.gravity.accelerationAt(p, this.frame.elapsed), this.acceleration));
  }

  // Split precisely the same gravity kick as the units. The differential
  // kick above plus the reference kick below is full system gravity.
  override advance(dt: number) {
    const { position, velocity } = this.frame;
    for (let i = 0; i < 3; i++) {
      velocity[i] += (this.acceleration[i] * dt) / 2;
      position[i] += velocity[i] * dt;
    }
    this.frame.elapsed = this.start + ++this.ticks * dt;
    this.acceleration = this.gravity.accelerationAt(position, this.frame.elapsed);
    for (let i = 0; i < 3; i++) velocity[i] += (this.acceleration[i] * dt) / 2;
  }

  publish(game: VesselBattle) {
    this.hosts.clear();
    const escort = game.units.find((u) => u.model === 'vigil' && u.friendly);
    if (game.deck) game.deck.saveReserves();
    if (escort) {
      this.ship.escort = { state: this.state(escort, game.origin), deltaV: escort.deltaV };
      // Looking at the grid must not cancel an order. Hand Vigil over
      // only once the tactical simulation has actually flown her.
      if (this.escortCourse) {
        openFleetBook().takeWaypoint(this.escortCourse);
        this.escortCourse = undefined;
      }
    }
    else if (this.ship.escort && this.ship.escort.state.elapsed < this.frame.elapsed) {
      this.gravity.coast(this.ship.escort.state, this.frame.elapsed);
    }
    if (!this.manual) {
      const course = this.ship.course;
      if (course && this.ship.state.elapsed < course.arrival) {
        game.flag.deltaV = 1000 * availableDeltaV(fuelAt(course, this.frame.elapsed));
      }
      return;
    }
    const flag = game.flag;
    const spent = Math.max(0, availableDeltaV(this.tank) - flag.deltaV / 1000);
    const fuel = Math.max(0, this.tank - propellant(this.tank, spent));
    this.ship.setFlight(
      { ...this.state(flag, game.origin), impact: this.impact },
      fuel,
      this.fromSlot,
      this.absolute([0, 0, 0], flag.acceleration ?? [0, 0, 0]),
    );
    this.fromSlot = this.ship.freeFlight?.fromSlot;
    this.ship.attitude.orientation.copy(this.pose);
  }
}
