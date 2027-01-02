import type { Vec3 } from '../../lib/astro/kepler';
import type { Wing } from '../../lib/flight/aurora/grid';
import { subtract } from '../../lib/flight/propagator';
import type { BattleField } from '../battle-field';
import { wingName } from '../capitals';
import { apron, apronPadZ, apronX, apronY, lift, liftPadZ, shuttlePadZ, type ApronSpot } from './airframes';
import { lanePhase, railState, releaseTime } from './catapult';
import {
  craftDrive,
  drive,
  gravity,
  Maneuver,
  physicsStep as dt,
  ramp,
  timeCompression,
  vectorPods,
} from './flight-physics';
import { Helm, pilotReserve } from './helm';
import { metresPerUnit as m } from './profile';
import { duration, eaglePose, petrelPose, type Craft, type Flight, securedFlights } from './sortie';
import { laneStagger, station, type Seat } from './squadrons';

const zero: Vec3 = [0, 0, 0];
/** How near the gate over her lift or spot a fighter must be to start down, in metres. */
export const gateFix = 2;
/** A fighter's rate of descent onto the deck, in m/s. */
export const landSpeed = 20;
const metres = (x: number, y: number, z: number): Vec3 => [x * m, y * m, z * m];
const point = (p: { x: number; y: number; z: number }) => metres(p.x, p.y, p.z);
// A fighter rolls from her stand into the launch airlock of her tube while
// the one ahead of her is on the catapult.
export const transfer = 2;
export const returnLift = 0.72;
/** The lift is down and its shaft clear for the next fighter to come over it. */
export const liftClear = 0.82;
// Seconds for the lift to take a fighter below and for the rail to stow her.
export const liftCycle = 7.6;
// The deck tractor takes a fighter from her spot through the lock at a
// walking pace. The lock then cycles before the next one may follow.
const tow = { speed: 4, push: 0.7, inside: 2.6, cycle: 8 };
// Sheet six: the spacecraft airlock doors lower to maximize combat
// operations. With the doors down a fighter is run straight through to the
// bay and no lock cycles behind her. The speeds are ours.
const combatTow = { speed: 14, push: 3.5, inside: 2.6, cycle: 0 };
// A fighter leaves the tube at catapult speed and holds it through this
// gate ahead of the bow, where she turns for her station.
export const bowGate = { x: 150, z: 26, speed: 135, radius: 40 };
/** What the deck gear says of a craft it holds, in hull units of Aurora and m/s. */
export type Rail = Pick<
  ReturnType<typeof eaglePose>,
  'x' | 'y' | 'z' | 'vx' | 'vy' | 'vz' | 'gear' | 'internal'
>;
type Stage =
  | 'Standby'
  | 'Transfer rail'
  | 'Catapult'
  | 'Clear bow'
  | 'Lift off'
  | 'Form up'
  | 'Approach'
  | 'Descent'
  | 'Lift down'
  | 'Strike below'
  | 'Under orders'
  | 'Manual'
  | 'Holding'
  | 'On station'
  | 'Secured';

// Thrust requests depend on remaining distance and velocity. Deck equipment
// owns the craft only while attached. A delayed burn delays arrival too.
export class DeckCraft {
  stage: Stage = 'Standby';
  phase = 0;
  position: Vec3;
  velocity: Vec3 = [0, 0, 0];
  acceleration: Vec3 = [0, 0, 0];
  load = 0;
  deltaV: number;
  readonly stand: Vec3;
  readonly station: Vec3;
  pad: Vec3;
  gate: Vec3;
  /** The gate over her own lift or stand, wherever she is sent to land. */
  readonly home: Vec3;
  readonly name: string;
  /** How she comes home: down her bay's lift, or onto the shuttle apron. */
  route: 'lift' | 'apron' = 'lift';
  spot?: ApronSpot;
  /** The deck clears a tow once the lane ahead and the lock are empty. */
  cleared = true;
  /** The lock doors are down for a combat recovery: see combatTow. */
  combat = false;
  private locked = 0;
  readonly fighter: boolean;
  readonly trail: Vec3[] = [];
  lost = false;
  /** Set while the pilot flies her by hand. */
  helm?: Helm;
  private elapsed = 0;
  private liftTime = 0;
  constructor(
    readonly craft: Craft,
    readonly side: number,
    readonly second: boolean,
    readonly wing: Wing,
    public outbound: boolean,
    previous?: DeckCraft,
    // The outboard tube fires a moment after the inboard one. Coming home,
    // the second fighter of a side follows the first down the same lift.
    readonly delay = second ? (craft === 'eagles' ? (outbound ? laneStagger : 6) : 15) : 0,
    /** Her place in a squadron: her own stand, tube, station and call sign. */
    readonly seat?: Seat,
  ) {
    this.fighter = craft === 'eagles';
    this.name =
      seat?.name ??
      (this.fighter
        ? wingName[wing] + (second ? ' Bravo' : ' Alpha') + (side < 0 ? ' 1' : ' 2')
        : 'Petrel 0' + (side < 0 ? 1 : 2));
    this.station = this.post();
    [this.pad, this.gate] = this.liftPoints();
    this.home = [...this.gate];
    this.stand = this.fighter ? point(this.rail(0, true)) : [...this.pad];
    this.position = [...(previous?.position ?? (outbound ? this.stand : this.station))];
    this.velocity = previous ? [...previous.velocity] : [0, 0, 0];
    this.deltaV = previous?.deltaV ?? craftDrive[craft].deltaV;
  }
  checkpoint() {
    const { stage, phase, position, velocity, acceleration, load, deltaV, pad, gate, route,
      cleared, combat, locked, trail, lost, elapsed, liftTime, outbound, delay } = this;
    return { stage, phase, position, velocity, acceleration, load, deltaV, pad, gate, route,
      cleared, combat, locked, trail, lost, elapsed, liftTime, outbound, delay };
  }

  resume(data: ReturnType<DeckCraft['checkpoint']>) {
    // Restore only the moving parts. Keep the actual aircraft, seat and rig.
    for (const key of Object.keys(this.checkpoint())) {
      if (!Object.hasOwn(data, key)) throw new Error('Incomplete flight deck');
      Reflect.set(this, key, Reflect.get(data, key));
    }
  }

  // What follows here is Aurora's own deck. Another carrier brings a rig that
  // puts her own places and her own gear behind the same names.

  /** Where she keeps station about the carrier. */
  protected post(): Vec3 {
    const { seat, side, second, wing } = this;
    return point(
      seat ? station(seat) : this.fighter ? eaglePose(side, !second, 1, true, wing) : petrelPose(side, 1, true),
    );
  }
  /** Which way down she takes. One craft at a time can be on it. */
  get line() {
    return this.side;
  }
  /** Her own place in the stack, outboard of her bay, where she waits for the lift. */
  get stack(): Vec3 {
    const [x, y, z] = this.home;
    const { seat, side } = this;
    if (!seat) return [x - (this.second ? 165 : 80), y + side * 135, z + 130];
    return [
      x - 80 - 85 * seat.lane - 60 * seat.flight,
      y + side * (135 + 45 * seat.flight),
      z + 130 + 40 * seat.squadron,
    ];
  }
  /** How near the gate she must be to start down, in metres. */
  get gateFix() {
    return gateFix;
  }
  /** Where the catapult has her, seconds after she came into the tube. */
  protected shot(age: number) {
    return railState(this.side, this.second, age);
  }
  protected liftPoints(): [Vec3, Vec3] {
    const { side, wing } = this;
    return this.fighter
      ? [metres(lift.x, side * lift.y, liftPadZ(wing)), metres(lift.x, side * lift.y, liftPadZ(wing) + 16)]
      : [metres(apronX, side * apronY, shuttlePadZ), metres(apronX, side * apronY, shuttlePadZ + 18)];
  }
  // The deck gear's own path for her: stand, rail, tube, lift.
  protected rail(phase: number, outbound: boolean): Rail {
    return eaglePose(this.side, !this.second, phase, outbound, this.wing, this.seat);
  }
  /** Send her to a spot on the shuttle apron, or back to her lift with none. */
  assign(spot?: ApronSpot) {
    this.spot = spot;
    this.route = spot ? 'apron' : 'lift';
    if (!spot) [this.pad, this.gate] = this.liftPoints();
    else {
      const z = apronPadZ(this.wing);
      this.pad = metres(spot.x, spot.y, z);
      this.gate = metres(spot.x, spot.y, z + 16);
    }
  }
  /** Through the lock door with her tail clear, where the plating hides her. */
  get below() {
    return this.stage === 'Strike below' && this.position[0] > (apron.fore + 1.7) * m;
  }
  /** How far the lock ahead of her stands open while she is under tow. */
  get doorway() {
    if (this.stage !== 'Strike below' || !this.cleared) return 0;
    if (this.combat) return 1;
    const x = this.position[0] / m;
    return ramp(x, (this.spot?.x ?? apron.fore) + 0.4, apron.fore - 3.2) * (1 - ramp(this.locked, 0.4, 3.4));
  }
  get done() {
    return this.stage === 'On station' || this.stage === 'Secured';
  }
  /** On her way out, and still in the hands of the deck. */
  get launching() {
    return ['Standby', 'Transfer rail', 'Catapult', 'Clear bow', 'Lift off'].includes(this.stage);
  }
  get mechanical() {
    return (
      this.stage === 'Transfer rail' ||
      this.stage === 'Catapult' ||
      this.stage === 'Lift down' ||
      this.stage === 'Strike below' ||
      (this.stage === 'Standby' && this.outbound)
    );
  }
  get airborne() {
    return !this.mechanical && this.stage !== 'Secured';
  }
  /** Where she is steered on leaving her tube, and whether she has passed it. */
  get bowGate(): Vec3 {
    return metres(bowGate.x, this.side * (this.second ? 27 : 16), bowGate.z);
  }
  get pastBow() {
    const gate = this.bowGate;
    return this.position[0] >= gate[0] || Math.hypot(...subtract(gate, this.position)) < bowGate.radius;
  }
  /** A fighter flying free of the deck gear can be taken by hand. */
  get takeable() {
    return (
      this.fighter &&
      !this.lost &&
      !this.helm &&
      this.deltaV > pilotReserve(Math.hypot(...this.velocity)) &&
      ['Clear bow', 'Form up', 'On station', 'Approach'].includes(this.stage)
    );
  }
  /** Hand her to the pilot, on the attitude she holds now. */
  take() {
    if (!this.takeable) return false;
    this.helm = new Helm(this.pose);
    this.stage = 'Manual';
    return true;
  }
  /** Give her back to the autopilot, which flies to her station or to the lift. */
  release() {
    if (!this.helm) return;
    this.helm = undefined;
    this.stage = this.outbound ? 'Form up' : 'Approach';
  }
  get pose() {
    const base = new Maneuver(0, 1, m, ...(this.position.map((x) => x / m) as Vec3));
    [base.vx, base.vy, base.vz] = this.velocity;
    if (!this.mechanical) [base.ax, base.ay, base.az] = this.acceleration;
    if (this.helm)
      return {
        ...base.pose(),
        ...this.helm.angles(),
        ...this.helm.plumes(this.acceleration),
        gear: 0,
        spread: 1,
        internal: false,
        tilt: 0,
      };
    const docking =
      this.stage === 'Descent' || this.stage === 'Lift off' || this.mechanical || this.stage === 'Secured';
    const p = base.pose(docking ? 0 : 1);
    const height = (this.position[2] - this.pad[2]) / m;
    const gear = this.mechanical || this.stage === 'Secured' ? 1 : docking ? 1 - ramp(height, 9, 15) : 0;
    if (!this.fighter) return { ...vectorPods(p, docking ? 1 : 0), gear, spread: 0, internal: false };
    // Under tow she is folded on her gear, and gone once the door shuts.
    if (this.stage === 'Strike below') return { ...p, gear: 1, spread: 0, internal: this.lost || this.below, tilt: 0 };
    const rig = this.rail(this.phase, this.outbound);
    const attached = this.mechanical || this.stage === 'Secured';
    return {
      ...p,
      gear: attached ? rig.gear : this.outbound ? 0 : gear,
      spread: attached ? 0 : this.outbound ? ramp(this.phase, 0.4, 0.49) : 1 - gear,
      // On the catapult she is in plain sight down the open tube.
      internal: this.lost || this.stage === 'Transfer rail' || (attached && this.stage !== 'Catapult' && rig.internal),
      tilt: 0,
    };
  }

  // Within a distance in metres she has arrived, at any speed that would
  // carry her across it in under a second. Without one she must stop there.
  private flyTo(goal: Vec3, speed: number, field: BattleField, within = 0.015, through = false) {
    const offset = subtract(goal, this.position);
    const distance = Math.hypot(...offset);
    const limit = craftDrive[this.craft].g;
    const closing = through ? speed : Math.min(speed, Math.sqrt(1.32 * gravity * limit * distance), distance * 1.45);
    const desired = offset.map((x) => (x * closing) / Math.max(distance, 1e-8)) as Vec3;
    field.kick(this, zero, dt);
    const initial = [...this.velocity];
    drive(this, desired, limit);
    for (let i = 0; i < 3; i++) this.acceleration[i] = (this.velocity[i] - initial[i]) / dt;
    return distance < within && Math.hypot(...this.velocity) < within * 1.7;
  }

  // The shaft is free for her to come down, and the lift itself to take her.
  tick(field: BattleField, liftFree: boolean, padFree = true) {
    if (this.done) return;
    const age = (this.elapsed += dt) - this.delay;
    if (age < 0) return;
    if (this.stage === 'Standby')
      this.stage = this.outbound ? (this.fighter ? 'Transfer rail' : 'Lift off') : 'Approach';
    if (this.stage === 'Transfer rail' || this.stage === 'Catapult') {
      const railAge = age - transfer;
      if (railAge < 0) {
        this.phase = (0.2 * age) / transfer;
        const shift = subtract(this.shot(0).position, this.stand);
        const p = new Maneuver(age / transfer, transfer / timeCompression, 1, ...this.stand).burn(0, 1, ...shift);
        this.position = [p.x, p.y, p.z];
        this.velocity = [p.vx, p.vy, p.vz];
        return;
      }
      this.stage = 'Catapult';
      this.phase = lanePhase(railAge);
      const rail = this.shot(railAge);
      this.position = rail.position;
      this.velocity = rail.velocity;
      this.load = rail.load;
      this.acceleration = [rail.load * gravity, 0, 0];
      if (railAge + 1e-8 >= releaseTime) this.stage = 'Clear bow';
      return;
    }
    if (this.stage === 'Clear bow') {
      this.phase = Math.min(0.55, this.phase + dt / 36);
      this.flyTo(this.bowGate, bowGate.speed, field, 0, true);
      if (this.pastBow) this.stage = 'Form up';
    } else if (this.stage === 'Lift off') {
      this.phase = Math.min(0.32, this.phase + dt / 27);
      if (this.flyTo(this.gate, 18, field)) this.stage = 'Form up';
    } else if (this.stage === 'Form up') {
      this.phase = Math.min(0.95, this.phase + dt / 45);
      if (this.flyTo(this.station, this.fighter ? 70 : 38, field)) this.stage = 'On station';
    } else if (this.stage === 'Approach') {
      this.phase = Math.min(0.63, this.phase + dt / 42);
      const point = liftFree ? this.gate : metres(lift.x - 12, this.side * (lift.y + 15), liftPadZ(this.wing) + 22);
      // A fighter need not stop over the lift: the descent centres her.
      if (this.flyTo(point, this.fighter ? 52 : 32, field, this.fighter ? gateFix : undefined) && liftFree)
        this.stage = 'Descent';
    } else if (this.stage === 'Descent') {
      const height = (this.position[2] - this.pad[2]) / (this.gate[2] - this.pad[2]);
      this.phase = 0.63 + 0.09 * (1 - height);
      if (this.flyTo(this.pad, this.fighter ? landSpeed : 8, field) && padFree)
        this.stage = this.fighter ? 'Lift down' : 'Secured';
    } else if (this.stage === 'Strike below') {
      // The tractor holds her on the spot until the deck clears the lane.
      const gear = this.combat ? combatTow : tow;
      const end = (apron.fore + gear.inside) * m;
      const left = end - this.position[0];
      const speed =
        !this.cleared || left <= 0
          ? 0
          : Math.min(gear.speed, this.velocity[0] + gear.push * dt, Math.sqrt(2 * gear.push * left) + 0.05);
      this.velocity = [speed, 0, 0];
      this.acceleration = [0, 0, 0];
      this.position = [Math.min(end, this.position[0] + speed * dt), this.pad[1], this.pad[2]];
      if (left <= 0 && (this.locked += dt) >= gear.cycle) this.stage = 'Secured';
    } else if (this.stage === 'Manual') {
      // The same split gravity step and the same drive as the autopilot.
      field.kick(this, zero, dt);
      const initial = [...this.velocity];
      this.helm!.fly(this, craftDrive[this.craft].g);
      for (let i = 0; i < 3; i++) this.acceleration[i] = (this.velocity[i] - initial[i]) / dt;
      if (this.deltaV <= pilotReserve(Math.hypot(...this.velocity))) this.release();
    } else if (this.stage === 'Lift down') {
      this.phase = Math.min(1, returnLift + ((this.liftTime += dt) / liftCycle) * (1 - returnLift));
      const p = this.rail(this.phase, false);
      this.position = point(p);
      this.velocity = [p.vx, p.vy, p.vz];
      if (this.phase >= 1) this.stage = 'Secured';
    }
    if (this.done) {
      this.phase = 1;
      this.velocity = [0, 0, 0];
      this.load = 0;
      this.acceleration = [0, 0, 0];
    }
    // Rail, standby and secured ticks return early without a gravity step.
    return this.airborne && !this.done;
  }
}

export class Sortie {
  readonly members: DeckCraft[];
  private ticks = 0;
  private remainder = 0;
  private readonly free: DeckCraft[] = [];
  get elapsed() {
    return this.ticks * dt;
  }
  constructor(
    readonly craft: Craft,
    wing: Wing,
    readonly outbound: boolean,
    readonly field: BattleField,
    previous?: Sortie,
  ) {
    this.members = [-1, 1].flatMap((side) =>
      (craft === 'eagles' ? [false, true] : [side > 0]).map(
        (second) => new DeckCraft(craft, side, second, wing, outbound, previous?.member(side, second)),
      ),
    );
  }
  member(side: number, second: boolean) {
    return this.members.find((u) => u.side === side && u.second === second)!;
  }
  advance(seconds: number): Flight {
    this.remainder += seconds;
    while (this.remainder + 1e-10 >= dt && !this.members.every((u) => u.done)) {
      this.remainder -= dt;
      this.free.length = 0;
      for (const unit of this.members) {
        const lead = this.member(unit.side, false);
        const liftFree =
          !unit.fighter || !unit.second || lead.done || (lead.stage === 'Lift down' && lead.phase >= liftClear);
        // She follows her leader down as soon as the lift has taken him
        // below, and lands on it once he is stowed.
        if (unit.tick(this.field, liftFree, !unit.fighter || !unit.second || lead.stage !== 'Lift down'))
          this.free.push(unit);
        if (this.ticks % 6 === 0 && unit.airborne) {
          unit.trail.push([...unit.position]);
          if (unit.trail.length > 60) unit.trail.shift();
        }
      }
      this.field.advance(dt);
      for (const unit of this.free) this.field.kick(unit, zero, dt);
      this.ticks++;
    }
    const done = this.members.every((u) => u.done);
    if (done && !this.outbound) return securedFlights[this.craft];
    // Legacy deck occupancy and departure locks expect a bounded progress
    // value. This display value never drives the vehicle simulation.
    const time = done ? duration[this.craft] : Math.min(duration[this.craft] - 0.01, this.elapsed / timeCompression);
    return { outbound: this.outbound, paused: false, live: this, time };
  }
}
