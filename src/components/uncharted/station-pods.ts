import { fresh } from '~/lib/uncharted/bar';
import type { Door, StationScene } from '~/lib/uncharted/stations';
import type { Game, TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { counterAction } from './job-board';

/** Doors follow the town's number keys. The station determines each deck. */
export function podDeck(station: StationScene | undefined, door: Door) {
  return station?.floors.find(floor => floor.rooms.includes(door))?.number;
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
