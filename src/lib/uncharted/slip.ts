import { baseName, deedAt, hasBay, inStore, put, swap } from './bays';
import { kitWords } from './bases';
import { papersFor } from './company';
import { goodsIn, type Kit } from './rooms';
import { daysOf, did, no, DAY, type Deed, type Did, type Game } from './types';

// The slip of a base: what a hull takes, and the keel that is laid on it.

/** A hull off our own slip: an Ox to the old drawings, with nothing worn. */
export const HULL_KIT: Kit = { metals: 24, machinery: 12, electronics: 4 };
export const HULL_DAYS = 40;

/** Put a hull on the slip. */
export function hullHold(game: Game, site: string): string | undefined {
  const deed = deedAt(game, site);
  if (!deed || !hasBay(deed, 'slip', game.at)) return 'A hull is built on a slip.';
  if (deed.gallery!.hull) return deed.gallery!.hull.name + ' is on the slip.';
  if ((game.oldShips ?? []).length + game.deeds.filter((d) => d.gallery?.hull).length >= papersFor(game)) return 'We have papers for no more ships. A higher rank brings more.';
  const short = goodsIn(HULL_KIT).filter((goods) => inStore(deed.gallery, goods) < HULL_KIT[goods]!);
  if (short.length) return 'The store lacks ' + kitWords(Object.fromEntries(short.map((goods) => [goods, Math.ceil(HULL_KIT[goods]! - inStore(deed.gallery, goods))]))) + '.';
}
export function layHull(game: Game, site: string, name: string): Did {
  const hold = hullHold(game, site);
  if (hold) return no(hold);
  const deed = deedAt(game, site)!;
  let store = deed.gallery!.store;
  for (const goods of goodsIn(HULL_KIT)) store = put(store, goods, -HULL_KIT[goods]!);
  const title = name.trim().slice(0, 24) || 'Firstborn';
  return did(swap(game, { ...deed, gallery: { ...deed.gallery!, store, hull: { name: title, ready: game.at + HULL_DAYS * DAY } } }), 'The keel of ' + title + ' is down. She flies in ' + daysOf(HULL_DAYS) + '.');
}
/** The slip of a base: nothing where there is none. */
export function slipAt(game: Game, deed: Deed) {
  const hull = deed.gallery?.hull;
  if (!hull && !hasBay(deed, 'slip', game.at)) return;
  return {
    hull, share: hull ? Math.max(0, Math.min(1, 1 - (hull.ready - game.at) / (HULL_DAYS * DAY))) : 0, hold: hullHold(game, deed.site),
    parts: goodsIn(HULL_KIT).map((goods) => ({ goods, want: HULL_KIT[goods]!, have: Math.min(HULL_KIT[goods]!, Math.floor(inStore(deed.gallery, goods) + 1e-6)) })),
  };
}
