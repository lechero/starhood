import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import type { Craft, Flight, Flights } from './aurora/sortie';
import { duration, securedFlights } from './aurora/sortie';
import { DeckCraft, transfer } from './aurora/live-sortie';
import { releaseTime } from './aurora/catapult';
import { craftDrive, gravity, physicsStep as dt } from './aurora/flight-physics';
import { metresPerUnit } from './aurora/profile';
import type { Unit, VesselBattle } from './vessel-battle';

type Slot = { rig: DeckCraft; unit?: Unit; returning: boolean; hp: number; fuel: number };
type Guidance = [Vec3, number];
const approachSpeeds = {
  eagles: { join: 280, gate: 52, land: 12 },
  petrels: { join: 110, gate: 32, land: 8 },
};
// Budget acceleration and braking on all three legs, plus station keeping
// during the intercept and the slower gate, alignment and descent phases.
function landingReserve(craft: Craft, distance = 0) {
  const { join, gate, land } = approachSpeeds[craft];
  return 2 * (join + gate + land) + (45 + distance / join) * 0.48 * gravity;
}
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// One physical berth per airframe. The encounter owns the only dynamic
// state. DeckCraft supplies the articulated model and carrier-relative fix.
export class AdmiralDeck {
  readonly slots: Slot[] = [];
  private lifts = new Map<number, Unit>();
  constructor(private game: VesselBattle) {
    for (const craft of ['eagles', 'petrels'] as const) {
      for (const second of [false, true])
        for (const side of [-1, 1]) {
          if (craft === 'petrels' && side !== (second ? 1 : -1)) continue;
          const rig = new DeckCraft(craft, side, second, game.wing, false);
          rig.stage = 'Secured';
          rig.phase = 1;
          rig.position = [...rig.stand];
          this.slots.push({ rig, returning: false, hp: rig.fighter ? 24 : 32, fuel: rig.deltaV });
        }
    }
  }
  // A new local frame at the berth does not repair or refuel the wing.
  restore(previous: AdmiralDeck) {
    for (const slot of this.slots) {
      const saved = previous.slots.find((s) => s.rig.name === slot.rig.name);
      if (!saved) continue;
      slot.fuel = saved.fuel;
      slot.hp = saved.hp;
      slot.rig.lost = !saved.hp;
    }
    this.game.ammo.Wing = this.available('eagles').length;
  }
  get active() {
    return this.slots.filter((s) => s.unit);
  }
  available(craft: Craft) {
    const minFuel = landingReserve(craft) + (craft === 'eagles' ? 320 : 50);
    return this.slots.filter((s) => s.rig.craft === craft && !s.unit && s.hp > 0 && s.fuel >= minFuel);
  }
  refuel() {
    if (this.game.operating) return;
    for (const slot of this.slots) if (slot.hp) slot.fuel = craftDrive[slot.rig.craft].deltaV;
    this.game.ammo.Wing = this.available('eagles').length;
  }
  launch(craft: Craft, group: boolean) {
    const game = this.game;
    const slots = this.available(craft);
    let first: Unit | undefined;
    for (const slot of group ? slots : slots.slice(0, 1)) {
      const { side, second } = slot.rig;
      const rig = new DeckCraft(craft, side, second, game.wing, true, undefined, group ? undefined : 0);
      slot.rig = rig;
      slot.returning = false;
      const unit = game.create(
        rig.name,
        rig.fighter ? game.wing : 'petrel',
        rig.fighter ? 'Fighter' : 'Shuttle',
        true,
        add(game.flag.position, rig.position),
        [...game.flag.velocity],
        rig.fighter ? 24 : 32,
      );
      unit.deck = rig;
      unit.launcher = game.flag.id;
      unit.hp = slot.hp;
      unit.deltaV = rig.deltaV = slot.fuel;
      unit.ignition = rig.delay + (rig.fighter ? transfer + releaseTime : 0);
      slot.unit = unit;
      first ??= unit;
    }
    game.ammo.Wing = this.available('eagles').length;
    if (first) game.message = first.name + ' · Launching';
    return first;
  }
  recall(units: Unit[]) {
    let count = 0;
    for (const slot of this.active) {
      const u = slot.unit!;
      if (!units.includes(u) || slot.returning || !u.hp) continue;
      slot.returning = true;
      this.game.commands?.tasks.delete(u.id);
      u.target = 0;
      count++;
    }
    if (count && this.game.commands) this.game.commands.warning = '';
    if (count) this.game.message = 'Returning to Aurora · ' + count;
    return count > 0;
  }
  returning(unit: Unit) {
    return this.slots.some((s) => s.unit === unit && s.returning);
  }
  private steer(u: Unit, goal: Vec3, speed: number, next?: DeckCraft['stage']): Guidance {
    const rig = u.deck!;
    const offset = subtract(goal, rig.position);
    const d = Math.hypot(...offset);
    const g = craftDrive[rig.craft].g;
    const closing = Math.min(speed, Math.sqrt(1.32 * gravity * g * d), d * 1.45);
    if (next && d < 0.12 && Math.hypot(...rig.velocity) < 0.22) rig.stage = next;
    return [add(this.game.flag.velocity, offset.map((x) => (x * closing) / Math.max(1e-8, d)) as Vec3), g];
  }
  // Guidance requests a velocity. VesselBattle integrates that request
  // together with the flagship, every other contact and both gravity kicks.
  pilot(unit: Unit): Guidance | undefined {
    const rig = unit.deck!;
    const side = rig.side;
    if (rig.mechanical) return [unit.velocity, 0];
    if (rig.stage === 'Lift off') {
      rig.phase = Math.min(0.32, rig.phase + dt / 27);
      return this.steer(unit, rig.gate, 18, 'Form up');
    }
    if (rig.stage === 'Clear bow') {
      rig.phase = Math.min(0.55, rig.phase + dt / 36);
      const clear: Vec3 = [145 * metresPerUnit, side * (rig.second ? 27 : 16) * metresPerUnit, 34 * metresPerUnit];
      return this.steer(unit, clear, 72, 'Form up');
    }
    const speeds = approachSpeeds[rig.craft];
    if (
      !this.returning(unit) &&
      unit.deltaV <= landingReserve(rig.craft, Math.hypot(...rig.position)) + Math.hypot(...rig.velocity)
    ) {
      this.recall([unit]);
      this.game.message = unit.name + ' · Returning on reserve';
    }
    if (this.returning(unit)) {
      if (rig.outbound) {
        rig.outbound = false;
        rig.stage = 'Approach';
        rig.phase = 0;
      }
      if (rig.stage === 'Descent') {
        const height = (rig.position[2] - rig.pad[2]) / (rig.gate[2] - rig.pad[2]);
        rig.phase = 0.63 + 0.09 * (1 - Math.max(0, Math.min(1, height)));
        return this.steer(unit, rig.pad, speeds.land, rig.fighter ? 'Lift down' : 'Secured');
      }
      // Join from above the hull before crossing to the landing corridor.
      const holding: Vec3 = [rig.gate[0] - (rig.second ? 165 : 80), rig.gate[1] + side * 135, rig.gate[2] + 130];
      if (rig.stage === 'Approach') return this.steer(unit, holding, speeds.join, 'Holding');
      // Reserve a lift at the holding point. A distant fighter cannot
      // block its wingman from landing first.
      if (rig.fighter && !this.lifts.has(side)) this.lifts.set(side, unit);
      if (rig.fighter && this.lifts.get(side) !== unit) return this.steer(unit, holding, 65);
      rig.phase = Math.min(0.63, rig.phase + dt / 15);
      return this.steer(unit, rig.gate, speeds.gate, 'Descent');
    }
    rig.phase = Math.min(1, rig.phase + dt / 12);
    if (this.game.commands?.tasks.has(unit.id) || (this.game.fighting && rig.fighter)) {
      rig.stage = 'Under orders';
      return;
    }
    if (rig.stage === 'Under orders') rig.stage = 'Form up';
    return this.steer(unit, rig.station, rig.fighter ? 210 : 90, 'On station');
  }
  // The carrier constrains only the transfer rail, catapult and lift.
  // Never run the standalone Sortie integrator on an Admiral contact.
  finishStep() {
    const game = this.game;
    for (const slot of this.active) {
      const u = slot.unit!,
        rig = slot.rig;
      if (rig.mechanical) {
        if (rig.fighter) rig.tick(game.field!, true);
        u.position = add(game.flag.position, rig.position);
        u.velocity = add(game.flag.velocity, rig.velocity);
        u.load = rig.load;
        if (!rig.fighter && u.age >= rig.delay) rig.stage = 'Lift off';
      } else {
        rig.position = subtract(u.position, game.flag.position);
        rig.velocity = subtract(u.velocity, game.flag.velocity);
        rig.load = u.load;
        if (rig.airborne && Math.round(u.age / dt) % 6 === 0) {
          rig.trail.push([...rig.position]);
          if (rig.trail.length > 60) rig.trail.shift();
        }
      }
      rig.deltaV = u.deltaV;
      if (rig.stage === 'Secured') {
        game.units = game.units.filter((other) => other !== u);
        game.message = rig.name + ' · Secured';
      } else if (['Standby', 'Transfer rail', 'Catapult', 'Clear bow', 'Lift off'].includes(rig.stage)) {
        game.commands?.updateLaunch(u);
      }
    }
  }
  prune() {
    for (const slot of this.active) {
      const u = slot.unit!;
      if (u.hp && slot.rig.stage !== 'Secured') continue;
      if (this.lifts.get(slot.rig.side) === u) this.lifts.delete(slot.rig.side);
      slot.hp = u.hp;
      slot.fuel = u.deltaV;
      slot.rig.lost = !u.hp;
      slot.unit = undefined;
      slot.returning = false;
    }
    this.game.ammo.Wing = this.available('eagles').length;
  }
  private group(craft: Craft, paused: boolean): Flight {
    const slots = this.slots.filter((s) => s.rig.craft === craft);
    const deployed = slots.filter((s) => s.unit);
    const lost = slots.filter((s) => !s.hp).map((s) => s.rig.name);
    const ready = this.available(craft).length;
    if (!deployed.length)
      return ready === slots.length ? securedFlights[craft] : { ...securedFlights[craft], shared: true, ready, lost };
    const members = deployed.map((s) => s.rig);
    const active = deployed.some((s) => s.returning || !['On station', 'Under orders'].includes(s.rig.stage));
    return {
      outbound: deployed.some((s) => !s.returning),
      paused,
      lost,
      ready,
      shared: true,
      // A bounded deck indicator for the existing power and departure
      // interlocks. Only game.time drives this flight.
      time: active ? duration[craft] - 0.01 : duration[craft],
      live: {
        members,
        elapsed: this.game.time,
        field: this.game.field!,
        member: (side, second) => slots.find((s) => s.rig.side === side && s.rig.second === second)!.rig,
      },
    };
  }
  flights(paused: boolean): Flights {
    return { eagles: this.group('eagles', paused), petrels: this.group('petrels', paused) };
  }
}
