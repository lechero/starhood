import type { Vec3 } from '../../lib/astro/kepler';
import type { Wing } from '../../lib/flight/aurora/grid';
import { subtract } from '../../lib/flight/propagator';
import type { BattleField } from '../battle-field';
import { wingName } from '../capitals';
import { apronX, apronY, lift, liftPadZ, shuttlePadZ } from './airframes';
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

const zero: Vec3 = [0, 0, 0];
const metres = (x: number, y: number, z: number): Vec3 => [x * m, y * m, z * m];
const point = (p: { x: number; y: number; z: number }) => metres(p.x, p.y, p.z);
export const transfer = 9;
const returnLift = 0.72;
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
  readonly pad: Vec3;
  readonly gate: Vec3;
  readonly name: string;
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
    readonly delay = second ? (craft === 'eagles' ? 12 : 15) : 0,
  ) {
    this.fighter = craft === 'eagles';
    this.name = this.fighter
      ? wingName[wing] + (second ? ' Bravo' : ' Alpha') + (side < 0 ? ' 1' : ' 2')
      : 'Petrel 0' + (side < 0 ? 1 : 2);
    this.station = point(this.fighter ? eaglePose(side, !second, 1, true, wing) : petrelPose(side, 1, true));
    this.pad = this.fighter
      ? metres(lift.x, side * lift.y, liftPadZ(wing))
      : metres(apronX, side * apronY, shuttlePadZ);
    this.gate = this.fighter
      ? metres(lift.x, side * lift.y, liftPadZ(wing) + 16)
      : metres(apronX, side * apronY, shuttlePadZ + 18);
    this.stand = this.fighter ? point(eaglePose(side, !second, 0, true, wing)) : [...this.pad];
    this.position = [...(previous?.position ?? (outbound ? this.stand : this.station))];
    this.velocity = previous ? [...previous.velocity] : [0, 0, 0];
    this.deltaV = previous?.deltaV ?? craftDrive[craft].deltaV;
  }
  get done() {
    return this.stage === 'On station' || this.stage === 'Secured';
  }
  get mechanical() {
    return (
      this.stage === 'Transfer rail' ||
      this.stage === 'Catapult' ||
      this.stage === 'Lift down' ||
      (this.stage === 'Standby' && this.outbound)
    );
  }
  get airborne() {
    return !this.mechanical && this.stage !== 'Secured';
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
    const rig = eaglePose(this.side, !this.second, this.phase, this.outbound, this.wing);
    const attached = this.mechanical || this.stage === 'Secured';
    return {
      ...p,
      gear: attached ? rig.gear : this.outbound ? 0 : gear,
      spread: attached ? 0 : this.outbound ? ramp(this.phase, 0.4, 0.49) : 1 - gear,
      internal: this.lost || this.stage === 'Transfer rail' || (attached && rig.internal),
      tilt: 0,
    };
  }

  private flyTo(goal: Vec3, speed: number, field: BattleField) {
    const offset = subtract(goal, this.position);
    const distance = Math.hypot(...offset);
    const limit = craftDrive[this.craft].g;
    const closing = Math.min(speed, Math.sqrt(1.32 * gravity * limit * distance), distance * 1.45);
    const desired = offset.map((x) => (x * closing) / Math.max(distance, 1e-8)) as Vec3;
    field.kick(this, zero, dt);
    const initial = [...this.velocity];
    drive(this, desired, limit);
    for (let i = 0; i < 3; i++) this.acceleration[i] = (this.velocity[i] - initial[i]) / dt;
    return distance < 0.015 && Math.hypot(...this.velocity) < 0.025;
  }

  tick(field: BattleField, liftFree: boolean) {
    if (this.done) return;
    const age = (this.elapsed += dt) - this.delay;
    if (age < 0) return;
    if (this.stage === 'Standby')
      this.stage = this.outbound ? (this.fighter ? 'Transfer rail' : 'Lift off') : 'Approach';
    if (this.stage === 'Transfer rail' || this.stage === 'Catapult') {
      const railAge = age - transfer;
      if (railAge < 0) {
        this.phase = (0.2 * age) / transfer;
        const shift = subtract(railState(this.side, this.second, 0).position, this.stand);
        const p = new Maneuver(age / transfer, transfer / timeCompression, 1, ...this.stand).burn(0, 1, ...shift);
        this.position = [p.x, p.y, p.z];
        this.velocity = [p.vx, p.vy, p.vz];
        return;
      }
      this.stage = 'Catapult';
      this.phase = lanePhase(railAge);
      const rail = railState(this.side, this.second, railAge);
      this.position = rail.position;
      this.velocity = rail.velocity;
      this.load = rail.load;
      this.acceleration = [rail.load * gravity, 0, 0];
      if (railAge + 1e-8 >= releaseTime) this.stage = 'Clear bow';
      return;
    }
    if (this.stage === 'Clear bow') {
      this.phase = Math.min(0.55, this.phase + dt / 36);
      if (this.flyTo(metres(145, this.side * (this.second ? 27 : 16), 34), 72, field)) this.stage = 'Form up';
    } else if (this.stage === 'Lift off') {
      this.phase = Math.min(0.32, this.phase + dt / 27);
      if (this.flyTo(this.gate, 18, field)) this.stage = 'Form up';
    } else if (this.stage === 'Form up') {
      this.phase = Math.min(0.95, this.phase + dt / 45);
      if (this.flyTo(this.station, this.fighter ? 70 : 38, field)) this.stage = 'On station';
    } else if (this.stage === 'Approach') {
      this.phase = Math.min(0.63, this.phase + dt / 42);
      const point = liftFree ? this.gate : metres(lift.x - 12, this.side * (lift.y + 15), liftPadZ(this.wing) + 22);
      if (this.flyTo(point, this.fighter ? 52 : 32, field) && liftFree) this.stage = 'Descent';
    } else if (this.stage === 'Descent') {
      const height = (this.position[2] - this.pad[2]) / (this.gate[2] - this.pad[2]);
      this.phase = 0.63 + 0.09 * (1 - height);
      if (this.flyTo(this.pad, this.fighter ? 12 : 8, field)) this.stage = this.fighter ? 'Lift down' : 'Secured';
    } else if (this.stage === 'Manual') {
      // The same split gravity step and the same drive as the autopilot.
      field.kick(this, zero, dt);
      const initial = [...this.velocity];
      this.helm!.fly(this, craftDrive[this.craft].g);
      for (let i = 0; i < 3; i++) this.acceleration[i] = (this.velocity[i] - initial[i]) / dt;
      if (this.deltaV <= pilotReserve(Math.hypot(...this.velocity))) this.release();
    } else if (this.stage === 'Lift down') {
      this.phase = Math.min(1, returnLift + (this.liftTime += dt) / 54);
      const p = eaglePose(this.side, !this.second, this.phase, false, this.wing);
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
        const liftFree = !unit.fighter || !unit.second || this.member(unit.side, false).done;
        if (unit.tick(this.field, liftFree)) this.free.push(unit);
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
