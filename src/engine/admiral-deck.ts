import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import type { Craft, Flight, Flights, WingState } from './aurora/sortie';
import { duration, securedFlights } from './aurora/sortie';
import { bowGate, DeckCraft, gateFix, landSpeed, liftClear, transfer } from './aurora/live-sortie';
import { releaseTime } from './aurora/catapult';
import { craftDrive, gravity, physicsStep as dt } from './aurora/flight-physics';
import {
  ApronControl,
  callSigns,
  laneStagger,
  organisation,
  tubeCycle,
  wingPlan,
  type LaneState,
  type Seat,
} from './aurora/squadrons';
import { armoury, TurnRound, turnRound, type TurnJob } from './aurora/turn-round';
import { brief } from './deck-orders';
import { SORTIE_RANGE } from '../lib/flight/ranges';
import type { Unit, VesselBattle } from './vessel-battle';

/** One flight of a squadron, as the deck names it. */
export type FlightId = { squadron: number; flight: number };
export const flightName = ({ squadron, flight }: FlightId) => callSigns[squadron] + ' ' + (flight + 1);
export type Slot = {
  /** Her berth, counted over the whole deck. The turn-round knows her by it. */
  index: number;
  rig: DeckCraft;
  unit?: Unit;
  returning: boolean;
  hp: number;
  fuel: number;
  seat?: Seat;
  /** When she reached the holding stack, for first come, first served. */
  held?: number;
  /** She has been out in this fight, so her pilots have left the cockpit. */
  flown?: boolean;
};
type Guidance = [Vec3, number];
const approachSpeeds = {
  eagles: { join: 280, far: 1200, gate: 52, land: landSpeed },
  petrels: { join: 110, far: 500, gate: 32, land: 8 },
};
/** Metres from the ship at which a craft is on her way and not in the pattern. */
export const pattern = 50_000;
// The way home from a fight can be thousands of kilometres. She coasts it at
// what the tank allows and is down to the joining speed at the pattern.
export function homeward(craft: Craft, distance: number, deltaV = Infinity) {
  const { join, far } = approachSpeeds[craft];
  if (distance <= pattern) return join;
  return Math.max(join, Math.min(far, deltaV / 2.6, join + (distance - pattern) / 200));
}
// Budget acceleration and braking on all three legs, plus station keeping
// during the intercept and the slower gate, alignment and descent phases.
function landingReserve(craft: Craft, distance = 0) {
  const { join, gate, land } = approachSpeeds[craft];
  return 2 * (homeward(craft, distance) + gate + land) + (45 + Math.min(distance, pattern) / join) * 0.48 * gravity;
}
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const fighterHp = 24;
// The crews of one bay take on a whole flight at once: two flights, one from
// each bay's doors, and a third one waits. See TurnRound.
const crews = organisation.flight;
// Down and no longer the pattern's concern: on a lift, under tow or stowed.
const landed = ['Lift down', 'Strike below', 'Secured'];
// Older saves know nothing of the turn-round, the alert or a cleared deck.
type Saved = ReturnType<AdmiralDeck['checkpoint']>;
type DeckSave = Pick<Saved, 'combat' | 'slots'> & Partial<Saved>;
export type SquadronStatus = WingState['squadrons'][number];

// One physical berth per airframe: every stand of both fighter bays and the
// two Petrel stands. The encounter owns the only dynamic state. DeckCraft
// supplies the articulated model and carrier-relative fix.
export class AdmiralDeck {
  readonly slots: Slot[] = [];
  readonly plan: ReturnType<typeof wingPlan>;
  readonly apron = new ApronControl<Unit>();
  // The bridge reports its circuits here. Unpowered or damaged lifts send
  // the wing to the apron. Without the locks nothing can be struck below.
  power = { lifts: true, locks: true };
  /** Petrel stands the freight desk holds: a shuttle or cargo rig is there, or due back. */
  freight = [false, false];
  // Each lift has the fighter cleared down its shaft, and behind her the
  // one cleared to the gate above it, who starts down once the lift is below.
  private lifts = new Map<number, Unit>();
  private following = new Map<number, Unit>();
  /** Told of every fighter that will not come home, for whoever keeps the wing. */
  onLoss?: () => void;
  /** More than a flight is coming home: the lock doors are down until the last is below. */
  combat = false;
  /** Fighters that came home and are made ready below. */
  readonly turn = new TurnRound(crews);
  /** The flight that stands in the launch airlocks and goes by herself. */
  alert?: FlightId & { since: number };
  /** The deck is kept clear for landing since then. `met` says that somebody has come home to it. */
  clearing?: { since: number; met: boolean };
  /** When the Petrels are back on their stands after that. */
  private towedBack = 0;
  private towing = new Set<Unit>();
  private idle?: { key: string; flight: Flight };
  constructor(private game: VesselBattle) {
    this.plan = wingPlan(game.wing);
    for (const seat of this.plan.seats) {
      const rig = new DeckCraft('eagles', seat.side, seat.lane === 1, game.wing, false, undefined, 0, seat);
      const index = this.slots.length;
      this.slots.push({ index, rig: this.stow(rig), returning: false, hp: fighterHp, fuel: rig.deltaV, seat });
    }
    for (const side of [-1, 1]) {
      const rig = new DeckCraft('petrels', side, side > 0, game.wing, false);
      this.slots.push({ index: this.slots.length, rig: this.stow(rig), returning: false, hp: 32, fuel: rig.deltaV });
    }
    const reserves = game.orbit?.deckReserves;
    if (reserves) {
      // The last two tanks belong to the Petrels, even when the new wing
      // has a different number of fighter stands.
      this.slots.forEach((slot, i) => {
        const saved = slot.seat
          ? i < reserves.length - 2
            ? reserves[i]
            : undefined
          : reserves.at(i - this.slots.length);
        if (saved !== undefined) slot.fuel = Math.min(slot.fuel, saved);
      });
      this.count();
    }
  }
  private stow(rig: DeckCraft) {
    rig.stage = 'Secured';
    rig.phase = 1;
    rig.position = [...rig.stand];
    return rig;
  }
  checkpoint() {
    return {
      combat: this.combat,
      turn: this.turn.checkpoint(this.game.now),
      alert: this.alert,
      clearing: this.clearing,
      towedBack: this.towedBack,
      slots: this.slots.map(({ hp, fuel, unit, held, returning, flown, rig }) => ({
        hp,
        fuel,
        held,
        flown,
        returning,
        flight: unit && {
          id: unit.id,
          rig: rig.checkpoint(),
          spot: rig.spot && this.apron.spots.indexOf(rig.spot),
          towing: this.towing.has(unit),
          lift: this.lifts.get(rig.side) === unit,
          following: this.following.get(rig.side) === unit,
        },
      })),
    };
  }

  resume(save: DeckSave) {
    if (save.slots.length !== this.slots.length) throw new Error('Wing changed');
    this.combat = save.combat;
    const aboard = ({ slot }: TurnJob) => !!this.slots[slot]?.seat && !save.slots[slot].flight && save.slots[slot].hp > 0;
    this.turn.restore((save.turn ?? []).filter(aboard));
    this.alert = save.alert && this.flight(save.alert).length ? { ...save.alert } : undefined;
    this.clearing = save.clearing && { ...save.clearing };
    this.towedBack = save.towedBack ?? 0;
    save.slots.forEach(({ hp, fuel, held, returning, flown, flight }, i) => {
      const slot = this.slots[i];
      Object.assign(slot, { hp, fuel, held, returning, flown });
      const rig = slot.rig;
      rig.lost = !hp;
      if (!flight) return;
      const unit = this.game.get(flight.id);
      if (!unit || unit.name !== rig.name) throw new Error('Unknown flight');
      rig.resume(flight.rig);
      unit.deck = rig;
      slot.unit = unit;
      if (flight.spot !== undefined) rig.spot = this.apron.restore(unit, flight.spot, flight.towing);
      if (flight.towing) this.towing.add(unit);
      if (flight.lift) this.lifts.set(rig.side, unit);
      if (flight.following) this.following.set(rig.side, unit);
    });
    this.count();
  }

  saveReserves() {
    if (this.game.orbit) this.game.orbit.deckReserves = this.slots.map((slot) => this.tank(slot));
  }
  /** Δv aboard a craft, wherever she is. */
  tank(slot: Slot) {
    return slot.unit?.deltaV ?? this.turn.fuel(slot.index, this.game.now) ?? slot.fuel;
  }
  // A new local frame at the berth does not repair or refuel the wing.
  restore(previous: AdmiralDeck) {
    for (const slot of this.slots) {
      const saved = previous.slots.find((s) => s.rig.name === slot.rig.name);
      if (!saved) continue;
      slot.fuel = previous.tank(saved);
      slot.hp = saved.hp;
      slot.rig.lost = !saved.hp;
    }
    this.power = { ...previous.power };
    this.freight = [...previous.freight];
    this.count();
  }
  /** Fill the stands from a wing of so many fighters, out or aboard. New ones
   * come fuelled and whole. The seats furthest from the tubes stay empty. */
  provision(strength: number) {
    const seated = this.slots.filter((slot) => slot.seat);
    let living = seated.filter((slot) => (slot.unit?.hp ?? slot.hp) > 0).length;
    for (const slot of seated) {
      if (living >= strength) break;
      if (slot.unit || slot.hp) continue;
      slot.hp = fighterHp;
      slot.fuel = craftDrive.eagles.deltaV;
      slot.rig.lost = false;
      living++;
    }
    for (const slot of seated.reverse()) {
      if (living <= strength) break;
      if (slot.unit || !slot.hp) continue;
      slot.hp = 0;
      slot.rig.lost = true;
      living--;
    }
    this.count();
  }
  private count() {
    this.game.ammo.Wing = this.readySquadrons;
  }
  get active() {
    return this.slots.filter((s) => s.unit);
  }
  /** Craft that can be sent out now. With `early` also those whose crews would have to let go of them. */
  available(craft: Craft, early = false) {
    return this.slots.filter((slot) => slot.rig.craft === craft && this.fit(slot, early));
  }
  private fit(slot: Slot, early = false) {
    if (slot.unit || slot.hp <= 0) return false;
    if (!slot.seat && (this.clearing || this.game.now < this.towedBack)) return false;
    if (this.turn.has(slot.index) && !(early && this.turn.stowed(slot.index, this.game.now))) return false;
    return this.tank(slot) >= this.leastFuel(slot.rig.craft);
  }
  /** Less than this in the tank, and she could not even go round and land. */
  leastFuel(craft: Craft) {
    return landingReserve(craft) + (craft === 'eagles' ? 320 : 50);
  }
  /** Squadrons with at least one fighter fit to launch. */
  get readySquadrons() {
    return new Set(this.available('eagles').map((s) => s.seat!.squadron)).size;
  }
  refuel() {
    if (this.game.operating) return;
    for (const job of this.turn.finish()) this.handBack(job);
    for (const slot of this.slots) if (slot.hp) slot.fuel = craftDrive[slot.rig.craft].deltaV;
    this.count();
    this.saveReserves();
  }
  /** The berths of one flight, leader first. */
  flight({ squadron, flight }: FlightId) {
    return this.slots.filter((slot) => slot.seat?.squadron === squadron && slot.seat.flight === flight);
  }
  // A fighter order launches the next ready squadron, or its next flight:
  // one craft per tube, each tube firing again a cycle later. A shuttle
  // order launches one Petrel, or both. A flight that is named can be sent
  // early, with what her crews have got into her by now.
  launch(craft: Craft, group: boolean, squadron?: number, named?: { flight: number; early?: boolean }) {
    const game = this.game;
    game.commit();
    this.settle();
    if (this.clearing) {
      game.message = 'Launches held · The deck is clear for landing';
      return;
    }
    let slots = this.available(craft, named?.early);
    if (craft === 'eagles') {
      const pick = squadron ?? slots[0]?.seat!.squadron;
      slots = slots.filter((s) => s.seat!.squadron === pick);
      if (named) slots = slots.filter((s) => s.seat!.flight === named.flight);
      else if (!group) slots = slots.filter((s) => s.seat!.flight === slots[0].seat!.flight);
    } else if (!group) slots = slots.slice(0, 1);
    const delays = this.schedule(slots);
    let first: Unit | undefined;
    slots.forEach((slot, i) => {
      const { side, second } = slot.rig;
      const taken = this.turn.pull(slot.index, game.now);
      if (taken) {
        slot.fuel = taken.fuel;
        slot.hp += taken.patched;
      }
      const rig = new DeckCraft(
        craft,
        side,
        second,
        game.wing,
        true,
        undefined,
        slot.seat ? delays[i] : group ? undefined : 0,
        slot.seat,
      );
      slot.rig = rig;
      slot.returning = false;
      slot.held = undefined;
      const unit = game.create(
        rig.name,
        rig.fighter ? game.wing : 'petrel',
        rig.fighter ? 'Fighter' : 'Shuttle',
        true,
        add(game.flag.position, rig.position),
        [...game.flag.velocity],
        rig.fighter ? fighterHp : 32,
      );
      unit.deck = rig;
      unit.launcher = game.flag.id;
      unit.hp = slot.hp;
      unit.deltaV = rig.deltaV = slot.fuel;
      unit.ignition = rig.delay + (rig.fighter ? transfer + releaseTime : 0);
      if (taken?.armed) armoury.load(unit);
      slot.unit = unit;
      first ??= unit;
    });
    this.count();
    if (first) {
      const seat = slots[0].seat;
      game.message = seat
        ? this.plan.squadrons[seat.squadron].name + ' · Launching ' + slots.length
        : first.name + ' · Launching';
    }
    return first;
  }
  /** Seconds until each of these could be on her catapult, in this order. Nothing is booked by asking. */
  schedule(slots: readonly Slot[]) {
    const booked = new Map<string, number[]>();
    return slots.map(({ seat, index }) => {
      if (!seat) return 0;
      const tube = seat.side + ':' + seat.lane;
      let shots = booked.get(tube);
      if (!shots) booked.set(tube, (shots = this.shots(seat)));
      // The outer lane fires a little after the inner, and a tube needs its
      // whole cycle before and after every shot.
      let at = this.game.now + this.manning(this.slots[index]) + seat.lane * laneStagger;
      for (const shot of shots) if (Math.abs(at - shot) < tubeCycle - 1e-6) at = shot + tubeCycle;
      shots.push(at);
      shots.sort((a, b) => a - b);
      return at - this.game.now;
    });
  }
  // When this seat's tube fires or has fired, as the craft on their way through it have it.
  private shots(seat: Pick<Seat, 'side' | 'lane'>) {
    return this.active
      .filter(({ seat: other }) => other?.side === seat.side && other.lane === seat.lane)
      .map(({ unit, rig }) => this.game.now - unit!.age + rig.delay)
      .sort((a, b) => a - b);
  }
  /** Seconds until a tube can fire again after all who are on their way through it. */
  tubeFree(tube: Pick<Seat, 'side' | 'lane'>) {
    const last = this.shots(tube).at(-1);
    return last === undefined ? 0 : Math.max(0, last + tubeCycle - this.game.now);
  }
  /** Seconds before she can roll to her tube: her pilots, and a flight on alert that stands in the way. */
  manning(slot: Slot) {
    if (!slot.seat) return 0;
    if (this.onAlert(slot)) return Math.max(0, this.alertAt - this.game.now);
    return (slot.flown ? turnRound.man : 0) + (this.standby ? turnRound.swap : 0);
  }
  onAlert({ seat }: Slot) {
    return !!this.alert && seat?.squadron === this.alert.squadron && seat.flight === this.alert.flight;
  }
  /** The flight on alert is in the airlocks now. */
  private get standby() {
    return !!this.alert && this.game.now >= this.alertAt && this.flight(this.alert).some((slot) => this.fit(slot));
  }
  /** When the pilots of the flight on alert sit in their craft, and she stands in the airlocks. */
  get alertAt() {
    const { alert } = this;
    if (!alert) return Infinity;
    return alert.since + (this.flight(alert).some((slot) => slot.flown) ? turnRound.man : turnRound.swap);
  }
  /** Keep this flight ready to go by herself, or nobody. Her crews take her first from then on. */
  standTo(named?: FlightId) {
    this.game.commit();
    const now = this.game.now;
    const turn = (id: FlightId, first: boolean) => this.turn.hurry(this.flight(id).map((slot) => slot.index), first, now);
    if (this.alert) turn(this.alert, false);
    this.alert = named && { squadron: named.squadron, flight: named.flight, since: now };
    if (named) turn(named, true);
  }
  // The flight on alert goes by herself as soon as her last fighter is ready
  // and something that can be fought is coming at the carrier.
  private scramble() {
    const { game, alert } = this;
    if (!alert || !game.fighting || this.clearing || game.now < Math.max(this.alertAt, this.looked + 0.5)) return;
    this.looked = game.now;
    const flight = this.flight(alert).filter((slot) => slot.hp > 0);
    if (!flight.length || flight.some((slot) => slot.unit || this.turn.has(slot.index))) return;
    const threat = game.targets.find((u) => u.hp > 0 && u.kind !== 'Slug' && this.closing(u));
    if (!threat || !this.launch('eagles', false, alert.squadron, { flight: alert.flight })) return;
    const name = flightName(alert);
    const units = flight.flatMap((slot) => slot.unit ?? []);
    brief(game, units, { kind: 'Patrol', target: game.flag.id, priority: 'Any' });
    game.message = name + ' · Alert launch';
    game.note('launch', units[0], name + ' · Alert launch against ' + threat.name);
  }
  private looked = -1;
  private closing(u: Unit) {
    const offset = subtract(u.position, this.game.flag.position);
    const drift = subtract(u.velocity, this.game.flag.velocity);
    return (
      Math.hypot(...offset) <= 1000 * SORTIE_RANGE && offset[0] * drift[0] + offset[1] * drift[1] + offset[2] * drift[2] < 0
    );
  }

  /** Keep the deck clear for landing: nobody goes out, and the Petrels make room on the apron. Or open it again. */
  clear(on: boolean) {
    const { game } = this;
    game.commit();
    const now = game.now;
    if (on === !!this.clearing) return;
    if (!on) {
      // They come out again, or back from as far as they have got.
      this.towedBack = now + Math.min(turnRound.clear, now - this.clearing!.since);
      this.clearing = undefined;
      game.message = 'Deck open · Launches resumed';
      return;
    }
    this.clearing = { since: now - Math.max(0, this.towedBack - now), met: false };
    this.towedBack = 0;
    // Whoever has not rolled yet goes back to her stand.
    const back = this.active.filter(({ seat, rig, unit }) => seat && rig.stage === 'Standby' && unit!.age < rig.delay);
    for (const slot of back) {
      const unit = slot.unit!;
      game.units = game.units.filter((u) => u !== unit);
      game.commands.tasks.delete(unit.id);
      this.park(slot);
      if (slot.fuel < craftDrive.eagles.deltaV) this.takeOn(slot);
    }
    game.commands.prune();
    this.count();
    game.message = 'Deck clear for landing · Launches held';
  }
  /** Seconds until the apron is free of Petrels, while it is being cleared. */
  get clearIn() {
    return this.clearing && Math.max(0, this.clearing.since + turnRound.clear - this.game.now);
  }
  /** The Petrel of this side is inside, or on her way through the side lock. */
  below(side: number) {
    const slot = this.slots.find((s) => !s.seat && s.rig.side === side)!;
    if (slot.unit || !slot.hp) return false;
    return this.inside || this.game.now < this.towedBack || this.apron.busy(side < 0 ? 0 : 2);
  }
  private get inside() {
    return !!this.clearing && this.game.now >= this.clearing.since + turnRound.clear;
  }
  /** She is on her stand, with what she has left. */
  private park(slot: Slot) {
    const unit = slot.unit!;
    slot.hp = unit.hp;
    slot.fuel = unit.deltaV;
    slot.unit = undefined;
    slot.returning = false;
    slot.held = undefined;
  }
  // A crew takes her on. The Petrels have no crews of their own in a fight.
  private takeOn(slot: Slot, unit?: Unit) {
    const { rig, index, hp, fuel } = slot;
    this.turn.add(
      {
        slot: index,
        bay: rig.side,
        landed: this.game.now,
        first: (this.alert && this.onAlert(slot)) || undefined,
        from: fuel,
        to: craftDrive.eagles.deltaV,
        arms: unit ? armoury.seconds(unit) : 0,
        holes: fighterHp - hp,
      },
      this.game.now,
    );
  }
  private settle() {
    for (const job of this.turn.settle(this.game.now)) this.handBack(job);
  }
  /** When something happens on deck next. The clock must not run past it in one stride. */
  get due() {
    const { now } = this.game;
    const times = [this.turn.next, this.towedBack, (this.clearing?.since ?? 0) + turnRound.clear, this.alertAt];
    return Math.min(...times.filter((time) => time > now + 1e-6));
  }
  private handBack({ slot, to }: TurnJob) {
    Object.assign(this.slots[slot], { fuel: to, hp: fighterHp });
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
    if (count) this.game.message = 'Returning to ' + this.game.flag.name + ' · ' + count;
    return count > 0;
  }
  returning(unit: Unit) {
    return this.slots.some((s) => s.unit === unit && s.returning);
  }
  /** The deployed units of one squadron, leader first. */
  squadron(index: number) {
    return this.active.filter((s) => s.seat?.squadron === index).map((s) => s.unit!);
  }
  /** The first member of her flight free to fight, whom the others follow onto a target. */
  leader(unit: Unit) {
    const seat = unit.deck?.seat;
    if (!seat) return unit;
    const mates = this.active.filter((s) => s.seat?.squadron === seat.squadron && s.seat.flight === seat.flight);
    return mates.find((s) => s.unit!.hp && !s.returning && s.rig.stage === 'Under orders')?.unit ?? unit;
  }

  // The state of each Petrel lane on the apron, port to starboard, with the
  // centre lane between them. See ApronControl for what each one allows.
  get lanes(): LaneState[] {
    const side = (index: number): LaneState => {
      if (this.freight[index]) return 'held';
      const slot = this.slots.find((s) => !s.rig.fighter && s.rig.side === (index ? 1 : -1))!;
      if (!slot.hp) return 'open';
      if (!slot.unit) return this.inside ? 'open' : this.below(slot.rig.side) ? 'inbound' : 'standing';
      if (slot.returning) return 'inbound';
      return ['Standby', 'Lift off'].includes(slot.rig.stage) ? 'standing' : 'open';
    };
    return [side(0), 'open', side(1)];
  }
  /** Returning fighters still in the air. */
  get pattern() {
    return this.active.filter((s) => s.rig.fighter && s.returning && !landed.includes(s.rig.stage)).length;
  }
  // Hurt, or down to the fuel for one approach.
  private emergency(slot: Slot) {
    const u = slot.unit!;
    return u.hp <= u.maxHp / 2 || u.deltaV < 1.25 * landingReserve('eagles');
  }
  // The apron takes fighters only when it is needed: a lift is dark or
  // damaged, more than a flight is waiting to come down, or she cannot wait.
  // Once it has opened for a squadron it stays open, doors down, until the
  // last of her is below. The locks must have power, or she could never
  // leave her spot.
  apronOpen(slot?: Slot) {
    if (!this.power.locks) return false;
    return (
      !this.power.lifts || this.combat || this.pattern > organisation.flight || (!!slot && this.emergency(slot))
    );
  }
  /** Why a fighter in the stack is not coming down, for the bridge. */
  get recoveryHold() {
    if (this.power.lifts) return;
    return this.power.locks
      ? 'Fighter lifts offline · Recovering on the apron'
      : 'Fighter lifts and shuttle locks offline · Wing holding';
  }
  // Give out the lifts and the apron once a tick, before anyone steers.
  // Emergencies go first, then the order of arrival in the stack.
  marshal() {
    const fighters = this.active.filter((s) => s.rig.fighter);
    for (const slot of fighters) {
      const u = slot.unit!,
        rig = slot.rig;
      if (!slot.returning || landed.includes(rig.stage)) continue;
      // Wave her off if the gear she was promised has lost power.
      const lifted = this.lifts.get(rig.side) === u || this.following.get(rig.side) === u;
      const bound = lifted ? 'lift' : this.apron.spotOf(u) ? 'apron' : undefined;
      if ((bound === 'lift' && !this.power.lifts) || (bound === 'apron' && !this.power.locks)) {
        this.free(u);
        rig.assign();
        rig.stage = 'Holding';
        this.game.message = rig.name + ' · Waved off';
      }
    }
    this.doors();
    for (const { rig } of fighters) rig.combat = this.combat;
    // A lift that has taken its fighter below is given to the one behind her.
    for (const [side, u] of this.lifts) {
      const rig = u.deck!;
      if (rig.stage === 'Lift down' && rig.phase >= liftClear) this.lifts.delete(side);
    }
    for (const [side, u] of this.following) {
      if (this.lifts.has(side)) continue;
      this.lifts.set(side, u);
      this.following.delete(side);
    }
    const waiting = fighters.filter((s) => s.returning && s.rig.stage === 'Holding' && !this.bound(s.unit!));
    for (const slot of waiting) slot.held ??= this.game.time;
    waiting.sort(
      (a, b) => Number(this.emergency(b)) - Number(this.emergency(a)) || a.held! - b.held! || a.unit!.id - b.unit!.id,
    );
    for (const slot of waiting) {
      const u = slot.unit!,
        rig = slot.rig;
      if (this.power.lifts && !this.lifts.has(rig.side)) {
        this.lifts.set(rig.side, u);
        rig.assign();
        continue;
      }
      // One who cannot wait takes the apron before a place behind the lift.
      const spot = this.emergency(slot) && this.apronOpen(slot) ? this.apron.reserve(u, this.lanes) : undefined;
      if (spot) rig.assign(spot);
      else if (this.power.lifts && !this.following.has(rig.side) && this.leftGate(rig.side)) {
        this.following.set(rig.side, u);
        rig.assign();
      } else if (this.apronOpen(slot)) {
        const open = this.apron.reserve(u, this.lanes);
        if (open) rig.assign(open);
      }
    }
  }
  // The lock doors go down when more than a flight is coming home and come
  // up when the last of them is below, or when the locks lose power.
  private doors() {
    const home = this.active.some((s) => s.rig.fighter && s.returning);
    if (this.clearing) {
      if (home) this.clearing.met = true;
      else if (this.clearing.met) this.clear(false);
    }
    if (!this.power.locks || !home) this.combat = false;
    else if (this.clearing || this.pattern > organisation.flight) this.combat = true;
  }
  /** Returning fighters in the order they will be taken: those with a lift or a spot, then the stack. */
  get landing() {
    const rank = (s: Slot) =>
      landed.includes(s.rig.stage) ? 0 : s.rig.stage === 'Descent' ? 1 : this.bound(s.unit!) ? 2 : s.rig.stage === 'Holding' ? 3 : 4;
    return this.active
      .filter((s) => s.rig.fighter && s.returning && s.unit!.hp > 0)
      .sort(
        (a, b) =>
          rank(a) - rank(b) ||
          Number(this.emergency(b)) - Number(this.emergency(a)) ||
          (a.held ?? Infinity) - (b.held ?? Infinity) ||
          Math.hypot(...a.rig.position) - Math.hypot(...b.rig.position),
      );
  }
  // The fighter on a lift has started down, so the gate above it is free.
  private leftGate(side: number) {
    const stage = this.lifts.get(side)?.deck!.stage;
    return stage === 'Descent' || stage === 'Lift down';
  }
  private bound(unit: Unit) {
    const side = unit.deck!.side;
    return this.lifts.get(side) === unit || this.following.get(side) === unit || !!unit.deck!.spot;
  }
  private free(unit: Unit) {
    if (this.lifts.get(unit.deck!.side) === unit) this.lifts.delete(unit.deck!.side);
    if (this.following.get(unit.deck!.side) === unit) this.following.delete(unit.deck!.side);
    this.apron.release(unit);
    this.towing.delete(unit);
  }

  // She takes the next stage within a fix of the goal, in metres, at any
  // speed that would carry her across it in about half a second.
  private steer(u: Unit, goal: Vec3, speed: number, next?: DeckCraft['stage'], fix = 0.12, step = dt): Guidance {
    const rig = u.deck!;
    const offset = subtract(goal, rig.position);
    const d = Math.hypot(...offset);
    const g = craftDrive[rig.craft].g;
    // Over a long step she must not be carried across the goal and back.
    const closing = Math.min(speed, Math.sqrt(1.32 * gravity * g * d), d * Math.min(1.45, 0.5 / step));
    if (next && d < fix && Math.hypot(...rig.velocity) < fix * 1.84) rig.stage = next;
    return [add(this.game.flag.velocity, offset.map((x) => (x * closing) / Math.max(1e-8, d)) as Vec3), g];
  }
  // Each seat waits in its own place in the stack, outboard of its bay.
  private holding(rig: DeckCraft): Vec3 {
    const [x, y, z] = rig.home;
    const seat = rig.seat;
    if (!seat) return [x - (rig.second ? 165 : 80), y + rig.side * 135, z + 130];
    return [
      x - 80 - 85 * seat.lane - 60 * seat.flight,
      y + rig.side * (135 + 45 * seat.flight),
      z + 130 + 40 * seat.squadron,
    ];
  }
  // Guidance requests a velocity. VesselBattle integrates that request
  // together with the flagship, every other contact and both gravity kicks.
  pilot(unit: Unit, step = dt): Guidance | undefined {
    const rig = unit.deck!;
    const distance = Math.hypot(...rig.position);
    const side = rig.side;
    if (rig.mechanical) return [unit.velocity, 0];
    if (rig.stage === 'Lift off') {
      rig.phase = Math.min(0.32, rig.phase + dt / 27);
      return this.steer(unit, rig.gate, 18, 'Form up');
    }
    if (rig.stage === 'Clear bow') {
      // She keeps her catapult speed through the gate ahead of the bow.
      rig.phase = Math.min(0.55, rig.phase + dt / 36);
      if (!rig.pastBow) {
        const offset = subtract(rig.bowGate, rig.position);
        const d = Math.hypot(...offset);
        return [
          add(this.game.flag.velocity, offset.map((x) => (x * bowGate.speed) / d) as Vec3),
          craftDrive[rig.craft].g,
        ];
      }
      rig.stage = 'Form up';
    }
    const speeds = approachSpeeds[rig.craft];
    if (
      !this.returning(unit) &&
      unit.deltaV <= this.bingo(unit)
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
        const down = !rig.fighter ? 'Secured' : rig.route === 'apron' ? 'Strike below' : 'Lift down';
        // The lift never takes a second fighter before the first is stowed.
        const fouled =
          down === 'Lift down' &&
          this.active.some((s) => s.unit !== unit && s.rig.side === side && s.rig.stage === 'Lift down');
        return this.steer(unit, rig.pad, speeds.land, fouled ? undefined : down);
      }
      // Join from above the hull before crossing to the landing corridor.
      const holding = this.holding(rig);
      // A fighter joins the stack on the move. A Petrel stops in it.
      if (rig.stage === 'Approach')
        return this.steer(
          unit,
          holding,
          homeward(rig.craft, distance, unit.deltaV),
          'Holding',
          rig.fighter ? 25 : undefined,
          step,
        );
      // A fighter waits in the stack for a lift or a spot, so a distant one
      // cannot block her wingman. A Petrel waits for fighters to clear her stand.
      if (rig.fighter ? !this.bound(unit) : this.apron.busy(side < 0 ? 0 : 2)) return this.steer(unit, holding, 65);
      rig.phase = Math.min(0.63, rig.phase + dt / 15);
      // The fighter behind the one on the lift waits at the gate for the shaft.
      const cleared = this.following.get(side) !== unit;
      return this.steer(unit, rig.gate, speeds.gate, cleared ? 'Descent' : undefined, rig.fighter ? gateFix : undefined);
    }
    rig.phase = Math.min(1, rig.phase + dt / 12);
    if (this.game.commands?.tasks.has(unit.id) || (this.game.fighting && rig.fighter)) {
      if (rig.stage !== 'Under orders') this.game.commands?.released(unit);
      rig.stage = 'Under orders';
      return;
    }
    if (rig.stage === 'Under orders') rig.stage = 'Form up';
    const speed = distance > pattern ? homeward(rig.craft, distance, unit.deltaV) : rig.fighter ? 210 : 90;
    return this.steer(unit, rig.station, speed, 'On station', undefined, step);
  }
  /** Δv at which a craft turns for home by herself: the way back, the landing and the speed she has to lose. */
  bingo(unit: Unit) {
    const rig = unit.deck!;
    return landingReserve(rig.craft, Math.hypot(...rig.position)) + Math.hypot(...rig.velocity);
  }
  /** She is on her way, and nothing about the deck concerns her yet. */
  far(unit: Unit) {
    const rig = unit.deck!;
    return rig.airborne && Math.hypot(...rig.position) > pattern;
  }
  private follow({ unit, rig }: Slot) {
    rig.position = subtract(unit!.position, this.game.flag.position);
    rig.velocity = subtract(unit!.velocity, this.game.flag.velocity);
    rig.load = unit!.load;
    rig.deltaV = unit!.deltaV;
  }
  /** Bring every craft in flight up to date after a step of any length. */
  track() {
    for (const slot of this.active) if (!slot.rig.mechanical) this.follow(slot);
  }
  // The carrier constrains only the transfer rail, catapult, lift and tow.
  // Never run the standalone Sortie integrator on an Admiral contact.
  finishStep() {
    const game = this.game;
    for (const slot of this.active) {
      const u = slot.unit!,
        rig = slot.rig;
      if (rig.stage === 'Strike below') {
        // A tow starts when the lane ahead and its lock are clear, and
        // stops where it stands if the locks lose power.
        if (!this.towing.has(u) && this.power.locks && this.apron.tow(u)) this.towing.add(u);
        rig.cleared = this.towing.has(u) && this.power.locks;
      }
      if (rig.mechanical) {
        if (rig.fighter) rig.tick(game.space, true);
        u.position = add(game.flag.position, rig.position);
        u.velocity = add(game.flag.velocity, rig.velocity);
        u.load = rig.load;
        if (!rig.fighter && u.age >= rig.delay) rig.stage = 'Lift off';
      } else {
        this.follow(slot);
        if (rig.airborne && Math.round(u.age / dt) % 6 === 0) {
          rig.trail.push([...rig.position]);
          if (rig.trail.length > 60) rig.trail.shift();
        }
      }
      rig.deltaV = u.deltaV;
      if (rig.stage === 'Secured') {
        game.units = game.units.filter((other) => other !== u);
        game.message = rig.name + ' · Secured';
      } else if (rig.launching) {
        game.commands?.updateLaunch(u);
      }
    }
  }
  prune() {
    for (const slot of this.active) {
      const u = slot.unit!;
      if (u.hp && slot.rig.stage !== 'Secured') continue;
      this.free(u);
      this.park(slot);
      slot.rig.lost = !u.hp;
      if (!slot.seat) continue;
      if (!u.hp) this.onLoss?.();
      else if (this.game.fighting || this.game.patrolling || this.game.result) {
        slot.flown = true;
        this.takeOn(slot, u);
      }
    }
    this.settle();
    // Once nobody is out and nobody fights, the clock stops. The crews have
    // all the time they need.
    if (this.turn.size && !this.game.operating) for (const job of this.turn.finish()) this.handBack(job);
    this.doors();
    this.scramble();
    this.count();
  }

  /** Each squadron as the bridge reads it: who is aboard, out, coming home or gone. */
  get squadrons(): SquadronStatus[] {
    const fit = new Set(this.available('eagles'));
    return this.plan.squadrons.map((squadron) => {
      const slots = this.slots.filter((s) => s.seat?.squadron === squadron.index);
      const out = slots.filter((s) => s.unit);
      const lost = slots.filter((s) => !s.hp).length;
      const ready = slots.filter((s) => fit.has(s)).length;
      const returning = out.filter((s) => s.returning).length;
      const stage = !out.length
        ? lost === slots.length
          ? 'Lost'
          : ready
            ? 'Ready'
            : slots.some((s) => this.turn.has(s.index))
              ? 'Turn-round'
              : 'Refuel'
        : returning === out.length
          ? 'Recovering'
          : out.some((s) => ['Standby', 'Transfer rail', 'Catapult', 'Clear bow'].includes(s.rig.stage))
            ? 'Launching'
            : out.some((s) => s.rig.stage === 'Under orders')
              ? 'In action'
              : 'On station';
      return {
        index: squadron.index,
        name: squadron.name,
        call: squadron.call,
        total: slots.length,
        ready,
        out: out.length,
        returning,
        lost,
        stage,
        leader: out.find((s) => s.unit!.hp)?.rig.name,
        fuel: out.length ? Math.min(...out.map((s) => s.unit!.deltaV)) : undefined,
      };
    });
  }
  private wingState(): WingState {
    const aboard: boolean[] = [];
    for (const slot of this.slots) if (slot.seat) aboard[slot.seat.stand] = !slot.unit && slot.hp > 0;
    const lanes = this.lanes;
    return {
      aboard,
      squadrons: this.squadrons,
      lifts: this.power.lifts,
      locks: this.power.locks,
      apronOpen: this.apronOpen(),
      combat: this.combat,
      pattern: this.pattern,
      below: [this.below(-1), this.below(1)],
      spots: this.apron.spots.map((spot) => ({
        lane: spot.lane,
        row: spot.row,
        state: lanes[spot.lane],
        craft: this.apron.holder(spot)?.name,
      })),
    };
  }
  private group(craft: Craft, paused: boolean): Flight {
    const slots = this.slots.filter((s) => s.rig.craft === craft);
    const deployed = slots.filter((s) => s.unit);
    const lost = slots.filter((s) => !s.hp).map((s) => s.rig.name);
    const ready = this.available(craft).length;
    const fighters = craft === 'eagles';
    if (!deployed.length) {
      if (!fighters)
        return ready === slots.length ? securedFlights[craft] : { ...securedFlights[craft], shared: true, ready, lost };
      // Keep one object while nothing changes, so an idle deck stays quiet.
      const key = [ready, lost.length, this.power.lifts, this.power.locks, this.combat, this.lanes, this.below(-1), this.below(1)].join();
      if (this.idle?.key !== key)
        this.idle = { key, flight: { ...securedFlights[craft], shared: true, ready, lost, wing: this.wingState() } };
      return this.idle.flight;
    }
    const members = deployed.map((s) => s.rig);
    const active = deployed.some((s) => s.returning || !['On station', 'Under orders'].includes(s.rig.stage));
    return {
      outbound: deployed.some((s) => !s.returning),
      paused,
      lost,
      ready,
      shared: true,
      wing: fighters ? this.wingState() : undefined,
      // A bounded deck indicator for the existing power and departure
      // interlocks. Only game.time drives this flight.
      time: active ? duration[craft] - 0.01 : duration[craft],
      live: {
        members,
        elapsed: this.game.time,
        field: this.game.space,
        member: (side, second) =>
          (deployed.find((s) => s.rig.side === side && s.rig.second === second) ??
            slots.find((s) => s.rig.side === side && s.rig.second === second))!.rig,
      },
    };
  }
  flights(paused: boolean): Flights {
    return { eagles: this.group('eagles', paused), petrels: this.group('petrels', paused) };
  }
}
