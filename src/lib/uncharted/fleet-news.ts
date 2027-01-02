import { wayStation } from './anchorages';
import { note } from './money';
import { madeInto } from './old-hulls';
import type { Game } from './types';

/** What her old ships did since a moment of the clock, as notes in the log: a tow that arrived, a works that is done. */
export function fleetNews(game: Game, since: number): Game {
  const past = (at: number | undefined) => at !== undefined && at > since && at <= game.at;
  let next = game;
  for (const ship of game.oldShips ?? []) {
    if (!ship.use && past(ship.due))
      next = note(next, ship.name + ' is at ' + wayStation(ship.works)!.name + ', and waits for your orders.');
    if (ship.use && past(ship.ready))
      next = note(next, ship.name + (ship.refit?.until === ship.ready ? ' is out of the yard, and for hire again.' : ' is ' + madeInto(ship.use) + ' now, and has begun to earn.'));
  }
  return next;
}
