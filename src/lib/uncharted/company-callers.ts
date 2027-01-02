import { asTown, worldAt } from './lines';
import { working, type HullId, type OldShip, type UseId } from './old-hulls';
import type { Game } from './types';

// Which ships of ours the scene shows at a place, and the seconds they come
// and go by. It says nothing about where they lie: see company-places.ts.

/** A ship of ours as the scene draws her. */
export interface Caller {
  id: string;
  name: string;
  hull: HullId;
  use?: UseId;
  /** What she was refitted with, for a hull that shows it. */
  fit?: unknown;
  sound: number;
  /** The second she comes in. Left out: she is here already. */
  due?: number;
  /** The second she casts off. Left out: nobody has told her to. */
  left?: number;
  /** A tug brings her, so nobody sees her before she is here. */
  tow?: boolean;
  /** The yard is at work on her. */
  works?: boolean;
  /** Another company’s, and then in its paint and with its colour round her name. Left out: ours. */
  house?: string;
  coat?: number;
  ink?: string;
}
const lookOf = (ship: OldShip): Caller => ({ id: ship.id, name: ship.name, hull: ship.hull, use: ship.use, fit: (ship as { fit?: unknown }).fit, sound: ship.sound });

/** Ours at one place, in the order of the fleet. `here` says whether a stop of a line is that place, and `rests` whether a ship without a line lies there. */
function callers(game: Game, here: (place: string) => boolean, rests: (place: string) => boolean): Caller[] {
  const lines = new Map((game.company?.lines ?? []).map((line) => [line.ship, line]));
  return (game.oldShips ?? []).flatMap((ship): Caller[] => {
    const line = lines.get(ship.id);
    if (line) {
      if (line.laid) return here(line.to) ? [lookOf(ship)] : [];
      // From the stop she loads at she casts off, and at the next she comes in.
      if (here(line.from)) return [{ ...lookOf(ship), left: line.left }];
      return here(line.to) ? [{ ...lookOf(ship), due: line.due }] : [];
    }
    if (working(game, ship)) return rests(ship.berth ?? ship.works) ? [lookOf(ship)] : [];
    return rests(ship.works) ? [{ ...lookOf(ship), due: ship.due, tow: true, works: ship.ready !== undefined }] : [];
  });
}
const cache = new WeakMap<Game, Map<string, Caller[]>>();
function kept(game: Game, key: string, make: () => Caller[]) {
  let of = cache.get(game);
  if (!of) cache.set(game, (of = new Map()));
  let list = of.get(key);
  if (!list) of.set(key, (list = make()));
  return list;
}
/** Ours at the port of a world, or at the way station of a balance point. What lies at a rock near by is not at the port. */
export const callersAt = (game: Game, world: string) =>
  kept(game, world, () => callers(game, (place) => place === world || (!!asTown(place) && worldAt(place) === world), (place) => place === world || (!!asTown(place) && worldAt(place) === world)));
/** Ours at a rock. */
export const callersOff = (game: Game, site: string) => kept(game, 'site/' + site, () => callers(game, (place) => place === site, (place) => place === site));
/** How many lines of ours call at the port of a world, or at a way station. */
export const callsAt = (game: Game, world: string) => (game.company?.lines ?? []).filter((line) => line.stops.some(({ at }) => at === world || (!!asTown(at) && worldAt(at) === world))).length;
