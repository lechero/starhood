import { ownPods } from './goods';
import { goodsIds, type Deed, type Game, type GoodsId, type RoomId } from './types';

// The rooms of a base cut into a rock: what each asks for, how long it takes
// and what it does. Kept apart from the rules that use them, so the outposts,
// the claims and the page can all read the same list.

/** Pods of parts, by what they are. */
export type Kit = Partial<Record<GoodsId, number>>;
export interface Room {
  id: RoomId;
  name: string;
  kit: Kit;
  hours: number;
  does: string;
}
/** Pods the vault holds behind rock, where nobody who jumps a claim can reach. */
export const VAULT = 40;
/** Pods a day the people who live there dig. */
export const QUARTERS_RATE = 6;
/** What is cut out of the rock to make a room is ore too. */
export const SPOIL = 4;

export const rooms: Record<RoomId, Room> = {
  shaft: { id: 'shaft', name: 'Shaft', kit: { machinery: 1, metals: 2 }, hours: 36, does: 'The way in. Every other room opens off it.' },
  vault: { id: 'vault', name: 'Vault', kit: { metals: 3 }, hours: 24, does: 'Holds ' + VAULT + ' more pods, behind rock where jumpers cannot reach.' },
  quarters: { id: 'quarters', name: 'Quarters', kit: { filters: 1, food: 2, metals: 1 }, hours: 48, does: 'Miners live in, on shares: ' + QUARTERS_RATE + ' more pods a day.' },
  dock: { id: 'dock', name: 'Dock', kit: { machinery: 2, metals: 1 }, hours: 36, does: 'Ore comes up in a quarter of the time, a Wren’s trips are a third shorter, and a tug takes twice the load.' },
  watch: { id: 'watch', name: 'Watch room', kit: { optics: 1, cells: 1 }, hours: 24, does: 'Eyes on the lane: raided counts as watched, watched as quiet.' },
};
/** The parts of a mining rig, and the hours to bolt one down. */
export const RIG: Kit = { machinery: 3, metals: 3, cells: 1 };
export const RIG_HOURS = 14;

/** How many rooms a rock has the size for, beside the shaft. */
export const roomFor = (metres: number) => (metres < 180 ? 2 : metres < 350 ? 3 : 4);
/** Whether a base has a room: open by now, or by a moment that is named. */
export function hasRoom(deed: Pick<Deed, 'base'> | undefined, id: RoomId, at?: number) {
  const base = deed?.base;
  if (!base) return false;
  const i = base.rooms.findIndex((r) => r.id === id);
  return i >= 0 && (at === undefined ? i < base.cut : base.rooms[i].ready <= at);
}
/** The room being cut now, if any. */
export const cutting = (deed: Pick<Deed, 'base'>) => deed.base?.rooms[deed.base.cut];
export const goodsIn = (kit: Kit) => goodsIds.filter((goods) => (kit[goods] ?? 0) > 0);
export const kitPods = (kit: Kit) => goodsIn(kit).reduce((n, goods) => n + kit[goods]!, 0);
/** What a kit still asks for beyond what is hers in the hold. */
export function missing(game: Pick<Game, 'hold'>, kit: Kit): Kit {
  const lacks: Kit = {};
  for (const goods of goodsIn(kit)) {
    const pods = kit[goods]! - ownPods(game, goods);
    if (pods > 0) lacks[goods] = pods;
  }
  return lacks;
}
