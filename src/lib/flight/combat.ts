import type { Vec3 } from '../astro/kepler';
import { Defense, threats } from './defense';
import { Missile, MISSILE_RANGE, type FlightPoint } from './missile';
import { type Propagator, type State, subtract } from './propagator';
import { type Signal, passiveRange } from './sensors';
import type { ContactPlot, Track } from './tracks';

export const MAGAZINE = 6;
const STEP = 5;
const RELOAD = 75;
const RESPONSE_DELAY = 20;
const ENEMY_RELOAD = 240;

interface Combatant {
  hull: number;
  rounds: number;
  ready: number;
  defense: Defense;
}

interface Engagement {
  attacker: number;
  respond: number;
  until: number;
}

interface Event {
  time: number;
  message: string;
  danger: boolean;
  impact?: FlightPoint;
  beam?: Vec3;
}

const range = (a: Vec3, b: Vec3) => Math.hypot(...subtract(a, b));

export function launchBlock(track: Track | undefined, shooter: Vec3, now: number, armament: Combatant) {
  if (!armament.hull) return 'Ship disabled';
  if (!track) return 'Select a contact';
  if (!track.live && track.time !== now) return 'Contact lost · pulse to reacquire';
  if (range(track.position, shooter) > MISSILE_RANGE) return 'Out of range';
  if (!armament.rounds) return 'Magazine empty';
  if (now < armament.ready) return 'Reloading';
  return '';
}

/** The two sides use the same missiles and collision checks. Positive IDs
 * belong to player ships. Only contact numbers reach the chart. */
export class Combat {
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
      unit = { hull: 100, rounds: id > 0 ? MAGAZINE : 3, ready: 0, defense: new Defense(id < 0) };
      this.units.set(id, unit);
    }
    return unit;
  }

  service(id: number) {
    const unit = this.unit(id);
    if (!unit.hull || this.active || (unit.hull === 100 && unit.rounds === MAGAZINE && !unit.defense.depleted))
      return false;
    unit.hull = 100;
    unit.rounds = MAGAZINE;
    unit.defense.service();
    return true;
  }

  resetShip(id: number) {
    this.units.delete(id);
    this.flights = this.flights.filter((m) => m.target !== id);
    for (const [patrol, engagement] of this.defenders) if (engagement.attacker === id) this.defenders.delete(patrol);
  }

  private log(time: number, message: string, danger = false, impact?: FlightPoint, beam?: Vec3) {
    this.events.unshift({ time, message, danger, impact, beam });
    this.events.length = Math.min(16, this.events.length);
  }

  private observedName(id: number) {
    if (id > 0) return this.shipName(id);
    const track = this.plot.trackFor(id);
    return track?.live ? 'H' + track.number : undefined;
  }

  private launch(owner: number, target: number, start: State, aim: Vec3, earth: Vec3) {
    const unit = this.unit(owner);
    unit.rounds--;
    unit.ready = start.elapsed + (owner > 0 ? RELOAD : ENEMY_RELOAD);
    this.flights.push(new Missile(++this.serial, owner, target, start, aim, earth));
    this.next = Math.min(this.next, start.elapsed + STEP);
  }

  fire(id: number, number: number, start: State, earth: Vec3) {
    const target = this.plot.find(number);
    if (id <= 0 || !target || launchBlock(target.track, start.position, start.elapsed, this.unit(id))) return false;
    this.launch(id, target.id, start, target.track.position, earth);
    const prior = this.defenders.get(target.id);
    // Patrols defend themselves once attacked. A fresh shot cannot restart
    // an existing reaction timer or bypass a weapon's reload.
    this.defenders.set(target.id, {
      attacker: id,
      respond: prior?.respond ?? start.elapsed + RESPONSE_DELAY,
      until: start.elapsed + 900,
    });
    this.log(start.elapsed, 'Missile away · H' + number);
    return true;
  }

  evade(now: number, ship: Signal) {
    if (ship.id <= 0 || !this.unit(ship.id).hull) return false;
    const missile = this.unit(ship.id).defense.respond(now, ship, this.flights, true);
    if (!missile) return false;
    this.log(now, this.shipName(ship.id) + ' evading M' + missile);
    return true;
  }

  private intercept(now: number, m: Missile, target: Signal, earth: Vec3, crossedHull: boolean) {
    const distance = crossedHull ? 0 : range(m.state.position, target.position);
    if (!this.unit(target.id).defense.intercept(now, distance)) return false;
    const label = this.observedName(target.id);
    if (label) {
      this.log(now, label + ' PD intercepted M' + m.number, target.id < 0, { position: [...m.state.position], earth }, [
        ...target.position,
      ]);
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
    enemyVelocity: (id: number) => Vec3,
  ) {
    const active: Missile[] = [];
    for (const m of this.flights) {
      const incoming = m.owner < 0;
      const target = (incoming ? allies : enemies).find((ship) => ship.id === m.target);
      const victim = this.unit(m.target);
      if (!target || !victim.hull) continue;
      const observers = incoming ? enemies : allies;
      const limit = passiveRange(target.burn);
      const lock =
        range(m.state.position, target.position) <= limit ||
        observers.some((o) => this.unit(o.id).hull && range(o.position, target.position) <= limit);
      const { defense } = victim;
      const decoy = defense.decoy(target.position, now, m.number);
      const result = m.step(gravity, now, target.position, lock, earth, decoy);
      // Resolve close passes before damage, even when a step crossed the
      // hull. Save the battery when a decoy is already taking this shot.
      const reachable = (!decoy && !result) || result === 'hit';
      if (reachable && this.intercept(now, m, target, earth, result === 'hit')) continue;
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
        victim.hull = Math.max(0, victim.hull - (incoming ? 35 : 50));
        const label = incoming ? this.shipName(target.id) : 'H' + this.plot.trackFor(target.id)?.number;
        const outcome = victim.hull ? 'hit · ' + victim.hull + '% hull' : incoming ? 'disabled' : 'destroyed';
        this.log(now, label + ' ' + outcome, incoming, { position: [...m.state.position], earth });
        if (!victim.hull) {
          this.defenders.delete(target.id);
          this.plot.remove(target.id);
        }
      } else {
        this.log(
          now,
          (incoming ? 'Incoming' : 'Missile ' + m.number) +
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
      if (!enemy || !unit.hull || !unit.rounds || !target || !this.unit(target.id).hull || now > engagement.until) {
        this.defenders.delete(id);
        continue;
      }
      if (now < engagement.respond || now < unit.ready) continue;
      const distance = range(enemy.position, target.position);
      if (distance > MISSILE_RANGE || distance > passiveRange(target.burn)) continue;
      this.launch(
        id,
        target.id,
        {
          elapsed: now,
          position: enemy.position,
          velocity: unit.defense.velocity(enemyVelocity(id), now),
          impact: null,
        },
        target.position,
        earth,
      );
      this.log(now, 'Incoming missile · ' + this.shipName(target.id), true);
    }
    const reloading = Array.from(this.units).some(
      ([id, unit]) => id > 0 && unit.hull > 0 && unit.rounds > 0 && unit.ready > now,
    );
    this.next = this.flights.length || this.defenders.size || reloading || maneuvering ? now + STEP : Infinity;
  }

  get active() {
    return Number.isFinite(this.next);
  }

  snapshot(id: number, number: number | null, now: number, position: Vec3, preview: boolean, gravity: Propagator) {
    const unit = this.unit(id);
    const target = number === null ? undefined : this.plot.find(number);
    const defense = unit.defense.snapshot(now);
    const enemy = target?.track.live ? this.unit(target.id) : undefined;
    return {
      hull: unit.hull,
      rounds: unit.rounds,
      defense,
      nearest: preview ? undefined : threats(id, position, this.flights, true)[0],
      targetEvading: !!enemy?.defense.active(now),
      active: this.active,
      target: target?.track.number ?? null,
      targetHull: enemy?.hull ?? null,
      range: target ? range(position, target.track.position) : null,
      blocked: preview ? 'Return to live time' : launchBlock(target?.track, position, now, unit),
      reload: Math.max(0, unit.ready - now),
      events: this.events.slice(),
      missiles: preview
        ? []
        : this.flights
            .filter((m) => m.trail.length > 0)
            .map((m) => ({
              number: m.number,
              incoming: m.owner < 0,
              ship: m.owner > 0 ? m.owner : m.target,
              position: m.state.position.slice() as Vec3,
              thrust: m.thrust,
              fuel: m.fuel,
              trail: m.trail.slice(),
              forecast: m.owner > 0 ? m.forecast(gravity) : [],
            })),
    };
  }
}
