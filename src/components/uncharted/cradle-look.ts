import type { CradleLook } from '~/engine/uncharted/windfall-look';
import type { Game } from '~/lib/uncharted/types';
import { flying } from '~/lib/uncharted/shuttle-roster';

/**
 * What hangs in each of her cradles, for the hull to show. The craft in the
 * first cradle is the shuttle that takes the captain ashore.
 */
export function cradleLooks(game: Pick<Game, 'craft' | 'cabins' | 'shuttle' | 'call'>, cradles: number, ashore: boolean): (CradleLook | undefined)[] {
  return Array.from({ length: cradles }, (_, i) => {
    const craft = game.craft[i];
    if (!craft) return undefined;
    if (craft.away || flying(game, i)) return 'away';
    // The shuttle is at the port's lock while the captain is ashore, with a drill pack on her or without.
    if (i === 0 && ashore && !game.call?.portLaunch) return 'away';
    if (craft.pack === 'drill') return 'drill';
    return i === 0 && game.cabins.length ? 'cabin' : 'empty';
  });
}
