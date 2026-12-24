import type { Fleet } from './ship-dispatch';
import { account, recordEntry } from './ship-economy';
import {
  buyPrice,
  CONTROL,
  holdingAt,
  inControl,
  maxStationTier,
  oreOf,
  partBill,
  sellPrice,
  stationParts,
  type Holding,
  type StationPart,
} from './ship-holdings';
import { materials, room, shift, type Industry, type Material } from './ship-industry';
import type { Mining } from './ship-mining';
import { stationOf } from './ship-stations';

// Buying, selling and building at stations, with Aurora's account and her
// bunkers. The same books back mean the order did not stand.
export type Books = { fleet: Fleet; industry: Industry };

function hold(fleet: Fleet, key: string, change: Partial<Holding>): Fleet {
  const holdings = { ...fleet.exchange.holdings, [key]: { ...holdingAt(fleet.exchange.holdings, key), ...change } };
  return { ...fleet, exchange: { ...fleet.exchange, holdings } };
}
const whole = (points: number) => Number.isInteger(points) && points > 0;

export function buyIssue(fleet: Fleet, mining: Mining, key: string, points: number): string | undefined {
  const h = holdingAt(fleet.exchange.holdings, key);
  if (!stationOf(key)) return 'No such station';
  if (h.share >= 100) return 'Wholly owned';
  if (!whole(points) || h.share + points > 100) return 'No such share on offer';
  const short = buyPrice(key, h, points) - account(fleet, mining).balance;
  if (short > 0) return 'Short of ' + short.toLocaleString('en-US') + ' cr';
}
export function buyShare(fleet: Fleet, mining: Mining, key: string, points: number): Fleet {
  if (buyIssue(fleet, mining, key, points)) return fleet;
  const h = holdingAt(fleet.exchange.holdings, key);
  const price = buyPrice(key, h, points);
  const next = hold(fleet, key, { share: h.share + points });
  return {
    ...next,
    exchange: recordEntry(
      { ...next.exchange, spent: next.exchange.spent + price },
      { kind: 'Station', text: points + '% of ' + stationOf(key)!.name + ' bought', change: -price },
    ),
  };
}

export function sellIssue(fleet: Fleet, key: string, points: number): string | undefined {
  const h = holdingAt(fleet.exchange.holdings, key);
  if (!whole(points) || points > h.share) return 'No such share to sell';
  // Her lighters go with control of the station that keeps them.
  const out = fleet.haulage.runs.some((r) => r.crew.some((id) => id.startsWith('lighter/' + key + '/')));
  if (out && h.share - points < CONTROL) return 'Its lighters are out on a job';
}
export function sellShare(fleet: Fleet, key: string, points: number): Fleet {
  if (sellIssue(fleet, key, points)) return fleet;
  const h = holdingAt(fleet.exchange.holdings, key);
  const price = sellPrice(key, h, points);
  const next = hold(fleet, key, { share: h.share - points });
  return {
    ...next,
    exchange: recordEntry(
      { ...next.exchange, rewards: next.exchange.rewards + price },
      { kind: 'Station', text: points + '% of ' + stationOf(key)!.name + ' sold', change: price },
    ),
  };
}

/** What Aurora can build with there: her bunkers, and the station's own store. */
export function materialAt({ fleet, industry }: Books, key: string, material: Material) {
  const h = holdingAt(fleet.exchange.holdings, key);
  return industry.stores[material] + (inControl(h) && oreOf(key) === material ? h.stock : 0);
}
export function partIssue(books: Books, mining: Mining, key: string, part: StationPart): string | undefined {
  const h = holdingAt(books.fleet.exchange.holdings, key);
  if (h.tiers[part] >= maxStationTier) return 'Fully built';
  if (!inControl(h)) return 'Needs a ' + CONTROL + '% share';
  if (h.tiers[part] + 1 === maxStationTier && h.share < 100) return 'Needs sole ownership';
  const { credits, cost } = partBill(key, h, part);
  const short = credits - account(books.fleet, mining).balance;
  if (short > 0) return 'Short of ' + short.toLocaleString('en-US') + ' cr';
  for (const [material, kg] of Object.entries(cost) as [Material, number][])
    if (materialAt(books, key, material) < kg) return 'Short of ' + materials[material].name.toLowerCase();
}
export function buildPart(books: Books, mining: Mining, key: string, part: StationPart): Books | undefined {
  if (partIssue(books, mining, key, part)) return;
  const h = holdingAt(books.fleet.exchange.holdings, key);
  const { credits, cost } = partBill(key, h, part);
  let { industry } = books,
    { stock } = h;
  for (const [material, kg] of Object.entries(cost) as [Material, number][]) {
    // What the station has put by goes first. It needs no lift.
    const local = oreOf(key) === material ? Math.min(stock, kg) : 0;
    stock -= local;
    if (kg > local) industry = shift(industry, material, local - kg);
  }
  const level = h.tiers[part] + 1;
  const tiers = { ...h.tiers, [part]: level };
  const next = hold(books.fleet, key, { tiers, stock, invested: h.invested + credits });
  return {
    industry,
    fleet: {
      ...next,
      exchange: recordEntry(
        { ...next.exchange, spent: next.exchange.spent + credits },
        {
          kind: 'Station',
          text: stationOf(key)!.name + ' · ' + stationParts[part].name + ' ' + level,
          change: -credits,
        },
      ),
    },
  };
}

/** How much of a station's store the bunkers can take now. */
export const loadable = ({ fleet, industry }: Books, key: string) => {
  const h = holdingAt(fleet.exchange.holdings, key);
  return inControl(h) ? Math.max(0, Math.min(h.stock, room(industry))) : 0;
};
export function loadStock(books: Books, key: string): Books | undefined {
  const kg = loadable(books, key);
  if (!kg) return;
  const h = holdingAt(books.fleet.exchange.holdings, key);
  return { industry: shift(books.industry, oreOf(key), kg), fleet: hold(books.fleet, key, { stock: h.stock - kg }) };
}
