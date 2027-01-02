import { integrity } from '../lib/flight/aurora/grid';
import { SORTIE_RANGE } from '../lib/flight/ranges';
import { practiceArmor } from './practice-orbit';
import { castOf, exerciseById, type Exercise } from './battle-scenarios';
import { patrolAt, practice } from './battle-trials';
import { mindOf } from './raid-command';
import type { RaidStart } from './raid-start';
import { rangeTo } from './vessel-battle';

// Whole battles without a screen, for the tests and for the script that sets
// their balance. The ships, their crews and the physics are the ones on the
// page. Aurora has her real field, plating and circuits.

/** Who gives Aurora her orders. Nobody leaves her to her point defense and her
 * escorts. The gunner fires, dodges and sends fighters, as a captain would who
 * never moves the ship. */
export type Captain = 'nobody' | 'gunner';
export interface Trial {
  exercise: string;
  seed: number;
  captain: Captain;
  result: string;
  /** Aurora is still fighting at the end. */
  held: boolean;
  /** Hours of battle time. */
  hours: number;
  /** The least that was left of her plating, in per cent. Her parties mend it. */
  hull: number;
  hostiles: number;
  sunk: string[];
  lost: string[];
  /** Hits that landed, on them and on ours. */
  hits: number;
  taken: number;
  /** Rounds Aurora fired. */
  fired: number;
}

const longest = 48 * 3600;
const look = 20;

export interface Conditions {
  captain?: Captain;
  start?: RaidStart;
  /** A world to fight at, and the radius of the orbit in km. Overrides the exercise location. */
  at?: [world: string, radius: number];
}
export function play(exercise: Exercise | string, seed: number, conditions: Conditions = {}) {
  const chosen = typeof exercise === 'string' ? exerciseById(exercise)! : exercise;
  const { captain = 'gunner', start = chosen.start, at } = conditions;
  const { game, session } = at ? patrolAt(...at) : practice(chosen.location, chosen.carrier);
  // Aurora's field, plating and circuits. Another carrier has her bare hull.
  const wear = chosen.carrier ? undefined : practiceArmor(game, session);
  game.scenario = castOf(chosen);
  game.assemble();
  game.engage(start, seed);
  const names = (friendly: boolean) =>
    game.units.filter((u) => u.kind === 'Ship' && u.friendly === friendly && u.hp).map((u) => u.name);
  const [ours, theirs] = [names(true), names(false)];
  const stock = { ...game.ammo };
  if (captain === 'gunner') game.flag.mind = mindOf('fleet', game.time);
  let hull = 100;
  let hits = 0;
  let taken = 0;
  let seen = 0;
  let left: string[] = [];
  while (!game.result && game.battleTime < longest) {
    game.advance(look);
    hull = Math.min(hull, wear ? integrity(session.systems, 'armor') : (100 * game.flag.hp) / game.flag.maxHp);
    wear?.(look);
    // The log only keeps the newest, so it is counted as it grows. A hit is
    // told of the ship that took it.
    for (const { kind, time, text } of game.log) {
      if (kind !== 'hit' || time <= seen) continue;
      if (ours.some((name) => text.startsWith(name))) taken++;
      else hits++;
    }
    seen = game.log.at(-1)?.time ?? seen;
    if (!game.result) left = names(false);
    if (captain === 'gunner' && game.ammo.Wing) {
      const near = game.targets.some((u) => u.hp && rangeTo(u, game.flag) < 1000 * SORTIE_RANGE);
      if (near) game.deck?.launch('eagles', true);
    }
  }
  const standing = names(true);
  const sunk = game.result === 'Sector clear' ? theirs : theirs.filter((name) => !left.includes(name));
  const { Missiles, Torpedoes, Slugs, Drones } = game.ammo;
  const trial: Trial = {
    exercise: chosen.id,
    seed,
    captain,
    result: game.result || 'Unfinished',
    held: game.flag.hp > 0,
    hours: game.battleTime / 3600,
    hull,
    hostiles: theirs.length,
    sunk,
    lost: ours.filter((name) => !standing.includes(name)),
    hits,
    taken,
    fired: stock.Missiles + stock.Torpedoes + stock.Slugs + stock.Drones - Missiles - Torpedoes - Slugs - Drones,
  };
  return { trial, game };
}
