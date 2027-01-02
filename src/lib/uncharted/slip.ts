import { deedAt, hasBay, inStore, put, swap } from './bays';
import { kitWords } from './bases';
import { knows } from './fab-pieces';
import { papersFor, rankOf, ranks } from './company';
import type { Gallery } from './company-types';
import { hullClasses, uses, type HullId, type UseId } from './old-hulls';
import { goodsIn, type Kit } from './rooms';
import { cr, daysOf, did, no, DAY, type Deed, type Did, type Game } from './types';

// The slip of a base: which ships can be built on it, what each takes, and the
// keel that is laid. A hull off our own slip has nothing worn, and comes off it
// ready to fly.

export interface Draft {
  hull: HullId;
  use: UseId;
  kit: Kit;
  days: number;
  /** The rank it takes: the drawings are not for everybody. */
  rank: number;
}
export const drafts: readonly Draft[] = [
  { hull: 'whippet', use: 'freighter', kit: { metals: 6, machinery: 6, electronics: 3 }, days: 20, rank: 0 },
  { hull: 'mule', use: 'freighter', kit: { metals: 12, machinery: 6, electronics: 2 }, days: 25, rank: 0 },
  { hull: 'ox', use: 'freighter', kit: { metals: 24, machinery: 12, electronics: 4 }, days: 40, rank: 0 },
  { hull: 'starling', use: 'liner', kit: { metals: 12, machinery: 8, electronics: 4, filters: 6 }, days: 35, rank: 1 },
  { hull: 'parasol', use: 'tanker', kit: { metals: 24, machinery: 14, electronics: 4 }, days: 40, rank: 1 },
  { hull: 'centipede', use: 'freighter', kit: { metals: 48, machinery: 8, electronics: 4 }, days: 45, rank: 1 },
  { hull: 'abacus', use: 'freighter', kit: { metals: 40, machinery: 20, electronics: 12 }, days: 65, rank: 2 },
  // The far lanes. What a yard cannot buy for them comes out of our own plants.
  { hull: 'scarab', use: 'freighter', kit: { metals: 30, machinery: 14, electronics: 4, alloy: 16, bits: 8 }, days: 55, rank: 2 },
  { hull: 'samovar', use: 'tanker', kit: { metals: 34, machinery: 18, electronics: 6, alloy: 10, glass: 8 }, days: 60, rank: 2 },
  { hull: 'dormouse', use: 'liner', kit: { metals: 36, machinery: 16, electronics: 12, filters: 12, glass: 10, medicine: 6 }, days: 75, rank: 2 },
  { hull: 'albatross', use: 'freighter', kit: { metals: 60, machinery: 24, electronics: 10, sections: 16, sheet: 12 }, days: 90, rank: 2 },
  { hull: 'windjammer', use: 'freighter', kit: { metals: 100, machinery: 50, electronics: 20, optics: 14 }, days: 120, rank: 3 },
];
/** What a slip builds when nobody says otherwise, and what every slip built before there was a choice. */
const USUAL: HullId = 'ox';
export const draftOf = (hull: HullId = USUAL) => drafts.find((d) => d.hull === hull) ?? drafts.find((d) => d.hull === USUAL)!;
/** The same hull with frames of titanium: most of the metal gives way to it, in fewer pods, and she takes a quarter longer. */
export const draftFor = (hull?: HullId, light?: boolean): Draft => {
  const draft = draftOf(hull);
  if (!light) return draft;
  const { metals = 0, ...kit } = draft.kit, kept = Math.ceil(metals / 4);
  return { ...draft, kit: { ...kit, metals: kept, titanium: Math.ceil((metals - kept) * 0.7) }, days: Math.ceil(draft.days * 1.25) };
};
/** What she is worth the day she is launched: as good as new, and the work that made her what she is. */
export const draftWorth = ({ hull, use }: Draft, light = false) => Math.round(((light ? 1.15 : 1) * (hullClasses[hull].price + uses[use].price * hullClasses[hull].size)) / 500) * 500;
/** The parts a slip has put by for the next hull. */
export const keelKit = (gallery: Gallery): Kit => (gallery.hull ? {} : draftFor(gallery.keel, gallery.light).kit);

const rankHold = (game: Game, { hull, rank }: Draft) =>
  rankOf(game).n < rank ? 'The drawings of ' + (/^[AEIOU]/.test(hullClasses[hull].name) ? 'an ' : 'a ') + hullClasses[hull].name + ' are for ' + ranks[rank].name.toLowerCase() + ', from a worth of ' + cr(ranks[rank].worth) + '.' : undefined;
/** Say what the slip builds next. The store puts the parts by, and our ships bring what is missing. */
export function planHull(game: Game, site: string, hull: HullId): Did {
  const deed = deedAt(game, site), draft = drafts.find((d) => d.hull === hull);
  if (!deed || !draft || !hasBay(deed, 'slip', game.at)) return no('A hull is built on a slip.');
  const hold = rankHold(game, draft);
  if (hold) return no(hold);
  return did(swap(game, { ...deed, gallery: { ...deed.gallery!, keel: hull } }), 'The store puts the parts for her by: ' + kitWords(draftFor(hull, deed.gallery!.light).kit) + '.');
}
/** Frames of titanium for the next hull, or of plain metal again. */
export function planLight(game: Game, site: string, on: boolean): Did {
  const deed = deedAt(game, site);
  if (!deed || !hasBay(deed, 'slip', game.at)) return no('A hull is built on a slip.');
  if (on && !knows(game, 'light')) return no('We have no drawings for light frames.');
  const { light: _, ...gallery } = deed.gallery!;
  return did(swap(game, { ...deed, gallery: on ? { ...gallery, light: true } : gallery }), on ? 'Titanium it is: ' + kitWords(draftFor(gallery.keel, true).kit) + '.' : 'Plain metal, as ever.');
}
/** Put a hull on the slip. */
export function hullHold(game: Game, site: string): string | undefined {
  const deed = deedAt(game, site);
  if (!deed || !hasBay(deed, 'slip', game.at)) return 'A hull is built on a slip.';
  if (deed.gallery!.hull) return deed.gallery!.hull.name + ' is on the slip.';
  if ((game.oldShips ?? []).length + game.deeds.filter((d) => d.gallery?.hull).length >= papersFor(game)) return 'We have papers for no more ships. A higher rank brings more.';
  const draft = draftFor(deed.gallery!.keel, deed.gallery!.light), { kit } = draft, hold = rankHold(game, draft);
  if (hold) return hold;
  const short = goodsIn(kit).filter((goods) => inStore(deed.gallery, goods) < kit[goods]!);
  if (short.length) return 'The store lacks ' + kitWords(Object.fromEntries(short.map((goods) => [goods, Math.ceil(kit[goods]! - inStore(deed.gallery, goods))]))) + '.';
}
export function layHull(game: Game, site: string, name: string): Did {
  const hold = hullHold(game, site);
  if (hold) return no(hold);
  const deed = deedAt(game, site)!, light = deed.gallery!.light, { hull, kit, days } = draftFor(deed.gallery!.keel, light);
  let store = deed.gallery!.store;
  for (const goods of goodsIn(kit)) store = put(store, goods, -kit[goods]!);
  const title = name.trim().slice(0, 24) || 'Firstborn';
  return did(swap(game, { ...deed, gallery: { ...deed.gallery!, store, hull: { name: title, ready: game.at + days * DAY, hull, ...(light ? { light } : {}) } } }), 'The keel of ' + title + ' is down. She flies in ' + daysOf(days) + '.');
}
/** The slip of a base: nothing where there is none. */
export function slipAt(game: Game, deed: Deed) {
  const hull = deed.gallery?.hull;
  if (!hull && !hasBay(deed, 'slip', game.at)) return;
  const light = !!(hull ? hull.light : deed.gallery?.light), draft = draftFor(hull ? hull.hull : deed.gallery?.keel, light);
  return {
    hull, draft, light, canLight: knows(game, 'light'), share: hull ? Math.max(0, Math.min(1, 1 - (hull.ready - game.at) / (draft.days * DAY))) : 0, hold: hullHold(game, deed.site),
    parts: goodsIn(draft.kit).map((goods) => ({ goods, want: draft.kit[goods]!, have: Math.min(draft.kit[goods]!, Math.floor(inStore(deed.gallery, goods) + 1e-6)) })),
    /** Every ship there are drawings for, and the rank those still wait for. */
    choice: drafts.map((d) => ({ ...d, name: hullClasses[d.hull].name, wait: rankOf(game).n < d.rank ? ranks[d.rank].name : undefined })),
  };
}
