import type { Game, LineId } from './types';
import { stepAt, lines, tierOf } from './upgrades';

// What a long way out asks of Windfall, and what the last tiers of three
// lines answer: stores for the days, a shelter for Jupiter, and bells that
// last. Nothing here forbids a trip. It says what one costs.

/**
 * Jupiter and its four great moons. Its belts of trapped radiation are real,
 * and the strongest of any planet. That a ship is through the worst of them
 * in a day, and that a day is enough to slow a crew down, is the game's.
 */
const jovian: ReadonlySet<string> = new Set(['jupiter', 'io', 'europa', 'ganymede', 'callisto']);
export const atJupiter = (world: string) => jovian.has(world);
/** A room with water in its walls, for everybody aboard. */
export const sheltered = (game: Pick<Game, 'upgrades'>) => tierOf(game, 'sickbay') > 3;
/** What a crew brings with it into port: a dose where there is no shelter, which the next port away from Jupiter takes off again. */
export const doseAt = (game: Pick<Game, 'upgrades'>, world: string): true | undefined => (atJupiter(world) && !sheltered(game) ? true : undefined);

/** How much of the wear on her bells is left once her oil comes back cold. */
export const RAIN_WEAR = 0.6;
export const bellWear = (game: Pick<Game, 'upgrades'>) => (tierOf(game, 'cooling') > 3 ? RAIN_WEAR : 1);

/** A trip as a captain thinks of it: where to, and how long. */
export interface FarTrip {
  /** The world, as it is named. */
  way: string;
  world: string;
  days: number;
}
export interface DeepNeed {
  line: LineId;
  /** The tier that answers it, or the last there is. */
  tier: number;
  why: string;
}
/** Days in hand that a careful captain wants on top of the crossing. */
export const SPARE = 1.1;
/** What this trip asks that she does not have, the gravest first. Nothing: she is fit for it. */
export function deepNeed(game: Pick<Game, 'upgrades'>, { way, world, days }: FarTrip): DeepNeed | undefined {
  const line = lines.provisions, has = tierOf(game, 'provisions'), stores = stepAt(line, has);
  if (days * SPARE > stores) {
    const tier = [1, 2, 3, 4].find((t) => t > has && stepAt(line, t) >= days * SPARE) ?? 4;
    if (has < 4) return { line: 'provisions', tier, why: way + ' is ' + Math.round(days) + ' days away, and our stores last ' + stores + '.' };
  }
  if (atJupiter(world) && !sheltered(game)) return { line: 'sickbay', tier: 4, why: 'Jupiter gives everybody aboard a dose, and we have no shelter.' };
}
