import type { GoodsId, TownId } from './types';

// What the save keeps of the fuel business: what we did to the tanks of a port,
// our own tanks there, and the towns we promised so many pods a month. Only
// shapes here. The rules are in `fuel-market.ts`, `fuel-tanks.ts` and
// `fuel-supply.ts`.

/** Tonnes we put into the tanks of a port, or took out of them, and when that was. */
export interface Moved { t: number; at: number }
/** The sizes of a tank at a port. */
export type TankSize = 1 | 2 | 3;
/** A tank of ours at a port. */
export interface FuelTank {
  town: TownId;
  size: TankSize;
  /** Built, and not rented. */
  own?: boolean;
  since: number;
  /** Tonnes in it, and what we paid for them. */
  t: number;
  cost: number;
  /** Orders for the man at the valve: fill it when the hose is so much cheaper than usual, in hundredths, and sell when it is so much dearer. */
  buy?: number;
  sell?: number;
  /** The share of it that stays there for our own ships. */
  keep?: number;
}
/** What a port asks for by the month. */
export interface FuelTerms {
  id: string;
  town: TownId;
  goods: GoodsId;
  /** Pods a month, and for how many months. */
  pods: number;
  months: number;
  /** Credits for each pod on top of the exchange, and for each that is missing. */
  each: number;
  fine: number;
  /** Days before the first month is counted. */
  grace: number;
}
/** One that we signed. */
export interface FuelSupply extends FuelTerms {
  signed: number;
  /** When the next month is counted. */
  due: number;
  /** Pods that count for the months to come. */
  ahead: number;
  /** Months kept, months missed, and how many in a row were kept. */
  kept: number;
  missed: number;
  row: number;
}
export interface FuelBook {
  moved?: Partial<Record<TownId, Moved>>;
  tanks?: FuelTank[];
  supply?: FuelSupply[];
  /** Offers we looked at and do not want, by their papers. */
  passed?: string[];
}
