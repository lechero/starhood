import { registry } from '../flight/registry';
import type { Bin } from '../economy/traffic';
import type { Hull, Schedule } from './fleet';
import { terminalIndex } from './fleet';
import { maximum, totalPrice } from './trading';

// Re-evaluate the order at every departure. Use stock already en route
// when bidding, without counting on further consumption to make a profit.
export function bestHaul(bins: Bin[][], schedule: Schedule, index: number, hull: Hull, credits: number) {
  const stop = schedule.stops[index];
  const next = schedule.stops[(index + 1) % schedule.stops.length];
  const dest = bins[terminalIndex(next.port)];
  let best: { good: Bin['good']; tonnes: number; profit: number; cost: number } | undefined;
  for (const source of bins[terminalIndex(stop.port)]) {
    if (source.rate <= 0 || (stop.load !== 'auto' && stop.load !== source.good)) continue;
    const buyer = dest.find((b) => b.good === source.good && b.rate < 0);
    if (!buyer) continue;
    const covered = { ...buyer, stock: buyer.stock + buyer.inbound };
    const limit = Math.min(
      schedule.limit,
      Math.floor(buyer.target - covered.stock),
      maximum(source, 'buy', [], credits - schedule.reserve, registry[hull].hold),
    );
    for (let n = 1; n <= limit; n++) {
      const cost = totalPrice(source, 'buy', n);
      const profit = totalPrice(covered, 'sell', n) - cost;
      if (profit <= (best?.profit ?? 0)) continue;
      best = { good: source.good, tonnes: n, profit, cost };
    }
  }
  return best;
}
