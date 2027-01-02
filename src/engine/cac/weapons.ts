import type { Vec3 } from '../../lib/astro/kepler';
import { beamMeets } from '../../lib/fitting/clash';
import {
  CRAFT_TRACK,
  GUN_RANGE,
  gunReach,
  KNIFE_RANGE,
  partReach,
  partSpeed,
  PD_RANGE,
  solutionError,
  SORTIE_RANGE,
  strikeReach,
  UMBRELLA_RANGE,
} from '../../lib/flight/ranges';
import { subtract } from '../../lib/flight/propagator';
import { gravity } from '../aurora/flight-physics';
import {
  arms,
  closest,
  coasts,
  covered,
  dartMotor,
  dodged,
  meeting,
  slugOdds,
  struck,
  type Motor,
} from '../battle-weapons';
import { channelsOf, gunCycle, interceptor, stops } from '../close-defense';
import { BAY_SECONDS, FIRE } from '../craft/bays/timeline';
import { craftPlans, isCraftId } from '../craft/plans';
import { threatClass } from '../fighter-command';
import type { Unit, VesselBattle } from '../vessel-battle';
import { isRound, ratedG, rangeTo } from '../vessel-battle';
import { aimOf, jamsOf, loaded, moduleOf, runsOut, shoots, type Module, type Store } from './stores';

// What small craft do with the modules in their bays. Pilots on both sides
// shoot by the same rules. On ours the controller says how freely.
//
// A shot takes its time: the doors open, the round drops clear and coasts, and
// then its motor lights. Nothing here throws dice of its own. `game.roll` gives
// the same number for the same tick, so a fight can be flown again.

export type Release = 'Hold' | 'Tight' | 'Free';
/** Of what is in the bays. Hold: only what the controller launches. Tight: what was ordered,
 * and whoever shoots at us. Free: whatever is worth a round. */
export const releases: readonly Release[] = ['Hold', 'Tight', 'Free'];
/** How a flight departs from what the whole wing was told. */
export interface Leash {
  rule?: Release;
  keep?: boolean;
}
/** A shot before it is taken: how long it flies, how likely it tells, and what speaks against it. */
export interface Aim {
  seconds: number;
  chance: number;
  why?: string;
}
interface Pending {
  at: number;
  by: number;
  bay: string;
  target: number;
  step: 'release' | 'strike' | 'flare';
  odds?: number;
  called?: boolean;
  /** Rounds still to go in the same opening of the doors. */
  more?: number;
}

/** What each round does to a craft or a ship, in points of a battle. A missile
 * is the one the ships fire. The catalog counts in points of its own. */
const catalogMissile = 28;
const own = arms.Missiles.damage / catalogMissile;
export const punch = {
  missile: arms.Missiles.damage,
  torpedo: arms.Torpedoes.damage,
  dart: 1.5,
  // Three hits of a fighter's guns are two of a rail pod's.
  rail: 5,
  lance: Math.round(17 * own),
};
// The chance against a craft that burns hard is best close in. It falls with
// the time the round needs, because she uses it to get out of the way. `fades`
// is that time in seconds, for a craft that pulls six g.
const against: Record<'missile' | 'dart' | 'rail' | 'torpedo', { best: number; fades: number }> = {
  missile: { best: 0.8, fades: 55 },
  dart: { best: 0.5, fades: 18 },
  rail: { best: 0.5, fades: 1 },
  // Far too slow off the cradle for anything that can turn.
  torpedo: { best: 0.15, fades: 40 },
};
const nimble = 6;
// A missile that meets another one has a single moment to hit it.
const headOn = 0.45;
// What a pilot wants before he lets go without being told to.
const worth = { missile: 0.45, dart: 0.3, rail: 0.15, ship: 0.12, lance: 0.4, torpedo: 0.35 };
// A ship with no more points than this is nearly out of the fight.
const finish = 2 * punch.missile;
// What point defense keeps of its odds against something as long as an arm.
const dartSeen = 0.5;
/** Seconds a round falls before its motor lights. A torpedo is let go cold. */
export const cold = { missile: 1, dart: 0.6, torpedo: 8 };
// No more than this many rounds on the way to one craft.
const crowd = 3;
const lookEvery = 0.5;
// Seconds before a round arrives in which she breaks, and in which a flare helps.
const breakFor = 4;
const flareBy = 9;
const betweenTubes = 0.6;
// How far past a craft a head can still be and count as having followed her, in metres.
const followed = 3000;

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scaled = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

/** The motor of a round out of a bay. */
export const motorOf = (round: Pick<Unit, 'shot' | 'kind'>): Motor =>
  round.shot && moduleOf(round.shot.module)?.work === 'dart'
    ? dartMotor
    : arms[round.kind === 'Torpedo' ? 'Torpedoes' : 'Missiles'];
const motors = { missile: arms.Missiles as Motor, dart: dartMotor, torpedo: arms.Torpedoes as Motor };
/** Kilometres a rail pod shoots at a ship. */
export const railPodKm = gunReach({ reach: 'rail', damage: 1.5 });

/** The chance that a fighter's burst tells. Against another fighter it falls off with range. */
export function burst(unit: Unit, target: Unit, range = rangeTo(unit, target)) {
  const near = target.kind === 'Ship' ? 1 : Math.min(1, ((1000 * KNIFE_RANGE) / Math.max(1, range)) ** 2);
  return Math.min(0.95, 0.5 * (1 + aimOf(unit)) * near);
}
/** Seconds after which a round has this chance left against a craft that pulls `g`. */
export function secondsFor(work: 'missile' | 'dart', chance: number, g = nimble) {
  const { best, fades } = against[work];
  return chance >= best ? 0 : fades * Math.sqrt(nimble / g) * Math.sqrt(Math.log(best / chance));
}

/** How far from a craft a module tells, for the rings of the plot. Against a
 * craft it is a matter of time, so one that comes closer is hit from farther
 * out. `closing` is in m/s. */
export function weaponRings(module: string, ship = false, closing = 0): { metres: number; name: string }[] {
  const m = moduleOf(module);
  if (!m || !shoots(m)) return [];
  const at = (km: number, name: string) => [{ metres: 1000 * km, name }];
  if (m.work === 'lance') return at(partReach.lance, 'Lance');
  if (m.work === 'torpedo') return at(strikeReach.torpedo, 'Torpedo');
  if (m.work === 'rail')
    return at(ship ? railPodKm : partSpeed.rail! * against.rail.fades, ship ? 'Rail pod' : 'Long shot');
  if (ship) return at(strikeReach[m.work as 'missile' | 'dart'], m.work === 'dart' ? 'Darts' : 'Missiles');
  const work = m.work as 'missile' | 'dart';
  const { g, speed } = motors[work];
  const away = (chance: number) => {
    const seconds = secondsFor(work, chance) - cold[work];
    return Math.max(0, covered(seconds, g, speed) + Math.max(-300, closing) * seconds);
  };
  const { good, long } = grade[work];
  return [
    { metres: away(good), name: 'Good shot' },
    { metres: away(long), name: 'Long shot' },
  ];
}
// What counts as a good shot and as a long one. Darts come by the dozen.
const grade = { missile: { good: 0.6, long: 0.35 }, dart: { good: 0.35, long: 0.12 } };
/** A chance as people say it. Nothing in a fight is sure. */
export const tenths = (chance: number) =>
  chance < 0.05 ? 'less than 1 in 10' : Math.min(9, Math.round(10 * chance)) + ' in 10';
/** A chance in the words of the card. */
export function oddsWords(chance: number, darts = 0) {
  const { good, long } = grade[darts ? 'dart' : 'missile'];
  const word = chance >= good ? 'Good shot' : chance >= long ? 'Even odds' : chance >= 0.05 ? 'Long shot' : 'Hopeless';
  const text = darts ? 'About ' + Math.round(chance * darts) + ' of ' + darts + ' darts hit' : tenths(chance);
  return { word, text };
}

const ordered = (game: VesselBattle, unit: Unit) => {
  const task = game.commands.tasks.get(unit.id);
  return task?.kind === 'Attack' ? task.target : undefined;
};
const mechanical = (unit: Unit) => !!unit.deck?.mechanical;

export class AirWeapons {
  rule: Release = 'Free';
  keep = false;
  private pending: Pending[] = [];
  // Hostiles that have shot at one of ours.
  private hot = new Set<number>();
  private next = 0;
  private serial = 0;
  constructor(private readonly game: VesselBattle) {}

  checkpoint() {
    const { rule, keep, pending, hot, next, serial } = this;
    return { rule, keep, pending, hot: [...hot], next, serial };
  }
  /** A save from before there were bays has none of this. */
  restore(s?: Partial<ReturnType<AirWeapons['checkpoint']>>) {
    const list = <T>(of: T[] | undefined) => (Array.isArray(of) ? of : []);
    this.rule = s?.rule && releases.includes(s.rule) ? s.rule : 'Free';
    this.keep = s?.keep === true;
    this.pending = list(s?.pending).filter((p) => p && Number.isFinite(p.at) && Number.isFinite(p.by));
    this.hot = new Set(list(s?.hot));
    this.next = Number.isFinite(s?.next) ? s!.next! : 0;
    this.serial = Number.isSafeInteger(s?.serial) ? s!.serial! : 0;
  }
  /** The next moment something leaves a bay or strikes. The clock must not step over it. */
  get due() {
    return Math.min(Infinity, ...this.pending.map((p) => p.at));
  }

  // ── What the controller says ──────────────────────────────────────────

  ruleOf(unit: Unit): Release {
    return unit.friendly ? (unit.leash?.rule ?? this.rule) : 'Free';
  }
  keeps(unit: Unit) {
    return unit.friendly && (unit.leash?.keep ?? this.keep);
  }
  /** Tell some craft, or the whole wing if nobody is named. The wing includes
   * those that had a word of their own. */
  tell(leash: Leash, ids?: readonly number[]) {
    this.game.commit();
    if (!ids) {
      if (leash.rule) this.rule = leash.rule;
      if (leash.keep !== undefined) this.keep = leash.keep;
      for (const unit of this.game.units) {
        if (!unit.leash) continue;
        if (leash.rule) unit.leash.rule = undefined;
        if (leash.keep !== undefined) unit.leash.keep = undefined;
      }
      return;
    }
    for (const id of ids) {
      const unit = this.game.get(id);
      if (!unit?.friendly) continue;
      const next = { ...unit.leash, ...leash };
      if (next.rule === this.rule) next.rule = undefined;
      if (next.keep === this.keep) next.keep = undefined;
      unit.leash = next.rule || next.keep !== undefined ? next : undefined;
    }
  }

  /** The craft of these that has the best shot with a module, and how good it is. */
  best(ids: readonly number[], target: Unit, module: string): { by?: Unit; store?: Store; aim: Aim } {
    const m = moduleOf(module);
    let pick: { by?: Unit; store?: Store; aim: Aim } = { aim: { seconds: 0, chance: 0, why: 'Nobody carries it' } };
    if (!m) return pick;
    const rank = (aim: Aim) => (aim.why ? -1 : aim.chance);
    for (const id of ids) {
      const by = this.game.get(id);
      const store = by?.stores
        ?.filter((s) => s.module === module)
        .sort((a, b) => +!b.left - +!a.left || a.ready - b.ready)[0];
      if (!by?.hp || !by.friendly || !store) continue;
      let aim = this.aim(by, m, target);
      if (!store.left) aim = { ...aim, why: 'None left' };
      else if (mechanical(by)) aim = { ...aim, why: 'Still on deck' };
      else if (this.busy(by) || store.ready > this.game.time) aim = { ...aim, why: 'Bay at work' };
      if (!pick.by || rank(aim) > rank(pick.aim)) pick = { by, store, aim };
    }
    return pick;
  }
  /** Launch one round, or one wave, at a contact now. Returns what speaks against it. */
  launch(ids: readonly number[], targetId: number, module: string): string {
    const { game } = this;
    const target = game.get(targetId);
    if (!game.fighting) return 'No fight';
    if (!target?.hp || target.friendly || !game.tracks.known(target)) return 'No contact';
    game.commit();
    const { by, store, aim } = this.best(ids, target, module);
    if (aim.why || !by || !store) return aim.why ?? 'Nobody carries it';
    this.open(by, store, target, 1, true);
    return '';
  }
  private busy(unit: Unit) {
    return this.pending.some((p) => p.by === unit.id && p.step !== 'strike');
  }

  // ── How good a shot is ────────────────────────────────────────────────

  /** Flight time and chance of one round of a module, or of each dart. `many`
   * come in together. Against one of theirs it counts only what we know of her. */
  aim(unit: Unit, m: Module, target: Unit, many = 1): Aim {
    const { game } = this;
    const no = (why: string, seconds = 0): Aim => ({ seconds, chance: 0, why });
    if (!shoots(m)) return no('Not a weapon');
    const fix = game.fixOn(unit, target);
    if (!fix) return no('No track');
    const r = subtract(fix.position, unit.position);
    const range = size(r);
    if (fix.lost) return no('Lost contact');
    if (game.space.occluded(unit.position, fix.position, game.origin)) return no('World in the way');
    const km = range / 1000;
    const round = isRound(target);
    const ship = target.kind === 'Ship';
    const better = 1 + aimOf(unit);
    if (!ship && fix.spread > 1000 * CRAFT_TRACK) return no('Track too loose');
    if (m.work === 'rail' || m.work === 'lance') {
      if (round) return no('Too small for it');
      const speed = partSpeed.rail! * 1000;
      const seconds = m.work === 'rail' ? range / speed : m.charge;
      if (ship) {
        if (fix.spread > 1000 * solutionError.rail * 5) return no('Track too loose', seconds);
        if (km > (m.work === 'rail' ? railPodKm : partReach.lance)) return no('Too far', seconds);
        const lively = target.load > 0.01 || target.jink ? dodged(ratedG(target), seconds, 0.25) : 0;
        const chance =
          m.work === 'rail'
            ? slugOdds(target.length, 0.5 * fix.spread + lively)
            : beamMeets(target.length, km, partReach.lance, true);
        return { seconds, chance: Math.min(0.95, chance * better) };
      }
      const { best, fades } = against.rail;
      const chance = m.work === 'rail' ? best * Math.exp(-((seconds / this.slack(fades, target)) ** 2)) : 0.05;
      return chance < 0.05 ? no('Too far', seconds) : { seconds, chance: Math.min(0.95, chance * better) };
    }
    const work = m.work as 'missile' | 'dart' | 'torpedo';
    const motor = motors[work];
    const v = subtract(fix.velocity, unit.velocity);
    // It coasts with its motor cold first, and covers ground by doing so.
    const lit = add(r, scaled(v, cold[work]));
    if (dot(lit, r) <= 0) return no('Too close');
    const flight = meeting(lit, v, game.pull(unit, fix.position), motor.g, coasts(motor), motor.life);
    if (flight === undefined) return no('Cannot catch it');
    const seconds = cold[work] + flight;
    if (round) {
      if (work !== 'missile') return no('Only a missile meets it', seconds);
      const prey = game.get(target.target);
      if (!prey) return no('Passing by', seconds);
      return seconds > this.left(target, prey) ? no('Too late', seconds) : { seconds, chance: headOn * better };
    }
    if (ship) {
      if (fix.spread > 1000 * solutionError.torpedo) return no('Track too loose', seconds);
      if (km > strikeReach[work]) return no('Too far', seconds);
      return { seconds, chance: Math.min(0.95, this.through(unit, target, m, work, many, flight)) };
    }
    const { best, fades } = against[work];
    const chance =
      best *
      Math.exp(-((seconds / this.slack(fades, target)) ** 2)) *
      better *
      (1 - this.shouts(target)) *
      this.umbrella(target, work === 'dart' ? 0.5 : 1, coasts(motor), motor.g, flight);
    return chance < 0.05 ? no('Too far', seconds) : { seconds, chance: Math.min(0.92, chance) };
  }
  // A craft with a small drive needs longer to get out of the way.
  private slack(fades: number, target: Unit) {
    return fades * Math.sqrt(nimble / Math.max(0.5, ratedG(target)));
  }
  // Her jammer counts in a quote once her class is known.
  private shouts(target: Unit) {
    return target.friendly || this.game.tracks.stage(target, 0) === 'Solution' ? jamsOf(target) : 0;
  }
  // A craft beside one of her ships has that ship's guns over her.
  private umbrella(target: Unit, share: number, speed: number, g: number, flight: number) {
    const { game } = this;
    let odds = 1;
    for (const ship of game.units) {
      if (ship.kind !== 'Ship' || !ship.hp || ship.friendly !== target.friendly || !game.tracks.known(ship)) continue;
      const inside = 1000 * UMBRELLA_RANGE - rangeTo(ship, target);
      if (inside <= 0) continue;
      const quick = Math.max(1000, Math.min(speed, g * gravity * flight));
      odds *= (1 - stops.Missile.guns * share) ** (inside / quick / gunCycle);
    }
    return odds;
  }
  // What gets through the point defense of a ship. The battle has the same rule
  // for missiles from a ship. Darts and cold torpedoes are counted here: how
  // often she can try while they come, and how often that stops one. Her dice
  // come out evenly, so the tries add up. Salvos of both were flown to check it.
  private through(
    unit: Unit,
    target: Unit,
    m: Module,
    work: 'missile' | 'dart' | 'torpedo',
    many: number,
    lit: number,
  ) {
    const { game } = this;
    if (work === 'missile') return game.quote(unit, target, 'Missiles', many, 100).chance;
    const { belt, guns } = stops[work === 'dart' ? 'Missile' : 'Torpedo'];
    const share = work === 'dart' ? dartSeen : (m.seen ?? 1);
    const speed = Math.min(coasts(motors[work]), rangeTo(unit, target) / Math.max(1, lit));
    const meets = interceptor + speed;
    // An interceptor comes back to its channel sooner the nearer the round is.
    const turns = (meets / speed) * Math.log(1 + (speed * lit) / (2 * meets));
    let stopped = 0;
    for (const u of game.units) {
      if (u.kind !== 'Ship' || !u.hp || u.friendly !== target.friendly || !game.tracks.known(u)) continue;
      const off = rangeTo(u, target);
      if (off < 1000 * GUN_RANGE) stopped += (Math.min(lit, (1000 * GUN_RANGE) / speed) / gunCycle) * guns * share;
      // No interceptor finds a cold torpedo.
      if (work === 'dart' && off < 1000 * PD_RANGE) stopped += channelsOf(u.length) * turns * belt * share;
    }
    // Now and then two of them go for the same dart.
    return Math.max(0, 1 - (work === 'dart' ? (0.8 * stopped) / (many * m.each) : stopped));
  }
  /** Seconds until a round passes what it was fired at. */
  left(round: Unit, prey: Unit) {
    const r = subtract(prey.position, round.position);
    const closing = -dot(r, subtract(prey.velocity, round.velocity)) / Math.max(1, size(r));
    return closing > 0 ? size(r) / closing : Infinity;
  }

  // ── What the pilots do ────────────────────────────────────────────────

  /** After every step of the clock. */
  step() {
    const { time } = this.game;
    for (const u of this.game.units)
      if (!u.friendly && isRound(u) && this.game.get(u.target)?.friendly) this.hot.add(u.launcher);
    for (let i = 0; i < this.pending.length; i++) {
      const p = this.pending[i];
      if (p.at > time + 1e-6) continue;
      this.pending.splice(i--, 1);
      if (p.step === 'strike') this.strike(p);
      else if (p.step === 'flare') this.flare(p);
      else this.release(p);
    }
    if (time + 1e-6 < this.next) return;
    this.next = time + lookEvery;
    for (const u of this.game.units) {
      if (u.kind !== 'Fighter' || !u.hp || !u.stores || mechanical(u) || u.age < u.ignition || this.busy(u)) continue;
      if (this.startle(u)) continue;
      const rule = this.ruleOf(u);
      if (rule === 'Hold' || this.game.deck?.returning(u)) continue;
      const pick = this.choose(u, rule);
      if (pick) this.open(u, pick.store, pick.target, pick.many);
    }
  }
  /** One of theirs has used her guns on one of ours. */
  shotAt(by: Unit, target: Unit) {
    if (!by.friendly && target.friendly) this.hot.add(by.id);
  }

  // What is on its way to her, in rounds and in the points it should cost her.
  private coming(target: Unit) {
    let rounds = 0,
      points = 0;
    for (const u of this.game.units) {
      if (!u.shot || u.target !== target.id || u.shot.lured) continue;
      rounds++;
      points += u.shot.count * u.shot.odds * this.points(u);
    }
    for (const p of this.pending)
      if (p.target === target.id && p.step !== 'flare') {
        rounds++;
        points += (p.odds ?? 0.5) * punch.missile;
      }
    return { rounds, points };
  }
  private points(round: Unit) {
    return punch[moduleOf(round.shot!.module)!.work as 'missile' | 'dart' | 'torpedo'];
  }
  /** What a pilot would shoot at now, and with what. */
  private choose(u: Unit, rule: Release) {
    const { game } = this;
    const order = ordered(game, u);
    const task = game.commands.tasks.get(u.id);
    const first = task && 'priority' in task ? task.priority : 'Any';
    const ready = u.stores!.filter((s) => {
      const m = moduleOf(s.module);
      return m && shoots(m) && s.left > 0 && s.ready <= game.time;
    });
    if (!ready.length) return;
    const foes = game.units.filter(
      (t) => t.friendly !== u.friendly && t.hp > 0 && t.kind !== 'Slug' && !mechanical(t) && game.tracks.held(t),
    );
    const near = foes.some((t) => !isRound(t) && t.kind !== 'Ship' && rangeTo(u, t) < 1000 * SORTIE_RANGE);
    const full = loaded(u);
    let pick: { store: Store; target: Unit; many: number; value: number } | undefined;
    for (const target of foes) {
      const told = target.id === order;
      const type = threatClass(target);
      if (first !== 'Any' && type !== first && !told) continue;
      const round = isRound(target);
      const prey = round ? game.get(target.target) : undefined;
      if (rule === 'Tight' && !told && !(round ? prey?.friendly === u.friendly : this.hot.has(target.id))) continue;
      // Nobody sends a missile after a round that is meant for a craft, or that somebody else is on.
      if (round && (target.shot?.lured || prey?.kind !== 'Ship' || this.coming(target).rounds)) continue;
      // With fighters about, missiles are for them.
      if (round && near && first !== 'Ordnance' && !told) continue;
      const ship = target.kind === 'Ship';
      const way = this.coming(target);
      if (!ship && (way.rounds >= crowd || way.points >= target.hp)) continue;
      for (const store of ready) {
        const m = moduleOf(store.module)!;
        const dry = runsOut(m);
        // Ours go at a ship on an order, and all together. Without one they
        // only finish her off. Theirs go when no fighter of ours is about.
        const spare = !near && (!u.friendly || target.hp <= finish);
        if (ship && !told && !spare && (m.work === 'missile' || m.work === 'dart')) continue;
        if (ship && way.rounds && m.work === 'torpedo' && !told) continue;
        let many = 1;
        if (dry) {
          // Half of what she carries is enough for one contact, and half stays
          // back if the controller wants it or the target is only a round.
          const holds = u.stores!.reduce(
            (sum, s) => sum + (s.module === store.module ? moduleOf(s.module)!.holds : 0),
            0,
          );
          const sent = game.units.reduce(
            (sum, r) =>
              sum +
              (r.launcher === u.id && r.target === target.id && r.shot?.module === store.module ? r.shot.count : 0),
            0,
          );
          const unit = m.work === 'dart' ? m.each : 1;
          const most = Math.floor((Math.max(unit, Math.ceil(holds / 2)) - sent) / unit);
          if (most < 1) continue;
          if ((this.keeps(u) || round) && full - unit / m.each / this.volleys(u) < 0.5 - 1e-6) continue;
          const drum = m.id === 'bay-rotary' ? m.each : 1;
          many = round ? 1 : Math.min(drum, most, Math.ceil(store.left / unit));
        }
        const aim = this.aim(u, m, target, ship ? this.beside(u, store.module, order) : 1);
        if (aim.why) continue;
        const floor = !ship
          ? m.work === 'lance' || m.work === 'torpedo'
            ? 1
            : worth[m.work as 'missile']
          : m.work === 'lance' || m.work === 'torpedo'
            ? worth[m.work]
            : told
              ? 0.01
              : worth.ship;
        if (aim.chance < (round ? 0.3 : floor)) continue;
        const value =
          aim.chance * (round ? 2 : 3) +
          (told ? 4 : 0) +
          (target.id === u.target ? 1 : 0) +
          (this.hot.has(target.id) ? 0.3 : 0) +
          // A gun costs nothing, and a torpedo is for a ship.
          (dry ? 0 : 0.2) +
          (ship && m.work === 'torpedo' ? 2 : 0) -
          way.points / 24;
        if (!pick || value > pick.value) pick = { store, target, many, value };
      }
    }
    return pick;
  }
  // How many of them go for a ship together. Point defense stops one missile and not twelve.
  private beside(u: Unit, module: string, order: number | undefined) {
    return this.game.units.filter(
      (w) =>
        w === u ||
        (w.friendly === u.friendly &&
          w.kind === 'Fighter' &&
          (order === undefined || ordered(this.game, w) === order) &&
          rangeTo(w, u) < 1000 * UMBRELLA_RANGE &&
          w.stores?.some((s) => s.module === module && s.left > 0)),
    ).length;
  }
  /** Whether she still has a torpedo, and so goes for a ship before anything else. */
  bombs(u: Unit) {
    return !!u.stores?.some((s) => s.left > 0 && moduleOf(s.module)?.work === 'torpedo');
  }
  // How many times her bays can let go when they are full.
  private volleys(u: Unit) {
    return Math.max(
      1,
      u.stores!.reduce((sum, s) => {
        const m = moduleOf(s.module)!;
        return sum + (shoots(m) && runsOut(m) ? m.holds / m.each : 0);
      }, 0),
    );
  }

  // ── Doors, rounds and beams ───────────────────────────────────────────

  private open(u: Unit, store: Store, target: Unit, many: number, called = false) {
    const { time } = this.game;
    const m = moduleOf(store.module)!;
    store.opened = time;
    // The next one waits until the doors have shut behind this one.
    store.ready = time + Math.max(BAY_SECONDS, m.cycle);
    this.pending.push({
      at: time + FIRE,
      by: u.id,
      bay: store.bay,
      target: target.id,
      step: 'release',
      called: called || undefined,
      more: many - 1,
      odds: this.aim(u, m, target).chance,
    });
  }
  private release(p: Pending) {
    const { game } = this;
    const u = game.get(p.by);
    const store = u?.stores?.find((s) => s.bay === p.bay);
    const m = store && moduleOf(store.module);
    const target = game.get(p.target);
    if (!u?.hp || !m || !store.left || mechanical(u) || !target?.hp) return;
    // The pilot looks once more with the doors open, and the controller may have thought again.
    if (!p.called && (this.ruleOf(u) === 'Hold' || !game.tracks.held(target))) return;
    const aim = this.aim(u, m, target, target.kind === 'Ship' ? this.beside(u, m.id, ordered(game, u)) : 1);
    if (aim.why) {
      if (p.called) game.note('order', u, u.name + ' holds fire · ' + aim.why.toLowerCase());
      return;
    }
    store.fired = game.time;
    this.shotAt(u, target);
    if (!runsOut(m)) {
      this.pending.push({ ...p, step: 'strike', at: game.time + aim.seconds, odds: aim.chance });
      return;
    }
    const count = m.work === 'dart' ? Math.min(m.each, store.left) : 1;
    store.left -= count;
    this.drop(u, store, m, target, count, aim, p.called);
    if (p.more && store.left) this.pending.push({ ...p, at: game.time + betweenTubes, more: p.more - 1 });
  }
  private drop(u: Unit, store: Store, m: Module, target: Unit, count: number, aim: Aim, called?: boolean) {
    const { game } = this;
    const work = m.work as 'missile' | 'dart' | 'torpedo';
    const n = ++this.serial;
    const shell = work === 'torpedo' ? 'Torpedoes' : 'Missiles';
    const plan = isCraftId(u.model) ? craftPlans[u.model].bays.find((b) => b.id === store.bay) : undefined;
    const out: Vec3 = plan ? [...plan.out] : [0, 0, -1];
    const name = (work === 'dart' ? 'Darts ' : work === 'torpedo' ? 'Cold ' : 'A') + String(n).padStart(2, '0');
    const round = game.create(
      name,
      shell,
      arms[shell].kind,
      u.friendly,
      add(u.position, scaled(out, 0.15 * u.length)),
      // Pistons throw it clear. Its motor lights when the tail is out of the way.
      add(u.velocity, scaled(out, 9)),
      1,
    );
    round.launcher = u.id;
    round.target = target.id;
    round.ignition = cold[work];
    round.deltaV = motors[work].speed;
    round.due = game.time + aim.seconds;
    round.shot = { bay: store.bay, module: m.id, count, odds: aim.chance, called };
    // A jammer that nobody knows of is not in the quote, and it still works.
    if (jamsOf(target) && !this.shouts(target)) round.shot.jam = jamsOf(target);
    if (work === 'torpedo') round.shot.seen = m.seen;
    if (work === 'dart') {
      round.length = 1.2;
      round.shot.seen = dartSeen;
    }
    const what = work === 'dart' ? count + ' darts' : work === 'torpedo' ? 'a cold torpedo' : 'a missile';
    game.note('launch', u, u.name + ' lets go ' + what + ' → ' + target.name);
    return round;
  }
  // A slug from a pod or the beam of a lance, when it gets there.
  private strike(p: Pending) {
    const { game } = this;
    const u = game.get(p.by);
    const target = game.get(p.target);
    const m = moduleOf(u?.stores?.find((s) => s.bay === p.bay)?.module ?? '');
    if (!u?.hp || !m || !target?.hp || mechanical(target)) return;
    const hit = game.roll(p.by * 11 + p.target * 5) < (p.odds ?? 0);
    if (hit) game.hit(target, m.work === 'lance' ? punch.lance : punch.rail, u);
    else
      game.effects.push({
        position: [...target.position],
        from: [...u.position],
        size: 20,
        time: game.time,
        friendly: u.friendly,
        weapon: 'Guns',
        struck: target.id,
      });
  }

  // ── When something comes at her ───────────────────────────────────────

  /** The round that is nearest in time to a craft, if one is after her. */
  private threat(u: Unit) {
    let pick: { round: Unit; left: number } | undefined;
    for (const round of this.game.units) {
      if (round.target !== u.id || !round.shot || round.shot.lured || !round.hp || round.age < round.ignition) continue;
      const left = this.left(round, u);
      if (!pick || left < pick.left) pick = { round, left };
    }
    return pick;
  }
  // Flares go out in time for the head of the missile to turn to them. They are
  // never held back: no controller is quick enough to ask for them.
  private startle(u: Unit) {
    const { time } = this.game;
    const store = u.stores!.find((s) => s.left > 0 && s.ready <= time && moduleOf(s.module)?.work === 'decoy');
    if (!store) return false;
    const threat = this.threat(u);
    if (!threat || threat.left > flareBy || threat.left < FIRE) return false;
    store.opened = time;
    store.ready = time + BAY_SECONDS;
    this.pending.push({ at: time + FIRE, by: u.id, bay: store.bay, target: threat.round.id, step: 'flare' });
    return true;
  }
  private flare(p: Pending) {
    const { game } = this;
    const u = game.get(p.by);
    const store = u?.stores?.find((s) => s.bay === p.bay);
    const round = game.get(p.target);
    if (!u?.hp || !store?.left || !round?.shot) return;
    store.left--;
    store.fired = game.time;
    // One flare takes one missile, or half of a wave of darts.
    if (round.shot.count > 1) round.shot.count = Math.ceil(round.shot.count / 2);
    else round.shot.lured = true;
    game.effects.push({ position: [...u.position], size: 40, time: game.time, friendly: u.friendly });
    game.note(
      'stopped',
      u,
      u.name +
        ' throws a flare · ' +
        (round.shot.lured ? round.name + ' turns to it' : 'half of ' + round.name + ' turn to it'),
    );
  }
  /** Whether she is breaking away from a round, and has no time for her guns. */
  breaking(u: Unit) {
    if (u.kind !== 'Fighter' || u.deltaV < 50) return;
    const threat = this.threat(u);
    return threat && threat.left < breakFor ? threat.round : undefined;
  }
  /** A hard burn across the line of what is about to hit her, as a thrust in m/s². */
  evade(u: Unit): Vec3 | undefined {
    const round = this.breaking(u);
    if (!round) return;
    const line = subtract(u.position, round.position);
    const way: Vec3 = scaled(line, 1 / Math.max(1, size(line)));
    const other: Vec3 = Math.abs(way[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const across: Vec3 = [
      way[1] * other[2] - way[2] * other[1],
      way[2] * other[0] - way[0] * other[2],
      way[0] * other[1] - way[1] * other[0],
    ];
    const side = round.id % 2 ? 1 : -1;
    return scaled(across, (side * ratedG(u) * gravity) / Math.max(1e-6, size(across)));
  }

  /** A round out of a bay against what it was sent after. */
  arrive(round: Unit) {
    const { game } = this;
    const shot = round.shot!;
    const target = game.get(round.target);
    if (!target?.hp || round.age > round.ignition + motorOf(round).life) {
      round.hp = 0;
      return;
    }
    if (round.age < round.ignition) return;
    if (rangeTo(round, target) > 1e6 && game.space.occluded(round.previous, round.position, game.origin)) {
      round.hp = 0;
      return;
    }
    const pass = closest(round, target);
    if (!pass) return;
    round.hp = 0;
    const ship = target.kind === 'Ship';
    const how = ship ? struck(pass.miss, target.length, round.length) : pass.miss > followed ? 'past' : 'direct';
    const lost = shot.lured || how === 'past' || mechanical(target);
    const odds = lost ? 0 : ship ? 0.95 : shot.odds * (1 - (shot.jam ?? 0));
    let hits = 0;
    for (let i = 0; i < shot.count; i++) if (game.roll(round.id * 11 + i * 17) < odds) hits++;
    if (!hits) {
      game.note('miss', round, round.name + (shot.lured ? ' follows a flare past ' : ' misses ') + target.name);
      return;
    }
    if (isRound(target)) {
      if (target.shot && target.shot.count > 1) target.shot.count -= 1;
      else target.hp = 0;
      game.effects.push({
        position: [...target.position],
        size: 60,
        time: game.time,
        friendly: round.friendly,
        weapon: 'Missile',
        struck: target.id,
        kill: !target.hp,
      });
      game.note('stopped', game.get(round.launcher) ?? round, round.name + ' stops ' + target.name);
      return;
    }
    const points = hits * this.points(round) * (how === 'near' ? 0.4 : 1);
    game.hit(target, Math.max(1, Math.round(points)), round, ship ? pass.miss : 0);
  }
}
