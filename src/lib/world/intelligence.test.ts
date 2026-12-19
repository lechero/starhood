import { beforeAll, describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { price } from '../economy/traffic';
import { newCareer, parseCareer, type Career } from './career';
import { LivingMarket } from './market';
import { recordClose, recordSale, type TradeRecords } from './trade-records';
import { priceSeries, performanceReport, discoverRoutes } from './intelligence';
import { expectedStock, marketsFor, totalPrice } from './trading';

let start: Career;
beforeAll(() => {
  start = new LivingMarket(newCareer(Date.UTC(2026, 11, 19, 12), 'trader')).advance(0).career;
}, 15000);

function restore(c: Career) {
  const copy = parseCareer(JSON.parse(JSON.stringify(c)));
  if (!copy.ok) throw Error(copy.error);
  return new LivingMarket(copy.career);
}
describe('trading intelligence', () => {
  it('keeps real shift closes across reloads, time jumps and saves predating market records', () => {
    const initial = start.trade!.records!;
    expect(initial.quotes.length).toBe(60);
    const m = restore(start);
    const a = m.advance(DAY / 4).career;
    expect(a.trade!.records!.quotes.at(-1)).toEqual({ time: DAY / 4, prices: m.markets.flat().map(price) });
    const jump = restore(a).advance(DAY).career;
    expect(jump.trade!.records!.quotes.length).toBe(64);
    expect(jump.trade!.records).toEqual(restore(start).advance(DAY).career.trade!.records);
    const old = structuredClone(start);
    delete old.trade!.records;
    const migrated = restore(old).advance(0).career;
    expect(migrated.trade!.records!.quotes).toEqual([{ time: 0, prices: marketsFor(old.trade!).flat().map(price) }]);
    migrated.trade!.records!.quotes[0].time = DAY;
    expect(parseCareer(migrated).ok).toBe(false);
  }, 20000);
  it('keeps observations separate from forecasts and uses the same delivery and production model as the desk', () => {
    const save = start.trade!;
    const before = JSON.stringify(save);
    const series = priceSeries(save, 'shackleton', 'Water', 7);
    const bin = marketsFor(save)[1][1];
    expect(series.history[0].time).toBe(-7 * DAY);
    expect(series.history.at(-1)?.value).toBe(price(bin));
    expect(series.forecast).toHaveLength(28);
    for (const p of series.forecast) {
      expect(p.value).toBe(price({ ...bin, stock: expectedStock(save, 'shackleton', bin, p.time) }));
    }
    expect(JSON.stringify(save)).toBe(before);
  });
  it('recognizes cost only on sale, aggregates partial sales once and excludes non-trading money', () => {
    const m = restore(start);
    const bin = m.markets[1][0];
    const cost = totalPrice(bin, 'buy', 6);
    const loaded = m.advance(1, { kind: 'buy', good: 'Propellant', port: 'shackleton', tonnes: 6, total: cost });
    expect(performanceReport(loaded.career.trade!, 7).total.profit).toBe(0);
    expect(performanceReport(loaded.career.trade!, 7).total.heldCost).toBe(cost);
    const sell = (at: number, n: number) =>
      m.advance(at, {
        kind: 'sell',
        port: 'shackleton',
        good: 'Propellant',
        tonnes: n,
        total: totalPrice(bin, 'sell', n),
      });
    sell(2, 2);
    const c = sell(3, 3).career;
    const report = performanceReport(restore({ ...c, credits: 89000 }).advance(4).career.trade!, 7);
    expect(report.total).toMatchObject({
      sales: 2,
      tonnes: 5,
      profit: c.trade!.fleet[0].profit,
      heldCost: c.trade!.fleet[0].cargo[0].cost,
    });
    expect(report.total.cost + report.total.heldCost).toBe(cost);
    expect(report.total.revenue - report.total.cost).toBe(report.total.profit);
    expect(report.days.at(-1)?.profit).toBe(report.total.profit);
    expect(c.trade!.records!.sales).toHaveLength(1);
    expect(performanceReport({ ...c.trade!, time: 8 * DAY }, 7).total.tonnes).toBe(0);
    expect(performanceReport({ ...c.trade!, time: 8 * DAY }, 30).total.tonnes).toBe(5);
  });
  it('ranks profitable dispatches for a ship and carries the quote into a funded route', () => {
    const m = restore(start);
    const save = start.trade!;
    const quote = discoverRoutes(save, 'Courier', start.credits, 'shackleton', 400, 1);
    expect(quote.length).toBeGreaterThan(1);
    expect(
      quote.every((r, i) => r.profit > 0 && r.tonnes <= 8 && r.cost <= 4600 && (!i || quote[i - 1].perDay >= r.perDay)),
    ).toBe(true);
    const best = quote[0];
    expect(best.to).toBe('highport');
    expect(best.cost).toBe(totalPrice(m.markets[1][0], 'buy', best.tonnes));
    const dispatch = m.advance(0, { kind: 'assign', shipId: 'ship-1', schedule: best.schedule });
    const freighter = dispatch.career.trade!.fleet[0];
    expect(freighter.trip?.to).toBe(best.to);
    expect(freighter.cargo[0]).toMatchObject({ good: best.good, tonnes: best.tonnes, cost: best.cost });
    const settled = m.advance(freighter.trip!.arrival).career;
    expect(settled.trade!.fleet[0].profit).toBe(best.profit);
    expect(performanceReport(settled.trade!, 7).total.profit).toBe(best.profit);
    expect(discoverRoutes(save, 'Courier', 400, 'shackleton', 400, 1)).toEqual([]);
    const covered = structuredClone(save);
    covered.stocks[0][3] = 180;
    expect(discoverRoutes(covered, 'Courier', 5000, 'shackleton', 0, 1).some((r) => r.to === 'highport')).toBe(false);
  }, 16000);
  it('keeps bounded records per ship over a long career without carrying expired trades into the rankings', () => {
    const records: TradeRecords = { since: 0, quotes: [], sales: [] };
    const markets = marketsFor(start.trade!);
    for (let shift = 0; shift <= 180; shift++) {
      const time = (shift * DAY) / 4;
      recordSale(records, time, 0, 1, 80, 100);
      recordSale(records, time, 1, 2, 300, 200);
      recordClose(records, time, markets);
    }
    expect(records.quotes).toHaveLength(121);
    expect(records.sales).toHaveLength(60);
    const save = {
      ...start.trade!,
      records,
      time: 45 * DAY,
      fleet: [start.trade!.fleet[0], { ...start.trade!.fleet[0], id: 'ship-2' }],
    };
    const result = performanceReport(save, 30);
    expect(result.days).toHaveLength(30);
    expect(result.ships.map((s) => s.index)).toEqual([1, 0]);
    expect(result.ships[1].profit).toBe(-20 * 117);
    expect(result.total.profit).toBe(80 * 117);
    expect(JSON.stringify(records).length).toBeLessThan(26000);
  });

  it('rejects duplicate or unowned sales records instead of double counting them', () => {
    const c = structuredClone(start);
    c.trade!.records!.sales = [[0, 1, 1, 1, 50, 45]];
    expect(parseCareer(c).ok).toBe(false);
    c.trade!.records!.sales = [
      [0, 0, 1, 1, 50, 45],
      [0, 0, 1, 1, 50, 45],
    ];
    expect(parseCareer(c).ok).toBe(false);
  });
});
