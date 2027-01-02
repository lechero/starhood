import { describe, expect, it } from 'vitest';
import { stopFor, wayStation, wayStations, type WayStation } from './anchorages';
import { newGame, tick } from './game';
import { freePods, ownPods, prices, sellsHere } from './goods';
import {
  handIn,
  labs,
  giveBack,
  offers,
  PRIZE,
  PRIZE_AFTER,
  readyHere,
  standing,
  takeTrial,
  trialAt,
  TRIALS_MOST,
} from './labs';
import type { Company } from './company-types';
import { madeInto, hullClasses, hullIds, hullPictures, useIds, uses } from './old-hulls';
import {
  buyShip,
  collectFleet,
  fleetPay,
  perDay,
  plans,
  rebuild,
  resale,
  scrap,
  sellShip,
  shipsFor,
  SHIPS_MOST,
  shipWord,
  stageOf,
  tows,
  waitingAt,
  awaits,
} from './old-ships';
import { unchartedGame } from './profile';
import { openGame } from './save';
import { USUAL_JD } from './towns';
import { DAY, goodsIds, type Did, type Game, type GoodsId, type TownId } from './types';
import { forSale, handTo, restockDays, takeFrom, wanted } from './way-trade';

const at = (id: string) => wayStation(id)!;
const [carousel, dayside, noon, wind, yards, ozan, row] = [
  'earth-moon-l3',
  'sun-earth-l1',
  'sun-venus-l4',
  'sun-earth-l5',
  'earth-moon-l5',
  'earth-moon-l4',
  'sun-earth-l4',
].map(at);
const FULL = 8000;
/** Moored at a point, with an empty hold and money to spend. */
const moored = (stop: WayStation, patch: Partial<Game> = {}): Game => ({
  ...newGame(7, USUAL_JD),
  purse: 40_000,
  provisions: 300,
  fuel: FULL,
  story: null,
  hold: [],
  jobs: [],
  at: 40 * DAY,
  world: stop.id,
  inPort: true,
  call: undefined,
  ...patch,
});
const made = (did: Did) => {
  expect(did).not.toHaveProperty('no');
  return (did as { game: Game }).game;
};
const later = (game: Game, days: number): Game => ({ ...game, at: game.at + days * DAY });
const reopened = (game: Game) => openGame(JSON.parse(JSON.stringify(game)));

describe('the counter of a way station', () => {
  it('sells and takes a few pods, and has more in ten days', () => {
    const game = moored(noon);
    const [food] = forSale(game, noon, FULL);
    expect(food).toMatchObject({ goods: 'food', left: 24 });
    const took = made(takeFrom(game, noon, FULL, 'food', food.most));
    expect(ownPods(took, 'food')).toBe(food.most);
    expect(took.purse).toBe(game.purse - food.most * food.price);
    expect(forSale(took, noon, FULL)[0].left).toBe(24 - food.most);
    expect(forSale(later(took, restockDays(took)), noon, FULL)[0].left).toBe(24);
    expect(takeFrom(game, noon, FULL, 'food', 25)).toHaveProperty('no');
    expect(takeFrom(game, noon, FULL, 'optics', 1)).toHaveProperty('no');
    expect(reopened(took).counters).toEqual(took.counters);
  });
  it('pays for what it wants until it has enough', () => {
    const game = moored(carousel, { hold: [{ goods: 'pgm', pods: 3, cost: 6000 }] });
    const line = wanted(game, carousel).find((l) => l.goods === 'pgm')!;
    expect(line).toMatchObject({ left: 2, own: 3, most: 2 });
    const sold = made(handTo(game, carousel, 'pgm', 2));
    expect(sold.purse).toBe(game.purse + 2 * line.price);
    expect(ownPods(sold, 'pgm')).toBe(1);
    expect(handTo(sold, carousel, 'pgm', 1)).toHaveProperty('no', expect.stringContaining('enough'));
  });
  it('leaves the fuel money in the purse', () => {
    const game = moored(noon, { purse: 60, fuel: 0 });
    expect(forSale(game, noon, 0)[0].most).toBe(0);
    expect(takeFrom(game, noon, 0, 'food', 1)).toHaveProperty('no');
  });
  it('never buys back dearer than it sells, and pays little more than the best port', () => {
    for (const stop of wayStations)
      for (const goods of Object.keys(stop.buys ?? {}) as GoodsId[]) {
        expect(stop.sells?.[goods]).toBeUndefined();
        const best = Math.max(
          ...(Object.keys(prices) as TownId[]).flatMap((town) =>
            prices[town][goods] ? [prices[town][goods]![0]] : [],
          ),
        );
        expect(stop.buys![goods]![0], stop.name + ' ' + goods).toBeLessThan(best * 1.15);
      }
    // Everything they ask for is made or dug somewhere.
    const asked = new Set(wayStations.flatMap((stop) => Object.keys(stop.buys ?? {})));
    for (const goods of asked) expect(goodsIds).toContain(goods);
    expect(sellsHere('highport', 'optics')).toBe(true);
  });
});

describe('a laboratory', () => {
  it('has an experiment to carry and one to keep, for two weeks', () => {
    for (const lab of labs)
      for (let day = 0; day < 400; day += 15) {
        const two = offers(moored(lab, { at: day * DAY }), lab);
        expect(two).toHaveLength(2);
        expect(two[0].to).not.toBe(lab.id);
        expect(wayStation(two[0].to)?.lab).toBeTruthy();
        expect(two[1].to).toBeUndefined();
        for (const offer of two) {
          expect(offer.pods).toBeGreaterThan(0);
          expect(offer.pay).toBeGreaterThan(100);
          expect(offer.days).toBeGreaterThan(5);
        }
      }
  });
  it('pays for what arrives in time, and half for what does not', () => {
    const game = moored(carousel);
    const offer = offers(game, carousel)[0];
    const took = made(takeTrial(game, carousel, offer.id));
    expect(freePods(took)).toBe(freePods(game) - offer.pods);
    expect(offers(took, carousel).map((o) => o.id)).not.toContain(offer.id);
    // It is not hers to sell.
    expect(ownPods(took, 'optics')).toBe(0);
    expect(awaits(took, offer.to!)).toBe('Lab');
    expect(unchartedGame.place!(took, offer.to!)!.wanted).toBe(true);
    expect(reopened(took).trials).toEqual(took.trials);
    const end = at(offer.to!);
    const there = { ...later(took, 5), world: end.id };
    expect(readyHere(there, carousel)).toHaveLength(0);
    expect(readyHere(there, end)).toHaveLength(1);
    const paid = made(handIn(there, end, offer.id));
    expect(paid.purse).toBe(took.purse + offer.pay);
    expect(paid.trials).toHaveLength(0);
    expect(freePods(paid)).toBe(freePods(game));
    expect(paid.science).toEqual({ done: 1 });
    expect(standing(paid)).toBeGreaterThan(standing(game));
    const late = { ...later(took, offer.days + 1), world: end.id };
    expect(made(handIn(late, end, offer.id)).purse).toBe(took.purse + Math.round(offer.pay / 2));
  });
  it('takes one that had to stay aboard at any laboratory, but not too soon', () => {
    const game = moored(dayside);
    const offer = offers(game, dayside)[1];
    const took = made(takeTrial(game, dayside, offer.id));
    expect(handIn(took, dayside, offer.id)).toHaveProperty('no', expect.stringContaining('Stays aboard'));
    const old = later(took, offer.days);
    expect(trialAt(old, old.trials![0], noon)).toMatchObject({ here: true, late: false });
    expect(made(handIn(old, noon, offer.id)).purse).toBe(took.purse + offer.pay);
    expect(made(giveBack(took, carousel, offer.id)).purse).toBe(took.purse);
  });
  it('lends out so many, and shares its prize once', () => {
    let game = moored(carousel, { hold: [] });
    for (let i = 0; i < PRIZE_AFTER + 1; i++) {
      const fresh = later(game, 15);
      const offer = offers(fresh, carousel)[1];
      const back = later(made(takeTrial(fresh, carousel, offer.id)), offer.days);
      const before = back.purse;
      game = made(handIn(back, carousel, offer.id));
      expect(game.purse - before).toBe(offer.pay + (i === PRIZE_AFTER - 1 ? PRIZE : 0));
    }
    expect(game.science).toEqual({ done: PRIZE_AFTER + 1, prize: true });
    expect(reopened(game).science).toEqual(game.science);
    const many = {
      ...game,
      trials: Array.from({ length: TRIALS_MOST }, (_, i) => ({
        id: 't' + i,
        name: 'X',
        from: noon.id,
        pods: 0,
        pay: 1,
        taken: 0,
        due: 0,
      })),
    };
    expect(takeTrial(many, carousel, offers(many, carousel)[0]?.id ?? '')).toHaveProperty('no');
  });
});

describe('the old ships', () => {
  it('lie in a new row every month, each at a price a captain can think about', () => {
    const seen = new Set<string>();
    for (let month = 0; month < 24; month++)
      for (const stop of [ozan, row]) {
        const lot = shipsFor(moored(stop, { at: month * 30 * DAY }), stop);
        expect(lot).toHaveLength(stop.dealer!.ships);
        expect(new Set(lot.map((ship) => ship.name)).size).toBe(lot.length);
        for (const ship of lot) {
          seen.add(ship.hull);
          expect(ship.sound).toBeGreaterThanOrEqual(35);
          expect(ship.sound).toBeLessThanOrEqual(90);
          expect(ship.price).toBeLessThan(hullClasses[ship.hull].price * 1.25);
        }
      }
    expect([...seen].sort()).toEqual(['cathedral', 'mule', 'ox', 'pelican', 'starling']);
    expect(shipsFor(moored(noon), noon)).toEqual([]);
  });
  it('are more once there is a company, and the others stay the same ships', () => {
    const company: Company = { name: 'Dust & Daughters', since: 0, account: 0, day: 0, lines: [], weeks: [], news: [], made: 0 };
    const seen = new Set<string>();
    for (let month = 0; month < 24; month++)
      for (const stop of [ozan, row]) {
        const before = shipsFor(moored(stop, { at: month * 30 * DAY }), stop);
        const lot = shipsFor(moored(stop, { at: month * 30 * DAY, company }), stop);
        expect(lot.slice(0, before.length)).toEqual(before);
        expect(lot).toHaveLength(stop.dealer!.ships + stop.dealer!.also!.ships);
        expect(new Set(lot.map((ship) => ship.name)).size).toBe(lot.length);
        for (const ship of lot.slice(before.length)) seen.add(ship.hull);
      }
    expect([...seen].sort()).toEqual(['centipede', 'parasol', 'whippet']);
    // What is left is built, on a slip of ours.
    const sold = wayStations.flatMap(({ dealer }) => (dealer ? [...dealer.hulls, ...(dealer.also?.hulls ?? []), ...(dealer.deep?.hulls ?? [])] : []));
    expect(hullIds.filter((id) => !sold.includes(id))).toEqual(['abacus', 'windjammer']);
  });
  it('of the far lanes are shown to a company of some rank, here and at the camps of Jupiter', () => {
    const company = (account: number): Company => ({ name: 'Dust & Daughters', since: 0, account, day: 0, lines: [], weeks: [], news: [], made: 0 });
    const far = wayStations.filter((stop) => stop.dealer?.deep), seen = new Set<string>();
    expect(far.map((stop) => stop.name)).toEqual(['Mothball Row', 'Greek Camp', 'Trojan Camp']);
    for (const stop of far) for (let month = 0; month < 12; month++) {
      const now = { at: month * 30 * DAY, purse: 1_000 };
      const small = shipsFor(moored(stop, { ...now, company: company(0) }), stop), large = shipsFor(moored(stop, { ...now, company: company(300_000) }), stop);
      expect(small.some((ship) => hullClasses[ship.hull].deep)).toBe(false);
      expect(large.slice(0, small.length)).toEqual(small);
      expect(large).toHaveLength(small.length + stop.dealer!.deep!.ships);
      expect(new Set(large.map((ship) => ship.name)).size).toBe(large.length);
      for (const ship of large.slice(small.length)) { expect(hullClasses[ship.hull].deep).toBeDefined(); seen.add(ship.hull); }
      expect(shipsFor(moored(stop, now), stop)).toEqual(small.slice(0, stop.dealer!.ships));
    }
    expect([...seen].sort()).toEqual(['albatross', 'dormouse', 'samovar', 'scarab']);
  });
  it('are bought, towed, made into something, and earn', () => {
    const game = moored(row);
    const offer = shipsFor(game, row)[0];
    const tow = tows(game, row, offer.hull).find((t) => t.works === wind.id)!;
    const bought = made(buyShip(game, row, FULL, offer.id, wind.id));
    expect(bought.purse).toBe(game.purse - offer.price - tow.fee);
    expect(shipsFor(bought, row).map((ship) => ship.id)).not.toContain(offer.id);
    const [ship] = bought.oldShips!;
    expect(stageOf(bought, ship)).toBe('tow');
    expect(shipWord(bought, ship)).toContain('In tow to Second Wind');
    expect(awaits(bought, wind.id)).toBeUndefined();
    const arrived = { ...later(bought, tow.days), world: wind.id };
    expect(waitingAt(arrived, wind)).toHaveLength(1);
    expect(waitingAt(arrived, yards)).toHaveLength(0);
    expect(awaits(arrived, wind.id)).toBe('Ship');
    const [plan] = plans(ship, wind);
    const ordered = made(rebuild(arrived, wind, FULL, ship.id, plan.id));
    expect(ordered.purse).toBe(arrived.purse - plan.price);
    expect(stageOf(ordered, ordered.oldShips![0])).toBe('works');
    expect(fleetPay(ordered).cr).toBe(0);
    expect(reopened(ordered).oldShips).toEqual(ordered.oldShips);
    const earning = later(ordered, plan.days + 50);
    expect(fleetPay(earning).cr).toBe(50 * plan.earns);
    const paid = made(collectFleet(earning));
    expect(paid.purse).toBe(earning.purse + 50 * plan.earns);
    expect(fleetPay(paid).cr).toBe(0);
    expect(collectFleet({ ...earning, inPort: false })).toHaveProperty('no');
    const sold = made(sellShip(later(paid, 10), row, ship.id));
    expect(sold.oldShips).toEqual([]);
    expect(sold.purse).toBe(paid.purse + resale(paid.oldShips![0]) + 10 * plan.earns);
    expect(sellShip(ordered, row, ship.id)).toHaveProperty('no');
    const steel = made(scrap(arrived, wind, ship.id));
    expect(steel.oldShips).toEqual([]);
    expect(steel.purse - arrived.purse).toBeLessThan(offer.price);
  });
  it('are told of in the log when the tow is in and when the works is done', () => {
    const due = 41.5 * DAY;
    const ship = { id: 'a', hull: 'mule' as const, name: 'Marigold', sound: 60, cost: 4000, works: wind.id, due };
    const facts = (elapsed: number) => ({ elapsed, world: wind.id, phase: 'parked', fuel: FULL, au: 1 });
    const inn = tick(moored(wind, { oldShips: [ship] }), facts(42 * DAY));
    expect(inn.log[0].text).toBe('Marigold is at Second Wind, and waits for your orders.');
    const done = tick({ ...inn, oldShips: [{ ...ship, use: 'freighter', ready: 42.5 * DAY }] }, facts(43 * DAY));
    expect(done.log[0].text).toBe('Marigold is a freighter now, and has begun to earn.');
    expect(madeInto('liner')).toBe('an excursion liner');
    expect(tick(done, facts(44 * DAY)).log.filter((n) => n.text.startsWith('Marigold'))).toHaveLength(2);
  });
  it('pay for themselves in three to seven months', () => {
    for (const stop of wayStations.filter((stop) => stop.dealer))
      for (const works of [yards, wind])
        for (const hull of [...stop.dealer!.hulls, ...(stop.dealer!.also?.hulls ?? []), ...(stop.dealer!.deep?.hulls ?? [])])
          for (const sound of [35, 62, 90])
            for (const plan of plans({ hull, sound }, works)) {
              const price = hullClasses[hull].price * (0.55 + 0.006 * sound) * stop.dealer!.asks;
              const days = (price + plan.price) / plan.earns + plan.days;
              // A platform earns less: what it is for is the perk.
              expect(days, stop.name + ' ' + hull + ' ' + sound + ' ' + plan.id).toBeGreaterThan(85);
              expect(days, stop.name + ' ' + hull + ' ' + sound + ' ' + plan.id).toBeLessThan(plan.perk ? 300 : 210);
            }
  });
  it('make the way stations cheaper once they work', () => {
    const ship = (use: (typeof useIds)[number]) => ({
      id: use,
      hull: 'ox' as const,
      name: use,
      sound: 60,
      cost: 1,
      works: wind.id,
      due: 0,
      use,
      ready: 39 * DAY,
      paid: 39 * DAY,
    });
    const game = moored(wind, { oldShips: [ship('tanker'), ship('greenhouse'), ship('drydock')] });
    expect(stopFor(game, wind.id)).toMatchObject({ fuelPerTonne: 54, provisionsPerHeadDay: 2, repair: 3 });
    expect(stopFor(moored(wind), wind.id)).toBe(wind);
    expect(standing(moored(wind, { oldShips: [ship('laboratory')] }))).toBe(1.5);
    expect(perDay(ship('freighter'))).toBe(160);
    expect(stopFor({ ...game, at: 0 }, wind.id)!.fuelPerTonne).toBe(wind.fuelPerTonne);
  });
  it('are no more than six, and never cost the fuel for the way on', () => {
    const game = moored(row);
    const [offer] = shipsFor(game, row);
    const many = Array.from({ length: SHIPS_MOST }, (_, i) => ({
      id: 's' + i,
      hull: 'mule' as const,
      name: 'S',
      sound: 50,
      cost: 1,
      works: wind.id,
      due: 0,
    }));
    expect(buyShip({ ...game, oldShips: many }, row, FULL, offer.id, wind.id)).toHaveProperty('no');
    expect(buyShip({ ...game, purse: offer.price }, row, 0, offer.id, wind.id)).toHaveProperty('no');
  });
  it('each have a use for every kind of work, and a picture of it', () => {
    expect(new Set(hullIds.flatMap((hull) => hullClasses[hull].uses)).size).toBe(useIds.length);
    for (const use of useIds) expect(uses[use].does.endsWith('.')).toBe(true);
    expect(hullPictures).toHaveLength(38);
  });
});
