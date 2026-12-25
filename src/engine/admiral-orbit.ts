import { SECONDS_PER_DAY } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { availableDeltaV, fuelAt, propellant } from '../lib/flight/fuel';
import type { FlightSimulation } from '../lib/flight/simulation';
import { openFleetBook } from '../lib/vessel/fleet-book';
import { waypointState, type Waypoint } from '../lib/vessel/waypoint';
import { OrbitField } from './orbit-field';
import type { DeckStatus } from './ship-ports';
import type { Unit, VesselBattle } from './vessel-battle';

// The field Aurora herself fights in. It opens at her fix on the voyage
// clock, and what she does there is her flight: her state, tank and escort
// go back to the voyage as each step lands.
export class AdmiralOrbit extends OrbitField {
  private tank: number;
  private fromSlot?: number | null;
  private manual: boolean;
  private escortCourse?: Waypoint;
  impact: string | null = null;

  constructor(
    status: DeckStatus,
    private readonly ship: FlightSimulation,
  ) {
    super(ship.gravity.layout.system, ship.epoch, ship.state, status.motion.pose, ship.references);
    this.tank = ship.fuel;
    this.manual = !!ship.freeFlight;
    this.fromSlot = ship.freeFlight ? ship.freeFlight.fromSlot : status.berth?.slot;
  }

  checkpoint() {
    return { ...this.save(), tank: this.tank, fromSlot: this.fromSlot, manual: this.manual };
  }

  // The voyage clock may stand a little ahead of the last whole stride.
  resume(saved: ReturnType<AdmiralOrbit['checkpoint']>, ahead = 0) {
    if (Math.abs(saved.frame.elapsed + ahead - this.ship.clock.elapsed) > 0.001) throw new Error('Flight has moved');
    this.load(saved);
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
      this.impact = this.impactOf(game.flag, game.origin);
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

  publish(game: VesselBattle) {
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
