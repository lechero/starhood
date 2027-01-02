import type { Vec3 } from '../lib/astro/kepler';
import { FIGHTER_RANGE } from '../lib/flight/ranges';
import { craftDrive } from './aurora/flight-physics';
import { fighters } from './capital-table';
import { pursue } from './fighter-command';
import { chance } from './raid-start';
import type { Unit, VesselBattle } from './vessel-battle';

// A raid by small craft alone. Their carrier stays far outside the fight, so
// it is won and lost by the air wing. The raiders come in waves. Each wave has
// a way of coming in, decides on what its own side can see, and goes home when
// it has fired or when it has lost too many.

/** How a wave comes in.
 *
 * - Straight: at the ship it came for.
 * - Split: in one group, then half to either side.
 * - High and low: in one group, then half above and half below.
 * - Late turn: on a course that passes by, then hard in.
 * - Feint: loud and early, and home again before anybody can shoot. */
export type Tactic = 'Straight' | 'Split' | 'High and low' | 'Late turn' | 'Feint';
export interface Wave {
  craft: number;
  kind: 'Bombers' | 'Fighters';
  /** Degrees clockwise from the first wave, and degrees above the plane of the carrier. */
  from: number;
  height?: number;
  /** Kilometres out as the fight opens, and m/s at which they close. */
  km: number;
  speed: number;
  /** Missiles under each craft. */
  missiles?: number;
  tactic?: Tactic;
  /** The ship they come for. Without one they go for the ship that is least covered. */
  aim?: string;
}
export interface AirRaid {
  /** What the controller is asked to do, in a line. */
  goal: string;
  /** Ships besides the carrier that have to live. */
  keep: readonly string[];
  /** So many raiders may finish their attack on a ship before the fight is lost. */
  leaks: number;
  waves: readonly Wave[];
  /** Fighters aboard that are fit to fly. */
  wing?: number;
  /** Picket pairs that fly beside another ship, by her name, from the first pair on. */
  beside?: readonly string[];
  /** A slow ship that is brought in: m/s toward the carrier, and how near is home, in km. */
  convoy?: { name: string; speed: number; home: number };
  /** The first lesson, told step by step. */
  lesson?: boolean;
}
type Stance = 'Inbound' | 'Attack' | 'Home';
/** Which wave a raider flies with, which half of it, and what she is at. */
export interface Raider {
  wave: number;
  side: number;
  stance: Stance;
  /** She is past the last turn of her way in, and flies straight at the ship. */
  run?: boolean;
  /** When she first fired, and when she turned for home. */
  fired?: number;
  home?: number;
}
interface WaveState {
  ids: number[];
  aim: number;
  /** The wave has settled on a ship, and has split or turned in. */
  chosen?: boolean;
  turned?: boolean;
  /** From the ship toward where they came from, as they chose her. */
  way?: Vec3;
  over?: boolean;
}
export type RaidSave = { plan: AirRaid; waves: WaveState[] };

const guns = 1000 * FIGHTER_RANGE;
// Metres from her target at which a wave makes its move, and at which bombers
// let go of what they carry.
const moveAt = 600_000;
const releaseAt = 0.95 * guns;
// Where each half of a split wave turns in again: so far out, and so far to
// the side. And how far wide of the ship a late turn passes.
const gate = { out: 370_000, side: 240_000 };
const passBy = 440_000;
// A feint comes this near and no nearer.
const feintTo = 1.45 * guns;
// Seconds a raider stays at it once she has fired on a ship.
const press = 45;
// A wave that is down to this share goes home.
const broken = { Bombers: 0.34, Fighters: 0.5 };
const homeward = 900;
const gone = { metres: 1_300_000, seconds: 240 };
/** Nobody waits for a raid longer than this. */
const longest = 2400;

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const along = (a: Vec3, n: number): Vec3 => add([0, 0, 0], a, n / Math.max(1e-9, size(a)));
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** A direction from a bearing as the controller reads it: clockwise from above, 000 along +X. */
export function wayOf(bearing: number, height = 0): Vec3 {
  const b = (bearing * Math.PI) / 180,
    h = (height * Math.PI) / 180;
  return [Math.cos(b) * Math.cos(h), -Math.sin(b) * Math.cos(h), Math.sin(h)];
}

export class AirRaidForce {
  private waves: WaveState[] = [];
  constructor(
    private game: VesselBattle,
    readonly plan: AirRaid,
  ) {}
  checkpoint(): RaidSave {
    return structuredClone({ plan: this.plan as AirRaid, waves: this.waves });
  }
  static resume(game: VesselBattle, save: RaidSave) {
    const force = new AirRaidForce(game, save.plan);
    force.waves = save.waves;
    return force;
  }

  /** Every raider is on her way as the fight opens. The seed turns the whole
   * raid about the carrier and sets how exactly each wave keeps to the plan. */
  open(seed: number) {
    const { game, plan } = this;
    const { flag } = game;
    // A ship far from the carrier is what they come for, so they come from her side.
    const far = plan.keep
      .map((name) => this.ship(name))
      .map((unit) => unit && minus(unit.position, flag.position))
      .find((at) => at && size(at) > 100_000);
    const turn = far
      ? (180 / Math.PI) * Math.atan2(-far[1], far[0]) + 70 * (chance(seed, 40) - 0.5)
      : // In the lesson they come from where its card does not cover them.
        plan.lesson
        ? 40
        : 360 * chance(seed, 40);
    // The ships that sent them keep out of it and out of sight.
    game.units
      .filter((u) => !u.friendly && u.kind === 'Ship')
      .forEach((unit, i) => {
        unit.mind = undefined;
        unit.docked = 0;
        unit.posture = 'silent';
        unit.position = add(flag.position, wayOf(turn + 20 * i), 1000 * 60_000);
        unit.velocity = [...flag.velocity];
        unit.previous = [...unit.position];
        unit.trail = [[...unit.position]];
      });
    plan.waves.forEach((wave, w) => {
      const off = (n: number, most: number) => most * (2 * chance(seed, 50 + 7 * w + n) - 1);
      const way = wayOf(turn + wave.from + (w ? off(0, 14) : 0), (wave.height ?? 0) + off(1, 5));
      const middle = add(flag.position, way, 1000 * wave.km * (1 + off(2, 0.06)));
      const speed = wave.speed * (1 + off(3, 0.05));
      const course = along(minus(flag.position, middle), speed);
      const side = along(cross(way, [0, 0, 1]), 1);
      const hull = fighters.find((c) => c.hull === (wave.kind === 'Bombers' ? 'jung-bomber' : 'jung'))!;
      const ids: number[] = [];
      for (let i = 0; i < wave.craft; i++) {
        // Pairs abreast, one pair behind the other.
        const place = add(add(middle, side, 9000 * (i % 2 ? 1 : -1)), way, 14_000 * Math.floor(i / 2));
        const number = game.units.filter((u) => !u.friendly && u.model === hull.hull).length + 1;
        const unit = game.create(
          hull.name + ' ' + number,
          hull,
          'Fighter',
          false,
          add(place, [0, 0, 1], 1500 * (i % 3)),
          add(flag.velocity, course),
          24,
        );
        unit.raid = { wave: w, side: i % 2 ? 1 : -1, stance: 'Inbound' };
        if (wave.missiles)
          unit.rack = {
            ammo: { Missiles: wave.missiles, Torpedoes: 0, Slugs: 0, Drones: 0, Wing: 0, Evade: 0 },
            ready: { Missiles: 0, Torpedoes: 0, Slugs: 0, Drones: 0, Wing: 0, Evade: 0 },
            guns: 0,
          };
        ids.push(unit.id);
      }
      this.waves.push({ ids, aim: this.ship(wave.aim)?.id ?? flag.id });
    });
    if (plan.wing !== undefined) game.deck?.provision(plan.wing);
    plan.beside?.forEach((name, pair) => {
      const ship = this.ship(name);
      if (!ship) return;
      for (const unit of game.units) {
        if (!unit.friendly || unit.kind !== 'Fighter' || unit.deck || !unit.wingNumber) continue;
        if (Math.floor((unit.wingNumber - 1) / 2) !== pair) continue;
        const offset = minus(unit.position, flag.position);
        unit.position = add(ship.position, offset);
        unit.velocity = [...ship.velocity];
        unit.previous = [...unit.position];
        unit.trail = [[...unit.position]];
      }
    });
    const slow = plan.convoy && this.ship(plan.convoy.name);
    if (slow) {
      const way = along(minus(flag.position, slow.position), plan.convoy!.speed);
      for (const unit of game.units)
        if (
          unit === slow ||
          (unit.friendly && unit.kind === 'Fighter' && size(minus(unit.position, slow.position)) < 20_000)
        )
          unit.velocity = add(unit.velocity, way);
      // She keeps to her own way in, and not to a place in the formation.
      game.commands.tasks.set(slow.id, { kind: 'Coast' });
    }
  }

  private ship(name?: string) {
    return name === undefined
      ? undefined
      : this.game.units.find((u) => u.friendly && u.kind === 'Ship' && u.hp > 0 && u.name === name);
  }
  /** The ships the raid can hurt us by, the carrier first. */
  private get prizes() {
    return [this.game.flag, ...this.plan.keep.map((name) => this.ship(name))].filter((u): u is Unit => !!u?.hp);
  }
  private alive(wave: WaveState) {
    return wave.ids.map((id) => this.game.get(id)).filter((u): u is Unit => !!u?.hp);
  }
  /** Of all the ships worth a raid, the one with the fewest fighters about
   * her, as far as the raiders know. The nearer one breaks a tie. */
  private leastCovered(from: Vec3) {
    const { game } = this;
    const [scout] = game.units.filter((u) => u.raid);
    const guards = scout ? game.picture(scout).filter((c) => c.unit.kind === 'Fighter' && !c.lost) : [];
    let best: Unit = game.flag;
    let least = Infinity;
    for (const ship of this.prizes) {
      const cover = guards.filter((c) => size(minus(c.position, ship.position)) < 1.2 * guns).length;
      const score = cover + size(minus(ship.position, from)) / 2_000_000;
      if (score < least) {
        least = score;
        best = ship;
      }
    }
    return best;
  }
  private say(kind: 'pass' | 'leave', wave: WaveState, text: string) {
    const [lead] = this.alive(wave);
    if (lead) this.game.note(kind, lead, lead.name.replace(/ \d+$/, 's') + ' ' + text);
  }

  /** What the waves make of it, once a stride. */
  tend() {
    const { game, plan } = this;
    const { time } = game;
    this.waves.forEach((wave, w) => {
      const members = this.alive(wave);
      const { kind, tactic = 'Straight', aim, craft } = plan.waves[w];
      let ship = game.get(wave.aim);
      if (!ship?.hp) {
        ship = this.leastCovered(members[0]?.position ?? game.flag.position);
        wave.aim = ship.id;
      }
      const inbound = members.filter((u) => u.raid!.stance !== 'Home');
      wave.over = !inbound.length;
      if (!inbound.length) return;
      const goal = ship.position;
      const range = Math.min(...inbound.map((u) => size(minus(u.position, goal))));
      if (!wave.chosen && range < moveAt) {
        wave.chosen = true;
        if (aim === undefined) wave.aim = (ship = this.leastCovered(inbound[0].position)).id;
        wave.way = along(minus(inbound[0].position, ship.position), 1);
        if (tactic === 'Split') this.say('pass', wave, 'split to both sides');
        if (tactic === 'High and low') this.say('pass', wave, 'split high and low');
      }
      if (tactic === 'Late turn' && !wave.turned && range < passBy * 1.25) {
        wave.turned = true;
        this.say('pass', wave, 'turn in on ' + ship.name);
      }
      const lost = members.length <= Math.floor(broken[kind] * craft) && craft > 2;
      const spent = tactic === 'Feint' && range < feintTo;
      if (lost || spent || game.battleTime > longest) {
        this.say('leave', wave, 'turn back');
        for (const unit of inbound) this.turnBack(unit);
        return;
      }
      for (const unit of inbound) {
        const raid = unit.raid!;
        const away = size(minus(unit.position, ship.position));
        if (raid.stance === 'Inbound' && away < (kind === 'Bombers' ? releaseAt : 1.1 * guns)) raid.stance = 'Attack';
        if (raid.stance !== 'Attack') continue;
        if (kind === 'Bombers' || unit.target === ship.id) {
          if (away < guns && raid.fired === undefined) {
            raid.fired = time;
            game.ledger.fired(unit);
            const load = unit.rack?.ammo.Missiles ?? 0;
            if (load) game.salvo(unit, ship, 'Missiles', load);
          }
        }
        if (raid.fired !== undefined && time > raid.fired + press) {
          game.ledger.through(unit);
          this.turnBack(unit);
        }
      }
    });
    // The slow ship takes her place in the formation once she is near it.
    const slow = plan.convoy && this.home ? this.ship(plan.convoy.name) : undefined;
    if (slow && game.commands.tasks.get(slow.id)?.kind === 'Coast') {
      game.commands.tasks.delete(slow.id);
      game.note('arrive', slow, slow.name + ' is home');
    }
    // Who is well clear on the way home is out of it.
    const out = game.units.filter(
      (u) =>
        u.raid?.home !== undefined &&
        (time > u.raid.home + gone.seconds || size(minus(u.position, game.flag.position)) > gone.metres),
    );
    if (out.length) {
      for (const unit of out) game.ledger.left(game, unit);
      game.units = game.units.filter((u) => !out.includes(u));
    }
  }
  private turnBack(unit: Unit) {
    const raid = unit.raid!;
    if (raid.stance === 'Home') return;
    raid.stance = 'Home';
    raid.home = this.game.time;
    unit.target = 0;
    this.game.ledger.turned(unit);
  }

  /** Where a raider wants to go, and how hard she may burn for it. */
  pilot(u: Unit): [Vec3, number] {
    const { game, plan } = this;
    const raid = u.raid!;
    const state = this.waves[raid.wave];
    const wave = plan.waves[raid.wave];
    const { g } = craftDrive.eagles;
    const ship = game.get(state.aim) ?? game.flag;
    const steady = (want: Vec3): [Vec3, number] => (size(minus(want, u.velocity)) < 12 ? [u.velocity, 0] : [want, g]);
    if (raid.stance === 'Home')
      return steady(add(game.flag.velocity, along(minus(u.position, game.flag.position), homeward)));
    const line = minus(ship.position, u.position);
    const range = size(line);
    if (wave.kind === 'Fighters') {
      // A sweep goes for our fighters, and for the ship when there are none.
      const prey = this.nearest(u, 1.5 * guns);
      u.target = prey?.id ?? (range < guns ? ship.id : 0);
      if (prey && wave.tactic !== 'Feint') return pursue(u, prey);
    } else {
      // Every second bomber has a gunner for the way in.
      u.target = raid.stance === 'Attack' ? ship.id : raid.side > 0 ? (this.nearest(u, guns)?.id ?? 0) : 0;
    }
    const { tactic } = wave;
    const pace = wave.speed * (state.turned ? 1.1 : 1);
    if (tactic === 'Late turn' && !state.turned) {
      const level = along(cross(along(line, 1), [0, 0, 1]), passBy);
      return steady(add(ship.velocity, along(add(line, level), pace)));
    }
    if (state.way && !raid.run && (tactic === 'Split' || tactic === 'High and low')) {
      const aside: Vec3 = tactic === 'Split' ? along(cross(state.way, [0, 0, 1]), gate.side) : [0, 0, gate.side];
      const turn = add(add(ship.position, state.way, gate.out), aside, raid.side);
      const leg = minus(turn, u.position);
      if (size(leg) > 40_000) return steady(add(ship.velocity, along(leg, pace)));
      raid.run = true;
    }
    return steady(add(ship.velocity, along(line, pace)));
  }
  private nearest(u: Unit, reach: number) {
    const { game } = this;
    let pick: Unit | undefined;
    let best = reach;
    for (const other of game.units) {
      if (!other.friendly || !other.hp || other.kind !== 'Fighter' || other.deck?.mechanical) continue;
      const d = size(minus(other.position, u.position));
      if (d < best && game.tracks.held(other)) {
        best = d;
        pick = other;
      }
    }
    return pick;
  }

  /** Nothing is left that could still hurt us, or what had to live is gone. */
  get over() {
    const { game, plan } = this;
    if (plan.keep.some((name) => !this.ship(name))) return true;
    if (!this.waves.every((wave) => wave.over || !this.alive(wave).length)) return false;
    return !game.units.some((u) => !u.friendly && u.hp > 0 && (u.kind === 'Missile' || u.kind === 'Torpedo'));
  }
  /** Whether the controller did what was asked. */
  get won() {
    const { game, plan } = this;
    const fallen = plan.keep.some((name) => game.standing(name) === 0);
    return game.flag.hp > 0 && !fallen && game.ledger.raiders.through <= plan.leaks;
  }
  /** Whether the slow ship is beside the carrier. */
  get home() {
    const { convoy } = this.plan;
    const ship = convoy && this.ship(convoy.name);
    return !!ship && size(minus(ship.position, this.game.flag.position)) < 1000 * convoy!.home;
  }
}
