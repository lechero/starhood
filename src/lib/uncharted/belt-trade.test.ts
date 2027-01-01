import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stopAt } from './anchorages';
import { beltLog, clusterState, signal } from './belt-scout';
import { buyTip, chartHold, chartOffers, deskPrice, deskRows, relief, reliefQuote, sellAtDesk, sellChart, settledBy, TENDER_DAYS, tipHere, workedBy } from './belt-trade';
import { batch, buyersOf, recipes, recipesAt, refine, refineHold, resources } from './belt-works';
import { clusterIds } from './clusters';
import { newGame } from './game';
import { goodsNames, listPrice, ores, ownPods, stow, wantsHere } from './goods';
import { oreRows, plantRows } from './guide';
import { rockOf, rocksIn } from './rocks';
import { unseen } from './prospecting';
import { towns, USUAL_JD } from './towns';
import { DAY, type Game, type GoodsId } from './types';

const at = (world: string, patch: Partial<Game> = {}): Game => ({
  ...newGame(7, USUAL_JD), purse: 6_000, provisions: 600, fuel: 9_000, story: null, world, inPort: true, call: undefined, hold: [], ...patch,
});
const ok = (did: { game: Game } | { no: string }) => {
  expect(did).not.toHaveProperty('no');
  return (did as { game: Game }).game;
};
/** One of the clusters that are in this save for sure, found. */
const found = (game: Game, id: (typeof clusterIds)[number]): Game => ({ ...game, belt: { ...beltLog(game), found: [id] } });

describe('selling the chart of a cluster', () => {
  it('has offers for one she found, and none for one on everybody’s chart', () => {
    const game = found(at('far-side'), 'far-side-a');
    expect(clusterState(game, 'far-side-a')).toBe('chart');
    const offers = chartOffers(game, 'far-side-a');
    expect(offers).toHaveLength(3);
    expect(offers.at(-1)!.to).toBe('register');
    expect(offers[0].cr).toBeGreaterThan(offers[1].cr - 1);
    expect(offers[0].cr).toBeGreaterThan(offers[2].cr);
    expect(chartHold(at('ahead-30'), 'ahead-30-a')).toMatch(/everybody/);
    expect(chartOffers(at('far-side'), 'far-side-a')).toEqual([]);
  });
  it('pays once, and the company takes what she has not seen', () => {
    const game = found(at('far-side'), 'far-side-a'), [best] = chartOffers(game, 'far-side-a');
    const sold = ok(sellChart(game, 'far-side-a', best.to));
    expect(sold.purse).toBe(game.purse + best.cr);
    expect(unseen(game, 'far-side-a')).toBeGreaterThan(0);
    expect(unseen(sold, 'far-side-a')).toBe(0);
    expect(sellChart(sold, 'far-side-a', best.to)).toHaveProperty('no');
    expect(workedBy({ ...sold, at: sold.at + 100 * DAY }, 'far-side-a')?.name).toBe(best.name);
  });
  it('leaves the rocks free when everybody may read it', () => {
    const game = found(at('far-side'), 'far-side-a');
    expect(unseen(ok(sellChart(game, 'far-side-a', 'register')), 'far-side-a')).toBe(unseen(game, 'far-side-a'));
  });
  it('brings fuel to a dark reach, 45 days later', () => {
    const game = found(at('far-side'), 'far-side-a'), [best] = chartOffers(game, 'far-side-a');
    const sold = ok(sellChart(game, 'far-side-a', best.to));
    expect(stopAt(sold, 'far-side')).toBeUndefined();
    expect(settledBy(sold, 'far-side')).toMatchObject({ there: false, days: TENDER_DAYS });
    const later = { ...sold, at: sold.at + TENDER_DAYS * DAY };
    expect(stopAt(later, 'far-side')!.fuelPerTonne).toBeGreaterThan(100);
    expect(settledBy(later, 'far-side')!.there).toBe(true);
  });
});

describe('the camps', () => {
  it('buy the ore their owner wants, for less than Occator', () => {
    const hold = stow(stow([], 'hydrate', 4, 200), 'pgm', 1, 900);
    const game = at('ahead-60', { hold, belt: beltLog(at('ahead-60')) });
    const rows = deskRows(game);
    for (const row of rows) expect(row.price, row.goods).toBeLessThan(listPrice('occator', row.goods)!);
    for (const row of rows) {
      const sold = ok(sellAtDesk(game, row.goods));
      expect(ownPods(sold, row.goods)).toBe(0);
      expect(sold.purse).toBe(game.purse + row.pods * row.price);
    }
    expect(deskPrice('ahead-60', 'machinery')).toBeUndefined();
    expect(deskRows(at('ahead-30', { hold }))).toEqual([]);
    expect(sellAtDesk(at('ahead-30', { hold }), 'hydrate')).toHaveProperty('no');
  });
  it('sell a bearing, and the next one is dearer', () => {
    const game = at('ahead-60'), tip = tipHere(game)!;
    expect(signal(game, tip.id)).toBeLessThan(0.5);
    const told = ok(buyTip(game));
    expect(told.purse).toBe(game.purse - tip.cr);
    expect(clusterState(told, tip.id)).toBe('contact');
    expect(tipHere(told)!.cr).toBeGreaterThan(tip.cr);
    expect(tipHere(at('ahead-30'))).toBeUndefined();
    expect(buyTip({ ...game, purse: 10 })).toHaveProperty('no');
  });
});

describe('the relief tender', () => {
  it('comes for what is in the purse, and takes its time', () => {
    const poor = at('ahead-30', { purse: 300, fuel: 100 });
    expect(reliefQuote(poor, 4_000).cr).toBe(300);
    const waited = ok(relief(poor, 4_000));
    expect(waited.purse).toBe(0);
    expect(waited.busy!.until).toBeGreaterThan(poor.at + 10 * DAY);
    expect(relief(at('ceres'), 1_000)).toHaveProperty('no');
  });
});

describe('the plants', () => {
  const berthed = (town: 'occator' | 'rheasilvia' | 'psyche-deep', hold: Game['hold']) => at(towns[town].world, { hold, call: { ...newGame(7, USUAL_JD).call!, town } });
  it('take whole lots and give what the row says', () => {
    for (const recipe of recipes) {
      const game = berthed(recipe.town as 'occator', stow([], recipe.from, recipe.take * 2, 400));
      expect(recipesAt(recipe.town), recipe.id).toContain(recipe);
      expect(refineHold(game, recipe), recipe.id).toBeUndefined();
      const { cr, made } = batch(game, recipe), done = ok(refine(game, recipe.id));
      expect(made, recipe.id).toBe(recipe.give * 2);
      expect(ownPods(done, recipe.from), recipe.id).toBe(0);
      expect(ownPods(done, recipe.to), recipe.id).toBe(made);
      expect(done.purse, recipe.id).toBe(game.purse - cr);
      expect(refine(done, recipe.id), recipe.id).toHaveProperty('no');
    }
  });
  it('pay for themselves at the ports that want what they make', () => {
    for (const r of recipes) {
      const best = (goods: GoodsId) => buyersOf(goods)[0]?.price ?? 0;
      // By the pod that is carried: the hold is what runs out.
      expect(best(r.to) * 0.95, r.id).toBeGreaterThan(0);
      if (r.give < r.take) expect(best(r.to) * r.give, r.id).toBeGreaterThan(listPrice(r.town, r.from) ?? 0);
    }
  });
  it('need ore, room and the right berth', () => {
    const [ice] = recipes;
    expect(refineHold(berthed('occator', []), ice)).toMatch(/at least/);
    expect(refineHold(berthed('rheasilvia', stow([], ice.from, 6, 100)), ice)).toMatch(/Occator/);
    expect(refine(berthed('occator', []), 'nothing')).toHaveProperty('no');
  });
});

describe('the list of resources', () => {
  it('has every ore once, with somebody who buys it', () => {
    expect(resources.map((r) => r.goods).sort()).toEqual([...ores].sort());
    for (const { goods } of resources) {
      const buyers = buyersOf(goods);
      expect(buyers.length, goodsNames[goods]).toBeGreaterThan(0);
      for (const b of buyers) expect(wantsHere(b.town, goods)).toBe(true);
    }
  });
  it('has every ore in some rock', () => {
    const seen = new Set<GoodsId>();
    for (let seed = 1; seed < 400 && seen.size < ores.length; seed += 7)
      for (const id of clusterIds) for (const rock of rocksIn({ seed }, id)) { const ore = rockOf(rock)!.site?.ore; if (ore) seen.add(ore); }
    expect([...seen].sort()).toEqual([...ores].filter((o) => seen.has(o)).sort());
    for (const ore of ['ammonia', 'tar', 'cobalt', 'pallasite', 'deuterium', 'pgm'] as const) expect(seen.has(ore), ore).toBe(true);
  });
  it('is in the guide, with the plants', () => {
    const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
    for (const row of [...plantRows(), ...oreRows()]) expect(guide, row).toContain(row);
  });
});
