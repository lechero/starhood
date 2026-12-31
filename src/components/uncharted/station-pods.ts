import { fresh } from '~/lib/uncharted/bar';
import { figureOf } from '~/lib/uncharted/port-kit';
import { conversation, type Door, type StationScene } from '~/lib/uncharted/stations';
import type { Town } from '~/lib/uncharted/towns';
import type { Game, TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { counterAction } from './job-board';

/** Doors follow the town's number keys. The station determines each deck. */
export function podDeck(station: StationScene | undefined, door: Door) {
  return station?.floors.find(floor => floor.rooms.includes(door))?.number;
}

/** Keep a shared representative on one tile. The owner's flag and the
 * yard's slip distinguish offices run by the same person. */
export function podHost(town: Town, station: StationScene | undefined, door: Door) {
  if (door === 'office') return;
  const keeper = town.keepers[door];
  if (!keeper || (door === 'yard' && keeper === town.keepers.harbour)) return;
  const actor = station && conversation(station, door);
  return { portrait: actor?.portrait ?? figureOf(keeper).file, standing: actor?.standing ?? true };
}

/** One signal for the ship fan, landing, street and lift. */
export function workWaiting(game: Game, town: TownId, door: Door, canSupply: boolean) {
  switch (door) {
    case 'office': return canSupply;
    case 'harbour': return !game.call?.berthPaid || Math.round(game.owed) > game.purse;
    case 'jobs': return game.jobs.some(job => counterAction(job, town));
    case 'bar': return (game.call?.rounds ?? 0) === 0 && fresh(game, town).length > 0;
    case 'yard': return game.hull < sheet(game).hullPoints * 0.6;
    default: return false;
  }
}
