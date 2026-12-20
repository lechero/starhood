import { beforeAll, describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { sampleCourse } from '../flight/navigation';
import { createMarkets, shortage } from '../economy/traffic';
import { newCareer, parseCareer, resumeCareer, type Career } from './career';
import { LivingMarket } from './market';
import { PORT_IDS } from './ports';
import {
  expectedStock,
  loadTonnes,
  marketsFor,
  maximum,
  portId,
  tankKg,
  terminalIndex,
  totalPrice,
  type TradeOrder,
} from './trading';

const now = Date.UTC(2026, 11, 19, 12);
let opening: Career;
function roundTrip(c: Career) {
  const copy = parseCareer(JSON.parse(JSON.stringify(c)));
  if (!copy.ok) throw Error(copy.error);
  return copy.career;
}
function buy(m: LivingMarket, tonnes: number): TradeOrder {
  return {
    kind: 'buy',
    port: 'shackleton',
    good: 'Propellant',
    tonnes,
    total: totalPrice(m.markets[1][0], 'buy', tonnes),
  };
}

beforeAll(() => {
  const legacy = newCareer(now, 'trader');
  expect(legacy.trade).toBeUndefined();
  legacy.ships[0].fuelKg = 20000;
  opening = roundTrip(new LivingMarket(roundTrip(legacy)).advance(0).career);
}, 15000);

describe('the persistent Sol market', () => {
  it('adopts an existing courier and binds every port to the exchange', () => {
    for (const id of PORT_IDS) expect(portId(terminalIndex(id))).toBe(id);
    expect(opening.credits).toBe(5000);
    expect(opening.ships[0].fuelKg).toBe(tankKg);
    expect(opening.trade!.routes.length).toBeGreaterThan(0);
    expect(opening.trade!.stocks.length).toBe(PORT_IDS.length);
    expect(JSON.stringify(opening).length).toBeLessThan(60000);
  });

  it('makes a real player purchase take the last surplus out of the NPC auction', () => {
    const c = structuredClone(opening);
    const save = c.trade!;
    save.retry = [];
    save.routes = [];
    save.docks = [];
    save.stocks = createMarkets().map((m) => m.map((b) => b.target));
    save.stocks[1][0] += 5;
    save.stocks[0][3] -= 30;
    const m = new LivingMarket(roundTrip(c));
    expect(m.bestOffer()).toMatchObject({ from: 1, to: 0, tonnes: 5 });
    const sale = buy(m, 5);
    const r = m.advance(0, sale);
    expect(r.career.credits).toBe(5000 - sale.total);
    expect(m.bestOffer()).toBeUndefined();
    const back = new LivingMarket(roundTrip(r.career));
    expect(back.bestOffer()).toBeUndefined();
    expect(back.markets).toEqual(m.markets);
    expect(back.advance(0, sale).career.credits).toBe(r.career.credits);
  });

  it('restarts a dry lunar refinery only after a crew actually delivers its water', () => {
    const c = structuredClone(opening);
    c.ships[0].dockedAt = 'highport';
    // Isolate this delivery from the opening auction, whose winner and
    // arrival time depend on the lunar launch window.
    c.trade!.routes = [];
    c.trade!.auction = 2 * DAY;
    c.trade!.stocks[0][1] = 104; // Four tonnes of water above Highport's target.
    c.trade!.stocks[1][1] = 0;
    c.trade!.stocks[1][0] = 80;
    const m = new LivingMarket(roundTrip(c));
    const r = m.advance(0, {
      kind: 'assign',
      shipId: 'ship-1',
      schedule: {
        stops: [
          { port: 'highport', load: 'Water' },
          { port: 'shackleton', load: 'empty' },
        ],
        limit: 4,
        drive: 1,
        reserve: 0,
      },
    });
    const save = r.career.trade!;
    const arrival = save.fleet[0].trip!.arrival;
    const nextShift = ((Math.floor(arrival / (DAY / 4)) + 1) * DAY) / 4;
    const [fuel, water] = m.markets[1];
    const forecast = expectedStock(save, 'shackleton', fuel, nextShift);
    m.advance(arrival - 1);
    expect(water.stock).toBe(0);
    expect(fuel.stock).toBe(80);
    m.advance(arrival);
    expect(water.stock).toBe(4);
    m.advance(nextShift);
    expect(water.stock).toBe(2.5);
    expect(fuel.stock).toBe(81.5);
    expect(forecast).toBe(fuel.stock);
  }, 15000);

  it('projects a stopped line through the same shifts as the exchange', () => {
    const m = new LivingMarket(roundTrip(opening));
    const moon = m.markets[1];
    moon[0].stock = 140;
    moon[1].stock = 1;
    const save = m.advance(0).career.trade!;
    const quote = expectedStock(save, 'shackleton', moon[0], DAY / 4);
    m.advance(DAY / 4);
    expect(quote).toBe(moon[0].stock);
    expect(quote).toBe(140);
    expect(moon[1].stock).toBe(1);
  });

  it('discounts an expected sale when another vessel reaches that buyer first', () => {
    const save = structuredClone(opening.trade!);
    const route = save.routes[0];
    const bin = marketsFor(save)[terminalIndex(route.plan.to)].find((b) => b.good === route.good)!;
    bin.stock = 0;
    const quote = (t: number) => totalPrice({ ...bin, stock: expectedStock(save, route.plan.to, bin, t) }, 'sell', 4);
    expect(quote(route.plan.arrival)).toBeLessThan(quote(route.plan.arrival - 1));
  });

  it('rejects forged prices, remote trades, oversize holds, fractional orders and unaffordable purchases', () => {
    const m = new LivingMarket(opening);
    for (const change of [
      { total: 0 },
      { port: 'highport' as const },
      { tonnes: 1.5 },
      { tonnes: 0 },
      { tonnes: 9 },
      { kind: 'sell' as const },
    ]) {
      const r = m.advance(0, { ...buy(m, 1), ...change });
      expect(r.career.credits).toBe(opening.credits);
      expect(r.career.trade!.fleet[0].cargo).toEqual([]);
      expect(r.career.trade!.stocks).toEqual(opening.trade!.stocks);
    }
    const poor = new LivingMarket({ ...opening, credits: 10 });
    expect(poor.advance(0, buy(poor, 1)).career.credits).toBe(10);
    const order = buy(m, 4);
    m.advance(0, order);
    const r = m.advance(0, order);
    expect(loadTonnes(r.career.trade!.fleet[0].cargo)).toBe(4);
    expect(maximum(m.markets[1][0], 'buy', r.career.trade!.fleet[0].cargo, r.career.credits)).toBe(4);
    const refund = m.advance(0, { ...order, kind: 'sell' });
    expect(refund.career.credits).toBe(opening.credits);
    expect(refund.career.trade!.stocks).toEqual(opening.trade!.stocks);
  });

  it('resumes player and NPC burns, docks while away, and settles at the live spot price exactly once', () => {
    const m = new LivingMarket(opening);
    const purchase = buy(m, 7);
    m.advance(0, purchase);
    const flight = m.advance(1000, { kind: 'fly', from: 'shackleton', to: 'highport', longCoast: false, drive: 1 });
    const ship = flight.changes.at(-1)!;
    expect(ship.course?.mass?.cargoKg).toBe(7000);
    expect(flight.career.ships[0].dockedAt).toBeNull();
    const mid = (ship.course!.cutoff + ship.course!.brake) / 2;
    const halfway = m.advance(mid, buy(m, 1));
    expect(halfway.career.credits).toBe(opening.credits - purchase.total);
    expect(halfway.career.ships[0].fuelKg).toBeLessThan(tankKg);
    const restored = new LivingMarket(roundTrip(halfway.career));
    const replay = restored.advance(mid);
    expect(sampleCourse(replay.changes.at(-1)!.course!, mid)).toEqual(sampleCourse(ship.course!, mid));
    for (const npc of m.ships.filter((s) => s.course)) {
      expect(sampleCourse(restored.ships[npc.id - 1].course!, mid)).toEqual(sampleCourse(npc.course!, mid));
    }
    const away = resumeCareer(roundTrip(halfway.career), now + 2 * DAY * 1000);
    const world = new LivingMarket(away.career);
    const time = (away.career.clock.jd - opening.trade!.epoch) * DAY;
    const arrived = world.advance(time);
    expect(arrived.career.ships[0]).toMatchObject({ dockedAt: 'highport', fuelKg: tankKg });
    expect(arrived.career.trade!.fleet[0].trip).toBeNull();
    expect(arrived.career.trade!.fleet[0].cargo[0].tonnes).toBe(7);
    const bin = world.markets[0][3],
      before = shortage(bin);
    const sale: TradeOrder = {
      kind: 'sell',
      port: 'highport',
      tonnes: 7,
      good: 'Propellant',
      total: totalPrice(bin, 'sell', 7),
    };
    const sold = world.advance(time, sale);
    expect(sold.career.credits).toBe(5000 - purchase.total + sale.total);
    expect(shortage(bin)).toBe(Math.max(0, before - 7));
    expect(sold.career.trade!.fleet[0].cargo).toEqual([]);
    const again = new LivingMarket(roundTrip(sold.career));
    expect(again.advance(time, sale).career.credits).toBe(sold.career.credits);
    expect(marketsFor(sold.career.trade!)).toEqual(world.markets);
    expect(again.markets).toEqual(world.markets);
    expect(again.advance(time + DAY).career.trade).toEqual(world.advance(time + DAY).career.trade);
  }, 20000);

  it('rejects inconsistent saves before the browser or account uses them', () => {
    const bad = (change: Partial<NonNullable<Career['trade']>>) =>
      parseCareer({ ...opening, trade: { ...opening.trade, ...change } }).ok;
    expect(bad({ fleet: [{ ...opening.trade!.fleet[0], cargo: [{ good: 'Water', tonnes: 9, cost: 10 }] }] })).toBe(
      false,
    );
    expect(bad({ production: 0 })).toBe(false);
    expect(bad({ stocks: [] })).toBe(false);
    expect(bad({ routes: [opening.trade!.routes[0], opening.trade!.routes[0]] })).toBe(false);
    expect(bad({ fleet: [{ ...opening.trade!.fleet[0], trip: opening.trade!.routes[0].plan }] })).toBe(false);
    expect(
      bad({
        docks: [
          [1, 'highport', 0],
          [1, 'shackleton', 0],
        ],
      }),
    ).toBe(false);
  });
});
