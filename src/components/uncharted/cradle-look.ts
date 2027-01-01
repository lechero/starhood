import type { CradleLook } from '~/engine/uncharted/windfall-look';
import type { Game } from '~/lib/uncharted/types';
import { flying, shoreBoat } from '~/lib/uncharted/shuttle-roster';

/**
 * What hangs in each of her cradles, for the hull to show. One of her
 * shuttles takes the captain ashore: the Lark, where she has one.
 */
export function cradleLooks(game: Pick<Game, 'craft' | 'cabins' | 'shuttle' | 'call'>, cradles: number, ashore: boolean): (CradleLook | undefined)[] {
  const boat = shoreBoat(game);
  return Array.from({ length: cradles }, (_, i) => {
    const craft = game.craft[i];
    if (!craft) return undefined;
    if (craft.away || flying(game, i)) return 'away';
    // The shuttle is at the port's lock while the captain is ashore, with a drill pack on her or without.
    if (i === boat && ashore && !game.call?.portLaunch) return 'away';
    if (craft.kind === 'lark') return 'lark';
    if (craft.pack === 'drill') return 'drill';
    return i === boat && game.cabins.length ? 'cabin' : 'empty';
  });
}
