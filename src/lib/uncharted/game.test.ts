import { magpie } from './ship';
import { describe, expect, it } from 'vitest';
import type { GameFacts } from '../flight/deck-profile';
import { holdsTrue, round, rumoursAt, ROUNDS_A_CALL } from './bar';
import { feed, finishWork, make, patch } from './bench';
import { assay, buyClaim, dig, listing, sellBack, settleDigs, siteOf, sites, trueReserve, trip } from './claims';
import { dismiss, hire, hires, looking, skill, wagesPerDay } from './crew';
import { answerSignal, cameAboard, castOffHold, courseHold, courseWarning, feeDue, massOf, newGame, stoodIn, tick, wentAshore } from './game';
import { buy, freePods, quoteBuy, quoteSell, sell, stow, usedPods } from './goods';
import { berthFee, buyFuel, buyProvisions, daysAboard, fuelQuote, payBerth, payCrew, rename } from './harbour';
import { accept, board, cancel, estimate, firstOffers, handOver, jobHold, load, settlement } from './jobs';
import { OPENING_PURSE } from './money';
import { stowage } from './pods';
import { answers, drawMeeting, fight, payToll, run } from './raiders';
import { readGame } from './save';
import { chapterOf, firstBriefing, orders, unread, readCard, leaveStory } from './story';
import { chapters } from './story-script';
import { DAY, HOUR, townIds, type Did, type Game } from './types';
import { offerOf, sheet } from './upgrades';
import { buyCraft, fitDrill, repair, upgrade } from './yard';

const ok = (d: Did): Game => {
  if ('no' in d) throw new Error(d.no);
  return d.game;
};
const refusal = (d: Did) => ('no' in d ? d.no : undefined);
const at = (elapsed: number, world: string, phase = 'arrived', au = 1, fuel = 6_000): GameFacts => ({ elapsed, world, phase, au, fuel });
/** A game lying at a port, with the call open. */
const lying = (world = 'earth', seed = 7) => tick(newGame(seed), at(0, world, 'parked'));
const balance = (game: Game) => OPENING_PURSE + game.ledger.reduce((n, r) => n + r.amount, 0);

describe('the opening', () => {
  it('starts with the purse, four officers, a shuttle for cargo and one for people, two big containers and the story at chapter 1', () => {
    const game = newGame(1);
    expect(game.purse).toBe(OPENING_PURSE);
    expect(game.crew.map((m) => m.station)).toEqual(['helm', 'tactical', 'operations', 'engineer']);
    expect(wagesPerDay(game)).toBe(34);
    expect(game.craft).toEqual([{ kind: 'wren', name: 'Wren One' }, { kind: 'lark', name: 'Lark One' }]);
    // Her own to sell, for nothing paid: each fills one container of four places.
    expect(game.hold).toEqual([{ goods: 'machinery', pods: 8 }]);
    expect(stowage(game.hold, 0).flat().map((pod) => pod.size)).toEqual([4, 4]);
    // Selling them is a trade, and not the first ore we ever dug.
    const sold = ok(sell(lying('moon'), 'shackleton', 'machinery', 8));
    expect(sold.tally.oreSold).toBe(0);
    expect(sold.ledger[0].kind).toBe('Trade');
    expect(chapterOf(game)?.title).toBe('Papers');
    expect(sheet(game)).toMatchObject({ pods: 32, cabins: 4, tankKg: 12_000, drives: [1, 1.5], provisionsDays: 120, cradles: 2, hullPoints: 60 });
  });
  it('weighs her frame, her load and the heads aboard', () => {
    const game = newGame(1);
    expect(massOf(game)).toEqual({ dryKg: 8_000, tankKg: 12_000, cargoKg: 5 * 110 + 8 * 50, trim: 1.07 });
    const loaded = { ...game, hold: stow([], 'food', 10, 800) };
    expect(massOf(loaded).cargoKg).toBe(5 * 110 + 10 * 50);
  });
  it('opens a call when she lies at a port, and the same reading changes nothing', () => {
    const game = lying();
    expect(game.call).toMatchObject({ town: 'highport', berthPaid: false });
    expect(tick(game, at(10, 'earth', 'parked'))).toBe(game);
    expect(game.tally.crossings).toBe(0);
  });
  it('survives the save: what is written is what is read', () => {
    let game = lying();
    game = ok(accept(game, firstOffers[0]));
    game = ok(buy(game, 'highport', 'machinery', 3));
    const back = readGame(JSON.parse(JSON.stringify(game)));
    expect(back).toEqual(JSON.parse(JSON.stringify(game)));
    expect(readGame({ ...game, purse: -5 })).toBeUndefined();
    expect(readGame('nonsense')).toBeUndefined();
  });
});

describe('the harbour office', () => {
  it('halves the berth at Highport while Sefa is aboard, and takes it once a call', () => {
    const game = lying();
    expect(berthFee(game, 'highport')).toBe(30);
    const paid = ok(payBerth(game));
    expect(paid.purse).toBe(OPENING_PURSE - 30);
    expect(refusal(payBerth(paid))).toMatch(/paid for this call/);
    expect(berthFee({ ...game, crew: game.crew.filter((m) => m.station !== 'operations') }, 'highport')).toBe(60);
  });
  it('fills as far as the purse goes and says so', () => {
    const game = { ...lying(), purse: 300 };
    const q = fuelQuote(game, 'highport', 400);
    expect(q).toMatchObject({ kg: 3_333, cost: 300, partial: true });
    expect(ok(buyFuel(game, 'highport', q.kg)).purse).toBe(0);
    expect(refusal(buyFuel({ ...game, purse: 10 }, 'highport', 1_000))).toMatch(/80 cr short/);
  });
  it('sells stores by the head and the day, up to her limit', () => {
    const game = lying();
    expect(daysAboard(game)).toBe(2);
    const full = ok(buyProvisions(game, 'highport'));
    expect(daysAboard(full)).toBe(120);
    expect(game.purse - full.purse).toBe(118 * 5 * 2);
    expect(refusal(buyProvisions(full, 'highport'))).toMatch(/stores are full/);
    const six = { ...game, cabins: [{ job: 'x', kind: 'clerk' as const, heads: 1 }] };
    expect(ok(buyProvisions(six, 'highport', 10)).provisions).toBe(60);
  });
  it('renames her free once, then for a fee, and refuses a bad name', () => {
    const game = lying();
    const once = ok(rename(game, '  Second   Chance '));
    expect(once.name).toBe('Second Chance');
    expect(once.purse).toBe(game.purse);
    expect(ok(rename(once, 'Third Time')).purse).toBe(game.purse - 50);
    expect(refusal(rename(game, 'X'))).toMatch(/at least 2/);
    expect(refusal(rename(game, 'A name far too long for a hull'))).toMatch(/24 characters/);
    expect(refusal(rename(game, '<b>'))).toMatch(/Letters/);
  });
});

describe('the exchange', () => {
  it('asks more than it gives, and moves against a large deal', () => {
    const game = lying();
    const one = quoteBuy(game, 'highport', 'machinery', 1)!;
    const twenty = quoteBuy(game, 'highport', 'machinery', 20)!;
    expect(twenty).toBeGreaterThan(one * 20);
    expect(quoteSell(game, 'shackleton', 'machinery', 1)!).toBeGreaterThan(one);
    expect(quoteBuy(game, 'highport', 'ice', 1)).toBeUndefined();
    expect(quoteSell(game, 'highport', 'machinery', 1)).toBeUndefined();
  });
  it('books a deal once, keeps the cost, and never sells a job’s goods', () => {
    let game: Game = { ...lying(), hold: [] };
    game = ok(buy(game, 'highport', 'machinery', 10));
    expect(usedPods(game)).toBe(10);
    expect(game.purse).toBe(balance(game));
    game = { ...game, hold: stow(game.hold, 'machinery', 5, 0, 'job-1') };
    expect(refusal(sell(game, 'shackleton', 'machinery', 12))).toMatch(/10 pods of your own/);
    const sold = ok(sell(game, 'shackleton', 'machinery', 10));
    expect(sold.hold).toEqual([{ goods: 'machinery', pods: 5, job: 'job-1' }]);
    expect(sold.purse).toBeGreaterThan(OPENING_PURSE);
    expect(sold.purse).toBe(balance(sold));
    expect(refusal(buy(game, 'highport', 'food', 99))).toMatch(/room for 17 more/);
  });
  it('makes every listed run pay for itself in one direction', () => {
    const game = lying();
    for (const from of townIds)
      for (const to of townIds) {
        if (from === to) continue;
        for (const goods of ['machinery', 'food', 'propellant', 'ice', 'metals', 'hydrate'] as const) {
          const cost = quoteBuy(game, from, goods, 10);
          const gain = quoteSell(game, to, goods, 10);
          if (cost === undefined || gain === undefined) continue;
          // No pair of ports is a money pump both ways.
          const back = quoteBuy(game, to, goods, 10);
          if (back !== undefined) expect(quoteSell(game, from, goods, 10) ?? 0).toBeLessThan(back);
        }
      }
  });
});

describe('jobs', () => {
  it('keeps the first assignments on the board until they are taken', () => {
    const game = lying();
    const ids = board(game, 'highport').map((o) => o.id);
    expect(ids).toContain('first-survey');
    expect(ids).toContain('first-machinery');
    expect(board({ ...game, at: 40 * DAY }, 'highport').map((o) => o.id)).toContain('first-survey');
    const taken = ok(accept(game, firstOffers[0]));
    expect(board(taken, 'highport').map((o) => o.id)).not.toContain('first-survey');
    expect(board(game, 'highport')).toEqual(board(game, 'highport'));
  });
  it('is accepted, loaded, carried and paid once', () => {
    let game: Game = { ...lying(), hold: [] };
    const offer = firstOffers[1];
    game = ok(accept(game, offer));
    expect(refusal(accept(game, offer))).toMatch(/taken/);
    game = ok(load(game, offer.id));
    expect(usedPods(game)).toBe(12);
    expect(game.busy?.what).toMatch(/Loading/);
    expect(refusal(load(game, offer.id))).toMatch(/aboard already/);
    expect(refusal(handOver(game, offer.id))).toMatch(/Shackleton/);
    game = tick(game, at(2 * HOUR, 'earth', 'accelerating'));
    game = tick(game, at(DAY, 'moon'));
    const before = game.purse;
    game = ok(handOver(game, offer.id));
    // The posting says 1,000 cr, and Sefa at Operations adds 6% to it.
    expect(game.purse).toBe(before + 1_060);
    expect(usedPods(game)).toBe(0);
    expect(refusal(handOver(game, offer.id))).toMatch(/No such job/);
    expect(game.purse).toBe(balance(game));
  });
  it('says the one reason a job cannot be taken', () => {
    const game = lying();
    const full = { ...game, hold: stow([], 'food', magpie.pods - 5, 0) };
    expect(jobHold(full, firstOffers[1])).toMatch(/needs 12 free pods and you have 5/);
    const cabins = { ...game, cabins: [{ job: 'x', kind: 'miners' as const, heads: 3 }] };
    expect(jobHold(cabins, firstOffers[0])).toMatch(/No cabin free/);
    const three = { ...game, jobs: [1, 2, 3].map((n) => ({ ...firstOffers[1], id: 'j' + n, pods: 1, taken: 0, loaded: true })) };
    expect(jobHold(three, firstOffers[0])).toMatch(/Three jobs/);
    // Her store room holds 120 days: no crossing between the four ports is past it on any date.
    expect(jobHold(game, { ...firstOffers[4], from: 'highport', pods: 5 })).toBeUndefined();
  });
  it('takes 2% a day off a late job and never more than half', () => {
    const game = { ...lying('moon'), at: 0 };
    const job = { ...firstOffers[1], taken: 0, loaded: true };
    const on = (day: number) => settlement({ ...game, at: day * DAY, call: { town: 'shackleton' as const, since: 0, berthPaid: true, rounds: 0 } }, job);
    expect(on(4).late).toBe(0);
    expect(on(9)).toMatchObject({ late: 5, share: 0.9 });
    expect(on(80).share).toBe(0.5);
  });
  it('tips a party whose wish was met', () => {
    let game = lying();
    game = ok(load(ok(accept(game, firstOffers[0])), 'first-survey'));
    game = tick(tick(game, at(HOUR, 'earth', 'accelerating')), at(DAY, 'moon'));
    const sum = settlement(game, game.jobs[0]);
    expect(sum.tip).toBe(Math.round(sum.base * 0.15));
    const cramped = { ...game, hold: stow([], 'food', magpie.pods - 1, 0) };
    expect(settlement(cramped, cramped.jobs[0]).tip).toBe(0);
  });
  it('gives a job back at its port for nothing either way', () => {
    let game = lying();
    game = ok(load(ok(accept(game, firstOffers[1])), 'first-machinery'));
    game = ok(cancel(game, 'first-machinery'));
    // Only its own pods go back. The machinery she began with is hers.
    expect(game.hold).toEqual(newGame().hold);
    expect(game.purse).toBe(OPENING_PURSE);
    expect(board(game, 'highport').map((o) => o.id)).toContain('first-machinery');
  });
  it('never strands her: an empty purse and empty tanks find a job paid in advance', () => {
    const game = { ...lying('ceres'), purse: 12 };
    const offers = board(game, 'occator', 300);
    expect(offers[0].advance).toBeGreaterThan(0);
    const taken = ok(accept(game, offers[0]));
    expect(taken.purse).toBe(12 + offers[0].advance!);
    // Full tanks and nothing owed: she can go. Full tanks and no money for the berth: she cannot.
    expect(board({ ...game, call: { ...game.call!, berthPaid: true } }, 'occator', 12_000)[0].advance).toBeUndefined();
    expect(board(game, 'occator', 12_000)[0].advance).toBeGreaterThan(0);
  });
  it('shows what a job costs and leaves', () => {
    const e = estimate(lying('moon'), firstOffers[2]);
    expect(e.wages).toBeGreaterThan(800);
    expect(e.leaves).toBe(e.pay - e.fuel - e.wages - e.provisions);
    expect(e.leaves).toBeGreaterThan(500);
  });
});

describe('the clock', () => {
  it('runs wages by the day and stores only under way', () => {
    let game = lying();
    game = tick(game, at(2 * DAY, 'earth', 'parked'));
    expect(game.owed).toBeCloseTo(68, 5);
    expect(game.provisions).toBe(10);
    game = tick({ ...ok(payBerth(game)) }, at(2 * DAY + 60, 'earth', 'accelerating'));
    expect(game.call).toBeUndefined();
    expect(game.ledger[0]).toMatchObject({ kind: 'Wages', amount: -68 });
    game = tick(game, at(3 * DAY + 60, 'earth', 'coasting'));
    expect(game.provisions).toBeCloseTo(5, 3);
    expect(game.short).toBe(false);
    game = tick(game, at(5 * DAY, 'moon', 'coasting'));
    expect(game.provisions).toBe(0);
    expect(game.short).toBe(true);
    expect(skill(game, 'operations')).toBe(2);
    game = tick(game, at(5 * DAY + HOUR, 'moon'));
    expect(game.short).toBe(false);
    expect(game.call?.town).toBe('shackleton');
    expect(game.tally.crossings).toBe(1);
    expect(game.ledger.filter((r) => r.kind === 'Wages')).toHaveLength(2);
    expect(game.purse).toBe(balance(game));
  });
  it('settles a long absence once', () => {
    const away = tick(tick(lying(), at(60, 'earth', 'accelerating')), at(30 * DAY, 'mars'));
    const wages = away.ledger.filter((r) => r.kind === 'Wages');
    expect(wages).toHaveLength(1);
    expect(wages[0].amount).toBe(-1_020);
    expect(tick(away, at(30 * DAY + 5, 'mars'))).toBe(away);
  });
  it('keeps wages owed when the purse is empty, and the crew at the berth', () => {
    let game = tick({ ...lying(), purse: 100 }, at(60, 'earth', 'accelerating'));
    game = tick(game, at(10 * DAY, 'moon'));
    expect(game.purse).toBe(0);
    expect(game.owed).toBeCloseTo(240, 0);
    game = { ...game, call: { ...game.call!, berthPaid: true } };
    expect(castOffHold(game)).toMatch(/owed 240 cr and will not cast off/);
    expect(refusal(payCrew(game))).toMatch(/purse is empty/);
    const paid = ok(payCrew({ ...game, purse: 500 }));
    expect(paid.owed).toBe(0);
    expect(castOffHold(paid)).toBeUndefined();
  });
  it('holds her for an unpaid berth, work on the slip, and a course past her stores', () => {
    const game = lying();
    expect(castOffHold(game)).toMatch(/30 cr in docking fees.*Highport/);
    // The planner's own key pays it, while nothing else keeps her and the purse covers it.
    expect(feeDue(game)).toBe(30);
    expect(feeDue({ ...game, purse: 29 })).toBeUndefined();
    expect(feeDue({ ...game, busy: { what: 'Loading', until: game.at + 60 } } as typeof game)).toBeUndefined();
    const paid = ok(payBerth(game));
    expect(castOffHold(paid)).toBeUndefined();
    expect(feeDue(paid)).toBeUndefined();
    const slip = ok(upgrade({ ...paid, purse: 9_000 }, 'highport', 'hold'));
    expect(castOffHold(slip)).toMatch(/On the slip: .*6 hours more/);
    expect(castOffHold(tick(slip, at(6 * HOUR + 1, 'earth', 'parked')))).toBeUndefined();
    const ask = { from: 'mars', to: 'ceres', seconds: 121 * DAY, fuelKg: 9_000 };
    expect(courseHold(paid, ask)).toBe('121 days, and she carries food for 120. One more pod of food in the hold would cover it.');
    expect(courseHold(paid, { ...ask, seconds: 116 * DAY })).toBeUndefined();
    // A world with no port: she must carry the way back.
    expect(courseHold(paid, { from: 'ceres', to: 'jupiter', seconds: 77 * DAY, fuelKg: 9_000 })).toBe(
      'No port at Jupiter: she carries stores for the way back too. 154 days, and she carries provisions for 120.',
    );
    expect(courseWarning(paid, { ...ask, to: 'mars', seconds: 26 * DAY })).toMatch(/short 24 days of provisions for Phobos Yard/);
  });
});

describe('the yard and the bench', () => {
  it('fits a tier for money and hours, and changes her numbers', () => {
    const game = { ...ok(payBerth(lying())), purse: 20_000 };
    const offer = offerOf(game, 'highport', 'hold');
    const fitted = ok(upgrade(game, 'highport', 'hold'));
    expect(game.purse - fitted.purse).toBe(offer.price);
    expect(sheet(fitted).pods).toBe(offer.to);
    expect(sheet(fitted).dryKg).toBe(8_000 + offer.addsKg!);
    expect(fitted.tally.refits).toBe(1);
    expect(refusal(upgrade({ ...game, purse: 5 }, 'highport', 'hold'))).toMatch(/short/);
  });
  it('lets the outfitter fit Operations and Engineering only, and Shackleton no tier 3', () => {
    const game = { ...lying('ceres'), purse: 90_000 };
    expect(offerOf(game, 'occator', 'drive').hold).toMatch(/Operations and Engineering only/);
    expect(offerOf(game, 'occator', 'hold').hold).toBeUndefined();
    expect(offerOf({ ...game, upgrades: { hold: 1 } }, 'occator', 'hold').hold).toMatch(/job for a yard/);
    expect(offerOf({ ...game, upgrades: { drive: 2 } }, 'shackleton', 'drive').hold).toMatch(/Highport or Phobos Yard/);
  });
  it('mends by the point', () => {
    const game = { ...lying(), hull: 40 };
    const mended = ok(repair(game, 'highport'));
    expect(mended.hull).toBe(60);
    expect(game.purse - mended.purse).toBe(160);
    expect(refusal(repair(mended, 'highport'))).toMatch(/sound/);
  });
  it('sells a craft where there is a cradle, and a drill pack for the Wren', () => {
    const full = { ...lying('moon'), purse: 20_000 };
    expect(refusal(buyCraft(full, 'shackleton', 'wren'))).toMatch(/where would you hang her/);
    const game = { ...full, craft: full.craft.slice(0, 1) };
    const two = ok(buyCraft(game, 'shackleton', 'wren'));
    expect(two.craft).toHaveLength(2);
    expect(game.purse - two.purse).toBe(1_260);
    expect(refusal(buyCraft(two, 'shackleton', 'wren'))).toMatch(/cradles are taken/);
    const drill = ok(fitDrill(game, 'shackleton', 0));
    expect(drill.craft[0].pack).toBe('drill');
    expect(game.purse - drill.purse).toBe(500);
  });
  it('makes a patch plate from metal in the bunker, and says why it cannot make the rest', () => {
    let game = { ...lying(), hold: stow([], 'metals', 2, 200), hull: 50 };
    expect(refusal(make(game, 'patch'))).toMatch(/Needs 30 kg of metal/);
    game = ok(feed(game, 'metals', 1));
    expect(refusal(make(game, 'plating'))).toMatch(/tooling 2/);
    expect(refusal(make(game, 'harvester'))).toMatch(/second fabricator line/);
    game = ok(make(game, 'patch'));
    expect(refusal(make(game, 'decoy'))).toMatch(/line is busy/);
    game = finishWork({ ...game, at: game.at + 3 * HOUR });
    expect(game.bench.patches).toBe(1);
    game = ok(patch(game));
    expect(game.hull).toBe(55);
  });
});

describe('the crew', () => {
  it('hires into a free bunk, replaces an officer, and stops at six', () => {
    let game = lying();
    const officer = (station: string) => ['helm', 'tactical', 'operations', 'engineer'].includes(station);
    const first = hires.find((p) => p.town === 'highport' && !officer(p.station))!;
    game = ok(hire({ ...game, ashore: { highport: [first.id] } }, 'highport', first.id));
    expect(game.crew).toHaveLength(5);
    expect(wagesPerDay(game)).toBe(34 + first.wage);
    const better = hires.find((p) => officer(p.station))!;
    const swapped = ok(hire({ ...lying(), ashore: { highport: [better.id] } }, 'highport', better.id));
    expect(swapped.crew).toHaveLength(4);
    expect(swapped.crew.filter((m) => m.station === better.station).map((m) => m.id)).toEqual([better.id]);
    game = { ...game, crew: [...game.crew, { id: 'x', name: 'X', station: 'steward', skill: 1, wage: 5, work: 0 }] };
    const more = looking(game, 'highport').find((p) => !['helm', 'tactical', 'operations', 'engineer'].includes(p.station));
    if (more) expect(refusal(hire(game, 'highport', more.id))).toMatch(/bunks are taken/);
  });
  it('lets somebody go with what they are owed, and finds them at that port again', () => {
    let game = { ...lying(), owed: 34 };
    game = ok(dismiss(game, 'highport', 'dov-marchetti'));
    expect(game.crew).toHaveLength(3);
    expect(game.ledger[0]).toMatchObject({ kind: 'Wages', amount: -8 });
    expect(looking(game, 'highport').map((p) => p.id)).toContain('dov-marchetti');
  });
});

describe('claims', () => {
  it('lists sixteen sites with a true reserve inside the paper, but for the two that beat it', () => {
    expect(sites).toHaveLength(16);
    for (const seed of [1, 2, 3, 99]) {
      const better = sites.filter((s) => trueReserve({ seed }, s) > s.reserve[1]);
      expect(better.map((s) => s.id).sort()).toEqual(['kerwan-shelf', 'lantern-rock']);
      for (const s of sites.filter((x) => !x.better)) {
        expect(trueReserve({ seed }, s)).toBeGreaterThanOrEqual(s.reserve[0]);
        expect(trueReserve({ seed }, s)).toBeLessThanOrEqual(s.reserve[1]);
      }
    }
  });
  it('offers three or four sites, one always small enough to start with', () => {
    for (const day of [0, 6, 12, 60, 300]) {
      const list = listing({ ...lying('ceres'), at: day * DAY });
      expect(list.length).toBeGreaterThanOrEqual(3);
      expect(list.length).toBeLessThanOrEqual(4);
      expect(list.some((s) => s.grade === 'D')).toBe(true);
    }
  });
  it('assays for a fee without moving the truth, and sells a deed once', () => {
    let game = { ...lying('ceres'), purse: 30_000 };
    const s = listing(game).find((x) => x.grade === 'D')!;
    const real = trueReserve(game, s);
    game = ok(assay(game, s.id));
    expect(game.assays[s.id].low).toBe(Math.round(real * 0.9));
    expect(trueReserve(game, s)).toBe(real);
    expect(refusal(assay(game, s.id))).toMatch(/has been assayed/);
    game = ok(buyClaim(game, s.id));
    expect(game.deeds).toHaveLength(1);
    expect(refusal(buyClaim(game, s.id))).toMatch(/yours already/);
    expect(listing(game).some((x) => x.id === s.id)).toBe(false);
    expect(game.purse).toBe(30_000 + game.ledger.reduce((n, r) => n + r.amount, 0));
  });
  it('digs with a drill pack until the hold is full, and never more than is there', () => {
    let game: Game = { ...lying('ceres'), purse: 30_000, hold: [] };
    const s = siteOf('haulani-rim')!;
    game = { ...game, deeds: [{ site: s.id, day: 0, price: s.price, taken: 0, state: 'held' }] };
    expect(refusal(dig(game, 0, s.id))).toMatch(/needs a drill pack/);
    game = ok(fitDrill(game, 'occator', 0));
    game = ok(dig(game, 0, s.id));
    expect(trip(game, game.craft[0], s)).toMatchObject({ pods: 2, hours: 3, aDay: 16 });
    game = settleDigs({ ...game, at: game.at + 3 * HOUR + 1 });
    expect(usedPods(game)).toBe(2);
    game = settleDigs({ ...game, at: game.at + 10 * DAY });
    expect(freePods(game)).toBe(0);
    expect(game.craft[0].away).toBeUndefined();
    expect(game.deeds[0].taken).toBe(magpie.pods);
    expect(game.tally.dug).toBe(magpie.pods);
    const sold = ok(sell(game, 'occator', 'ice', 20));
    expect(sold.tally.oreSold).toBe(20);
    expect(sold.ledger[0].kind).toBe('Ore');
  });
  it('hands a deed back for 60% of what is left, and an empty one for nothing', () => {
    const game = lying('ceres');
    const s = siteOf('dantu-flats')!;
    const held = { ...game, deeds: [{ site: s.id, day: 0, price: s.price, taken: 0, state: 'held' as const }] };
    const back = ok(sellBack(held, s.id));
    expect(back.purse).toBeGreaterThan(game.purse);
    expect(back.purse - game.purse).toBeLessThan(s.price);
    const empty = { ...game, deeds: [{ site: s.id, day: 0, price: s.price, taken: 9_999, state: 'empty' as const }] };
    expect(ok(sellBack(empty, s.id)).purse).toBe(game.purse);
  });
});

describe('raiders', () => {
  const lane = (seed = 3): Game => ({ ...tick(lying('mars', seed), at(60, 'mars', 'accelerating')), at: 9 * DAY, hold: stow([], 'food', 20, 1_400) });
  it('never meets her inside 1.9 AU, and once a crossing outside it', () => {
    const game = lane();
    expect(drawMeeting(game, 1.6, true).meeting).toBeUndefined();
    const met = drawMeeting(game, 2.4, true);
    expect(met.meeting?.toll).toBeGreaterThanOrEqual(200);
    const after = ok(payToll(met));
    expect(drawMeeting({ ...after, at: after.at + 3 * DAY }, 2.6, true).meeting).toBeUndefined();
  });
  it('shows the odds it rolls, and loses pods, hull points or money, never the ship', () => {
    const met = drawMeeting(lane(), 2.4, true);
    const a = answers(met)!;
    expect(a.run).toBeGreaterThan(0.05);
    expect(a.fight).toBeLessThan(0.95);
    expect(a.runParts.reduce((n, [, p]) => n + p, 0) / 100).toBeCloseTo(a.run, 5);
    for (const outcome of [ok(run(met)), ok(run(met, 6)), ok(fight(met)), ok(payToll(met))]) {
      expect(outcome.meeting).toBeUndefined();
      expect(outcome.hull).toBeGreaterThanOrEqual(10);
      expect(outcome.purse).toBeGreaterThanOrEqual(0);
      expect(outcome.tally.meetings).toBe(1);
    }
    expect(ok(run(met))).toEqual(ok(run(met)));
    const poor = ok(payToll({ ...met, purse: 40 }));
    expect(poor.purse).toBe(0);
    expect(usedPods(poor)).toBe(10);
  });
  it('sends the story’s shadow on the Ceres run, and answers for a captain who does not', () => {
    let game: Game = { ...lane(), story: { chapter: 4, done: [], began: 0, read: 4, purse: 2_500 } };
    game = tick(game, at(9 * DAY + 2 * HOUR, 'mars', 'coasting', 2.3));
    // First they pick up the trail. With the radiators left open they are on her in a day.
    expect(game.meeting).toBeUndefined();
    expect(game.hunt?.meeting.id).toBe('raid-9');
    for (let hour = 3; game.hunt; hour++) game = tick(game, at(9 * DAY + hour * HOUR, 'mars', 'coasting', 2.3));
    expect(game.meeting).toBeDefined();
    expect(game.at).toBeLessThan(10.5 * DAY);
    const purse = game.purse;
    game = tick(game, at(game.at + 7 * HOUR, 'mars', 'coasting', 2.3));
    expect(game.meeting).toBeUndefined();
    expect(game.purse).toBeLessThan(purse);
    expect(castOffHold(game)).toBeUndefined();
  });
});

describe('the bar', () => {
  it('tells only what is true, three times a call, and never twice', () => {
    let game = ok(payBerth(lying()));
    for (const town of townIds) for (const r of rumoursAt(game, town)) expect(holdsTrue(game, r)).toBe(true);
    const heard: string[] = [];
    for (let i = 0; i < ROUNDS_A_CALL; i++) {
      game = ok(round(game));
      heard.push(game.rumours[0].id);
    }
    expect(new Set(heard).size).toBe(3);
    expect(game.purse).toBe(OPENING_PURSE - 30 - 60);
    expect(refusal(round(game))).toMatch(/three things/);
    expect(ok(round({ ...game, call: { ...game.call!, rounds: 0 } }, 'price')).rumours[0].kind).toBe('price');
  });
});

describe('the story', () => {
  it('ticks orders from what the game shows and turns the page', () => {
    let game = lying();
    expect(orders(game).map((o) => o.done)).toEqual([false, false, false, false, false]);
    expect(unread(game)?.kind).toBe('chapter');
    game = readCard(game);
    expect(unread(game)).toBeUndefined();
    game = stoodIn(wentAshore(game), 'harbour');
    game = ok(accept(game, firstOffers[1]));
    game = ok(load(game, 'first-machinery'));
    game = ok(payBerth(game));
    game = ok(buyProvisions(game, 'highport', 5));
    game = cameAboard(game);
    game = tick(game, at(2 * HOUR, 'earth', 'parked', 1, 1_500));
    expect(orders(game).map((o) => o.done)).toEqual([true, true, true, true, false]);
    game = tick(game, at(3 * HOUR, 'earth', 'accelerating', 1, 1_400));
    expect(chapterOf(game)?.title).toBe('Shakedown');
    game = tick(game, at(DAY + 3 * HOUR, 'moon', 'arrived', 1, 900));
    game = ok(handOver(game, 'first-machinery'));
    game = tick(game, at(DAY + 4 * HOUR, 'moon', 'arrived', 1, 900));
    expect(chapterOf(game)?.title).toBe('Red freight');
    expect(game.story?.done).toContain('2:wages');
  });
  it('does not ask for what can no longer be done', () => {
    let game: Game = { ...lying(), story: { chapter: 3, done: [], began: 0, read: 3, purse: 2_500 } };
    game = tick(tick(game, at(60, 'earth', 'accelerating')), at(26 * DAY, 'mars'));
    expect(orders(game).find((o) => o.id === 'mars-cargo')).toMatchObject({ done: false, skipped: true });
    game = tick(cameAboard(wentAshore(game)), at(26 * DAY + HOUR, 'mars'));
    expect(chapterOf(game)?.title).toBe('The long leg');
  });
  it('narrates the first two chapters briefly and the later ones in 35 to 75 words, and can be left', () => {
    expect(chapters).toHaveLength(13);
    for (const c of chapters) {
      const report = c.n === 1 ? firstBriefing(readCard(lying()))?.hint : undefined;
      const words = [c.card, report].filter(Boolean).join(' ').split(/\s+/).length;
      // A page is read over the ship or the counter, on a phone as well: two short paragraphs.
      expect(words, c.title).toBeGreaterThanOrEqual(35);
      expect(words, c.title).toBeLessThanOrEqual(c.n <= 2 ? 60 : 75);
    }
    const left = leaveStory(lying());
    expect(orders(left)).toEqual([]);
    expect(tick(left, at(DAY, 'earth', 'parked')).story).toBeNull();
  });
  it('relays the liner’s mail for a fee or a favour', () => {
    const game = { ...lying(), signal: { id: 'mail', at: 0 } };
    expect(answerSignal(game, 'fee').purse).toBe(OPENING_PURSE + 150);
    const owed = answerSignal(game, 'favour');
    expect(owed.favours).toEqual(['calliope']);
    const mars = tick(tick(owed, at(60, 'earth', 'accelerating')), at(27 * DAY, 'mars'));
    expect(mars.call?.berthPaid).toBe(true);
    expect(mars.favours).toEqual([]);
  });
});
