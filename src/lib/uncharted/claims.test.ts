import { magpie } from './ship';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ASSAY_HOURS, ASSAY_SHARE, LISTING_DAYS, MAX_DEEDS, assay, assayed, assayFee, buyClaim, claimBudget, dig, digHold, knownRange, leftIn, listing, look, priceOf, recall,
  sellBack, sellBackValue, settleDigs, siteOf, sites, trip, trueReserve, type Site,
} from './claims';
import { castOffHold, tick } from './game';
import { listPrice, sell, stow, usedPods } from './goods';
import { siteRows } from './guide';
import { payBerth } from './harbour';
import { readGame } from './save';
import { workClaims } from './sim';
import { DEC_2026, facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, goodsIds, type Game, type Mate } from './types';
import { fitDrill } from './yard';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
const rich = (seed = 7): Game => ({ ...lying('occator', seed), purse: 200_000 });
/** A game where this site is on the list today. */
function listed(id: string, seed = 7): Game {
  for (let window = 0; window < 60; window++) {
    const game = { ...rich(seed), at: window * LISTING_DAYS * DAY };
    if (listing(game).some((s) => s.id === id)) return game;
  }
  throw new Error(id + ' never listed for seed ' + seed);
}
const drilled = (game: Game) => ok(fitDrill(game, 'occator', 0));
const later = (game: Game, seconds: number) => tick(game, facts(game.at + seconds, 'ceres', 'parked', 2.77));

describe('B1: sixteen sites', () => {
  it('has every field, three rings, and ores the exchanges know', () => {
    expect(sites).toHaveLength(16);
    expect(new Set(sites.map((s) => s.id)).size).toBe(16);
    for (const s of sites) {
      expect(['ground', 'drift', 'deep']).toContain(s.ring);
      expect(['ceres', 'vesta', 'pallas', 'psyche']).toContain(s.near);
      expect(goodsIds).toContain(s.ore);
      expect(['A', 'B', 'C', 'D']).toContain(s.grade);
      expect(s.reserve[0]).toBeLessThan(s.reserve[1]);
      expect(s.price).toBeGreaterThan(0);
      expect(['quiet', 'watched', 'raided']).toContain(s.risk);
      expect(s.paper.length).toBeGreaterThan(20);
      expect(s.ring === 'deep').toBe(s.near !== 'ceres');
      expect(listPrice('occator', s.ore), s.id + ' ore sells at Occator').toBeDefined();
    }
    expect(sites.filter((s) => s.ring === 'ground')).toHaveLength(6);
    expect(sites.filter((s) => s.ring === 'drift')).toHaveLength(5);
    expect(sites.filter((s) => s.ring === 'deep')).toHaveLength(5);
  });
  it('draws the true reserve once from the save, inside the paper, except at two sites that are better', () => {
    expect(sites.filter((s) => s.better).map((s) => s.id)).toEqual(['kerwan-shelf', 'lantern-rock']);
    for (let seed = 1; seed <= 50; seed++)
      for (const s of sites) {
        const real = trueReserve({ seed }, s);
        expect(trueReserve({ seed }, s)).toBe(real);
        if (s.better) expect(real, s.id).toBeGreaterThan(s.reserve[1]);
        else {
          expect(real, s.id).toBeGreaterThanOrEqual(s.reserve[0]);
          expect(real, s.id).toBeLessThanOrEqual(s.reserve[1]);
        }
      }
    expect(new Set(Array.from({ length: 20 }, (_, seed) => trueReserve({ seed }, sites[2]))).size).toBeGreaterThan(5);
  });
  it('is the table in the guide', () => {
    for (const row of siteRows()) expect(guide, row).toContain(row);
  });
});

describe('B2: the claims office', () => {
  it('lists three or four sites, one always small enough to start with, and turns the list every six days', () => {
    expect(LISTING_DAYS).toBe(6);
    for (let seed = 1; seed <= 20; seed++) {
      const game = rich(seed);
      const now = listing(game);
      expect(now.length).toBeGreaterThanOrEqual(3);
      expect(now.length).toBeLessThanOrEqual(4);
      expect(now.some((s) => s.grade === 'D')).toBe(true);
      expect(listing({ ...game, at: 5.9 * DAY })).toEqual(now);
      expect(listing(readGame(JSON.parse(JSON.stringify(game)))!)).toEqual(now);
      expect(listing({ ...game, at: 6 * DAY }).map((s) => s.id)).not.toEqual(now.map((s) => s.id));
    }
  });
  it('assays for 5% and six hours, narrows to a tenth either side, and never moves what is in the ground', () => {
    expect(ASSAY_SHARE).toBe(0.05);
    expect(ASSAY_HOURS).toBe(6);
    const game = ok(payBerth(listed('dantu-flats')));
    const site = siteOf('dantu-flats')!;
    const real = trueReserve(game, site);
    expect(knownRange(game, site)).toEqual([100, 180]);
    const done = ok(assay(game, site.id));
    expect(game.purse - done.purse).toBe(assayFee(site));
    expect(assayFee(site)).toBe(230);
    expect(knownRange(done, site)).toEqual([Math.round(real * 0.9), Math.round(real * 1.1)]);
    expect(trueReserve(done, site)).toBe(real);
    expect(castOffHold(done)).toMatch(/Waiting for the assay of Dantu Flats: 6 hours more/);
    expect(refusal(assay(done, site.id))).toMatch(/It has been assayed/);
    expect(refusal(assay({ ...game, purse: 10 }, site.id))).toMatch(/220 cr short/);
    // An ordinary result does not move the price.
    expect(priceOf({ ...done, at: done.at + 5 * DAY }, site)).toBe(site.price);
  });
  it('still offers a paid assay after a prospector reads the paper, but not after the paid reading', () => {
    const game = listed('dantu-flats');
    const site = siteOf('dantu-flats')!;
    const prospector: Mate = { id: 'p', name: 'P', station: 'prospector', skill: 2, wage: 9, work: 0 };
    const read = ok(look({ ...game, crew: [...game.crew, prospector] }, site.id));
    expect(knownRange(read, site)).not.toEqual(knownRange(game, site));
    expect(assayed(read, site)).toBe(false);
    const paid = ok(assay(read, site.id));
    expect(assayed(paid, site)).toBe(true);
    expect(refusal(assay(paid, site.id))).toMatch(/already|has been assayed/);
  });
  it('raises the price by a third after a good assay, unless the deed is bought within the day', () => {
    const game = listed('kerwan-shelf');
    const site = siteOf('kerwan-shelf')!;
    const done = ok(assay(game, site.id));
    expect(done.assays[site.id].low).toBeGreaterThan(site.reserve[1] * 0.9);
    expect(priceOf(done, site)).toBe(2_200);
    expect(priceOf({ ...done, at: done.at + DAY }, site)).toBe(2_200);
    expect(priceOf({ ...done, at: done.at + 2 * DAY }, site)).toBe(2_950);
    const quick = ok(buyClaim(later(done, 7 * HOUR), site.id));
    expect(quick.deeds[0].price).toBe(2_200);
  });
  it('sells a deed that is on the list, once, and eight at most', () => {
    const game = listed('haulani-rim');
    const bought = ok(buyClaim(game, 'haulani-rim'));
    expect(game.purse - bought.purse).toBe(1_800);
    expect(bought.ledger[0]).toMatchObject({ kind: 'Claim', amount: -1_800 });
    expect(refusal(buyClaim(bought, 'haulani-rim'))).toMatch(/deed is yours already/);
    expect(listing(bought).some((s) => s.id === 'haulani-rim')).toBe(false);
    const off = sites.find((s) => !listing(game).some((x) => x.id === s.id))!;
    expect(refusal(buyClaim(game, off.id))).toMatch(/not on offer today/);
    expect(refusal(buyClaim({ ...game, purse: 100 }, 'haulani-rim'))).toMatch(/1,700 cr short/);
    expect(MAX_DEEDS).toBe(8);
    const eight = { ...game, deeds: sites.filter((s) => s.id !== 'haulani-rim').slice(0, 8).map((s) => ({ site: s.id, day: 0, price: s.price, taken: 0, state: 'held' as const })) };
    const ninth = listing(eight)[0];
    expect(refusal(buyClaim(eight, ninth.id))).toMatch(/Eight deeds is the limit/);
  });
  it('takes a deed back for 60% of a fair price for what is left, and an empty one for nothing', () => {
    const game = ok(buyClaim(listed('haulani-rim'), 'haulani-rim'));
    const deed = game.deeds[0];
    const left = leftIn(game, deed);
    expect(sellBackValue(game, deed)).toBe(Math.round((left * listPrice('occator', 'ice')! * 0.45 * 0.6) / 50) * 50);
    const back = ok(sellBack(game, 'haulani-rim'));
    expect(back.purse - game.purse).toBe(sellBackValue(game, deed));
    expect(back.deeds).toHaveLength(0);
    expect(refusal(sellBack(back, 'haulani-rim'))).toMatch(/You hold no deed/);
    const empty = { ...game, deeds: [{ ...deed, taken: trueReserve(game, siteOf('haulani-rim')!), state: 'empty' as const }] };
    const done = sellBack(empty, 'haulani-rim');
    expect(ok(done).purse).toBe(empty.purse);
    expect('say' in done && done.say).toMatch(/Haulani Rim is empty. Handing the deed back is free/);
  });
});

describe('B5: digging', () => {
  const held = (id = 'haulani-rim') => drilled(ok(payBerth(ok(buyClaim(listed(id), id)))));
  const site = (id: string): Site => siteOf(id)!;
  it('gives the yield and the hours as numbers', () => {
    const game = held();
    const wren = game.craft[0];
    expect(trip(game, wren, site('haulani-rim'))).toEqual({ hours: 3, pods: 2, aDay: 16 });
    expect(trip(game, wren, site('the-sisters'))).toEqual({ hours: 4.5, pods: 2, aDay: 11 });
    const harvester = { kind: 'harvester' as const, name: 'Harvester One' };
    expect(trip(game, harvester, site('haulani-rim'))).toEqual({ hours: 3.2, pods: 4, aDay: 30 });
    const prospector: Mate = { id: 'p', name: 'P', station: 'prospector', skill: 2, wage: 9, work: 0 };
    expect(trip({ ...game, crew: [...game.crew, prospector] }, wren, site('haulani-rim')).pods).toBe(2.5);
    expect(trip({ ...game, crew: [...game.crew, prospector] }, wren, site('haulani-rim')).aDay).toBe(20);
  });
  it('says why a craft cannot be sent', () => {
    const game = held();
    expect(digHold(game, 0, 'dantu-flats')).toBe('You hold no deed of Dantu Flats.');
    expect(digHold({ ...game, craft: [{ kind: 'wren', name: 'Wren One' }] }, 0, 'haulani-rim')).toMatch(/needs a drill pack/);
    expect(digHold({ ...game, world: 'mars' }, 0, 'haulani-rim')).toBe('She must lie at Ceres to work it.');
    expect(digHold({ ...game, hold: stow([], 'food', magpie.pods, 0) }, 0, 'haulani-rim')).toBe('The hold is full.');
    expect(digHold({ ...game, craft: [{ kind: 'fighter', name: 'Fighter One' }] }, 0, 'haulani-rim')).toBe('A fighter does not dig.');
    const deep = { ...game, deeds: [{ site: 'vestalia-ledge', day: 0, price: 12_000, taken: 0, state: 'held' as const }] };
    expect(digHold(deep, 0, 'vestalia-ledge')).toBe('She must lie at Vesta to work it.');
  });
  it('brings two pods every three hours, and is counted once however often it is settled', () => {
    const away = ok(dig(held(), 0, 'haulani-rim'));
    expect(castOffHold(away)).toMatch(/Wren One is out at a claim. Recall it first/);
    const day = later(away, DAY);
    expect(usedPods(day)).toBe(16);
    expect(day.deeds[0].taken).toBe(16);
    expect(day.tally.dug).toBe(16);
    expect(settleDigs(day)).toEqual(day);
    expect(settleDigs(readGame(JSON.parse(JSON.stringify(day)))!)).toEqual(readGame(JSON.parse(JSON.stringify(day))));
    expect(day.hold.find((l) => l.goods === 'ice')).toMatchObject({ pods: 16, cost: 0 });
  });
  it('stops when the hold is full, and says so', () => {
    const full = later(ok(dig(held(), 0, 'haulani-rim')), 3 * DAY);
    expect(usedPods(full)).toBe(magpie.pods);
    expect(full.craft[0].away).toBeUndefined();
    expect(full.log.some((n) => /hold is full/.test(n.text))).toBe(true);
    expect(refusal(dig(full, 0, 'haulani-rim'))).toMatch(/The hold is full/);
  });
  it('stops when the site is empty, marks the deed, and digs no more than was there', () => {
    const game = held();
    const real = trueReserve(game, site('haulani-rim'));
    const nearly = { ...game, deeds: [{ ...game.deeds[0], taken: real - 3 }] };
    const done = later(ok(dig(nearly, 0, 'haulani-rim')), DAY);
    expect(usedPods(done)).toBe(3);
    expect(done.deeds[0]).toMatchObject({ taken: real, state: 'empty' });
    expect(done.craft[0].away).toBeUndefined();
    expect(refusal(dig(done, 0, 'haulani-rim'))).toMatch(/Haulani Rim is empty/);
  });
  it('recalls a shuttle in the middle of a trip with nothing aboard', () => {
    const away = ok(dig(held(), 0, 'haulani-rim'));
    const back = ok(recall(later(away, 2 * HOUR), 0));
    expect(back.craft[0].away).toBeUndefined();
    expect(usedPods(back)).toBe(0);
    expect(castOffHold(back)).toBeUndefined();
    expect(refusal(recall(back, 0))).toMatch(/in its cradle/);
  });
  it('sends one craft at a time without a shuttle pilot, and a harvester beside the Wren with one', () => {
    const game = held();
    const two: Game = { ...game, craft: [game.craft[0], { kind: 'harvester', name: 'Harvester One' }] };
    const one = ok(dig(two, 0, 'haulani-rim'));
    expect(refusal(dig(one, 1, 'haulani-rim'))).toMatch(/One craft out at a time without a shuttle pilot/);
    const pilot: Mate = { id: 'p', name: 'P', station: 'pilot', skill: 2, wage: 9, work: 0 };
    const both = ok(dig({ ...one, crew: [...one.crew, pilot] }, 1, 'haulani-rim'));
    expect(both.craft.filter((c) => c.away)).toHaveLength(2);
    expect(usedPods(later(both, 6.5 * HOUR))).toBeGreaterThanOrEqual(12);
  });
  it('is the worked example of the guide, number for number', () => {
    // Save 1: Haulani Rim is on the first list. Assay, buy, drill, dig and sell at Occator until it is empty.
    let game: Game = ok(payBerth({ ...lying('occator', 1, DEC_2026), purse: 5_000, story: null }));
    expect(listing(game).some((s) => s.id === 'haulani-rim')).toBe(true);
    const rim = site('haulani-rim');
    const start = game.purse;
    game = ok(assay(game, rim.id));
    const [low, high] = knownRange(game, rim);
    expect(guide).toContain('The assay costs ' + assayFee(rim) + ' cr and takes six hours. It reads ' + low + ' to ' + high + ' pods');
    game = later(game, ASSAY_HOURS * HOUR);
    expect(priceOf(game, rim)).toBe(1_800);
    game = drilled(ok(buyClaim(game, rim.id)));
    const days: number[] = [];
    let pods = 0;
    while (leftIn(game, game.deeds[0]) > 0) {
      if (!game.craft[0].away) game = ok(dig(game, 0, rim.id));
      game = later(game, DAY);
      const aboard = usedPods(game);
      const before = game.purse;
      game = ok(sell(game, 'occator', 'ice', aboard));
      pods += aboard;
      days.push(game.purse - before);
    }
    expect(pods).toBe(trueReserve(game, rim));
    expect(guide).toContain('day 1 pays ' + days[0] + ' cr, day 2 pays ' + days[1] + ' cr and day 3 pays ' + days[2] + ' cr');
    expect(guide).toContain('the last ' + (pods - 48) + ' pods come up and sell for ' + days[3] + ' cr. There were ' + pods + ' pods.');
    const brought = days.reduce((n, d) => n + d, 0);
    const spent = 1_800 + 500 + assayFee(rim);
    expect(guide).toContain('The site brought ' + brought.toLocaleString('en-US') + ' cr against ' + spent.toLocaleString('en-US') + ' cr');
    expect(days[0] + days[1] + days[2]).toBeGreaterThanOrEqual(2_300 + 3 * 34);
    game = ok(sellBack(game, rim.id));
    expect(game.purse - start).toBe(brought - spent);
  });
  it('reserves wages, an unpaid berth and only the equipment still needed', () => {
    const start = { ...listed('haulani-rim'), purse: 2_400, owed: 100 };
    const rim = siteOf('haulani-rim')!;
    expect(claimBudget(start, rim)).toEqual({ price: 1_800, pack: 500, dues: 130, left: -30 });
    const paid = drilled(ok(payBerth(start)));
    expect(claimBudget(paid, rim)).toEqual({ price: 1_800, pack: 0, dues: 100, left: -30 });
    const miner: Game = { ...start, craft: [{ kind: 'harvester', name: 'One' }, ...start.craft] };
    expect(claimBudget(miner, rim)).toMatchObject({ pack: 0, left: 470 });
  });
  it('pays for the first claim in two to four days of digging at Occator prices', () => {
    for (const seed of [...Array.from({ length: 60 }, (_, i) => i + 1), 235]) {
      const start = { ...lying('occator', seed, DEC_2026), purse: 5_000 };
      const month = workClaims({ game: start, fuel: 4_000, trail: [] }, 12);
      expect(month.deed, 'seed ' + seed).toBeDefined();
      expect(month.deed!.paidBackOnDay, 'seed ' + seed + ' ' + month.deed!.site).toBeGreaterThanOrEqual(2);
      expect(month.deed!.paidBackOnDay, 'seed ' + seed + ' ' + month.deed!.site).toBeLessThanOrEqual(4);
      // Include wages and the drill, even for seed 235's minimum 40-pod deposit.
      expect(month.deed!.withPackOnDay, 'seed ' + seed + ' ' + month.deed!.site).toBeLessThanOrEqual(4);
    }
  });
});
