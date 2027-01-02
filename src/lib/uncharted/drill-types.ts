import type { GoodsId } from './types';

// What is written down of a drill once the captain has had a word with it. An
// outpost without any of this digs as it always did, so a save from before
// there was a drill desk, and a captain who never opens one, lose nothing.

/** How hard the crew pushes. Steady is how every rig begins. */
export const drillOrders = ['gentle', 'steady', 'hard'] as const;
export type DrillOrder = (typeof drillOrders)[number];
/** The plain head came with the rig and never wears out. The others come out of the rack. */
export const headIds = ['plain', 'diamond', 'hot', 'scoop'] as const;
export type HeadId = (typeof headIds)[number];
/** Rigs better than the one that comes in a kit. */
export const rigIds = ['hammer', 'coil'] as const;
export type RigId = (typeof rigIds)[number];
/** What stops a drill until somebody does something about it. */
export const stuckIds = ['jam', 'gas', 'cave', 'frozen'] as const;
export type StuckId = (typeof stuckIds)[number];
/** What lies in some ground and has nothing to do with ore. */
export const oddIds = ['barrel', 'crystals', 'lump'] as const;
export type OddId = (typeof oddIds)[number];
/** Where the drill works: the seam it was put down for, a pocket beside the hole by its place in the list, or the ground under the bed. */
export type DrillPlace = 'seam' | 'under' | number;

export interface Drill {
  order: DrillOrder;
  head: HeadId;
  /** Pods the head has cut, and how many more lie in the rack. */
  worn: number;
  rack: number;
  rig?: RigId;
  /** A better rig on its way, and the second it takes over. */
  comes?: { rig: RigId; ready: number };
  cased?: boolean;
  place: DrillPlace;
  /** The part of a pod of the seam the last order saved or wasted. */
  off: number;
  /** How far it is from the next trouble, and how many there were. */
  strain: number;
  troubles: number;
  /** It stands still until this second. */
  still?: number;
  /** It is stuck, and the crew works it loose by itself by this second. */
  stuck?: { id: StuckId; since: number; until: number; /** The captain lets them. */ left?: boolean };
  /** Something odd lies beside the hole, and until when they leave it there. */
  odd?: { id: OddId; until: number };
  /** The odd thing in this ground was met. There is never a second one. */
  met?: boolean;
  /** Pods out of each pocket, and those the captain does not want. */
  pockets?: number[];
  past?: number[];
  /** Pods from under the bed. */
  under: number;
  /** The old log says what the rest of the ground is. */
  log?: boolean;
  /** A hollow they kept, as room for more pods. */
  room?: number;
  news: { at: number; text: string }[];
  /** News up to here is in the ship's log. */
  told: number;
}
/** Ore of another kind than the seam's. It lies in a rack of its own beside the bunker. */
export type Side = Partial<Record<GoodsId, number>>;
