import type { PieceId, PrintId } from './fab-types';
import type { HullId } from './old-hulls';
import type { OwnerId } from './owners';
import type { BayId } from './company-types';
import type { GoodsId, TownId } from './types';

// What the save keeps of the powers and of the other companies. Only shapes, so
// that `types.ts` can name them without a circle. The rules are in
// `powers-standing.ts`, `powers-contracts.ts` and `rivals.ts`.

/** Something a power remembers about us. */
export interface Mark {
  at: number;
  of: OwnerId;
  by: number;
  why: string;
  /** Marks of one sort are kept as one line while they are fresh. */
  key?: string;
  /** Pods, people or days in that line. */
  n?: number;
}
export const contractKinds = ['supply', 'people', 'build', 'piece'] as const;
export type ContractKind = (typeof contractKinds)[number];
export interface Contract {
  id: string;
  of: OwnerId;
  kind: ContractKind;
  /** What it is, in a line. */
  title: string;
  /** Where it is to be brought. Left out for something we build on our own ground. */
  town?: TownId;
  goods?: GoodsId;
  bay?: BayId;
  want: number;
  /** Days we have from the day we sign. */
  days: number;
  /** For every pod or head on top of the market, and for the whole of it. */
  each: number;
  prize: number;
  /** Paid on the day we sign, and paid back if nothing comes of it. */
  advance?: number;
  /** The last day to sign. */
  open: number;
  /** The other side of a quarrel asks as well: one of the two is signed. */
  versus?: string;
  /** What we have signed. */
  signed?: number;
  done?: number;
  /** What is ordered by the piece, and the drawings they would give in place of the prize. `forPrint`: that is how we signed. */
  piece?: PieceId;
  print?: PrintId;
  forPrint?: boolean;
}
/** How one ended, for the page. */
export interface Ended { id: string; of: OwnerId; at: number; how: 'done' | 'late' | 'rival'; by?: RivalId; text: string }

export const rivalIds = ['roke', 'quarterstone', 'corncrake'] as const;
export type RivalId = (typeof rivalIds)[number];
export interface RivalShip { hull: HullId; name: string; lane: number }
export interface Rival {
  id: RivalId;
  account: number;
  ships: RivalShip[];
  /** Claims it has filed. */
  rocks: string[];
  /** What the last four weeks brought in. */
  last: number;
  /** Ships it has had, for the next name. */
  named: number;
  /** Months it has been short in a row. */
  thin?: number;
  /** How it ended, and when. */
  gone?: { at: number; how: 'failed' | 'ours' };
}
export interface Powers {
  /** What they think of our company, on top of their trust in the captain. */
  regard: Partial<Record<OwnerId, number>>;
  /** The newest first. */
  marks: Mark[];
  /** Pods for a power since its last point. */
  fed: Partial<Record<OwnerId, number>>;
  /** The week a power last had something from us. */
  seen: Partial<Record<OwnerId, number>>;
  /** Days with a cutter, people on Meridian’s lanes and people to where it does not fly, since the last point. */
  guard?: number;
  taken?: number;
  fetched?: number;
  /** The member we stand with in each government, and since when. */
  sides?: Partial<Record<OwnerId, { id: string; at: number }>>;
  offers: Contract[];
  signed: Contract[];
  ended: Ended[];
  rivals: Rival[];
}
