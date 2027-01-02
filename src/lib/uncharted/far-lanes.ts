import { hullClasses, type Deep, type OldShip } from './old-hulls';
import { trimOf } from './refits';
import { goodsIds, type GoodsId } from './types';

// The ships of the far lanes. Out there a trip is a season, and a class is good
// at it by doing something that is worth nothing on a short one: she coasts, she
// ropes a piece of the rock itself, she boils ice while she flies, or she lets
// her passengers sleep. What each does is in her row in old-hulls.ts; this is
// what it makes of her days, her bill and her hold. lines.ts asks it on the way.

export type Flown = Pick<OldShip, 'hull' | 'fit' | 'use'>;
export const deepOf = (ship: Pick<OldShip, 'hull'>): Partial<Deep> => hullClasses[ship.hull].deep ?? {};

/** Goods by name, as far as they are charted. What comes from farther out is known to a ship here on the day it is. */
export const charted = (...names: string[]): GoodsId[] => goodsIds.filter((goods) => names.includes(goods));
/** What melts or crumbles. A cutter that meets metal is a cutter less. */
export const netGoods = charted('ice', 'hydrate', 'basalt', 'ammonia', 'tar', 'nitrogen', 'tholin', 'comet-ice');
/** What goes into the still of a ship. */
export const stillGoods = charted('ice', 'hydrate', 'comet-ice');

/** Days under way, out of the days of a Mule. `share`: how full her net is. */
export function daysUnder(ship: Flown, mule: number, share = 0) {
  const { pace } = trimOf(ship), { coast, net } = deepOf(ship);
  if (coast && mule > coast.after) return coast.after / pace + (mule - coast.after) / (pace * coast.pace);
  return mule / (net && share > 0 ? pace * (1 - (1 - net.drag) * Math.min(1, share)) : pace);
}
/** The days of a way on which her crew is up and her engine is on, and those on which both are not. */
export function watches(ship: Flown, days: number) {
  const { coast } = deepOf(ship), awake = coast ? Math.min(days, coast.after / trimOf(ship).pace) : days;
  return { awake, asleep: days - awake, share: coast?.wage ?? 1 };
}

/** Pods in the net of a tug when it is full. Racks and hands make it larger, as they do a hold. */
export const netMost = (ship: Flown) => { const { net } = deepOf(ship); return net ? Math.round((net.most * trimOf(ship).pods) / hullClasses[ship.hull].trim!.pods) : 0; };
/** A piece of the dear sorts is sawn and wrapped, and not broken off: she takes less of them. */
const DEAR = 200;
/** Pods she ropes at a rock of ours for a way of so many days. */
export function roped(ship: Flown, goods: GoodsId | undefined, mule: number, worth: number) {
  const { net } = deepOf(ship);
  return net && goods && netGoods.includes(goods) ? Math.floor(Math.min(netMost(ship), (net.aDay * mule * netMost(ship)) / net.most) * Math.min(1, DEAR / Math.max(1, worth))) : 0;
}

/** Pods of ice her still has done after so many days, and what came out. */
export const boils = (ship: Flown, pods: number, days: number) => { const { still } = deepOf(ship), done = still ? Math.min(pods, Math.floor(still.aDay * days)) : 0; return { done, gives: Math.floor(done * (still?.gives ?? 0)) }; };
/** Pods of ice her own engine takes for so many days: one in twelve for every Mule’s worth of fuel. */
export const drinks = (ship: Flown, days: number) => (deepOf(ship).still ? Math.ceil((trimOf(ship).fuel * days) / 12) : 0);

/** How she fills her berths on a way of so many days: how long people wait for one, what they pay of a ticket, and how many she has. */
export function berthsFor(ship: Flown, berths: number, mule: number) {
  const { sleep } = deepOf(ship);
  if (!sleep) return { berths };
  return mule < sleep.from ? { berths: Math.min(berths, sleep.awake) } : { berths, patience: sleep.patience, fare: sleep.fare };
}
/** What she does that the others do not, in a sentence. */
export const deepWord = (ship: Pick<OldShip, 'hull'>) => hullClasses[ship.hull].deep?.word;
