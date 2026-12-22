import type { Vec3 } from '../astro/kepler';
import { Defense, PD_RANGE, threats } from './defense';
import { Missile, MISSILE_RANGE, ordnance, type FlightPoint } from './missile';
import { type Propagator, type State, subtract } from './propagator';
import { COMBAT_STEP, MAX_WAVES, RELOAD, Salvos, timing } from './salvo';
import { type Signal, passiveRange, signatureRange, QUIET_RANGE } from './sensors';
import type { ContactPlot, Track } from './tracks';
import { type Design, equipment, initialDesign, validDesign } from './shipyard';

const RESPONSE_DELAY = 20;
const LAUNCH_EXPOSURE = 45;
const ENEMY_RELOAD = 240;

interface Combatant {
  hull: number;
  rounds: number;
  ready: number;
  defense: Defense;
  fit: ReturnType<typeof equipment>;
  stock: number;
  charged: number;
  silent: boolean;
  exposedUntil: number;
}

interface Engagement {
  attacker: number;
  respond: number;
  until: number;
  rallied: boolean;
  counterBattery: boolean;
}

interface Event {
  time: number;
  message: string;
  danger: boolean;
  impact?: FlightPoint;
  beam?: Vec3;
}

const range = (a: Vec3, b: Vec3) => Math.hypot(...subtract(a, b));

function outfit(id: number, design: Design): Combatant {
  const fit = equipment(design);
  return {
    fit,
    hull: 100,
    rounds: id > 0 ? fit.magazine : 3,
    ready: 0,
    defense: new Defense(id < 0, fit.bursts, fit.packs),
    silent: false,
    exposedUntil: 0,
    charged: 0,
    stock: fit.gun.rounds,
  };
}

function launchBlock(track: Track | undefined, shooter: Vec3, now: number, armament: Combatant, battery = false) {
  if (!armament.hull) return 'Ship disabled';
  if (armament.silent) return 'Silent running';
  if (!track) return 'Select a contact';
  if (!track.live && track.time !== now) return 'Contact lost · pulse to reacquire';
  if (battery && armament.fit.design.battery === 'mac' && !track.live) return 'Live track required';
  if (range(track.position, shooter) > (battery ? armament.fit.gun.range : MISSILE_RANGE)) return 'Out of range';
  if (!(battery ? armament.stock : armament.rounds)) return 'Magazine empty';
  if (now < (battery ? armament.charged : armament.ready)) return 'Reloading';
  return '';
}

/** The two sides use the same missiles and collision checks. Positive IDs
 * belong to player ships. Only contact numbers reach the chart. */
export class Combat {
  private readonly salvos = new Salvos();
  private readonly units = new Map<number, Combatant>();
  private readonly defenders = new Map<number, Engagement>();
  private flights: Missile[] = [];
  private serial = 0;
  private readonly events: Event[] = [];
  next = Infinity;

  constructor(
    private readonly plot: ContactPlot,
    private readonly shipName: (id: number) => string,
  ) {}

  unit(id: number) {
    let unit = this.units.get(id);
    if (!unit) {
      unit = outfit(id, initialDesign(id));
      this.units.set(id, unit);
    }
    return unit;
  }

  refit(id: number, design: Design) {
    if (id <= 0 || !validDesign(design) || this.active || !this.unit(id).hull) return false;
    const old = this.unit(id);
    const unit = outfit(id, design);
    unit.hull = old.hull;
    unit.silent = old.silent;
    const { pd, evade, cover } = old.defense;
    Object.assign(unit.defense, { pd, evade, cover });
    this.units.set(id, unit);
    return true;
  }

  service(id: number) {
    const unit = this.unit(id);
    if (
      !unit.hull ||
      this.active ||
      (unit.hull === 100 &&
        unit.rounds === unit.fit.magazine &&
        unit.stock === unit.fit.gun.rounds &&
        !unit.defense.depleted)
    )
      return false;
    unit.hull = 100;
    unit.rounds = unit.fit.magazine;
    unit.stock = unit.fit.gun.rounds;
    unit.ready = unit.charged = 0;
    unit.defense.service();
    return true;
  }

  resetShip(id: number) {
    this.salvos.removeShip(id);
    this.units.set(id, outfit(id, this.unit(id).fit.design));
    this.flights = this.flights.filter((m) => m.target !== id);
    for (const [patrol, engagement] of this.defenders) if (engagement.attacker === id) this.defenders.delete(patrol);
  }

  private log(time: number, message: string, danger = false, impact?: FlightPoint, beam?: Vec3) {
    this.events.unshift({ time, message, danger, impact, beam });
    this.events.length = Math.min(32, this.events.length);
  }

  private observedName(id: number) {
    if (id > 0) return this.shipName(id);
    const track = this.plot.trackFor(id);
    return track?.live ? 'H' + track.number : undefined;
  }

  private launch(owner: number, target: number, start: State, aim: Vec3, earth: Vec3, salvo?: number) {
    const unit = this.unit(owner);
    unit.rounds--;
    unit.ready = start.elapsed + (owner > 0 ? RELOAD : ENEMY_RELOAD);
    this.flights.push(new Missile(++this.serial, owner, target, start, aim, earth, { kind: 'missile', salvo }));
    this.alert(owner, target, start.elapsed, false);
  }

  private alert(owner: number, target: number, time: number, battery: boolean) {
    this.next = Math.min(this.next, time + COMBAT_STEP);
    this.unit(owner).exposedUntil = time + LAUNCH_EXPOSURE;
    if (owner > 0) {
      const prior = this.defenders.get(target);
      this.defenders.set(target, {
        attacker: owner,
        respond: prior?.respond ?? time + RESPONSE_DELAY,
        until: time + 900,
        counterBattery: battery || !!prior?.counterBattery,
        rallied: prior?.rallied ?? false,
      });
    }
  }

  private battery(owner: number, target: number, start: State, aim: Vec3, earth: Vec3, velocity: () => Vec3) {
    const unit = this.unit(owner);
    const { design, gun } = unit.fit;
    const kind = design.battery;
    unit.stock--;
    unit.charged = start.elapsed + gun.reload;
    for (let i = 0; i < gun.count; i++) {
      const spread = 8 * (i - (gun.count - 1) / 2);
      const payload =
        kind === 'mac'
          ? { kind, damage: gun.damage, targetVelocity: velocity() }
          : { kind, damage: gun.damage, spread };
      this.flights.push(new Missile(++this.serial, owner, target, start, aim, earth, payload));
    }
    this.alert(owner, target, start.elapsed, true);
    const label =
      owner > 0
        ? gun.name + ' · H' + this.plot.trackFor(target)?.number
        : 'Incoming ' + ordnance[design.battery] + ' · ' + this.shipName(target);
    this.log(start.elapsed, label, owner < 0);
  }

  fireBattery(id: number, number: number, start: State, earth: Vec3, velocity: (target: number) => Vec3) {
    const target = this.plot.find(number);
    if (id <= 0 || !target || launchBlock(target.track, start.position, start.elapsed, this.unit(id), true))
      return false;
    this.battery(id, target.id, start, target.track.position, earth, () => velocity(target.id));
    return true;
  }

  fire(id: number, number: number, start: State, earth: Vec3) {
    const target = this.plot.find(number);
    if (
      id <= 0 ||
      !target ||
      this.salvos.has(id) ||
      launchBlock(target.track, start.position, start.elapsed, this.unit(id))
    )
      return false;
    this.launch(id, target.id, start, target.track.position, earth);
    this.log(start.elapsed, 'Missile away · H' + number);
    return true;
  }

  plan(group: ReadonlySet<number>, number: number | null, now: number, allies: Signal[], waves: number, sync: boolean) {
    const track = number === null ? undefined : this.plot.find(number)?.track;
    const members = allies.map(({ id, position }) => {
      const unit = this.unit(id);
      const blocked = this.salvos.has(id)
        ? 'In salvo'
        : launchBlock(track, position, now, unit) || (unit.rounds < waves ? 'Low ammo' : '');
      return {
        id,
        included: group.has(id),
        rounds: unit.rounds,
        blocked,
        reload: Math.max(0, unit.ready - now),
        distance: track ? range(position, track.position) : 0,
      };
    });
    const selected = members.filter((ship) => ship.included);
    const unavailable = selected.find((ship) => ship.blocked);
    const blocked = !track
      ? 'Select a contact'
      : selected.length < 2 || selected.length !== group.size
        ? 'Pick 2+ ships'
        : (unavailable?.blocked ?? '');
    const launches = timing(selected, sync);
    const clear =
      selected.length > 0 && (members.every((m) => m.blocked) || members.every((m) => m.included === !m.blocked));
    return { members, launches, blocked, waves, sync, clear, count: selected.length };
  }

  order(
    group: ReadonlySet<number>,
    number: number,
    now: number,
    allies: Signal[],
    waves: number,
    sync: boolean,
    earth: Vec3,
    velocity: (id: number) => Vec3,
  ) {
    if (!Number.isInteger(waves) || waves < 1 || waves > MAX_WAVES) return false;
    const target = this.plot.find(number);
    const plan = this.plan(group, number, now, allies, waves, sync);
    if (!target || plan.blocked) return false;
    const members = plan.members.filter((ship) => ship.included);
    const order = this.salvos.schedule(now, target.id, members, waves, sync);
    this.log(now, 'Salvo S' + order + ' · ' + members.length + ' ships × ' + waves + ' → H' + number);
    this.dispatch(now, earth, allies, [], velocity, order);
    return true;
  }

  cancelSalvo(number: number, now: number) {
    if (!this.salvos.cancel(number)) return false;
    this.log(now, 'Salvo S' + number + ' canceled');
    return true;
  }

  private dispatch(
    now: number,
    earth: Vec3,
    allies: Signal[],
    enemies: Signal[],
    velocity: (id: number) => Vec3,
    only?: number,
  ) {
    this.salvos.dispatch(
      now,
      (order, { owner, wave }) => {
        const friendly = owner > 0;
        const ship = (friendly ? allies : enemies).find((s) => s.id === owner);
        const unit = this.unit(owner);
        if (!ship || !unit.hull || !this.unit(order.target).hull) return false;
        let aim: Vec3;
        if (friendly) {
          const track = this.plot.trackFor(order.target);
          const blocked = launchBlock(track, ship.position, now, unit);
          if (!track || blocked) {
            this.log(now, 'S' + order.number + ' · ' + this.shipName(owner) + ' stopped · ' + blocked);
            return false;
          }
          aim = track.position;
          this.log(now, 'S' + order.number + ' · Wave ' + wave + ' · ' + this.shipName(owner) + ' → H' + track.number);
        } else {
          const target = allies.find((s) => s.id === order.target);
          if (!target || !this.canReturnFire(ship, target, now)) return false;
          aim = target.position;
          this.log(now, 'Incoming salvo · ' + this.shipName(target.id), true);
        }
        const start = {
          elapsed: now,
          position: ship.position,
          velocity: unit.defense.velocity(velocity(owner), now),
          impact: null,
        };
        this.launch(owner, order.target, start, aim, earth, order.number);
        return true;
      },
      only,
    );
  }

  private canReturnFire(ship: Signal, target: Signal, now: number) {
    const unit = this.unit(ship.id);
    return (
      unit.hull > 0 &&
      unit.rounds > 0 &&
      now >= unit.ready &&
      range(ship.position, target.position) <= Math.min(MISSILE_RANGE, signatureRange(target))
    );
  }

  /** Scenario attackers still need a sensor return, a free launcher and ammunition.
   * Dispatch checks the target again when each launch is actually due. */
  raid(now: number, enemies: Signal[], target: Signal) {
    if (target.id <= 0 || !this.unit(target.id).hull) return false;
    const group = enemies
      .filter((ship) => ship.id < 0 && !this.salvos.has(ship.id) && this.canReturnFire(ship, target, now))
      .map((ship) => ({ id: ship.id, distance: range(ship.position, target.position) }));
    if (!group.length) return false;
    this.salvos.schedule(now, target.id, group, 1, true);
    this.next = Math.min(this.next, now + COMBAT_STEP);
    return true;
  }

  /** Respond to observed missiles, never to the player's selection or queued orders. */
  private rally(now: number, leader: Signal, target: Signal, enemies: Signal[]) {
    if (range(leader.position, target.position) > signatureRange(target)) return false;
    const attackers = new Set(
      this.flights
        .filter((m) => m.target === leader.id && range(leader.position, m.state.position) <= passiveRange(m.thrust))
        .map((m) => m.owner),
    );
    if (attackers.size < 2) return false;
    const group = enemies
      .filter(
        (e) =>
          range(e.position, leader.position) <= QUIET_RANGE &&
          !this.salvos.has(e.id) &&
          this.canReturnFire(e, target, now),
      )
      .map((e) => ({ id: e.id, distance: range(e.position, target.position) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
    if (group.length < 2) return false;
    this.salvos.schedule(now, target.id, group, 1, true);
    return true;
  }

  evade(now: number, ship: Signal) {
    if (ship.id <= 0 || !this.unit(ship.id).hull) return false;
    const missile = this.unit(ship.id).defense.respond(now, ship, this.flights, true);
    if (!missile) return false;
    this.log(now, this.shipName(ship.id) + ' evading M' + missile);
    return true;
  }

  escorts(now: number, target: Signal, side: Signal[]) {
    if (target.fleet === undefined) return [];
    return side.filter((other) => {
      if (other.id === target.id || other.fleet !== target.fleet || range(other.position, target.position) > PD_RANGE)
        return false;
      const { hull, defense } = this.unit(other.id);
      return hull > 0 && defense.cover && defense.armed(now);
    });
  }

  private intercept(now: number, m: Missile, target: Signal, earth: Vec3, crossedHull: boolean, side: Signal[]) {
    const own = this.unit(target.id).defense;
    // Reserve ready batteries for their own ship first. An escort can
    // cover a gap only if the projectile is inside its actual firing ring.
    const gun = own.armed(now)
      ? target
      : this.escorts(now, target, side).sort(
          (a, b) => range(a.position, m.state.position) - range(b.position, m.state.position),
        )[0];
    if (!gun) return false;
    const distance = crossedHull && gun === target ? 0 : range(m.state.position, gun.position);
    if (!this.unit(gun.id).defense.intercept(now, distance)) return false;
    const label = this.observedName(target.id);
    const source = this.observedName(gun.id);
    if (label && source) {
      const saved = target === gun ? '' : ' for ' + label;
      this.log(
        now,
        source + ' PD intercepted M' + m.number + saved,
        target.id < 0,
        { position: [...m.state.position], earth },
        [...gun.position],
      );
    } else this.log(now, 'M' + m.number + ' lost');
    return true;
  }

  /** Called on a fixed simulation cadence, including between render frames. */
  step(
    now: number,
    gravity: Propagator,
    earth: Vec3,
    allies: Signal[],
    enemies: Signal[],
    velocity: (id: number) => Vec3,
  ) {
    const active: Missile[] = [];
    for (const m of this.flights) {
      const incoming = m.owner < 0;
      const target = (incoming ? allies : enemies).find((ship) => ship.id === m.target);
      const victim = this.unit(m.target);
      if (!target || !victim.hull) continue;
      const observers = incoming ? enemies : allies;
      const limit = signatureRange(target);
      const lock =
        range(m.state.position, target.position) <= limit ||
        observers.some((o) => this.unit(o.id).hull && range(o.position, target.position) <= limit);
      const { defense } = victim;
      const decoy = defense.decoy(target.position, now, m.number);
      const result = m.step(gravity, now, target.position, lock, earth, decoy);
      // Resolve close passes before damage, even when a step crossed the
      // hull. Save the battery when a decoy is already taking this shot.
      const reachable = m.kind !== 'mac' && ((!decoy && !result) || result === 'hit');
      if (reachable && this.intercept(now, m, target, earth, result === 'hit', incoming ? allies : enemies)) continue;
      if (result === 'evaded') {
        const label = this.observedName(target.id);
        this.log(now, label ? label + ' evaded M' + m.number : 'M' + m.number + ' lost', !incoming);
        continue;
      }
      if (!result) {
        // A coasting threat may go dark. Never replay the hidden part of
        // its flight path when a receiver picks it up again.
        if (incoming && !allies.some((ship) => range(ship.position, m.state.position) <= passiveRange(m.thrust)))
          m.trail.length = 0;
        active.push(m);
        continue;
      }
      if (result === 'hit') {
        victim.hull = Math.max(0, victim.hull - Math.round((m.damage * (100 - victim.fit.armor)) / 100));
        const label = incoming ? this.shipName(target.id) : 'H' + this.plot.trackFor(target.id)?.number;
        const outcome = victim.hull ? 'hit · ' + victim.hull + '% hull' : incoming ? 'disabled' : 'destroyed';
        this.log(now, label + ' ' + outcome, incoming, { position: [...m.state.position], earth });
        if (!victim.hull) {
          this.defenders.delete(target.id);
          this.salvos.removeShip(target.id);
          this.plot.remove(target.id);
        }
      } else {
        this.log(
          now,
          (incoming ? 'Incoming ' + ordnance[m.kind] : ordnance[m.kind] + ' ' + m.number) +
            (result === 'surface' ? ' struck ' + m.state.impact : ' expired'),
        );
      }
    }
    this.flights = active;
    let maneuvering = false;
    for (const ship of [...allies, ...enemies]) {
      const { hull, defense } = this.unit(ship.id);
      if (!hull) continue;
      const missile = defense.respond(now, ship, active);
      if (missile) {
        const label = this.observedName(ship.id);
        if (label) this.log(now, label + ' evading M' + missile, ship.id < 0);
      }
      if (defense.active(now)) maneuvering = true;
    }
    for (const [id, engagement] of this.defenders) {
      const enemy = enemies.find((e) => e.id === id);
      const unit = this.unit(id);
      const target = allies.find((a) => a.id === engagement.attacker);
      if (
        !enemy ||
        !unit.hull ||
        (!unit.rounds && !(engagement.counterBattery && unit.stock)) ||
        !target ||
        !this.unit(target.id).hull ||
        now > engagement.until
      ) {
        this.defenders.delete(id);
        continue;
      }
      if (now < engagement.respond) continue;
      // Answer a heavy-weapon attack with the ship's own fitted battery,
      // but never use a player's firing order as a substitute for detection.
      if (
        engagement.counterBattery &&
        unit.stock &&
        now >= unit.charged &&
        range(enemy.position, target.position) <= Math.min(unit.fit.gun.range, signatureRange(target))
      ) {
        this.battery(
          id,
          target.id,
          {
            elapsed: now,
            position: enemy.position,
            velocity: unit.defense.velocity(velocity(id), now),
            impact: null,
          },
          target.position,
          earth,
          () => this.unit(target.id).defense.velocity(velocity(target.id), now),
        );
        engagement.counterBattery = false;
        engagement.respond = now + RELOAD;
        continue;
      }
      if (!engagement.rallied && this.rally(now, enemy, target, enemies)) {
        engagement.rallied = true;
        continue;
      }
      if (this.salvos.has(id) || !this.canReturnFire(enemy, target, now)) continue;
      this.launch(
        id,
        target.id,
        {
          elapsed: now,
          position: enemy.position,
          velocity: unit.defense.velocity(velocity(id), now),
          impact: null,
        },
        target.position,
        earth,
      );
      this.log(now, 'Incoming missile · ' + this.shipName(target.id), true);
    }
    this.dispatch(now, earth, allies, enemies, velocity);
    const reloading = Array.from(this.units).some(
      ([id, unit]) =>
        id > 0 && unit.hull > 0 && ((unit.rounds > 0 && unit.ready > now) || (unit.stock > 0 && unit.charged > now)),
    );
    this.next =
      this.flights.length || this.defenders.size || this.salvos.pending || reloading || maneuvering
        ? now + COMBAT_STEP
        : Infinity;
  }

  get active() {
    return Number.isFinite(this.next);
  }

  snapshot(
    id: number,
    number: number | null,
    now: number,
    position: Vec3,
    preview: boolean,
    gravity: Propagator,
    forecast = true,
  ) {
    const unit = this.unit(id);
    const target = number === null ? undefined : this.plot.find(number);
    const defense = unit.defense.snapshot(now);
    const enemy = target?.track.live ? this.unit(target.id) : undefined;
    return {
      hull: unit.hull,
      fit: unit.fit,
      silent: unit.silent,
      exposure: Math.max(0, unit.exposedUntil - now),
      stock: unit.stock,
      batteryReload: Math.max(0, unit.charged - now),
      batteryBlock: preview ? 'Return to live time' : launchBlock(target?.track, position, now, unit, true),
      targetClass: enemy?.fit.design.hull,
      rounds: unit.rounds,
      defense,
      nearest: preview ? undefined : threats(id, position, this.flights, true)[0],
      targetEvading: !!enemy?.defense.active(now),
      active: this.active,
      target: target?.track.number ?? null,
      targetHull: enemy?.hull ?? null,
      range: target ? range(position, target.track.position) : null,
      blocked: preview
        ? 'Return to live time'
        : this.salvos.has(id)
          ? 'In salvo'
          : launchBlock(target?.track, position, now, unit),
      orders: this.salvos.friendly().map((order) => ({
        number: order.number,
        target: this.plot.trackFor(order.target)?.number,
        remaining: order.shots.length,
        next: Math.max(0, order.shots[0].at - now),
        owners: [...new Set(order.shots.map((shot) => shot.owner))],
      })),
      reload: Math.max(0, unit.ready - now),
      events: this.events.slice(),
      missiles: preview
        ? []
        : this.flights
            .filter((m) => m.trail.length > 0)
            .map((m) => ({
              number: m.number,
              kind: m.kind,
              incoming: m.owner < 0,
              salvo: m.salvo === undefined ? null : m.owner > 0 ? m.salvo : true,
              ship: m.owner > 0 ? m.owner : m.target,
              position: m.state.position.slice() as Vec3,
              velocity: m.state.velocity.slice() as Vec3,
              thrust: m.thrust,
              fuel: m.fuel,
              trail: m.trail.slice(),
              forecast: forecast && m.owner > 0 ? m.forecast(gravity) : [],
            })),
    };
  }
}
