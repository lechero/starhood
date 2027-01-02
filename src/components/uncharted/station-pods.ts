import { fresh } from '~/lib/uncharted/bar';
import { guestsAt, relayHold, relayOf } from '~/lib/uncharted/lounge';
import { figureOf } from '~/lib/uncharted/port-kit';
import { WORN_HULL } from '~/lib/uncharted/port-step';
import { conversation, isStationDoor, smallOf, type Door, type StationScene } from '~/lib/uncharted/stations';
import type { Town } from '~/lib/uncharted/towns';
import type { Game, TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { counterAction } from './job-board';

/** Doors follow the town's number keys. The station determines each deck. */
export function podDeck(station: StationScene | undefined, door: Door) {
  return station?.floors.find(floor => floor.rooms.includes(door))?.number;
}

/** Keep a shared representative on one tile, the first of their doors. The
 * owner's flag and the yard's slip distinguish offices run by the same
 * person, and at Tombaugh Halt two people keep four doors. */
export function podHost(town: Town, station: StationScene | undefined, door: Door) {
  if (isStationDoor(door)) return;
  const keeper = town.keepers[door];
  if (!keeper || town.places.find(place => town.keepers[place] === keeper) !== door) return;
  const actor = station && conversation(station, door);
  if (!actor || actor.standing) return { portrait: actor?.portrait ?? figureOf(keeper).file, standing: true };
  return { portrait: smallOf(actor.portrait), standing: false };
}

/** One signal for the ship fan, landing, street and lift. */
export function workWaiting(game: Game, town: TownId, door: Door, canSupply: boolean, station?: string) {
  switch (door) {
    case 'office': return canSupply;
    // A captain with a run to pass on that we have the room for.
    case 'lounge': return !!station && guestsAt(game, station).some(guest => {
      const relay = relayOf(game, guest);
      return !!relay && !relayHold(game, relay);
    });
    case 'harbour': return !game.call?.berthPaid || Math.round(game.owed) > game.purse;
    case 'jobs': return game.jobs.some(job => counterAction(job, town));
    case 'bar': return (game.call?.rounds ?? 0) === 0 && fresh(game, town).length > 0;
    case 'yard': return game.hull < sheet(game).hullPoints * WORN_HULL;
    default: return false;
  }
}
