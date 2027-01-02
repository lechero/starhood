import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { bayHold, covers, deedAt, flows, put } from './bays';
import { finishWork, make } from './bench';
import { buyVi, register, transfer, VI } from './company';
import { settleCompany } from './company-clock';
import { pieceRows, printRows } from './company-tables';
import { trimFacts } from './old-ships';
import type { BayId, Stock } from './company-types';
import { askHere, leaveEye, readEyes, takeAsk, watched } from './fab-bench';
import { basketFor, comingPods, cratesDay, offersFor, rigFrom, sendAll, sendFor, sendRig, setCrates } from './fab-crates';
import { forDrawings, haulOf, lackOf, lengthOf, makersFor, orderFor, pieceHow, pieceStuck, piecePrice, plantsFor, setMaker } from './fab-orders';
import { pieces } from './fab-pieces';
import { askPrint, buyPrint, studied, studyHold, studyPrint } from './fab-prints';
import { pieceIds, printIds, type PieceId } from './fab-types';
import { newGame } from './game';
import { seePrices, storePrice } from './goods';
import { legRisk } from './lines';
import { contractHow, contractTerms, sign } from './powers-contracts';
import { powersOf, standingWith, withPowers } from './powers-standing';
import { canCarry } from './powers-lanes';
import { trimOf } from './refits';
import { regionIds, rockOf, rocksIn } from './rocks';
import { goodsIn } from './rooms';
import { readGame } from './save';
import { draftFor, draftOf, layHull, planHull, planLight } from './slip';
import { DAY, type Deed, type Did, type Game } from './types';

const START = 400 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const why = (d: Did) => ('no' in d ? d.no : 'it was done');
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return settleCompany({ ...game, at }); };
const again = (game: Game) => readGame(JSON.parse(JSON.stringify(game)));
const LIGHT: BayId[] = ['reactor', 'reactor', 'habitat', 'habitat'];
/** A company with as many bases as there are lists of plants, each with light, hands and a store that lasts. */
function works(...plants: BayId[][]): { game: Game; sites: string[] } {
  const fresh = newGame(7, 2_461_400.5), rocks = regionIds.slice(0, 3).flatMap((r) => rocksIn(fresh, r)).filter((id) => rockOf(id)?.solid && rockOf(id)!.metres > 300 && rockOf(id)!.site?.ore === 'iron-nickel').slice(0, plants.length);
  const store: Stock = { food: 60, filters: 60, cells: 60, metals: 90, machinery: 60 };
  const deeds = rocks.map((site, n): Deed => ({ site, day: 380, price: 2_000, taken: 0, state: 'held', outpost: { ready: START, pods: 0, at: START, works: [], seen: 9_999 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 },
    gallery: { bays: [...LIGHT, ...plants[n]].map((id) => ({ id, since: 0, ready: 1 })), store } }));
  const game: Game = { ...fresh, at: START, purse: 400_000, inPort: true, world: 'ceres', deeds, call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: ['highport', 'shackleton', 'phobos-yard', 'occator'] } };
  return { sites: rocks, game: ok(transfer(ok(buyVi(ok(register(game, 'Norgate & Niece')))), 300_000)) };
}
const fill = (game: Game, site: string, more: Stock): Game => ({ ...game, deeds: game.deeds.map((d) => (d.site === site ? { ...d, gallery: { ...d.gallery!, store: goodsIn(more).reduce((s, g) => put(s, g, more[g]!), d.gallery!.store) } } : d)) });
const offered = (game: Game, piece: PieceId, more = {}) => withPowers(game, { offers: [{ ...orderFor(game, { id: 'contract/9/occator', of: 'occator', piece, town: 'occator' }, () => 0.5), ...more }] });
const ID = 'contract/9/occator';
const signed = (game: Game) => powersOf(game).signed.find((c) => c.id === ID);

describe('an order by the piece', () => {
  test('pays over its parts and over what the plant makes of itself', () => {
    for (const id of pieceIds) {
      const p = pieces[id], parts = goodsIn(p.kit).reduce((n, g) => n + p.kit[g]! * storePrice(g), 0);
      expect(piecePrice(id), id).toBeGreaterThan(parts * 1.2);
      expect(piecePrice(id) / lengthOf(id), id).toBeLessThan(3_000);
    }
  });
  test('goes to the base that can make it, which begins at once and is paid by the piece', () => {
    const { game, sites: [site] } = works(['workshop']), offer = powersOf(offered(game, 'pump')).offers[0], now = ok(sign(offered(game, 'pump'), ID));
    expect(offer.title).toMatch(/pump houses? for Occator/);
    expect(contractTerms(offer)).toMatch(/for each, and .* at the end/);
    expect(contractHow(offer)).toMatch(/workshop, out of/);
    expect(deedAt(now, site)!.gallery!.cradle).toEqual({ order: ID, piece: 'pump' });
    const begun = run(now, 1), { cradle, store } = deedAt(begun, site)!.gallery!;
    expect(cradle!.laid).toBeCloseTo(1 / pieces.pump.days, 2);
    expect(store.cells!).toBeLessThan(60 - pieces.pump.kit.cells! + 0.01);
    const later = run(now, 14), c = signed(later)!;
    expect(c.done).toBe(1);
    expect(later.company!.account).toBeGreaterThan(now.company!.account + c.each - haulOf(later, c, site) - 200);
    expect(later.company!.news.some((n) => /pump house left .* for Occator/.test(n.text))).toBe(true);
    expect(again(later)).toEqual(later);
  });
  test('one long wait is the same as many short ones', () => {
    const { game } = works(['workshop']), now = ok(sign(offered(game, 'pump'), ID));
    let steps = now;
    for (let d = 0; d < 60; d++) steps = run(steps, 1);
    expect(steps.deeds).toEqual(run(now, 60).deeds);
    // Ships that are hired out are paid by the skip, so only what the orders brought is compared.
    const brought = (g: Game) => g.company!.weeks.map((w) => [w.n, w.contracts]);
    expect(brought(steps)).toEqual(brought(run(now, 60)));
    expect(steps.company!.news).toEqual(run(now, 60).company!.news);
  });
  test('ends with the prize and a better name, and the base goes back to its own work', () => {
    const { game, sites: [site] } = works(['workshop']);
    const now = fill(ok(sign(offered(game, 'pump', { want: 2 }), ID)), site, { cells: 20 }), done = run(now, 40);
    expect(signed(done)).toBeUndefined();
    expect(powersOf(done).ended[0]).toMatchObject({ id: ID, how: 'done' });
    expect(deedAt(done, site)!.gallery!.cradle).toBeUndefined();
    expect(standingWith(done, 'occator')).toBeGreaterThan(standingWith(now, 'occator'));
  });
  test('waits for parts without standing still, and says what is missing', () => {
    const { game, sites: [site] } = works(['droneshop']), now = ok(sign(offered(game, 'swarm'), ID));
    expect(lackOf(now, deedAt(now, site)!)).toMatchObject({ optics: 6, electronics: 3, drones: 8 });
    expect(pieceStuck(now, signed(now)!)).toMatch(/waits for .*optics/i);
    expect(canCarry(now, signed(now)!)).toBe(pieceStuck(now, signed(now)!));
    // It makes drones of what it has beyond the parts, and keeps those three for the order.
    const fed = run(fill(now, site, { electronics: 20 }), 30), g = deedAt(fed, site)!.gallery!;
    expect(g.cradle!.laid).toBeUndefined();
    expect(g.store.drones!).toBeGreaterThanOrEqual(8);
    expect(g.store.electronics!).toBeGreaterThanOrEqual(3);
    expect(run(fill(fed, site, { optics: 6 }), 1).deeds[0].gallery!.cradle!.laid).toBeGreaterThan(0);
  });
  test('a large one in a hurry takes two bases, and they never begin one too many', () => {
    const { game, sites: [one, two] } = works(['workshop'], ['workshop']), big = { want: 8, days: 70 };
    const now = ok(sign(offered(game, 'pump', big), ID)), c = signed(now)!;
    expect(plantsFor(c)).toBe(2);
    expect(pieceHow(c)).toMatch(/it takes two/);
    expect(pieceStuck(now, c)).toMatch(/late\. Another base would help/);
    const first = makersFor(now, c);
    expect(first.map((m) => m.on)).toEqual([true, false]);
    const other = first[0].site === one ? two : one;
    const both = ok(setMaker(now, ID, other, true)), stocked = [one, two].reduce((g, site) => fill(g, site, { machinery: 60, metals: 120, cells: 60 }), both);
    expect(pieceStuck(stocked, signed(stocked)!)).toBeUndefined();
    const alone = run([one, two].reduce((g, site) => fill(g, site, { machinery: 60, metals: 120, cells: 60 }), now), 78), done = run(stocked, 58);
    expect(powersOf(done).ended.find((e) => e.id === ID)).toMatchObject({ how: 'done' });
    expect(powersOf(alone).ended.some((e) => e.id === ID && e.how === 'done')).toBe(false);
    for (const d of done.deeds) expect(d.gallery!.cradle).toBeUndefined();
  });
  test('a base taken off gets half the parts back, and another order has to wait', () => {
    const { game, sites: [site] } = works(['workshop']), now = run(ok(sign(offered(game, 'pump'), ID)), 3), before = deedAt(now, site)!.gallery!.store;
    const off = ok(setMaker(now, ID, site, false)), after = deedAt(off, site)!.gallery!;
    expect(after.cradle).toBeUndefined();
    expect(after.store.metals! - before.metals!).toBeCloseTo(pieces.pump.kit.metals! / 2);
    const two = withPowers(now, { signed: [...powersOf(now).signed, { ...signed(now)!, id: 'contract/10/jovian', of: 'jovian' }] });
    expect(why(setMaker(two, 'contract/10/jovian', site, true))).toMatch(/works on another order/);
  });
  test('can be paid with drawings in place of the prize', () => {
    const { game, sites: [site] } = works(['workshop']), offer = offered(game, 'pump', { want: 1, print: 'crates' });
    const now = ok(sign(ok(forDrawings(offer, ID, true)), ID));
    expect(signed(now)).toMatchObject({ prize: 0, forPrint: true });
    const done = run(now, 20);
    expect(done.fab!.prints).toEqual(['crates']);
    expect(deedAt(done, site)!.gallery!.cradle).toBeUndefined();
    expect(again(done)).toEqual(done);
  });
  test('the plant shows nothing of its own while a piece is on the cradle', () => {
    const { game, sites: [site] } = works(['workshop']), now = run(ok(sign(offered(game, 'pump'), ID)), 2), deed = deedAt(now, site)!;
    expect(flows(now, deed, true).find((f) => f.goods === 'machinery')).toBeUndefined();
    expect(flows(now, deed).find((f) => f.goods === 'machinery')!.in).toBeGreaterThan(0);
  });
});

describe('a courier', () => {
  test('brings what a base lacks, for more than a line would, and is paid when he is sent', () => {
    const { game, sites: [site] } = works(['droneshop']), [offer] = offersFor(game, site, 'optics', 6);
    expect(offer).toMatchObject({ own: false, pods: 6 });
    expect(offer.cr).toBeGreaterThan(6 * 189);
    const sent = ok(sendFor(game, site, 'optics', 6, offer.from));
    expect(sent.company!.account).toBe(game.company!.account - offer.cr);
    expect(again(sent)).toEqual(sent);
    const there = run(sent, offer.days + 1);
    expect(deedAt(there, site)!.gallery!.store.optics).toBe(6);
    expect(there.fab!.coming).toEqual([]);
  });
  test('takes from another base of ours first, and only what it can spare', () => {
    const { game, sites: [one, two] } = works(['droneshop'], ['workshop']), rich = fill(game, two, { optics: 10 }), [offer] = offersFor(rich, one, 'optics', 6);
    expect(offer).toMatchObject({ from: two, own: true, pods: 6 });
    const sent = ok(sendFor(rich, one, 'optics', 6, two));
    expect(deedAt(sent, two)!.gallery!.store.optics).toBe(4);
  });
});

describe('everything at once', () => {
  test('comes from a base of ours first, costs what it said, and is then on its way', () => {
    const { game, sites: [here, there] } = works(['workshop'], ['smelter']);
    const bare: Game = { ...game, deeds: game.deeds.map((d) => (d.site === here ? { ...d, gallery: { ...d.gallery!, store: { food: 30 } } } : d)) };
    const kit = { metals: 8, cells: 4 }, basket = basketFor(bare, here, kit);
    expect(basket.missing).toEqual([]);
    expect(basket.parts.find((p) => p.goods === 'metals')!.from).toBe(there);
    // Glass is sold on Vesta alone, and we were never there.
    expect(basketFor(bare, here, { glass: 4 }).missing).toEqual(['glass']);
    const sent = ok(sendAll(bare, here, kit));
    expect(bare.company!.account - sent.company!.account).toBe(basket.cr);
    expect([comingPods(sent, here, 'metals'), comingPods(sent, here, 'cells')]).toEqual([8, 4]);
    // What is on its way is not sent for again.
    expect(basketFor(sent, here, kit).parts).toEqual([]);
    expect(why(sendAll({ ...bare, company: { ...bare.company!, account: 0 } }, here, { cells: 4 }))).toMatch(/short/);
  });
});

describe('the words on paper', () => {
  test('the tables in the document are the rules', () => {
    const doc = readFileSync('docs/COMPANY.md', 'utf8');
    for (const row of [...pieceRows(), ...printRows()]) expect(doc).toContain(row);
  });
});

describe('a save from before', () => {
  test('opens as it was, with nothing learned and nothing on the cradle', () => {
    const { game } = works(['workshop', 'smelter'], ['droneshop']);
    const old = JSON.parse(JSON.stringify(game));
    for (const key of ['fab', 'cradle', 'light']) expect(JSON.stringify(old)).not.toContain('"' + key + '":');
    const read = readGame(old)!;
    expect(read.fab).toBeUndefined();
    expect(JSON.parse(JSON.stringify(read))).toEqual(old);
    expect(run(read, 30).company).toBeTruthy();
  });
});

describe('drawings', () => {
  const learnt = (game: Game, ...ids: (typeof printIds)[number][]): Game => ({ ...game, fab: { prints: ids } });
  test('are bought, asked for as a favour, or worked out on the bench', () => {
    const { game } = works([]);
    expect(why(buyPrint({ ...game, company: undefined }, 'crates'))).toMatch(/company/);
    expect(ok(buyPrint(game, 'crates')).fab!.prints).toEqual(['crates']);
    expect(why(askPrint(game, 'crates'))).toMatch(/standing of 25, and ours is 0/);
    const liked = withPowers(game, { regard: { occator: 40 } }), asked = ok(askPrint(liked, 'crates'));
    expect(asked.fab!.prints).toEqual(['crates']);
    expect(standingWith(asked, 'occator')).toBe(28);
    const study = ok(studyPrint(game, 'crates'));
    expect(why(make(study, 'patch'))).toMatch(/in pieces on the bench/);
    expect(studied(study).fab!.prints).toEqual([]);
    expect(studied({ ...study, at: study.fab!.study!.until }).fab!.prints).toEqual(['crates']);
    expect(studyHold(game, 'light')).toMatch(/It takes a ship off our own slip/);
  });
  test('open the chip works, and nothing else does', () => {
    const { game, sites: [site] } = works([]);
    expect(bayHold(game, site, 'chipworks')).toMatch(/masks/);
    expect(bayHold(learnt(game, 'chips'), site, 'chipworks')).toBeUndefined();
  });
  test('a rig in crates stands in four hours, from the bench or from a base', () => {
    const { game, sites: [site] } = works(['workshop']), know = learnt(game, 'crates');
    const free = regionIds.slice(0, 3).flatMap((r) => rocksIn(game, r)).find((id) => id !== site && rockOf(id)?.solid)!;
    const bare: Game = { ...know, deeds: [...know.deeds, { site: free, day: 399, price: 900, taken: 0, state: 'held' }] };
    expect(rigFrom(game, free)).toBeUndefined();
    const from = rigFrom(bare, free)!, sent = ok(sendRig(bare, free));
    expect(from.site).toBe(site);
    expect(covers(deedAt(bare, site)!.gallery!.store, { machinery: 2 })).toBe(true);
    const there = cratesDay(sent, sent.at + (from.days + 1) * DAY, false);
    expect(deedAt(there, free)!.outpost).toMatchObject({ pods: 0, works: [] });
    expect(why(setCrates(bare, free))).toMatch(/no rig in crates/);
  });
  test('an eye halves the raiders of a lane and knows the prices there', () => {
    const { game } = works([]), aboard: Game = { ...game, fab: { prints: ['eyes'], kits: { eyes: 1 } } }, left = ok(leaveEye(aboard));
    expect(watched(left)).toEqual(['occator']);
    expect(left.fab!.kits!.eyes).toBe(0);
    expect(why(leaveEye({ ...left, fab: { ...left.fab!, kits: { eyes: 1 } } }))).toMatch(/already/);
    expect(legRisk(left, { ship: VI.id }, 'occator', 'phobos-yard')).toBe(legRisk(game, { ship: VI.id }, 'occator', 'phobos-yard') / 2);
    const later = { ...left, at: left.at + 9 * DAY };
    expect(readEyes(later).seen.occator).toEqual(seePrices(later, 'occator').seen.occator);
    expect(readEyes({ ...game, at: later.at })).toEqual({ ...game, at: later.at });
  });
  test('a hull with frames of titanium takes longer, flies faster and drinks less', () => {
    const { game, sites: [site] } = works(['slip']);
    expect(why(planLight(game, site, true))).toMatch(/no drawings/);
    const know = learnt(game, 'light'), planned = ok(planLight(ok(planHull(know, site, 'mule')), site, true)), draft = draftFor('mule', true);
    expect(draft.days).toBeGreaterThan(draftOf('mule').days);
    const laid = ok(layHull(fill(planned, site, draft.kit as Stock), site, 'Feather')), flown = run(laid, draft.days + 1), ship = flown.oldShips!.at(-1)!;
    expect(ship).toMatchObject({ name: 'Feather', light: true });
    expect(trimOf(ship).pace).toBeGreaterThan(trimOf({ hull: 'mule' }).pace);
    expect(trimOf(ship).fuel).toBeLessThan(trimOf({ hull: 'mule' }).fuel);
    expect(trimFacts(ship)[0].text).not.toBe(trimFacts({ hull: 'mule', use: 'freighter' })[0].text);
    expect(again(flown)).toEqual(flown);
  });
});

describe('a captain in port', () => {
  /** A day on which somebody asks. */
  const asking = () => { const { game } = works([]); for (let n = 0; n < 40; n++) { const day = { ...game, at: START + n * DAY, call: { ...game.call!, since: START + n * DAY }, bench: { ...game.bench, stock: { metals: 300 } } }; if (askHere(day)) return day; } throw new Error('nobody asks'); };
  test('asks for a part, waits while it is made and pays for it', () => {
    const game = asking(), ask = askHere(game)!, taken = ok(takeAsk(game));
    expect(askHere(game)).toEqual(ask);
    expect(taken.bench.stock.metals).toBeLessThan(300);
    expect(why(takeAsk(taken))).toMatch(/on the bench/);
    const done = finishWork({ ...taken, at: taken.fab!.ask!.ready! });
    expect(done.fab!.ask).toBeUndefined();
    expect(done.purse).toBeGreaterThan(taken.purse + ask.cr - 200);
    expect(askHere(done)).toBeUndefined();
  });
  test('nobody asks before there is a company', () => {
    for (let n = 0; n < 40; n++) { const game = asking(); expect(askHere({ ...game, company: undefined })).toBeUndefined(); }
  });
});
