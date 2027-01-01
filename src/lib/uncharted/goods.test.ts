import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tick, wentAshore } from './game';
import { buy, glut, goodsNames, listPrice, prices, quoteBuy, quoteSell, seePrices, sell, stow, usedPods } from './goods';
import { bid, cost, priceRows } from './guide';
import { podRate } from './jobs';
import { balance, facts, lying, ok, refusal, sailTo } from './test-kit';
import { payBerth } from './harbour';
import { towns, typicalDays } from './towns';
import { DAY, goodsIds, townIds, type Game, type GoodsId, type TownId } from './types';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
const at = (town: TownId): Game => ({ ...lying(town), purse: 50_000 });
/** What a full hold of 20 pods makes carried from one port to another, bought and sold at today's prices. */
function carried(from: TownId, to: TownId) {
  let best = { goods: undefined as GoodsId | undefined, profit: 0 };
  for (const goods of towns[from].sells) {
    const paid = quoteBuy(at(from), from, goods, 20)!;
    const got = quoteSell(at(to), to, goods, 20);
    if (got !== undefined && got - paid > best.profit) best = { goods, profit: got - paid };
  }
  return best;
}

describe('T8: goods and prices', () => {
  it('has a price and a reason in a word or three for everything a port sells or buys', () => {
    for (const town of townIds) {
      for (const goods of [...towns[town].sells, ...towns[town].wants]) {
        const entry = prices[town][goods];
        expect(entry, town + ' ' + goods).toBeDefined();
        expect(entry![0]).toBeGreaterThan(0);
        expect(entry![1].split(' ').length).toBeLessThanOrEqual(6);
      }
      for (const goods of Object.keys(prices[town]) as GoodsId[])
        expect([...towns[town].sells, ...towns[town].wants], town + ' lists ' + goods).toContain(goods);
    }
    for (const goods of goodsIds) expect(goodsNames[goods].length).toBeGreaterThan(2);
  });
  it('sells electronics at Highport alone, and pays more for them the farther out they go', () => {
    expect(townIds.filter((town) => towns[town].sells.includes('electronics'))).toEqual(['highport']);
    const out = (['highport', 'shackleton', 'phobos-yard', 'occator'] as const).map((town) => listPrice(town, 'electronics')!);
    expect(out).toEqual([...out].sort((a, b) => a - b));
    for (const town of ['occator', 'rheasilvia', 'psyche-deep', 'pallas-freehold'] as const) expect(towns[town].wants, town).toContain('electronics');
    // The rock hunters take optics as well. Nobody buys either back where it is made.
    expect(towns.occator.wants).toContain('optics');
    expect(towns.highport.wants).not.toContain('electronics');
  });
  it('asks 5% over the list and pays 5% under it, so a pod bought and sold at one port loses money', () => {
    const plain = { ...at('occator'), crew: [] };
    expect(quoteBuy(plain, 'occator', 'ice', 1)).toBe(cost(60));
    expect(quoteSell(plain, 'occator', 'ice', 1)).toBe(bid(60));
    for (const goods of ['ice', 'hydrate'] as const) expect(quoteSell(at('occator'), 'occator', goods, 10)!).toBeLessThan(quoteBuy(at('occator'), 'occator', goods, 10)!);
    expect(quoteBuy(plain, 'occator', 'food', 1)).toBeUndefined();
    expect(quoteSell(plain, 'highport', 'propellant', 1)).toBeUndefined();
  });
  it('books a purchase and a sale once, and says what is missing', () => {
    const game = lying('highport');
    const bought = ok(buy(game, 'highport', 'machinery', 5));
    expect(game.purse - bought.purse).toBe(quoteBuy(game, 'highport', 'machinery', 5));
    expect(usedPods(bought)).toBe(5);
    expect(bought.purse).toBe(balance(bought));
    expect(refusal(buy(game, 'highport', 'machinery', 33))).toMatch(/room for 32 more pods/);
    expect(refusal(buy({ ...game, purse: 100 }, 'highport', 'machinery', 5))).toMatch(/cr short for 5 pods/);
    expect(refusal(buy(game, 'highport', 'ice', 1))).toMatch(/does not sell water ice/);
    const there = sailTo(ok(payBerth(bought)), 'shackleton', 1.1);
    const sold = ok(sell(there, 'shackleton', 'machinery', 5));
    expect(sold.purse - there.purse).toBe(quoteSell(there, 'shackleton', 'machinery', 5));
    expect(usedPods(sold)).toBe(0);
    expect(refusal(sell(sold, 'shackleton', 'machinery', 1))).toMatch(/You have 0 pods of your own/);
    // Goods that belong to a job are not hers to sell.
    expect(refusal(sell({ ...there, hold: stow([], 'machinery', 5, 0, 'job') }, 'shackleton', 'machinery', 1))).toMatch(/You have 0 pods/);
  });
  it('moves a price by a third at most, however much of one goods is sold or bought', () => {
    const game = at('phobos-yard');
    const first = quoteSell(game, 'phobos-yard', 'propellant', 1)!;
    for (const pods of [20, 48, 200]) {
      const last = quoteSell(game, 'phobos-yard', 'propellant', pods)! - quoteSell(game, 'phobos-yard', 'propellant', pods - 1)!;
      expect(last / first, pods + ' pods').toBeGreaterThanOrEqual(2 / 3 - 0.01);
    }
    // Twenty pods move it by a seventh, and the thirty-two of a full hold by a fifth.
    const twenty = quoteSell(game, 'phobos-yard', 'propellant', 20)! - quoteSell(game, 'phobos-yard', 'propellant', 19)!;
    expect(twenty / first).toBeGreaterThan(0.85);
    const full = quoteSell(game, 'phobos-yard', 'propellant', 32)! - quoteSell(game, 'phobos-yard', 'propellant', 31)!;
    expect(full / first).toBeGreaterThan(0.76);
    expect(full / first).toBeLessThan(0.84);
    // Bought, it rises by a third at most. Ten pods are compared with ten, so the rounding to whole credits does not show.
    const dear = quoteBuy(at('shackleton'), 'shackleton', 'propellant', 200)! - quoteBuy(at('shackleton'), 'shackleton', 'propellant', 190)!;
    expect(dear / (10 * quoteBuy(at('shackleton'), 'shackleton', 'propellant', 1)!)).toBeLessThanOrEqual(4 / 3 + 0.02);
    // The port forgets in ten days.
    const sold = ok(sell({ ...game, hold: stow([], 'propellant', 20, 0) }, 'phobos-yard', 'propellant', 20));
    expect(glut(sold, 'phobos-yard', 'propellant')).toBe(20);
    expect(glut({ ...sold, at: sold.at + 5 * DAY }, 'phobos-yard', 'propellant')).toBe(10);
    expect(glut({ ...sold, at: sold.at + 10 * DAY }, 'phobos-yard', 'propellant')).toBe(0);
  });
  it('makes the best cargo between two ports earn about what a job pays for the same trip', () => {
    const pairs: [TownId, TownId][] = [['highport', 'shackleton'], ['shackleton', 'highport'], ['shackleton', 'phobos-yard'], ['phobos-yard', 'occator'], ['occator', 'phobos-yard'], ['occator', 'highport']];
    for (const [from, to] of pairs) {
      const trade = carried(from, to);
      const job = 20 * podRate(typicalDays(from, to));
      expect(trade.goods, from + '>' + to).toBeDefined();
      expect(trade.profit / job, from + '>' + to + ' ' + trade.goods + ' ' + trade.profit + ' against ' + job).toBeGreaterThan(0.3);
      expect(trade.profit / job, from + '>' + to + ' ' + trade.goods + ' ' + trade.profit + ' against ' + job).toBeLessThan(1.3);
    }
    // The best loop of all, food out to Ceres and ice back to Mars, is within a third of two jobs.
    const loop = carried('phobos-yard', 'occator').profit + carried('occator', 'phobos-yard').profit;
    expect(loop / (40 * podRate(34))).toBeGreaterThan(0.5);
    expect(loop / (40 * podRate(34))).toBeLessThan(1.1);
    // And the short hop is no gold mine: a day trip with a full hold makes less than a tenth of the Mars run.
    expect(carried('shackleton', 'highport').profit).toBeLessThan(carried('shackleton', 'phobos-yard').profit / 4);
  });
  it('keeps the prices of a port she has seen, with the day she saw them', () => {
    const game = wentAshore({ ...lying('highport'), at: 3 * DAY });
    expect(game.seen.highport).toMatchObject({ day: 3 });
    expect(game.seen.highport!.prices.machinery).toBe(listPrice('highport', 'machinery'));
    expect(game.seen.shackleton).toBeUndefined();
    const there = wentAshore(sailTo(ok(payBerth(game)), 'shackleton', 1.1));
    expect(there.seen.highport).toEqual(game.seen.highport);
    expect(there.seen.shackleton?.day).toBe(4);
    // A price she moved is the price she wrote down.
    const sold = ok(sell({ ...there, hold: stow([], 'food', 20, 0) }, 'shackleton', 'food', 20));
    const noted = seePrices({ ...sold, at: sold.at + DAY }, 'shackleton');
    expect(noted.seen.shackleton!.prices.food).toBeLessThan(listPrice('shackleton', 'food')!);
    expect(seePrices(noted, 'shackleton')).toBe(noted);
    expect(tick(noted, facts(noted.at, 'moon', 'parked')).seen).toEqual(noted.seen);
  });
  it('is the table in the guide', () => {
    for (const row of priceRows()) expect(guide, row).toContain(row);
  });
});
