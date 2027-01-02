import { farTownIds, townIds, type FarTownId, type Game, type TownId } from './types';

// The five ports beyond the belt. They are rows of `towns.ts` like the others.
// What is different about them stands here: who hears of them and when, and
// what somebody pays for a year of a captain's life.

export const isFarTown = (town: string): town is FarTownId => (farTownIds as readonly string[]).includes(town);
/** The nine from Mercury to Psyche, in the order of the list. */
export const nearTownIds: readonly TownId[] = townIds.filter((town) => !isFarTown(town));

/**
 * Whether a captain is somebody to talk to about Jupiter: she has been out
 * there, or her ship has the tanks and the stores for it. Before that no
 * board, bar or newspaper mentions the far ports, and every roll of the dice
 * in the early game falls as it did when there were nine.
 */
export const outward = (game: Pick<Game, 'upgrades' | 'tally'>) =>
  game.tally.visited.some(isFarTown) || ((game.upgrades.provisions ?? 0) >= 1 && (game.upgrades.tanks ?? 0) >= 1);
/** The ports that news, bars and captains talk about. */
export const talkedOf = (game: Pick<Game, 'upgrades' | 'tally'>): readonly TownId[] => (outward(game) ? townIds : nearTownIds);

/** What a posting pays for a lane with one end beyond the belt, beside what its days would pay elsewhere. Few ships come, and nobody else will. */
export const FAR_PAY = 2, FAR_FARE = 1.5;
export const farPay = (from: TownId, to: TownId) => (isFarTown(from) || isFarTown(to) ? FAR_PAY : 1);
export const farFare = (from: TownId, to: TownId) => (isFarTown(from) || isFarTown(to) ? FAR_FARE : 1);

/** The small picture of a station out there, `station/titan/3`, drawn by scripts/uncharted-far-stations.ts. */
export const farStationArt = (stop: string) => '/uncharted/ports/stations/' + stop.replace('station/', '').replace('/', '-') + '.webp';
