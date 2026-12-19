import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { createMarkets, price, type Good } from '../economy/traffic';
import { SystemLayout } from '../astro/layout';
import { registry } from '../flight/registry';
import { terminalIndex, optionsFor, type Hull, type Schedule } from './fleet';
import { bestHaul } from './haul';
import { flightSeconds } from './forces';
import { PORT_IDS, PORTS, type PortId } from './ports';
import { livingSol } from './system';
import { marketsFor, projectStock, totalPrice, expectedStock, inboundFreight, type TradeSave } from './trading';

const columns = createMarkets();
export type Period = 7 | 30;
export interface PricePoint {
  time: number;
  value: number;
}

export function priceSeries(save: TradeSave, port: PortId, good: Good, period: Period) {
  const index = terminalIndex(port);
  const position = columns[index].findIndex((b) => b.good === good);
  if (position < 0) throw Error('Commodity not traded at this station.');
  const col = columns.slice(0, index).reduce((n, bins) => n + bins.length, position);
  const bin = marketsFor(save)[index][position];
  const history = (save.records?.quotes ?? [])
    .filter((q) => q.time >= save.time - period * DAY && q.time < save.time)
    .map((q) => ({ time: q.time, value: q.prices[col] }));
  const spot = price(bin);
  history.push({ time: save.time, value: spot });
  const times = Array.from({ length: 28 }, (_, i) => save.time + ((i + 1) * DAY) / 4);
  const stocks = projectStock(save, port, bin, times);
  const forecast = stocks.map((stock, i) => ({ time: times[i], value: price({ ...bin, stock }) }));
  const due = [...save.routes, ...inboundFreight(save)].reduce(
    (sum, r) => sum + (r.good === good && r.plan.to === port && r.plan.arrival <= times.at(-1)! ? r.tonnes : 0),
    0,
  );
  return { bin, spot, history, forecast, due, endingStock: stocks.at(-1)! };
}

function totals() {
  return { sales: 0, tonnes: 0, revenue: 0, cost: 0, profit: 0, heldCost: 0 };
}

// Trading days are measured from the opening epoch, including the current
// partial day. Unknown periods before a career upgrade are never backfilled.
export function performanceReport(save: TradeSave, period: Period) {
  const today = Math.floor(save.time / DAY);
  const first = Math.max(today - period + 1, Math.floor((save.records?.since ?? save.time) / DAY));
  const days = Array.from({ length: today - first + 1 }, (_, i) => ({ day: i + first, ...totals() }));
  const total = totals();
  const ships = save.fleet.map((s, index) => {
    const heldCost = s.cargo.reduce((sum, c) => sum + c.cost, 0);
    total.heldCost += heldCost;
    return { index, ...totals(), heldCost };
  });
  for (const [at, index, sales, tonnes, revenue, cost] of save.records?.sales ?? []) {
    if (at < first || at > today) continue;
    for (const row of [total, days[at - first], ships[index]]) {
      row.sales += sales;
      row.tonnes += tonnes;
      row.revenue += revenue;
      row.cost += cost;
      row.profit += revenue - cost;
    }
  }
  ships.sort((a, b) => b.profit - a.profit || b.tonnes - a.tonnes);
  return { total, days, ships };
}

export interface Opportunity {
  from: PortId;
  to: PortId;
  good: Good;
  tonnes: number;
  cost: number;
  revenue: number;
  profit: number;
  perDay: number;
  seconds: number;
  schedule: Schedule;
}

// Screen the same lots a crew could buy now. Compare their projected
// receipts at an estimated ETA. The flight solver still checks the exact
// launch window, fuel and payload when a captain approves the route.
export function discoverRoutes(
  save: TradeSave,
  hull: Hull,
  credits: number,
  origin: PortId | null,
  reserve: number,
  drive: Schedule['drive'],
) {
  const rows: Opportunity[] = [];
  if (!Number.isSafeInteger(reserve) || reserve < 0 || reserve >= credits) return rows;
  const bins = marketsFor(save);
  const layout = new SystemLayout(livingSol);
  layout.updatePositions(save.epoch + save.time / DAY);
  const pos = (id: PortId) => 3 * layout.indexOf(PORTS[id].bodyId);
  for (const from of origin ? [origin] : PORT_IDS) {
    for (const to of PORT_IDS) {
      if (to === from) continue;
      for (const good of optionsFor(from, to)) {
        const schedule: Schedule = {
          stops: [
            { port: from, load: good },
            { port: to, load: optionsFor(to, from).length ? 'auto' : 'empty' },
          ],
          limit: registry[hull].hold,
          reserve,
          drive,
        };
        const load = bestHaul(bins, schedule, 0, hull, credits);
        if (!load) continue;
        const { tonnes, cost } = load;
        const a = pos(from),
          b = pos(to),
          p = layout.abs;
        const km = Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]) * AU_KM;
        const seconds = flightSeconds(km, drive) * (km < 1e6 ? 1 : 2);
        const buyer = bins[terminalIndex(to)].find((item) => item.good === good)!;
        const stock = expectedStock(save, to, buyer, save.time + seconds);
        const revenue = totalPrice({ ...buyer, stock }, 'sell', tonnes);
        const profit = revenue - cost;
        if (profit <= 0) continue;
        schedule.limit = tonnes;
        rows.push({
          from,
          to,
          good,
          tonnes,
          cost,
          revenue,
          profit,
          seconds,
          perDay: (profit * DAY) / seconds,
          schedule,
        });
      }
    }
  }
  return rows.sort((a, b) => b.perDay - a.perDay || b.profit - a.profit);
}
