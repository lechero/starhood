import type { Vec3 } from '../astro/kepler';
import { EVADE_RANGE, frigateMetres, partReach } from '../flight/ranges';
import { FIXED_ARC, type Battle } from './battle';
import { partById } from './components';
import type { Frame, Loadout } from './hardpoints';

// What happens when a shot arrives. battle.ts says what a ship brings, and
// this says what a hit does to her: the field first, then tiles, armor and
// hull. Every function is pure. Chance comes in as a roll, so that a fight
// with the same seed ends the same way.

// ── Taking a hit ────────────────────────────────────────────────────────

/** Points of hull. A frigate has a hundred, and a hull holds more than her length says. */
export const hullPoints = (metres: number) => 100 * (metres / frigateMetres) ** 1.25;

export type Hurt = {
  /** What each field still holds, the outer one first. */
  layers: readonly number[];
  /** Seconds until a broken field climbs again. */
  down: readonly number[];
  tiles: number;
  hull: number;
};
export function whole({ shield, tiles }: Battle, metres: number): Hurt {
  const n = shield.strength > 0 ? (shield.layers ?? 1) : 0;
  return {
    layers: Array.from({ length: n }, () => shield.strength / n),
    down: Array.from({ length: n }, () => 0),
    tiles: tiles?.count ?? 0,
    hull: hullPoints(metres),
  };
}
/** The same ship, caught with her fields off. */
export const unready = (hurt: Hurt): Hurt => ({ ...hurt, layers: hurt.layers.map(() => 0) });

/** A shot or a round, with what it is worth on a field and on armor. */
export type Hit = { damage: number; shield: number; armor: number; missile?: boolean };

export function strike(battle: Battle, now: Hurt, hit: Hit): Hurt {
  const outer = now.layers.findIndex((left) => left > 0);
  let through = 1;
  let { layers, down } = now;
  if (outer >= 0) {
    const force = hit.damage * hit.shield,
      left = layers[outer] - force;
    layers = layers.map((l, i) => (i === outer ? Math.max(0, left) : l));
    if (left > 0) return { ...now, layers };
    down = down.map((d, i) => (i === outer ? battle.shield.reboot : d));
    // The hit that breaks a field is spent on it when another lies behind.
    // A single field lets the rest of it through.
    if (now.layers.length > 1 || !force) return { ...now, layers, down };
    through = -left / force;
  }
  const tile = !!hit.missile && now.tiles > 0;
  const force = hit.damage * hit.armor * through * (1 - battle.cut) * (tile ? 1 - (battle.tiles?.cut ?? 0) : 1);
  return { layers, down, tiles: now.tiles - +tile, hull: Math.max(0, now.hull - force) };
}

/** Fields climb again, the inner ones first. A dock puts tiles back, and time does not. */
export function mend(battle: Battle, now: Hurt, seconds: number): Hurt {
  const n = now.layers.length;
  if (!n) return now;
  const most = battle.shield.strength / n;
  const layers = [...now.layers],
    down = [...now.down];
  let climbs = battle.shield.climb * seconds;
  for (let i = n - 1; i >= 0; i--) {
    const waits = Math.min(down[i], seconds);
    down[i] -= waits;
    if (down[i] > 0) continue;
    const gains = Math.min(most - layers[i], climbs * (1 - waits / seconds));
    layers[i] += gains;
    climbs -= gains;
  }
  return { ...now, layers, down };
}

/** What a grown shell makes good by itself. It needs days, so it never helps in the fight. */
export const regrow = (battle: Battle, now: Hurt, days: number, metres: number): Hurt =>
  now.hull > 0 && battle.heals
    ? { ...now, hull: Math.min(hullPoints(metres), now.hull + battle.heals * days * hullPoints(metres)) }
    : now;

// ── Missing ─────────────────────────────────────────────────────────────

/** Metres of hull that a beam with a long charge cannot miss at the end of its reach. */
const SURE = 2500;
/** Chance that such a beam meets its target. Those who see it charge have time to step aside. */
export function beamMeets(metres: number, km: number, reach = partReach.pulseBeam, warned = false): number {
  if (km > reach) return 0;
  const needs = SURE * (km / reach) * (warned ? 2 : 1);
  return Math.min(1, (metres / needs) ** 2);
}
/** Chance that a round on a set course meets a ship. It does not turn, so a small ship slips past. */
export const courseMeets = (metres: number, km: number) =>
  km <= EVADE_RANGE / 4 ? 1 : Math.min(1, metres / (0.1 * km));

// ── A volley against point defense ──────────────────────────────────────

/** How often a battery gets to fire at a round on its way in: the farther it reaches, the more often. */
const passes = (km: number) => (km >= 10_000 ? 4 : 2);
const PD_AIM = 0.85,
  /** A fighter outturns two seekers of three, and her flares fool most of the rest. */
  FIGHTER = 60,
  TURNS = 0.35,
  FLARES = 0.15;

/** Rounds a ship can stop out of one volley from this side, all her passes counted.
 * What wakes beside her is on her before a battery can fire twice. */
export function screen(frame: Frame, loadout: Loadout, from: Vec3, beside = false): number {
  const far = Math.hypot(...from) || 1;
  return frame.hardpoints.reduce((sum, point) => {
    const effect = partById(loadout.fit[point.id] ?? '')?.effect;
    if (effect?.kind !== 'defense') return sum;
    const { facing, up, mount } = point;
    const arc = mount === 'fixed' ? FIXED_ARC : (point.arc ?? 120);
    const dot = (a: Vec3) => (a[0] * from[0] + a[1] * from[1] + a[2] * from[2]) / far;
    // A counter missile leaves its tube and turns. A turret must see what it shoots at.
    const bears =
      effect.reach === 'counterMissile' ||
      (dot(up) > -0.1 && Math.acos(Math.min(1, Math.max(-1, dot(facing)))) <= (arc * Math.PI) / 180);
    return bears ? sum + effect.stops * (beside ? 1 : passes(partReach[effect.reach])) : sum;
  }, 0);
}
export type Volley = { rounds: number; stops: number; metres: number; flares?: boolean; defense?: number };
/** How many rounds of a volley get through. */
export function through(roll: () => number, { rounds, stops, metres, flares, defense = 0 }: Volley): number {
  let shots = Math.round(stops),
    hits = 0;
  const aim = Math.min(0.97, PD_AIM * (1 + defense));
  const meets = metres > FIGHTER ? 1 : TURNS * (flares ? FLARES : 1);
  for (let i = 0; i < rounds; i++) {
    let stopped = false;
    // Every gun picks one round. What is over goes on to the next.
    const each = Math.ceil(shots / (rounds - i));
    for (let n = 0; n < each && !stopped; n++) {
      shots--;
      stopped = roll() < aim;
    }
    if (!stopped && roll() < meets) hits++;
  }
  return hits;
}

/** One target each: how many rounds of a volley go to each of them, and none gets two before all have one. */
export const shareOut = (rounds: number, targets: number) =>
  Array.from({ length: targets }, (_, i) => Math.floor(rounds / targets) + +(i < rounds % targets));
/** Whether a round that floats asleep wakes for a ship this far off. It hears no farther than a mine does,
 * and until then it is as cold as one: `minesWaiting` counts it too. */
export const wakes = (km: number) => km <= partReach.mine;

// ── The one who leads her ───────────────────────────────────────────────

/** Strain counts seconds. A shield under fire wears a captain down faster, and a capacitor softens it. */
export const strainOf = (seconds: number, underFire: boolean, soft: boolean) =>
  seconds * (underFire ? (soft ? 1.5 : 2) : 1);
/** What her mind is worth after that much strain. Past the limit the help turns into harm. */
export function mindAt({ mind }: Pick<Battle, 'mind'>, strain: number) {
  const { aim, defense, repair } = mind;
  return mind.strain && strain > mind.strain ? { aim: -aim, defense: -defense, repair } : { aim, defense, repair };
}
/** Aim against a ship that hacks. A mind of her own keeps the others out. */
export const aimAt = (own: Pick<Battle, 'mind'>, target: Pick<Battle, 'hack'>) =>
  own.mind.aim > 0 && !own.mind.strain ? 1 : 1 - (target.hack ?? 0);
/** Whether a fleet link works between two ships with a scrambler this far from one of them. */
export const linked = (scrambler: Pick<Battle, 'jam'>, km: number) => km > (scrambler.jam ?? 0);
/** What one map for both is worth to the aim of two ships that are linked. */
const LINKED = 0.1;
export const linkAim = (
  own: Pick<Battle, 'links'>,
  friend: Pick<Battle, 'links'> | undefined,
  scrambler: Pick<Battle, 'jam'>,
  km: number,
) => (own.links && friend?.links && linked(scrambler, km) ? LINKED : 0);

// ── Looking for what hides ──────────────────────────────────────────────

/** Whether one sweep of hers finds what lies cold and still this far off. */
export const finds = (own: Pick<Battle, 'scan'>, km: number) => km <= (own.scan ?? 0);
/** Cold mines that still wait for her. She goes round those that a sweep has found. */
export const minesWaiting = (own: Pick<Battle, 'scan'>, mines: readonly number[]) =>
  mines.filter((km) => !finds(own, km));
