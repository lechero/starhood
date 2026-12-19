import * as v from 'valibot';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { createMarkets, price, type Bin } from '../economy/traffic';
import { FLEET_LIMIT } from './fleet';

export const HISTORY_DAYS = 30;
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const sample = v.object({
  time: v.pipe(v.number(), v.finite()),
  prices: v.pipe(v.array(v.pipe(count, v.maxValue(10000))), v.length(createMarkets().flat().length)),
});
// One compact row per ship per active trading day. Fleet indices are
// append-only, and the career binds each hold to its ship ID on load.
type Sale = [day: number, ship: number, trades: number, tonnes: number, revenue: number, cost: number];
const sale = v.tuple([count, count, count, count, count, count]);
export const recordsSchema = v.object({
  since: v.pipe(v.number(), v.finite(), v.minValue(0)),
  quotes: v.pipe(v.array(sample), v.maxLength(4 * HISTORY_DAYS + 1)),
  sales: v.pipe(v.array(sale), v.maxLength(FLEET_LIMIT * HISTORY_DAYS)),
});
export type TradeRecords = v.InferOutput<typeof recordsSchema>;

export function validRecords(r: TradeRecords, time: number, ships: number) {
  const day = Math.floor(time / DAY);
  const seen = new Set<number>();
  if (
    r.since > time ||
    r.quotes.some(
      (q, i) => q.time > time || q.time < time - (HISTORY_DAYS + 1) * DAY || (i > 0 && q.time <= r.quotes[i - 1].time),
    )
  )
    return false;
  for (const [at, index, trades, tonnes] of r.sales) {
    const key = at * FLEET_LIMIT + index;
    if (
      index >= ships ||
      at > day ||
      at < Math.floor(r.since / DAY) ||
      at <= day - HISTORY_DAYS ||
      seen.has(key) ||
      !trades ||
      trades > tonnes
    )
      return false;
    seen.add(key);
  }
  return true;
}

export function recordClose(r: TradeRecords, time: number, markets: Bin[][]) {
  r.quotes.push({ time, prices: markets.flat().map(price) });
  if (r.quotes.length > 4 * HISTORY_DAYS + 1) r.quotes.shift();
  const day = Math.floor(time / DAY);
  r.sales = r.sales.filter(([at]) => at > day - HISTORY_DAYS);
}

export function recordSale(
  r: TradeRecords,
  time: number,
  index: number,
  tonnes: number,
  revenue: number,
  cost: number,
) {
  const day = Math.floor(time / DAY);
  let row: Sale | undefined = r.sales.find((s) => s[0] === day && s[1] === index);
  if (!row) {
    row = [day, index, 0, 0, 0, 0];
    r.sales.push(row);
  }
  row[2]++;
  row[3] += tonnes;
  row[4] += revenue;
  row[5] += cost;
}
