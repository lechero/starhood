import { magpie } from './ship';
import { describe, expect, it } from 'vitest';
import { sites } from './claims';
import { castOffHold, START_FUEL_KG, tick } from './game';
import { stow, usedPods } from './goods';
import { berthFee, buyFuel, buyProvisions, fuelQuote, payBerth, payCrew } from './harbour';
import { MAX_JOBS, WINDOW_DAYS, accept, board, cancel, estimate, firstOffers, forHere, handOver, handOverAll, jobHold, lateShare, load, loadAll, nextStep, settlement, suggestedJob } from './jobs';
import { OPENING_PURSE } from './money';
import { ownerTrust } from './procurement';
import { lay } from './planner';
import { readGame } from './save';
import { begin, byLegs, captains, cross, provision, settle, voyage, wait, type Ship } from './sim';
import { DEC_2026, balance, facts, lying, ok, refusal, sailTo } from './test-kit';
import { towns, typicalDays } from './towns';
import { DAY, HOUR, townIds, type Game, type Job, type TownId } from './types';
import { repair } from './yard';

it('credits the commissioning owner once for an on-time job, regardless of the destination', () => {
  const offer = { ...firstOffers[1], client: 'Earth Accord' };
  const loaded = ok(load(ok(accept(lying(), offer)), offer.id));
  const paid = ok(handOver(sailTo(loaded, offer.to, 2), offer.id));
  expect(ownerTrust(paid, 'earth-accord')).toBe(1);
  expect(ownerTrust(paid, 'selene')).toBe(0);
  expect(handOver(paid, offer.id)).toHaveProperty('no');
  const late = ok(handOver(sailTo(loaded, offer.to, offer.days + 1), offer.id));
  expect(ownerTrust(late, 'earth-accord')).toBe(0);
});

it('matches suggested work to the chapter, loaded cargo and the need for an advance', () => {
  const game = lying();
  const survey = firstOffers[0];
  const mars = { ...survey, id: 'to-mars', to: 'phobos-yard' as const, heads: 1, pay: 9000 };
  const posts = [mars, survey];
  expect(suggestedJob(game, posts).job).toBe(survey);
  expect(suggestedJob({ ...game, story: null }, posts).job).toBe(mars);
  expect(suggestedJob(game, [...posts, { ...mars, advance: 500 }]).job.advance).toBe(500);
  const shipment = { ...firstOffers[1], to: mars.to };
  const loaded = ok(load(ok(accept(game, shipment)), shipment.id));
  expect(suggestedJob(loaded, posts).job).toBe(mars);
  expect(suggestedJob(game, [{ ...mars, pods: 100 }])).toBeUndefined();
});

const reload = (game: Game): Game => {
  const read = readGame(JSON.parse(JSON.stringify(game)));
  if (!read) throw new Error('The save could not be read back.');
  return read;
};
const ids = (game: Game, town: TownId) => board(game, town).map((o) => o.id);

describe('C5: five opening offers', () => {
  it('are on the board of their port on any day until taken', () => {
    for (const days of [0, 40, 400]) {
      const game = { ...lying('highport'), at: days * DAY };
      expect(ids(game, 'highport')).toEqual(expect.arrayContaining(['first-survey', 'first-machinery']));
      expect(ids(game, 'shackleton')).toEqual(expect.arrayContaining(['first-propellant', 'first-engineers']));
      expect(ids(game, 'phobos-yard')).toContain('first-food');
    }
    expect(firstOffers).toHaveLength(5);
    const taken = ok(accept(lying('highport'), firstOffers[1]));
    expect(ids(taken, 'highport')).not.toContain('first-machinery');
    expect(ids({ ...taken, at: 90 * DAY }, 'highport')).not.toContain('first-machinery');
    // Given back at the port it came from, it is on the board again.
    expect(ids(ok(cancel(taken, 'first-machinery')), 'highport')).toContain('first-machinery');
  });
  it('pay for the crossing of the day: more, with more days allowed, in a slow month', () => {
    const now = board(lying('shackleton', 7, DEC_2026), 'shackleton').find((o) => o.id === 'first-propellant')!;
    expect(now).toMatchObject({ pay: 2_250, days: 40 });
    const slow = { ...lying('shackleton', 7, DEC_2026), at: 400 * DAY };
    const days = typicalDays('shackleton', 'phobos-yard', slow);
    expect(days).toBeGreaterThan(50);
    const later = board(slow, 'shackleton').find((o) => o.id === 'first-propellant')!;
    expect(later.pay).toBeGreaterThan(3_300);
    expect(later.days).toBeGreaterThan(days * 1.4);
    // The standard crew costs 34 cr per day, plus 3 cr for each person aboard.
    expect(later.pay).toBe(Math.round((now.pay + (days - 26) * 49) / 50) * 50);
    const engineers = board(slow, 'shackleton').find((o) => o.id === 'first-engineers')!;
    expect(engineers.pay).toBe(Math.round((2_150 + (days - 26) * 55) / 50) * 50);
    expect(estimate(slow, engineers).leaves).toBeGreaterThan(0);
    expect(board({ ...slow, crew: [] }, 'shackleton').find((o) => o.id === engineers.id)).toEqual(engineers);
  });
  it('carry a captain who takes the dearer one each time, and never trades, to Ceres with the price of the cheapest claim', () => {
    const cheapest = Math.min(...sites.map((s) => s.price));
    const plain = { ...captains.careful, trades: false };
    for (const start of [DEC_2026, DEC_2026 + 400, DEC_2026 + 800]) {
      let ship: Ship = begin(5, start);
      for (const to of ['shackleton', 'phobos-yard', 'occator'] as const) {
        const town = ship.game.call!.town;
        const dearest = board(ship.game, town).filter((o) => o.first && o.to === to).sort((a, b) => b.pay - a.pay)[0];
        ship = { ...ship, game: ok(load(ok(accept(ship.game, dearest)), dearest.id)) };
        const ready = provision(ship, plain, to, byLegs);
        expect(ready.no, towns[to].name).toBeUndefined();
        const crossed = cross(ready.ship, plain, to, ready.flight!);
        expect(crossed.no, towns[to].name).toBeUndefined();
        ship = settle(crossed.ship, plain);
      }
      expect(ship.game.call?.town).toBe('occator');
      expect(ship.game.purse, 'start ' + start).toBeGreaterThanOrEqual(cheapest);
      expect(ship.game.purse).toBe(balance(ship.game));
    }
  });
});

describe('U9: a job is carried step by step, and paid once', () => {
  it('shows the same board after a reload and all through its three days, and another after', () => {
    const game = lying('highport', 11, DEC_2026);
    expect(board(reload(game), 'highport')).toEqual(board(game, 'highport'));
    expect(board({ ...game, at: (WINDOW_DAYS - 0.01) * DAY }, 'highport')).toEqual(board(game, 'highport'));
    const next = board({ ...game, at: WINDOW_DAYS * DAY }, 'highport');
    expect(next.filter((o) => !o.first).map((o) => o.id)).not.toEqual(board(game, 'highport').filter((o) => !o.first).map((o) => o.id));
    for (const town of townIds) for (const offer of board(game, town)) {
      expect(offer.from).toBe(town);
      expect(offer.to).not.toBe(town);
      expect(offer.pay).toBeGreaterThan(0);
      expect(offer.days).toBeGreaterThan(0);
    }
  });
  it('survives a reload at every step: taken, loaded, under way, berthed, paid', () => {
    const offer = firstOffers[1];
    let game = reload(ok(accept(lying('highport'), offer)));
    expect(refusal(accept(game, offer))).toMatch(/That job is taken/);
    game = reload(ok(load(game, offer.id)));
    expect(usedPods(game)).toBe(12);
    expect(refusal(load(game, offer.id))).toMatch(/aboard already/);
    expect(castOffHold(ok(payBerth(game)))).toMatch(/Loading .*: \d/);
    game = reload(sailTo(ok(payBerth(game)), 'shackleton', 1.1));
    expect(nextStep(game, game.jobs[0])).toBe('Hand over at the job board');
    const before = game.purse;
    game = reload(ok(handOver(game, offer.id)));
    expect(game.purse - before).toBe(1_060);
    expect(game.ledger.filter((r) => r.kind === 'Freight')).toHaveLength(1);
    expect(refusal(handOver(game, offer.id))).toMatch(/No such job/);
    expect(usedPods(game)).toBe(0);
    expect(game.purse).toBe(balance(game));
    // It is not offered a second time.
    expect(ids(game, 'highport')).not.toContain(offer.id);
  });
  it('takes 2% a day off late pay, and never more than half', () => {
    const job: Job = { ...firstOffers[2], taken: 0, loaded: true };
    expect(lateShare(job, 40 * DAY)).toEqual({ late: 0, share: 1 });
    expect(lateShare(job, 40.5 * DAY)).toEqual({ late: 1, share: 0.98 });
    expect(lateShare(job, 50 * DAY).share).toBeCloseTo(0.8, 5);
    expect(lateShare(job, 65 * DAY).share).toBe(0.5);
    expect(lateShare(job, 400 * DAY).share).toBe(0.5);
    const game: Game = { ...lying('phobos-yard'), at: 50 * DAY, jobs: [job], hold: stow([], 'propellant', 18, 0, job.id) };
    const sum = settlement(game, job);
    expect(sum).toMatchObject({ late: 10, share: 0.8 });
    expect(sum.total).toBe(Math.round(2_250 * 1.06 * 0.8));
    const paid = ok(handOver(game, job.id));
    expect(paid.purse - game.purse).toBe(sum.total);
    expect(paid.ledger[0].text).toMatch(/10 days late/);
  });
  it('gives a job back before casting off: goods and money go back once', () => {
    const stranded = tick({ ...lying('highport'), purse: 0 }, facts(0, 'earth', 'parked', 1, 0));
    const offer = board(stranded, 'highport').find((o) => o.advance)!;
    expect(offer).toBeDefined();
    const taken = ok(accept(stranded, offer));
    expect(taken.purse).toBe(offer.advance);
    const loaded = ok(load(taken, offer.id));
    expect(usedPods(loaded)).toBe(10);
    const back = ok(cancel(loaded, offer.id));
    expect(back.purse).toBe(0);
    expect(usedPods(back)).toBe(0);
    expect(back.jobs).toHaveLength(0);
    expect(refusal(cancel(back, offer.id))).toMatch(/No such job/);
    expect(back.purse).toBe(balance(back) - OPENING_PURSE);
    // The advance spent, it cannot be given back until the money is there.
    expect(refusal(cancel({ ...loaded, purse: 10 }, offer.id))).toMatch(/goes back first, and you are .* short/);
    // Under way nothing is given back.
    expect(refusal(cancel({ ...loaded, call: undefined }, offer.id))).toMatch(/given back at a port/);
  });
  it('refuses the wrong port, a hold too small and no cabin free, each with its reason', () => {
    const game = lying('highport');
    const cargo = firstOffers[1];
    const loaded = ok(load(ok(accept(game, cargo)), cargo.id));
    expect(refusal(handOver(loaded, cargo.id))).toMatch(/It is for Shackleton Port\./);
    expect(refusal(handOver(sailTo(ok(payBerth(loaded)), 'phobos-yard', 26), cargo.id))).toMatch(/It is for Shackleton Port\./);
    const unloaded = ok(accept(game, cargo));
    expect(refusal(handOver(sailTo(ok(payBerth(unloaded)), 'shackleton', 1), cargo.id))).toMatch(/never loaded. It is still at Highport/);
    expect(refusal(load(sailTo(ok(payBerth(unloaded)), 'shackleton', 1), cargo.id))).toMatch(/loaded at Highport/);
    expect(jobHold({ ...game, hold: stow([], 'food', magpie.pods - 5, 0) }, cargo)).toBe('Hold too small: it needs 12 free pods and you have 5.');
    expect(jobHold({ ...game, cabins: [{ job: 'x', kind: 'miners', heads: 2 }] }, firstOffers[0])).toBe('No cabin free: it needs 4 and you have 2.');
    // A job taken and not yet loaded keeps its room.
    expect(jobHold(ok(accept(game, cargo)), { ...cargo, id: 'other', pods: 21 })).toBe('Hold too small: it needs 21 free pods and you have 20.');
  });
  it('takes three jobs and no fourth', () => {
    expect(MAX_JOBS).toBe(3);
    let game = lying('highport');
    for (const n of [1, 2, 3]) game = ok(accept(game, { ...firstOffers[1], id: 'j' + n, pods: 2 }));
    expect(jobHold(game, firstOffers[0])).toBe('Three jobs are in hand. Hand one over first.');
    expect(refusal(accept(game, firstOffers[0]))).toMatch(/Three jobs are in hand/);
  });
});

describe('U7: never stranded', () => {
  it('has one job paid in advance at every port for an empty purse and empty tanks, and it covers the way to the next port', () => {
    for (const town of townIds)
      for (const start of [DEC_2026, DEC_2026 + 400]) {
        const fresh = begin(9, start, town);
        const game = { ...tick({ ...fresh.game, purse: 0 }, facts(2 * DAY, towns[town].world, 'parked', towns[town].au, 0)) };
        expect(game.owed).toBeGreaterThan(60);
        const offers = board(game, town).filter((o) => o.advance);
        expect(offers, town).toHaveLength(1);
        expect(offers[0].pay).toBeGreaterThan(offers[0].advance!);
        expect(jobHold(game, offers[0])).toBeUndefined();
        // The careless captain, with nothing, sails on it and berths somewhere with her purse not below nothing.
        const run = voyage({ game, fuel: 0, trail: [] }, captains.careless, offers[0].to, byLegs);
        expect(run.no, town + ' ' + run.ship.trail.join(' / ')).toBeUndefined();
        expect(run.ship.game.call?.town).toBe(offers[0].to);
        expect(run.ship.game.purse).toBeGreaterThanOrEqual(0);
        expect(run.ship.trail.filter((t) => t.startsWith('Stuck'))).toEqual([]);
      }
  });
  it('is not offered to a captain who has the money or the fuel', () => {
    const rich = lying('highport');
    expect(board(rich, 'highport').some((o) => o.advance)).toBe(false);
    const fuelled = tick({ ...ok(payBerth(rich)), purse: 0 }, facts(0, 'earth', 'parked', 1, 12_000));
    expect(board(fuelled, 'highport').some((o) => o.advance)).toBe(false);
  });
  it('opens with enough to fill the store room and the tanks, pay the berth and the crew, and fly', () => {
    for (const seed of [1, 7, 42]) {
      let game = ok(buyProvisions(lying('highport', seed, DEC_2026), 'highport'));
      const fill = fuelQuote(game, 'highport', START_FUEL_KG);
      expect(fill).toMatchObject({ kg: 11_600, cost: 1_044, partial: false });
      game = ok(payBerth(ok(buyFuel(game, 'highport', fill.kg))));
      expect(game.purse).toBe(1_746);
      expect(castOffHold(game)).toBeUndefined();
      // The Moon is a day away: the wages and the berth there are in the purse without a job.
      const there = sailTo(game, 'shackleton', 1.1);
      expect(there.owed).toBeLessThan(1);
      expect(castOffHold(ok(payBerth(there)))).toBeUndefined();
    }
  });
  it('finds the money for the berth and the wages when the tanks are full and the purse is empty', () => {
    for (const town of townIds) {
      const broke = tick({ ...lying(town), purse: 0, owed: 90 }, facts(0, towns[town].world, 'parked', towns[town].au, 12_000));
      expect(refusal(payBerth(broke)), town).toMatch(/short/);
      const offer = board(broke, town).find((o) => o.advance)!;
      expect(offer, town).toBeDefined();
      const paid = ok(payCrew(ok(payBerth(ok(accept(broke, offer))))));
      expect(castOffHold(paid), town).toBeUndefined();
      // With just what holds her in the purse she needs no help.
      const due = berthFee(broke, town) + 90;
      expect(board({ ...broke, purse: due - 1 }, town).some((o) => o.advance), town).toBe(true);
      expect(board({ ...broke, purse: due }, town).some((o) => o.advance), town).toBe(false);
    }
  });
  it('covers the mending of a hull the yard will not let go', () => {
    const hurt = tick({ ...lying('occator'), purse: 0, hull: 10 }, facts(0, 'ceres', 'parked', 2.77, 0));
    const offer = board(hurt, 'occator').find((o) => o.advance)!;
    let game = ok(payBerth(ok(accept(hurt, offer))));
    expect(castOffHold(game)).toMatch(/A yard must see her/);
    game = wait({ game: ok(repair(game, 'occator', 5)), fuel: 0, trail: [] }, 4 * HOUR).game;
    expect(castOffHold(game)).toBeUndefined();
  });
});

describe('T11: what a posting leaves you', () => {
  it('uses the same standard burn after a tank upgrade for both estimates and advances', () => {
    const game = { ...lying('shackleton'), purse: 0 };
    const fitted: Game = { ...game, upgrades: { tanks: 3 } };
    const job = firstOffers.find((o) => o.id === 'first-propellant')!;
    expect(estimate(fitted, job).fuel).toBe(estimate(game, job).fuel);
    const advance = (g: Game) => board(g, 'shackleton', 0).find((o) => o.advance)?.advance;
    expect(advance(game)).toBeGreaterThan(0);
    expect(advance(fitted)).toBe(advance(game));
  });
  it('says the fuel, wages and provisions of the crossing within a tenth of what the planner and the ledger say', () => {
    const game = { ...lying('shackleton', 7, DEC_2026), purse: 9_000 };
    const offer = board(game, 'shackleton').find((o) => o.id === 'first-propellant')!;
    const sums = estimate(game, offer);
    const loaded = ok(load(ok(accept(game, offer)), offer.id));
    const course = lay('moon', 'mars', DEC_2026, 1, loaded);
    if (typeof course === 'string') throw new Error(course);
    const days = (course.arrival - course.departure) / DAY;
    const fuel = (course.fuelUsed / 1000) * towns.shackleton.fuelPerTonne;
    const wages = 34 * days;
    const provisions = 5 * days * towns.shackleton.provisionsPerHeadDay;
    const kept = sums.pay - fuel - wages - provisions;
    expect(sums.days / days).toBeCloseTo(1, 1);
    expect(Math.abs(sums.fuel - fuel) / fuel).toBeLessThan(0.15);
    expect(Math.abs(sums.wages - wages) / wages).toBeLessThan(0.02);
    expect(Math.abs(sums.leaves - kept) / kept).toBeLessThan(0.1);
    expect(sums.leaves).toBe(sums.pay - sums.fuel - sums.wages - sums.provisions);
    expect(sums.pay).toBe(Math.round(2_250 * 1.06));
  });
});

it('hands over everything for this port with one signature, for the same money as one by one', () => {
  const both = ['first-machinery', 'first-survey'].map((id) => firstOffers.find((o) => o.id === id)!);
  let game = lying();
  for (const offer of both) game = ok(accept(game, offer));
  game = ok(loadAll(game));
  const there = sailTo(game, 'shackleton', 2);
  expect(forHere(there)).toHaveLength(2);
  const one = both.reduce((g, { id }) => ok(handOver(g, id)), there);
  const made = handOverAll(there);
  expect('say' in made && made.say).toMatch(/^Paid [\d,]+ cr for both jobs/m);
  const all = ok(made);
  expect(all.purse).toBe(one.purse);
  expect(all.jobs).toEqual([]);
  expect(all.ledger.filter((r) => r.kind === 'Freight' || r.kind === 'Fare')).toHaveLength(one.ledger.filter((r) => r.kind === 'Freight' || r.kind === 'Fare').length);
  expect(handOverAll(all)).toEqual({ no: 'Nothing aboard is for this port.' });
});
