import { farTownIds, type Game, type TownId } from './types';
import { isFarTown, outward } from './far-ports';
import { storesReach } from './larder';
import { typicalDays } from './towns';

// Who sends something to the far ports. Four offices on this side of the
// belt do, and they ask a captain who can get there: one posting more on the
// board, and nothing at all for a ship that would run out of food on the way.

const offices: readonly TownId[] = ['highport', 'phobos-yard', 'occator', 'psyche-deep'];
/** The far ports this board posts for today, for the ship that reads it. */
export const deepPorts = (game: Game, from: TownId): TownId[] =>
  offices.includes(from) && !isFarTown(from) && outward(game) ? farTownIds.filter((to) => typicalDays(from, to, game) <= storesReach(game)) : [];
