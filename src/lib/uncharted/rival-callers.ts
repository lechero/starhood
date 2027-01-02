import { worldAt } from './lines';
import { hullClasses } from './old-hulls';
import { rivalsAt } from './rivals';
import { townIds, type Game } from './types';
import type { Caller } from './company-callers';

// The ships of the other companies where Windfall lies, as the scene draws them:
// the same hulls as ours, in the paint of their own house.

/** No more of them than this at one port: it is our pier the captain looks at. */
export const MOST_RIVALS = 3;
const shown = new Map<string, { key: string; list: Caller[] }>();

/** Theirs at the port of a world. The list stays the same until somebody comes or goes. */
export function rivalCallers(game: Game, world: string, t = game.at): Caller[] {
  const seen = townIds.filter((town) => worldAt(town) === world).flatMap((town) => rivalsAt(game, town, t))
    // Who is here comes before who is on her way, and then by name, so that nobody gives way to another.
    .sort((a, b) => Number(a.left === undefined) - Number(b.left === undefined) || (a.id < b.id ? -1 : 1)).slice(0, MOST_RIVALS);
  const list = seen.map(({ id, house, ship, due, left }): Caller => ({
    id, name: ship.name, hull: ship.hull, use: hullClasses[ship.hull].uses[0], sound: 80, house: house.id, coat: house.coat, ink: house.ink,
    due: due === undefined ? undefined : Math.round(due / 60) * 60, left: left === undefined ? undefined : Math.round(left / 60) * 60,
  }));
  const key = list.map((one) => [one.id, one.name, one.due, one.left].join()).join(';'), last = shown.get(world);
  if (last?.key === key) return last.list;
  shown.set(world, { key, list });
  return list;
}
const both = new Map<string, { ours: readonly Caller[]; theirs: readonly Caller[]; list: readonly Caller[] }>();
/** Ours and theirs in one list, ours first. */
export function allCallers(ours: readonly Caller[], theirs: readonly Caller[], world: string): readonly Caller[] {
  if (!theirs.length) return ours;
  const last = both.get(world);
  if (last && last.ours === ours && last.theirs === theirs) return last.list;
  const list = [...ours, ...theirs];
  both.set(world, { ours, theirs, list });
  return list;
}
