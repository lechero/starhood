import { partPrices } from './bases';
import { listPrice } from './goods';
import { moonTowns } from './moon-office';
import { moonSite } from './moon-sites';
import { towns } from './towns';
import type { GoodsId, TownId } from './types';

// What a port by a moon lets a base on that moon have out of its own store.
// A rock of the belt is three weeks from an outfitter. A moon of Jupiter is
// the better part of a year from anybody who makes a power cell, and a base
// that waits for one goes dark. So whoever lets the ground also sells what it
// takes to live on it: at what the port itself pays, and a tenth on top. It
// is dear, and it is there. What comes from further off in a ship of ours is
// cheaper, and a base that needs less of it is cheaper still.

const TENANT = 1.1;
/** What a base lives on, and what it is built of. Not what a plant works up: that is a trade, and no matter of staying alive. */
const kept: readonly GoodsId[] = ['food', 'filters', 'cells', 'metals', 'machinery', 'electronics', 'drones'];
/** What a pod out of the store of a port costs a base, or nothing when the port does not serve that ground. */
export function tenantPrice(town: TownId, goods: GoodsId, base: string): number | undefined {
  const site = moonSite(base);
  if (!site || towns[town].world !== site.near || !kept.includes(goods)) return;
  const own = listPrice(town, goods) ?? partPrices[goods];
  return own && Math.round(own * TENANT);
}
/** The port that serves a piece of ground, with its price, as the other sellers are listed. */
export const tenantSource = (goods: GoodsId, base: string) => moonTowns.flatMap((town) => { const each = tenantPrice(town, goods, base); return each ? [{ town: town as TownId, each }] : []; });
