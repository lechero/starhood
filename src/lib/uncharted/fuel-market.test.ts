import { describe, expect, it } from 'vitest';
import { captainPays, hosePrice, moveFuel, movedAt, portTanks, priceBy, tankBy, tankEvents, tankLevel, tanksAt, USUAL } from './fuel-market';
import { newGame } from './game';
import { marketPrice, listPrice } from './goods';
import { buyFuel, fuelCost, fuelQuote } from './harbour';
import { towns } from './towns';
import { DAY, townIds, type Game } from './types';

const plain = newGame(7, 2_461_400.5);
const ours = (at: number, seed = 7): Game => ({ ...newGame(seed, 2_461_400.5), at, purse: 50_000, company: { name: 'Test', since: 200 * DAY, account: 50_000, day: Math.floor(at / DAY), lines: [], weeks: [], news: [], made: 0 } });
const days = Array.from({ length: 1_500 }, (_, i) => 200 + i);

describe('the tanks of a port', () => {
  it('leave the price on the board alone until there is a company', () => {
    for (const day of [0, 40, 300, 900]) for (const town of townIds) {
      const game = { ...plain, at: day * DAY };
      expect(fuelCost(town, 10_000, game)).toBe(fuelCost(town, 10_000));
      expect(tankLevel(game, town)).toBe(USUAL);
      expect(tankBy(game, town)).toBe(1);
    }
  });
  it('move a price by a few credits near Earth and by half far out', () => {
    for (const town of townIds) {
      const all = days.map((d) => hosePrice(town, ours(d * DAY)) / towns[town].fuelPerTonne);
      const { sway } = portTanks[town];
      expect(Math.max(...all), town).toBeLessThanOrEqual(1 + sway + 0.01);
      expect(Math.min(...all), town).toBeGreaterThanOrEqual(1 - sway - 0.01);
      expect(Math.max(...all), town).toBeGreaterThan(1 + sway * 0.35);
      // In the long run nobody pays more than before.
      expect(all.reduce((n, by) => n + by, 0) / all.length, town).toBeLessThan(1.07);
      expect(all.reduce((n, by) => n + by, 0) / all.length, town).toBeGreaterThan(0.94);
    }
    expect(portTanks.highport.sway).toBeLessThan(0.15);
    expect(portTanks.pluto.sway).toBeGreaterThanOrEqual(0.5);
  });
  it('always say why, when the price is off', () => {
    let off = 0;
    for (const town of townIds) for (const day of days) {
      const read = tanksAt(ours(day * DAY), town);
      if (Math.abs(read.off) < 3) continue;
      off++;
      expect(read.name, town + ' on day ' + day).toBeTruthy();
      expect(read.word).toBeTruthy();
    }
    expect(off).toBeGreaterThan(1_000);
  });
  it('come down when we fill up, and are full again after two months', () => {
    const game = ours(700 * DAY), before = tankLevel(game, 'pluto');
    const after = moveFuel(game, 'pluto', -60);
    expect(tankLevel(after, 'pluto')).toBeLessThan(before - 0.2);
    expect(hosePrice('pluto', after)).toBeGreaterThan(hosePrice('pluto', game));
    expect(movedAt(after, 'pluto', game.at + 30 * DAY)).toBeCloseTo(-30, 5);
    expect(Math.abs(movedAt(after, 'pluto', game.at + 61 * DAY))).toBe(0);
  });
  it('move the pod on the exchange along with the tonne at the hose', () => {
    const day = days.find((d) => tankEvents(ours(d * DAY), 'psyche-deep').some((e) => e.way === 'low') && tankBy(ours(d * DAY), 'psyche-deep') > 1.1)!;
    expect(marketPrice(ours(day * DAY), 'psyche-deep', 'propellant')!).toBeGreaterThan(listPrice('psyche-deep', 'propellant')! * 1.05);
  });
});

describe('a captain at the hose', () => {
  const dear = (town: 'triton' | 'psyche-deep') => days.map((d) => ours(d * DAY)).find((g) => hosePrice(town, g) > towns[town].fuelPerTonne * 1.1)!;
  it('pays the price of the day with a full purse, and the board with a light one', () => {
    const game = dear('triton');
    expect(captainPays(game, 'triton')).toBe(hosePrice('triton', game));
    expect(captainPays({ ...game, purse: 1_000 }, 'triton')).toBe(towns.triton.fuelPerTonne);
  });
  it('is never left at a berth by a price: what was enough for a fill is enough still', () => {
    for (const town of ['triton', 'psyche-deep'] as const) for (let purse = 100; purse < 12_000; purse += 300) {
      const game = { ...dear(town), purse }, without = { ...plain, purse };
      expect(fuelQuote(game, town, 0).kg).toBeGreaterThanOrEqual(Math.min(fuelQuote(without, town, 0).kg, fuelQuote(game, town, 0).room));
    }
  });
  it('sees on the quote what is booked', () => {
    const game = dear('psyche-deep'), q = fuelQuote(game, 'psyche-deep', 0, 9_000), paid = buyFuel(game, 'psyche-deep', q.kg);
    expect('no' in paid ? 0 : game.purse - paid.game.purse).toBe(q.cost);
  });
  it('a price goes one way with a level', () => {
    for (const town of townIds) for (let l = 0; l < 1; l += 0.05) expect(priceBy(town, l)).toBeGreaterThan(priceBy(town, l + 0.05));
  });
});
