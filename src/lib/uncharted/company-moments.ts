import { isTown } from './bays';
import type { HullId } from './old-hulls';
import { siteOf } from './claims';
import type { Game } from './types';

// The three great days of a company, which are worth a look from close by: its
// first ship casts off, a hull of its own leaves the slip, a base is a town.

/** A day at a base: what the picture shows, and the words over it. */
export interface BaseDay {
  kind: 'hull' | 'town';
  site: string;
  /** Hers, or that of the base. */
  name: string;
  /** What came off the slip. */
  hull?: HullId;
  line: string;
  /** The second of it. */
  at: number;
}
/** What has just come about at a base of ours, from the game before and the one after. A game that is loaded has no day before. */
export function baseDay(before: Game | undefined, now: Game): BaseDay | undefined {
  if (!before || before === now || before.seed !== now.seed || now.at < before.at) return;
  for (const deed of now.deeds) {
    const was = before.deeds.find(({ site }) => site === deed.site);
    if (!deed.gallery || !was?.gallery) continue;
    const hull = was.gallery.hull, at = now.at, ship = hull && !deed.gallery.hull && now.oldShips?.find(({ id, name }) => name === hull.name && !before.oldShips?.some((old) => old.id === id));
    if (ship) return { kind: 'hull', site: deed.site, name: ship.name, hull: ship.hull, line: 'Built here. No previous owner', at };
    if (isTown(deed, now.at) && !isTown(was, before.at)) return { kind: 'town', site: deed.site, name: deed.gallery.name ?? siteOf(deed.site)?.name ?? '', line: 'Twelve people call it home', at };
  }
}
/** Whether this is the first time ever that a ship of ours casts off: there is one line, and she has not been anywhere on it. */
export function firstOut(game: Game, ship: string) {
  const lines = game.company?.lines ?? [], [line] = lines;
  return lines.length === 1 && line.ship === ship && !line.loops && line.left === line.since;
}
export const FIRST_OUT = 'The first of the company';
