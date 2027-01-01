import { magpie } from './ship';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MIN_TOLL } from '../world/encounters';
import { leftIn, sellBack, sellBackHold, siteOf, sites, trueReserve } from './claims';
import { castOffHold, tick } from './game';
import { ownCost, ownPods, quoteSell, sell, stow } from './goods';
import {
  BIG_BUNKER, BUNKER, GUARD_DAYS, GUARD_FEE, JUMP_CHANCE, JUMP_DAYS, JUMP_NOTICE_DAYS, JUMP_SHARE, OUTPOST_HOURS, OUTPOST_PRICE, OUTPOST_RATE,
  addWork, buildOutpost, bunker, bunkerOf, collect, collectHold, guardHold, hireGuard, hoursToAnswer, outpostHold, outpostPrice, rateOf, riskOf,
  settleOutposts, takeLoss, warnings, workHold, works,
} from './outposts';
import { answers, fight, payToll, run } from './raiders';
import { loadHours } from './jobs';
import { readGame } from './save';
import { balance, facts, lying, ok, refusal, sailTo } from './test-kit';
import { DAY, HOUR, outpostWorks, type Deed, type Game, type Jump, type TownId } from './types';

// B6: an outpost on a claim. B7: the jumpers who come for what it digs.

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
const deedOf = (game: Game, id: string) => game.deeds.find((d) => d.site === id)!;
const held = (site: string): Deed => ({ site, day: 0, price: siteOf(site)!.price, taken: 0, state: 'held' });
/** Lying at a claims office with a full purse and the deeds named. */
const owner = (town: TownId, seed: number, ...ids: string[]): Game => ({ ...lying(town, seed), purse: 50_000, deeds: ids.map(held) });
/** The same game with its clock moved on, and every outpost brought up to it. */
const later = (game: Game, days: number) => settleOutposts({ ...game, at: game.at + days * DAY });
const standing = (game: Game, site: string) => later(ok(buildOutpost(game, site)), OUTPOST_HOURS / 24);

describe('B6: an outpost on a claim', () => {
  it('is ordered at a claims office for a site she holds, at a price by the grade of the ground, booked once', () => {
    expect(OUTPOST_PRICE).toEqual({ D: 900, C: 1_500, B: 2_400, A: 3_600 });
    for (const site of ['kerwan-shelf', 'dantu-flats', 'cold-harbour', 'the-long-pour']) {
      const game = owner('occator', 4, site);
      const built = ok(buildOutpost(game, site));
      const price = OUTPOST_PRICE[siteOf(site)!.grade];
      expect(outpostPrice(siteOf(site)!)).toBe(price);
      expect(game.purse - built.purse).toBe(price);
      expect(built.ledger[0]).toMatchObject({ kind: 'Claim', amount: -price, text: 'Outpost on ' + siteOf(site)!.name });
      expect(built.ledger.length - game.ledger.length).toBe(1);
      expect(balance(built) - balance(game)).toBe(-price);
      expect(deedOf(built, site).outpost).toMatchObject({ pods: 0, works: [], ready: game.at + OUTPOST_HOURS * HOUR });
      // She is not kept at the berth for it.
      expect(built.busy).toBeUndefined();
      expect(refusal(buildOutpost(built, site))).toMatch(/The builders are out at .* already\./);
      expect(refusal(buildOutpost(later(built, 1), site))).toMatch(/An outpost stands on .* already\./);
    }
  });
  it('is refused without a deed, away from a claims office, on empty ground and with a purse too small', () => {
    const game = owner('occator', 4, 'kerwan-shelf');
    expect(refusal(buildOutpost(game, 'dantu-flats'))).toBe('You hold no deed of Dantu Flats.');
    expect(refusal(buildOutpost({ ...owner('highport', 4, 'kerwan-shelf') }, 'kerwan-shelf'))).toBe('An outpost is ordered at a claims office.');
    const empty = { ...game, deeds: [{ ...held('kerwan-shelf'), taken: trueReserve(game, siteOf('kerwan-shelf')!), state: 'empty' as const }] };
    expect(refusal(buildOutpost(empty, 'kerwan-shelf'))).toBe('Kerwan Shelf is empty. Nobody builds on worked-out ground.');
    expect(refusal(buildOutpost({ ...game, purse: 500 }, 'kerwan-shelf'))).toMatch(/400 cr short/);
    expect(outpostHold(game, 'kerwan-shelf')).toBeUndefined();
    // Every claims office takes the order: the registrar's two and the table.
    for (const town of ['rheasilvia', 'pallas-freehold'] as const) expect(outpostHold(owner(town, 4, 'kerwan-shelf'), 'kerwan-shelf'), town).toBeUndefined();
  });
  it('sends builders for a deed without papers only from the table that sold it', () => {
    const loose = (town: TownId): Game => ({ ...owner(town, 4), deeds: [{ ...held('lantern-rock'), loose: true }] });
    expect(refusal(buildOutpost(loose('occator'), 'lantern-rock'))).toBe('The registrar has no record of that deed. The table at Pallas Freehold sends builders for it.');
    const built = standing(loose('pallas-freehold'), 'lantern-rock');
    expect(deedOf(built, 'lantern-rock').outpost).toBeDefined();
    expect(refusal(addWork({ ...built, call: { ...built.call!, town: 'rheasilvia' } }, 'lantern-rock', 'drill'))).toMatch(/The registrar has no record/);
    expect(deedOf(ok(addWork(built, 'lantern-rock', 'drill')), 'lantern-rock').outpost!.works).toEqual(['drill']);
  });
  it('takes twelve hours to build, then digs six pods a day into a bunker of twenty-four and stops when it is full', () => {
    const site = 'dantu-flats';
    const built = ok(buildOutpost(owner('occator', 4, site), site));
    expect(bunker(built, deedOf(built, site))).toMatchObject({ pods: 0, size: BUNKER, pace: OUTPOST_RATE + ' pods a day', building: true, hoursToStand: OUTPOST_HOURS, full: false });
    expect(deedOf(later(built, 0.49), site).outpost!.pods).toBe(0);
    const pods = (days: number) => deedOf(later(built, OUTPOST_HOURS / 24 + days), site).outpost!.pods;
    expect(pods(0)).toBe(0);
    expect(pods(1)).toBe(6);
    expect(pods(2.5)).toBe(15);
    expect(pods(4)).toBe(BUNKER);
    expect(pods(40)).toBe(BUNKER);
    const full = later(built, 40);
    expect(bunker(full, deedOf(full, site))).toMatchObject({ pods: 24, full: true, building: false });
    // What is in the bunker has come out of the ground.
    expect(deedOf(full, site).taken).toBe(24);
    expect(leftIn(full, deedOf(full, site))).toBe(trueReserve(full, siteOf(site)!) - 24);
  });
  it('digs the same however often the clock is told: one step of ten days, or a thousand small ones', () => {
    const site = 'cold-harbour';
    const built = ok(addWork(ok(buildOutpost(owner('occator', 9, site), site)), site, 'bunker'));
    const once = later(built, 9.3);
    let stepped = built;
    for (let i = 0; i < 930; i++) stepped = later(stepped, 0.01);
    expect(deedOf(stepped, site).outpost!.pods).toBe(deedOf(once, site).outpost!.pods);
    expect(deedOf(stepped, site).taken).toBe(deedOf(once, site).taken);
    expect(deedOf(once, site).outpost!.pods).toBe(Math.floor((9.3 - 0.5) * OUTPOST_RATE + 1e-6));
  });
  it('stops when the ground is empty, says so once, and keeps what it dug', () => {
    const site = 'haulani-rim';
    const game = owner('occator', 1, site);
    const all = trueReserve(game, siteOf(site)!);
    const nearly = { ...game, deeds: [{ ...held(site), taken: all - 10 }] };
    const dug = later(standing(nearly, site), 30);
    expect(deedOf(dug, site)).toMatchObject({ taken: all, state: 'empty' });
    expect(deedOf(dug, site).outpost!.pods).toBe(10);
    expect(dug.log.filter((n) => /has dug the site out/.test(n.text))).toHaveLength(1);
    expect(later(dug, 30).log.filter((n) => /has dug the site out/.test(n.text))).toHaveLength(1);
    expect(ok(collect(dug, site)).hold).toEqual(stow([], 'ice', 10));
  });
  it('has four works: a tug is told of below, a second drill doubles the rate, a bigger bunker holds sixty, a beacon lowers the risk a step. Each once', () => {
    expect([...outpostWorks]).toEqual(['drill', 'bunker', 'beacon', 'tug']);
    const site = 'tin-kettle';
    const base = standing(owner('occator', 4, site), site);
    expect(refusal(addWork(owner('occator', 4, site), site, 'drill'))).toBe('No outpost stands on Tin Kettle.');
    expect(riskOf(deedOf(base, site))).toBe('raided');
    let game = base;
    for (const work of outpostWorks.filter((w) => w !== 'tug')) {
      const before = game;
      game = ok(addWork(game, site, work));
      expect(before.purse - game.purse).toBe(works[work].price);
      expect(game.ledger[0]).toMatchObject({ kind: 'Claim', amount: -works[work].price });
      expect(refusal(addWork(game, site, work))).toBe('Tin Kettle has one already.');
      expect(workHold(game, site, work)).toBe('Tin Kettle has one already.');
    }
    const o = deedOf(game, site).outpost!;
    expect(rateOf(o)).toBe(2 * OUTPOST_RATE);
    expect(bunkerOf(o)).toBe(BIG_BUNKER);
    expect(riskOf(deedOf(game, site))).toBe('watched');
    expect(deedOf(later(game, 2), site).outpost!.pods).toBe(24);
    expect(deedOf(later(game, 5), site).outpost!.pods).toBe(BIG_BUNKER);
    expect(refusal(addWork({ ...base, call: undefined }, site, 'drill'))).toBe('Works are ordered at a claims office.');
    // A beacon on a watched site makes it quiet, and a quiet one stays quiet.
    const watched = ok(addWork(standing(owner('occator', 4, 'yalode-deep'), 'yalode-deep'), 'yalode-deep', 'beacon'));
    expect(riskOf(deedOf(watched, 'yalode-deep'))).toBe('quiet');
  });
  it('is collected when she lies at the world of the site: into free pods, her own goods at no cost, with loading time', () => {
    const site = 'dantu-flats';
    // Twelve pods of food are in the way, so the hold takes twenty of the twenty-four.
    const filled = later(standing(owner('occator', 4, site), site), 10),
      full = { ...filled, hold: stow([], 'food', magpie.pods - 20, 300) };
    expect(collectHold(full, site)).toBeUndefined();
    const taken = ok(collect(full, site));
    expect(ownPods(taken, 'hydrate')).toBe(20);
    expect(ownCost(taken, 'hydrate')).toBe(0);
    expect(deedOf(taken, site).outpost!.pods).toBe(4);
    expect(taken.tally.dug - full.tally.dug).toBe(20);
    expect(taken.purse).toBe(full.purse);
    // Twenty pods are three hours for a crew of average hands, less with a good officer at Operations.
    expect(taken.busy!.until - taken.at).toBe(loadHours(full, { pods: 20, heads: 0 }) * HOUR);
    expect(loadHours(full, { pods: 20, heads: 0 })).toBeLessThanOrEqual(3);
    expect(taken.busy!.what).toBe('Bringing ore up from Dantu Flats');
    expect(castOffHold({ ...taken, call: { ...taken.call!, berthPaid: true } })).toMatch(/Bringing ore up from Dantu Flats/);
    expect(refusal(collect(taken, site))).toBe('The hold is full.');
    // They sell like anything she dug herself.
    const sold = ok(sell(taken, 'occator', 'hydrate', 20));
    expect(sold.purse).toBeGreaterThan(taken.purse);
    expect(ok(collect(sold, site)).hold).toEqual(stow(full.hold, 'hydrate', 4));
    // And the outpost goes on digging what the ground still holds.
    expect(deedOf(later(ok(collect(sold, site)), 2), site).outpost!.pods).toBe(12);
  });
  it('is not collected from another world, from an empty bunker or with nothing built', () => {
    const site = 'dantu-flats';
    const full = later(standing(owner('occator', 4, site), site), 10);
    const away = sailTo({ ...full, call: { ...full.call!, berthPaid: true } }, 'phobos-yard', 34);
    expect(refusal(collect(away, site))).toBe('She must lie at Ceres to bring it up.');
    expect(refusal(collect(standing(owner('occator', 4, site), site), site))).toBe('The bunker at Dantu Flats is empty.');
    expect(refusal(collect(owner('occator', 4, site), site))).toBe('No outpost stands on Dantu Flats.');
    // A deep site is collected from the port of its own world.
    const deep = 'divalia-trench';
    const vesta = later(standing(owner('rheasilvia', 4, deep), deep), 3);
    expect(ownPods(ok(collect(vesta, deep)), 'iron-nickel')).toBe(18);
    expect(refusal(collect({ ...vesta, world: 'ceres' }, deep))).toBe('She must lie at Vesta to bring it up.');
  });
  it('fills while she is away on the clock the deck tells, and waits full for her return', () => {
    const site = 'urvara-terrace';
    const built = ok(buildOutpost({ ...owner('occator', 6, site), call: { town: 'occator', since: 0, berthPaid: true, rounds: 0 } }, site));
    const mars = sailTo(built, 'phobos-yard', 34);
    expect(deedOf(mars, site).outpost!.pods).toBe(BUNKER);
    const back = sailTo({ ...mars, call: { ...mars.call!, berthPaid: true } }, 'occator', 34);
    expect(deedOf(back, site).outpost!.pods).toBe(BUNKER);
    expect(ownPods(ok(collect(back, site)), 'hydrate')).toBe(BUNKER);
  });
  it('changes nothing between two tellings of the clock when nothing happened, so no screen is drawn again for it', () => {
    const full = later(standing(owner('occator', 4, 'dantu-flats'), 'dantu-flats'), 10);
    const told = { ...full, at: full.at + 900 };
    expect(settleOutposts(told)).toBe(told);
    expect(settleOutposts(told).deeds).toBe(full.deeds);
    // A drill at work changes the deed only when a pod is up.
    const digging = later(standing(owner('occator', 4, 'dantu-flats'), 'dantu-flats'), 1);
    expect(settleOutposts({ ...digging, at: digging.at + 900 }).deeds).toBe(digging.deeds);
  });
  it('starts the drill again from the hour room is made, not from the day the bunker filled', () => {
    const site = 'dantu-flats';
    const full = { ...later(standing(owner('occator', 4, site), site), 30), hold: stow([], 'food', magpie.pods - 20) };
    const emptied = ok(collect(full, site));
    expect(deedOf(emptied, site).outpost!.pods).toBe(4);
    expect(deedOf(later(emptied, 0.1), site).outpost!.pods).toBe(4);
    expect(deedOf(later(emptied, 1), site).outpost!.pods).toBe(10);
    const bigger = ok(addWork(full, site, 'bunker'));
    expect(deedOf(later(bigger, 0.1), site).outpost!.pods).toBe(BUNKER);
    expect(deedOf(later(bigger, 1), site).outpost!.pods).toBe(BUNKER + 6);
  });
  it('goes with the deed when it is handed back, once the bunker has been brought up', () => {
    const site = 'dantu-flats';
    const full = later(standing(owner('occator', 4, site), site), 10);
    const hold = sellBackHold(full, deedOf(full, site));
    expect(hold).toBe('The bunker at Dantu Flats holds 24 pods. Bring them up first.');
    expect(refusal(sellBack(full, site))).toBe(hold);
    const emptied = ok(collect(full, site));
    expect(deedOf(emptied, site).outpost!.pods).toBe(0);
    expect(sellBackHold(emptied, deedOf(emptied, site))).toBeUndefined();
    const back = ok(sellBack(emptied, site));
    expect(back.deeds).toEqual([]);
  });
  it('is paid for by the first hold from the bunker on a grade D site, and by two holds wherever the ore is not ballast', () => {
    const port: Record<string, TownId> = { ceres: 'occator', vesta: 'rheasilvia', psyche: 'psyche-deep', pallas: 'pallas-freehold' };
    for (const s of sites) {
      const town = port[s.near];
      const hold = quoteSell({ ...lying(town, 1), hold: stow([], s.ore, 20) }, town, s.ore, 20)!;
      if (s.grade === 'D') expect(hold, s.id).toBeGreaterThan(outpostPrice(s));
      // Basalt is sold where the builders are, not beside Vesta.
      if (s.ore !== 'basalt') expect(2 * hold, s.id).toBeGreaterThan(outpostPrice(s));
    }
  });
  it('rides in the save beside its deed, and a save from before there were outposts still loads', () => {
    const site = 'tin-kettle';
    const game = ok(hireGuard(ok(addWork(standing(owner('occator', 4, site), site), site, 'beacon')), site));
    const stored = JSON.parse(JSON.stringify(later(game, 60)));
    expect(readGame(stored)).toEqual(stored);
    expect(readGame(stored)!.deeds[0].outpost).toMatchObject({ works: ['beacon'], pods: BUNKER });
    const old = JSON.parse(JSON.stringify(owner('occator', 4, site)));
    expect(old.deeds[0].outpost).toBeUndefined();
    expect(old.jumps).toBeUndefined();
    expect(readGame(old)).toEqual(old);
    // A bunker that could not be is not played.
    expect(readGame({ ...stored, deeds: [{ ...stored.deeds[0], outpost: { ...stored.deeds[0].outpost, pods: -4 } }] })).toBeUndefined();
    expect(readGame({ ...stored, deeds: [{ ...stored.deeds[0], outpost: { ...stored.deeds[0].outpost, works: ['cannon'] } }] })).toBeUndefined();
  });
  it('has its numbers in the guide', () => {
    for (const text of [
      '| D | 900 cr |', '| A | 3,600 cr |', '6 pods a day', 'bunker of 24 pods', '12 hours',
      '| A second drill | 900 cr |', '| A bigger bunker | 800 cr |', '| A beacon | 1,200 cr |',
    ])
      expect(guide, text).toContain(text);
  });
});

describe('B7: claim jumpers', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
  /** A game whose outpost on this site is jumped in the first window it can be: the seed is searched for. */
  function warned(site: string, more: (game: Game) => Game = (g) => g): { game: Game; jump: Jump } {
    for (const seed of seeds) {
      const built = more(standing(owner('occator', seed, site), site));
      // To the end of the first full window: its warning has come, if there is one.
      const seen = later(built, JUMP_DAYS + (JUMP_DAYS - JUMP_NOTICE_DAYS) - OUTPOST_HOURS / 24);
      const jump = warnings(seen)[0];
      if (!jump || jump.due <= seen.at) continue;
      // Step back to the hour the warning came.
      const game = settleOutposts({ ...built, at: jump.warned });
      expect(warnings(game)).toHaveLength(1);
      return { game, jump: warnings(game)[0] };
    }
    throw new Error('no seed jumps ' + site);
  }
  const atDue = (game: Game, jump: Jump) => settleOutposts({ ...game, at: jump.due });
  /** She is somewhere else when they come. */
  const away = (game: Game): Game => ({ ...game, inPort: false, call: undefined, world: 'mars' });

  it('never comes to a quiet site, to a site with no outpost, or before the outpost stands', () => {
    const quiet = sites.filter((s) => s.risk === 'quiet').map((s) => s.id);
    expect(quiet.length).toBeGreaterThan(5);
    expect(JUMP_CHANCE.quiet).toBe(0);
    for (const seed of seeds.slice(0, 12)) {
      let game = owner('occator', seed, ...quiet.slice(0, 8));
      for (const id of game.deeds.map((d) => d.site)) game = ok(buildOutpost(game, id));
      const year = later(game, 400);
      expect(year.jumps ?? []).toEqual([]);
      expect(year.log.some((n) => /seen making for/.test(n.text))).toBe(false);
      // A deed alone is never jumped, however it is listed.
      const bare = later(owner('occator', seed, 'tin-kettle', 'yalode-deep'), 400);
      expect(bare.jumps ?? []).toEqual([]);
    }
  });
  it('comes to a watched site in about one window of four and to a raided one in about one of two', () => {
    const rate = (site: string) => {
      let jumps = 0;
      let windows = 0;
      for (const seed of seeds) {
        const year = later(ok(hireGuard(standing(owner('occator', seed, site), site), site, 500)), 30 * JUMP_DAYS);
        jumps += (year.jumps ?? []).length + year.log.filter((n) => /turned .* away/.test(n.text)).length - (year.jumps ?? []).filter((j) => j.end === 'guarded').length;
        windows += deedOf(year, site).outpost!.seen - deedOf(standing(owner('occator', seed, site), site), site).outpost!.seen;
      }
      return jumps / windows;
    };
    expect(JUMP_CHANCE).toEqual({ quiet: 0, watched: 0.25, raided: 0.5 });
    expect(rate('yalode-deep')).toBeGreaterThan(0.2);
    expect(rate('yalode-deep')).toBeLessThan(0.3);
    expect(rate('tin-kettle')).toBeGreaterThan(0.44);
    expect(rate('tin-kettle')).toBeLessThan(0.56);
  });
  it('warns first: a note in the log and a record with its deadline six days on, and nothing is taken before it', () => {
    const { game, jump } = warned('tin-kettle');
    expect(jump).toMatchObject({ site: 'tin-kettle', id: expect.stringMatching(/^jump-tin-kettle-\d+$/) });
    expect(jump.due - jump.warned).toBe(JUMP_NOTICE_DAYS * DAY);
    expect(jump.end).toBeUndefined();
    expect(hoursToAnswer(game, jump)).toBe(JUMP_NOTICE_DAYS * 24);
    expect(game.log[0].text).toBe(
      'Word from the claims office: ' + jump.crew + ' has been seen making for Tin Kettle. They will be at the bunker in 6 days. Be there, post a guard, or let them have their share.',
    );
    expect(['Cold Tithe', 'Lean Margin', 'Salt Marten']).toContain(jump.crew);
    const before = settleOutposts({ ...game, at: jump.due - 60 });
    expect(deedOf(before, 'tin-kettle').outpost!.pods).toBe(BUNKER);
    expect(warnings(before)).toHaveLength(1);
    // The same save gives the same warning.
    expect(warned('tin-kettle').jump).toEqual(jump);
  });
  it('takes a share of the bunker when nobody answers: half at a raided site, a third at a watched one. Never the deed or the works', () => {
    expect(JUMP_SHARE.raided).toBe(0.5);
    expect(JUMP_SHARE.watched).toBeCloseTo(1 / 3);
    for (const [site, lost] of [['tin-kettle', 12], ['yalode-deep', 8]] as const) {
      const { game, jump } = warned(site, (g) => ok(addWork(g, site, 'drill')));
      const after = atDue(away(game), jump);
      const deed = deedOf(after, site);
      expect(deed.outpost!.pods).toBe(BUNKER - lost);
      expect(deed.state).toBe('held');
      expect(deed.outpost!.works).toEqual(['drill']);
      expect(after.deeds).toHaveLength(1);
      expect(after.jumps!.find((j) => j.id === jump.id)).toMatchObject({ end: 'lost', lost });
      expect(warnings(after)).toEqual([]);
      expect(after.log[0].text).toBe(jump.crew + ' jumped ' + siteOf(site)!.name + ': ' + lost + ' pods of ' + (site === 'tin-kettle' ? 'iron-nickel' : 'water ice') + ' are gone from the bunker. The deed is yours still.');
      // Nothing is charged, and what was taken out of the ground stays taken.
      expect(after.purse).toBe(game.purse);
      expect(deedOf(after, site).taken).toBe(deedOf(game, site).taken);
      // It is settled once.
      expect(settleOutposts({ ...after, at: after.at + 900 }).log.filter((n) => /jumped/.test(n.text))).toHaveLength(1);
    }
  });
  it('lets her say they may have it: the warning is marked read, and they still come on the day', () => {
    const { game, jump } = warned('tin-kettle');
    const left = ok(takeLoss(game, jump.id));
    expect(warnings(left)[0].left).toBe(true);
    expect(refusal(takeLoss(left, 'jump-nowhere-1'))).toBe('No such warning.');
    expect(atDue(away(left), jump).jumps![0]).toMatchObject({ end: 'lost', lost: 12, left: true });
  });
  it('hires a cutter from Ironvale Security at a claims office for a fee a day, and a guarded site loses nothing', () => {
    const { game, jump } = warned('tin-kettle');
    expect(guardHold(game, 'tin-kettle')).toBeUndefined();
    const guarded = ok(hireGuard(game, 'tin-kettle'));
    expect(game.purse - guarded.purse).toBe(GUARD_DAYS * GUARD_FEE);
    expect(GUARD_FEE).toBe(30);
    expect(guarded.ledger[0]).toMatchObject({ kind: 'Claim', amount: -360, text: 'Ironvale cutter at Tin Kettle, 12 days' });
    expect(deedOf(guarded, 'tin-kettle').outpost!.guardUntil).toBe(game.at + GUARD_DAYS * DAY);
    expect(bunker(guarded, deedOf(guarded, 'tin-kettle'))).toMatchObject({ guarded: true, guardDays: GUARD_DAYS });
    const after = atDue(guarded, jump);
    expect(deedOf(after, 'tin-kettle').outpost!.pods).toBe(BUNKER);
    expect(after.jumps![0]).toMatchObject({ end: 'guarded' });
    expect(after.log[0].text).toBe('The Ironvale cutter at Tin Kettle turned ' + jump.crew + ' away. Nothing was taken.');
    // Hiring again adds days. A posting that has run out guards nothing.
    const longer = ok(hireGuard(guarded, 'tin-kettle', 5));
    expect(deedOf(longer, 'tin-kettle').outpost!.guardUntil).toBe(game.at + 17 * DAY);
    expect(guarded.purse - longer.purse).toBe(150);
    const short = ok(hireGuard(game, 'tin-kettle', 2));
    expect(atDue(away(short), jump).jumps![0]).toMatchObject({ end: 'lost', lost: 12 });
    expect(bunker(atDue(away(short), jump), deedOf(atDue(away(short), jump), 'tin-kettle'))).toMatchObject({ guarded: false });
  });
  it('is not hired away from a claims office, without an outpost, or on credit', () => {
    const { game } = warned('tin-kettle');
    expect(refusal(hireGuard({ ...game, call: { ...game.call!, town: 'phobos-yard' } }, 'tin-kettle'))).toBe('A guard is hired at a claims office.');
    expect(refusal(hireGuard(owner('occator', 3, 'tin-kettle'), 'tin-kettle'))).toBe('No outpost stands on Tin Kettle. There is nothing to guard.');
    expect(refusal(hireGuard({ ...game, purse: 100 }, 'tin-kettle'))).toMatch(/260 cr short/);
    expect(refusal(hireGuard(game, 'dantu-flats'))).toBe('You hold no deed of Dantu Flats.');
  });
  it('meets them herself when she lies at the site’s world on the day: the card of a raider, at her claim', () => {
    const { game, jump } = warned('tin-kettle');
    const there = atDue(game, jump);
    expect(there.meeting).toMatchObject({ id: jump.id, raider: jump.crew, site: 'tin-kettle' });
    expect(there.meeting!.toll).toBeGreaterThanOrEqual(MIN_TOLL);
    expect(answers(there)).toBeDefined();
    expect(castOffHold(there)).toBe(jump.crew + ' is at your claim. Answer her first.');
    expect(there.log[0].text).toBe(jump.crew + ' has come for the bunker at Tin Kettle, and she lies beside it.');
    expect(refusal(collect(there, 'tin-kettle'))).toBe(jump.crew + ' is at the bunker. Answer her first.');
    // Nothing is taken while the card is open.
    expect(deedOf(settleOutposts({ ...there, at: there.at + 900 }), 'tin-kettle').outpost!.pods).toBe(BUNKER);
    expect(warnings(there)[0].met).toBe(true);
    // The open card rides in the save with the site it is about.
    const stored = JSON.parse(JSON.stringify(there));
    expect(readGame(stored)).toEqual(stored);
    expect(readGame(stored)!.meeting!.site).toBe('tin-kettle');
  });
  it('keeps the bunker whole when she pays the toll or wins the fight, and loses the share when she runs or is beaten', () => {
    const { game, jump } = warned('tin-kettle');
    const there = atDue(game, jump);
    const pods = (g: Game) => deedOf(g, 'tin-kettle').outpost!.pods;
    const end = (g: Game) => g.jumps!.find((j) => j.id === jump.id)!.end;

    const paid = payToll(there);
    expect(ok(paid).meeting).toBeUndefined();
    expect(pods(ok(paid))).toBe(BUNKER);
    expect(end(ok(paid))).toBe('paid');
    expect(there.purse - ok(paid).purse).toBe(there.meeting!.toll);
    expect('say' in paid && paid.say).toMatch(/They leave\. The bunker is untouched\.$/);

    const ran = run(there);
    expect(pods(ok(ran))).toBe(BUNKER - 12);
    expect(end(ok(ran))).toBe('lost');
    expect('say' in ran && ran.say).toMatch(/They take 12 pods from the bunker\.$/);

    // A fight goes one way or the other by the save: both ends are found among the seeds.
    const ends = new Set<string>();
    for (const seed of seeds) {
      const built = standing(owner('occator', seed, 'tin-kettle'), 'tin-kettle');
      const seen = later(built, 2 * JUMP_DAYS);
      const first = (seen.jumps ?? [])[0];
      if (!first) continue;
      const met = settleOutposts({ ...built, at: first.due });
      if (!met.meeting) continue;
      const fought = ok(fight(met));
      const how = fought.jumps!.find((j) => j.id === first.id)!;
      ends.add(how.end!);
      expect(pods(fought)).toBe(how.end === 'driven' ? BUNKER : BUNKER - 12);
      expect(fought.deeds[0].state).toBe('held');
      // The lane's own count is not spent on it: the next crossing can still meet a raider.
      expect(fought.raids.met).toBe(met.raids.met);
    }
    expect([...ends].sort()).toEqual(['driven', 'lost']);
  });
  it('counts no answer in six hours as paying, like any raider', () => {
    const { game, jump } = warned('tin-kettle');
    const there = tick({ ...game, call: { ...game.call!, berthPaid: true } }, facts(jump.due, 'ceres', 'parked'));
    expect(there.meeting?.site).toBe('tin-kettle');
    const waited = tick(there, facts(jump.due + 6 * HOUR + 60, 'ceres', 'parked'));
    expect(waited.meeting).toBeUndefined();
    expect(waited.jumps![0].end).toBe('paid');
    expect(deedOf(waited, 'tin-kettle').outpost!.pods).toBe(BUNKER);
  });
  it('robs her while she is away on the deck’s clock, and she finds the note and the loss when she is back', () => {
    const { game, jump } = warned('tin-kettle');
    const out = sailTo({ ...game, call: { ...game.call!, berthPaid: true } }, 'phobos-yard', 34);
    expect(out.meeting).toBeUndefined();
    const record = out.jumps!.find((j) => j.id === jump.id)!;
    expect(record).toMatchObject({ end: 'lost', lost: 12 });
    expect(out.deeds[0].state).toBe('held');
    expect(out.log.some((n) => /jumped Tin Kettle: 12 pods/.test(n.text))).toBe(true);
  });
  it('lowers the risk with a beacon: a watched site is left alone, and a raided one loses a third', () => {
    for (const seed of seeds.slice(0, 20)) {
      const quiet = later(ok(addWork(standing(owner('occator', seed, 'yalode-deep'), 'yalode-deep'), 'yalode-deep', 'beacon')), 300);
      expect(quiet.jumps ?? []).toEqual([]);
    }
    const { game, jump } = warned('tin-kettle', (g) => ok(addWork(g, 'tin-kettle', 'beacon')));
    expect(atDue(away(game), jump).jumps![0]).toMatchObject({ end: 'lost', lost: 8 });
  });
  it('finds an empty bunker and takes nothing, and a warning for ground handed back comes to nothing', () => {
    const { game, jump } = warned('tin-kettle');
    const emptied: Game = { ...game, deeds: game.deeds.map((d) => ({ ...d, outpost: { ...d.outpost!, pods: 0, at: jump.due } })) };
    const after = atDue(emptied, jump);
    // Lying beside it or not: there is nothing to meet over.
    expect(atDue(away(emptied), jump).jumps![0]).toMatchObject({ end: 'nothing', lost: 0 });
    expect(after.jumps![0]).toMatchObject({ end: 'nothing', lost: 0 });
    expect(after.log[0].text).toBe(jump.crew + ' came to Tin Kettle and found the bunker empty.');
    expect(after.meeting).toBeUndefined();
    const handed = ok(sellBack(emptied, 'tin-kettle'));
    expect(warnings(settleOutposts(handed))).toEqual([]);
  });
  it('never takes the deed: after two years of jumpers every deed is still held and no purse was touched', () => {
    for (const seed of seeds.slice(0, 15)) {
      let game = owner('occator', seed, 'tin-kettle', 'yalode-deep', 'the-sisters', 'lantern-rock');
      for (const d of game.deeds) game = ok(buildOutpost(game, d.site));
      const purse = game.purse;
      let lost = 0;
      for (let day = 1; day <= 730; day++) game = later(game, 1);
      for (const d of game.deeds) {
        expect(d.outpost).toBeDefined();
        expect(d.outpost!.pods).toBeGreaterThanOrEqual(0);
        expect(d.outpost!.pods).toBeLessThanOrEqual(BUNKER);
      }
      for (const j of game.jumps ?? []) lost += j.lost ?? 0;
      expect(game.deeds).toHaveLength(4);
      expect(game.purse).toBe(purse);
      expect(game.jumps!.length).toBeLessThanOrEqual(12);
      expect(lost).toBeGreaterThan(0);
    }
  });
  it('makes the guard a real choice: worth its fee at a raided site, about even at a watched seam of metal, and dear for watched ice', () => {
    const port: Record<string, TownId> = { ceres: 'occator', vesta: 'rheasilvia', psyche: 'psyche-deep', pallas: 'pallas-freehold' };
    /** What jumpers cost a day on average, with the bunker full when they come and the ore sold at the port beside the site. */
    const lossADay = (id: string) => {
      const s = siteOf(id)!;
      const town = port[s.near];
      const aPod = quoteSell({ ...lying(town, 1), hold: stow([], s.ore, 20) }, town, s.ore, 20)! / 20;
      return (aPod * BUNKER * JUMP_SHARE[s.risk] * JUMP_CHANCE[s.risk]) / JUMP_DAYS;
    };
    for (const s of sites.filter((x) => x.risk === 'raided')) expect(lossADay(s.id), s.id).toBeGreaterThan(2 * GUARD_FEE);
    expect(lossADay('the-sisters')).toBeGreaterThan(GUARD_FEE * 0.6);
    expect(lossADay('the-sisters')).toBeLessThan(GUARD_FEE);
    expect(lossADay('yalode-deep')).toBeLessThan(GUARD_FEE / 3);
    // A beacon at a raided site is paid for by what it saves within two months.
    const saved = lossADay('tin-kettle') * (1 - (JUMP_SHARE.watched * JUMP_CHANCE.watched) / (JUMP_SHARE.raided * JUMP_CHANCE.raided));
    expect(works.beacon.price / saved).toBeLessThan(60);
  });
  it('has its numbers in the guide', () => {
    for (const text of ['one window of twelve days in four', 'one in two', 'six days', '30 cr a day', 'a third of the bunker', 'half of it'])
      expect(guide, text).toContain(text);
  });
});
