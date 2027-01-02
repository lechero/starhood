import { describe, expect, it } from 'vitest';
import { bays, flows, needs } from './bays';
import { boreDay, boreOre, tendDrill } from './drill-bay';
import { leftIn, siteOf, sites, trueReserve } from './claims';
import {
  answerDrill, callsLine, CASING, drillAdvice, drillCall, drillCalls, drillDesk, drillNews, fitHead, HEAD_CASE, orderAll, orderRig, passPocket, pocketsKnown, RACK, RIG_PRICE,
  setOrder, stockHeads, turnHold, turnTo,
} from './drill';
import { columnOf, depthAt, knownDepth } from './drill-ground';
import { bore, freshDrill, HEADS_A_CASE, orders, SIDE, STUCK_DAYS } from './drill-run';
import type { Drill } from './drill-types';
import { ownPods, sellsHere } from './goods';
import { nearTownIds } from './far-ports';
import { collect, digTo, settleOutposts, storeOf, tugWeek, underPace, weekly, worksOf } from './outposts';
import { groundOf } from './rock-veins';
import { regionIds, rockOf, rocksIn } from './rocks';
import { readGame } from './save';
import { lying, ok, refusal } from './test-kit';
import { DAY, HOUR, townIds, type Deed, type Game, type GoodsId, type Outpost } from './types';

const T = 40 * DAY;
const stand = (site: string, outpost: Partial<Outpost> = {}, more: Partial<Deed> = {}): Deed => ({ site, day: 0, price: 2_000, taken: 0, state: 'held', outpost: { ready: T, pods: 0, at: T, works: [], seen: 999, ...outpost }, ...more });
const at = (deeds: Deed[], seed = 4): Game => ({ ...lying('occator', seed), at: T, purse: 50_000, deeds });
const deedOf = (game: Game, site: string) => game.deeds.find((d) => d.site === site)!;
const drillOf = (game: Game, site: string) => deedOf(game, site).outpost!.drill!;
const later = (game: Game, days: number) => settleOutposts({ ...game, at: game.at + days * DAY });
/** The bunker emptied at every step, as somebody who lives beside it would. */
const emptied = (game: Game, days: number, step = 1) => {
  let pods = 0;
  for (let d = 0; d < days; d += step) {
    game = later(game, step);
    game = { ...game, deeds: game.deeds.map((deed) => { const o = deed.outpost!; pods += o.pods; return { ...deed, outpost: { ...o, pods: 0, side: undefined, at: o.pods >= storeOf(deed) ? Math.max(o.at, game.at) : o.at } }; }) };
  }
  return { game, pods };
};
const shaft = { rooms: [{ id: 'shaft' as const, since: 0, ready: 1 }], cut: 1 };
const with_ = (game: Game, site: string, drill: Partial<Drill>): Game => ({ ...game, deeds: game.deeds.map((d) => (d.site === site ? { ...d, outpost: { ...d.outpost!, drill: { ...freshDrill(T), ...d.outpost!.drill, ...drill } } } : d)) });
const rocks = (seeds: number) => Array.from({ length: seeds }, (_, seed) => regionIds.slice(0, 6).flatMap((region) => rocksIn(at([], seed + 1), region))).flat().filter((id) => rockOf(id)?.site);

describe('the ground under a drill', () => {
  it('holds what the claim holds, from the dust down to the ore under the bed, and is the same each time', () => {
    for (let seed = 1; seed < 12; seed++) for (const id of [...sites.map((s) => s.id), ...rocks(3).slice(0, 40)]) {
      const game = at([], seed), c = columnOf(game, id)!;
      expect(c.reserve).toBe(trueReserve(game, siteOf(id)!));
      expect(c.lenses.at(-1)!.last).toBe(c.reserve);
      expect(c.lenses[0].first).toBe(0);
      c.lenses.slice(1).forEach((lens, i) => expect(lens.first).toBeCloseTo(c.lenses[i].last, 6));
      expect(c.layers[0].from).toBe(0);
      c.layers.slice(1).forEach((layer, i) => { expect(layer.from).toBe(c.layers[i].to); expect(layer.to).toBeGreaterThan(layer.from); });
      expect(c.bed[0]).toBeGreaterThan(c.floor);
      expect(c.under.from).toBeGreaterThan(c.bed[1]);
      expect(c.under.ore).not.toBe(c.ore);
      for (const p of c.pockets) { expect(p.pods).toBeGreaterThanOrEqual(3); expect(p.at).toBeLessThan(c.reserve); expect(p.depth).toBeLessThanOrEqual(c.floor); }
      expect(columnOf(game, id)).toBe(c);
    }
  });
  it('lies on a rock of her own where the prospecting desk heard it', () => {
    for (const id of rocks(4).slice(0, 60)) {
      const c = columnOf(at([]), id)!, veins = [...groundOf(rockOf(id)!).veins].sort((a, b) => a.depth - b.depth);
      expect(c.lenses.map((l) => l.from)).toEqual(veins.map((v) => v.depth));
      c.lenses.forEach((l, i) => expect(l.last - l.first).toBeCloseTo(c.reserve * veins[i].share, 4));
    }
  });
  it('is reached from the top down, and never past the bed by a shaft', () => {
    for (const id of ['kerwan-shelf', 'the-sisters', ...rocks(2).slice(0, 20)]) {
      const c = columnOf(at([]), id)!;
      let last = 0;
      for (let pods = 0; pods < c.reserve * 3; pods += 1) { const d = depthAt(c, pods); expect(d).toBeGreaterThanOrEqual(last - 1e-9); last = d; }
      expect(last).toBeLessThan(c.bed[0] + 1e-9);
      expect(last).toBeGreaterThan(c.floor);
    }
  });
});

describe('a drill nobody talks to', () => {
  const cases: [string, Deed][] = [
    ['a small claim', stand('haulani-rim')],
    ['a second drill and a bigger bunker', stand('the-sisters', { works: ['drill', 'bunker'] })],
    ['deep ore under a shaft', stand('the-long-pour', { works: ['drill'] }, { base: shaft, taken: 980 })],
    ['a tug on the run', stand('tin-kettle', { works: ['tug'], tug: { since: T, next: T + DAY, pods: 0, cr: 0 } })],
  ];
  it('keeps no record, and digs to the pod what a steady drill with a plain head digs', () => {
    for (const [name, deed] of cases) for (let seed = 1; seed < 6; seed++) {
      const game = at([deed], seed);
      expect(later(game, 30).deeds[0].outpost!.drill, name).toBeUndefined();
      const told = with_(game, deed.site, { met: true });
      for (const days of [0.3, 1, 3.7, 11, 90, 700]) {
        const a = digTo(game, game.deeds[0], T + days * DAY), b = digTo(told, told.deeds[0], T + days * DAY);
        expect([b.taken, b.outpost!.pods, b.outpost!.tug, b.state], name + ' ' + days).toEqual([a.taken, a.outpost!.pods, a.outpost!.tug, a.state]);
      }
      expect(weekly(told, told.deeds[0])).toBeCloseTo(weekly(game, game.deeds[0]), 6);
      expect(tugWeek(told, told.deeds[0])).toBe(tugWeek(game, game.deeds[0]));
    }
  });
  it('never gets stuck on a steady or a gentle order above the bed, whatever the ground', () => {
    for (const site of sites) for (const order of ['gentle', 'steady'] as const) {
      const game = with_(at([stand(site.id, { works: ['drill', 'bunker'] }, { base: shaft })]), site.id, { order });
      const end = emptied(game, 200, 2).game;
      expect(drillOf(end, site.id).troubles).toBe(0);
    }
  });
});

describe('the orders', () => {
  const dug = (order: 'gentle' | 'steady' | 'hard', days: number) => emptied(with_(at([stand('the-long-pour', { works: ['bunker'] })]), 'the-long-pour', { order, met: true }), days);
  it('trade pace for what comes out of the same ground', () => {
    const gentle = dug('gentle', 30), steady = dug('steady', 30);
    expect(gentle.pods / steady.pods).toBeCloseTo(orders.gentle.pace, 1);
    const used = (r: typeof gentle) => deedOf(r.game, 'the-long-pour').taken / r.pods;
    expect(used(gentle)).toBeCloseTo(5 / 6, 1);
    expect(used(steady)).toBe(1);
    expect(used(dug('hard', 30))).toBeCloseTo(1.25, 1);
  });
  it('get a hurried drill stuck now and then, in the ground that does it, and never in plain rock', () => {
    let stuck = 0;
    for (const site of sites) {
      const end = emptied(with_(at([stand(site.id, { works: ['drill', 'bunker'] })]), site.id, { order: 'hard', met: true }), 120, 1).game;
      stuck += drillOf(end, site.id).troubles;
    }
    expect(stuck).toBeGreaterThan(8);
    expect(stuck).toBeLessThan(90);
    // Cased, with a better rig, there is nothing left to go wrong.
    for (const site of sites) expect(drillOf(emptied(with_(at([stand(site.id, { works: ['drill'] })]), site.id, { order: 'hard', cased: true, rig: 'hammer', met: true }), 60).game, site.id).troubles).toBe(0);
  });
  it('can be given to every drill at once', () => {
    const game = at([stand('kerwan-shelf'), stand('the-sisters'), { site: 'dantu-flats', day: 0, price: 1, taken: 0, state: 'held' }]);
    const next = ok(orderAll(game, 'gentle'));
    expect(next.deeds.map((d) => d.outpost?.drill?.order)).toEqual(['gentle', 'gentle', undefined]);
    expect(refusal(orderAll(next, 'gentle'))).toMatch(/already/);
  });
});

describe('the clock', () => {
  it('ends the same after one long skip and after a thousand short ones, whatever was ordered', () => {
    const set: Partial<Drill>[] = [
      { order: 'hard', rack: 3 }, { order: 'hard', head: 'hot', rack: 2 }, { order: 'hard', head: 'diamond', rack: 5, rig: 'coil', place: 'under' },
      { order: 'gentle', place: 0, rack: 1 }, { order: 'hard', comes: { rig: 'coil', ready: T + 9.37 * DAY }, place: 'under' }, { order: 'steady', still: T + 1.5 * DAY, head: 'scoop' },
    ];
    for (const site of ['haulani-rim', 'yalode-deep', 'the-sisters', 'panthia-lode', rocks(2)[3]]) for (const drill of set) for (const base of [undefined, shaft]) {
      const deed = stand(site, { works: ['drill', 'tug'], tug: { since: T, next: T + DAY, pods: 0, cr: 0 } }, { base, taken: 30 }), game = with_(at([deed]), site, drill);
      const long = digTo(game, game.deeds[0], T + 200 * DAY);
      let short = game.deeds[0];
      for (let i = 1; i <= 1_000; i++) short = digTo(game, short, T + i * 0.2 * DAY);
      // The last pod falls on a moment; that moment may differ in the last place of a float.
      expect({ ...short, outpost: { ...short.outpost!, at: Math.round(short.outpost!.at), drill: undefined } }).toEqual({ ...long, outpost: { ...long.outpost!, at: Math.round(long.outpost!.at), drill: undefined } });
      const plain = (d: Deed) => { const { news, strain, worn, off, still, stuck, odd, ...rest } = d.outpost!.drill!; return { ...rest, strain: strain.toFixed(4), worn: worn.toFixed(4), off: off.toFixed(4), stuck: stuck?.id, odd: odd?.id, still: still && Math.round(still), news: news.map((n) => n.text) }; };
      expect(plain(short)).toEqual(plain(long));
    }
  });
  it('hands back the same deed when nothing happened', () => {
    const game = with_(at([stand('the-sisters')]), 'the-sisters', {});
    expect(digTo(game, game.deeds[0], T + HOUR)).toBe(game.deeds[0]);
    expect(bore(game, game.deeds[0], T, worksOf)).toBe(game.deeds[0]);
  });
});

describe('heads', () => {
  it('come four to a case, from the store, the hold or the outfitter, and wear out one after the other', () => {
    let game = at([stand('the-sisters', { works: ['bunker'] })]);
    const bought = ok(stockHeads(game, 'the-sisters'));
    expect(game.purse - bought.purse).toBe(HEAD_CASE);
    expect(drillOf(bought, 'the-sisters').rack).toBe(1 + HEADS_A_CASE);
    const own = ok(stockHeads({ ...game, hold: [{ goods: 'bits', pods: 2, cost: 0 }] }, 'the-sisters'));
    expect([ownPods(own, 'bits'), own.purse]).toEqual([1, game.purse]);
    expect(refusal(stockHeads(with_(game, 'the-sisters', { rack: RACK }), 'the-sisters'))).toMatch(/full/);
    expect(refusal(stockHeads({ ...game, call: undefined, inPort: false }, 'the-sisters'))).toMatch(/outfitters/);
    game = ok(fitHead(bought, 'the-sisters', 'diamond'));
    expect(drillOf(game, 'the-sisters')).toMatchObject({ head: 'diamond', rack: HEADS_A_CASE, worn: 0 });
    // Put on by mistake, and off again: it goes back into its box.
    expect(drillOf(ok(fitHead(game, 'the-sisters', 'plain')), 'the-sisters').rack).toBe(1 + HEADS_A_CASE);
    const worn = emptied(game, 120).game;
    expect(drillOf(worn, 'the-sisters').head).toBe('plain');
    expect(drillOf(worn, 'the-sisters').rack).toBe(0);
    expect(drillOf(worn, 'the-sisters').news.some((n) => /last one/.test(n.text))).toBe(true);
    expect(refusal(fitHead(worn, 'the-sisters', 'hot'))).toMatch(/empty/);
  });
  it('freeze in when a hot one stands in ice, and the crew puts the plain one back', () => {
    const site = sites.find((s) => s.ore === 'ice' && columnOf(at([]), s.id)!.layers.some((l) => l.kind === 'ice'))!.id, c = columnOf(at([]), site)!;
    const ice = Array.from({ length: c.reserve }, (_, i) => i).find((pods) => c.layers.find((l) => depthAt(c, pods) < l.to)!.kind === 'ice')!;
    const game = with_(at([stand(site, { pods: 24 }, { taken: ice })]), site, { head: 'hot' });
    const frozen = later(game, 1.5);
    expect(drillOf(frozen, site).stuck?.id).toBe('frozen');
    expect(drillCall(frozen, deedOf(frozen, site))!.ways[1].label).toBe('Leave it there');
    const thawed = later(frozen, 30);
    expect(drillOf(thawed, site)).toMatchObject({ head: 'plain', stuck: undefined, troubles: 1 });
  });
});

describe('news from below', () => {
  const stuck = (id: 'jam' | 'gas' | 'cave' | 'frozen', more: Partial<Drill> = {}) => with_(at([stand('the-sisters', {}, { taken: 20 })]), 'the-sisters', { order: 'hard', troubles: 1, stuck: { id, since: T, until: T + STUCK_DAYS * DAY }, ...more });
  it('stops the drill until somebody answers, or until the crew has worked it loose', () => {
    for (const id of ['jam', 'gas', 'cave', 'frozen'] as const) {
      const game = stuck(id), call = drillCall(game, game.deeds[0])!;
      expect(call.kind).toBe('stuck');
      expect(later(game, STUCK_DAYS - 0.1).deeds[0].outpost!.pods).toBe(0);
      expect(later(game, STUCK_DAYS + 2).deeds[0].outpost!.pods).toBeGreaterThan(0);
      // To let them is an answer: it is not asked again.
      const left = ok(answerDrill(game, 'the-sisters', 0));
      expect(drillCall(left, left.deeds[0])?.kind).not.toBe('stuck');
      expect(drillOf(left, 'the-sisters').stuck!.until).toBe(T + STUCK_DAYS * DAY);
    }
  });
  it('has a faster way for each, at a price', () => {
    const jam = ok(answerDrill(stuck('jam'), 'the-sisters', 1));
    expect(drillOf(jam, 'the-sisters')).toMatchObject({ rack: 0, stuck: undefined, still: T + 6 * HOUR });
    expect(refusal(answerDrill(stuck('jam', { rack: 0 }), 'the-sisters', 1))).toMatch(/rack is empty/);
    const before = stuck('cave'), cave = ok(answerDrill(before, 'the-sisters', 1));
    expect(before.purse - cave.purse).toBe(CASING);
    expect(drillOf(cave, 'the-sisters')).toMatchObject({ cased: true, stuck: undefined });
    expect(drillOf(ok(answerDrill(stuck('frozen', { head: 'hot' }), 'the-sisters', 1)), 'the-sisters').head).toBe('plain');
    const blown = Array.from({ length: 30 }, (_, n) => ok(answerDrill(stuck('gas', { troubles: n }), 'the-sisters', 1)).deeds[0].outpost!);
    const won = blown.filter((o) => o.pods > 0), lost = blown.filter((o) => o.drill!.still);
    expect(won.length + lost.length).toBe(30);
    expect(won.length).toBeGreaterThan(8);
    expect(lost.length).toBeGreaterThan(8);
  });
  it('brings up something odd once in some ground, and it lies there until it is answered for', () => {
    const met = { barrel: 0, crystals: 0, lump: 0 };
    for (let seed = 1; seed < 30; seed++) for (const site of sites) {
      const game = with_(at([stand(site.id, { works: ['bunker'] })], seed), site.id, { rack: 2 }), c = columnOf(game, site.id)!;
      if (!c.odd || met[c.odd.id] > 2) continue;
      const near: Game = { ...game, deeds: [{ ...game.deeds[0], taken: c.odd.at }] }, found = later(near, 1), call = drillCall(found, found.deeds[0])!;
      expect(call.kind).toBe('odd');
      met[c.odd.id]++;
      for (const pick of [0, 1] as const) {
        const done = ok(answerDrill(found, site.id, pick));
        expect(drillOf(done, site.id)).toMatchObject({ met: true });
        expect(drillOf(done, site.id).odd).toBeUndefined();
        if (c.odd.id === 'barrel' && pick) expect(knownDepth(done, done.deeds[0])).toBe(c.deep);
        if (c.odd.id === 'crystals') expect(pick ? storeOf(done.deeds[0]) - storeOf(found.deeds[0]) : done.purse - found.purse).toBe(pick ? 12 : 1_200);
        if (c.odd.id === 'lump' && pick) expect(done.deeds[0].outpost!.side!.cobalt).toBe(3);
      }
      expect(drillOf(later(found, 60), site.id).odd).toBeUndefined();
    }
    expect(Object.values(met).every((n) => n > 0)).toBe(true);
  });
  it('goes into the log once, whoever asks', () => {
    const game = with_(at([stand('the-sisters', { works: ['bunker'] })]), 'the-sisters', { order: 'hard', stuck: { id: 'jam', since: T, until: T + DAY } });
    const told = drillNews(later(game, 2));
    expect(told.log[0].text).toMatch(/^The Sisters: .*turns again/);
    expect(drillNews(told)).toBe(told);
  });
  it('is one line for all of them', () => {
    const game: Game = { ...stuck('jam'), deeds: [...stuck('jam').deeds, stand('dantu-flats', {}, { taken: 90 })] };
    expect(drillCalls(game)[0].kind).toBe('stuck');
    expect(callsLine(drillCalls(game))).toMatch(/^The drill on The Sisters stands still: the string is stuck\. One more drill has something to say\.$/);
    expect(callsLine([])).toBeUndefined();
  });
});

describe('pockets, the bed and better rigs', () => {
  const site = sites.find((s) => { const c = columnOf(at([]), s.id)!; return s.ring !== 'deep' && c.pockets[0].ore !== c.ore; })!.id;
  it('a pocket is dug for a head, into a rack of its own, and then the drill goes back', () => {
    const c = columnOf(at([]), site)!, pocket = c.pockets[0], game = at([stand(site, { works: ['bunker'] }, { taken: pocket.at })]);
    expect(pocketsKnown(game, game.deeds[0]).map((p) => p.n)).toContain(0);
    expect(drillCall(game, game.deeds[0])).toMatchObject({ kind: 'pocket', pocket: 0 });
    const on = ok(answerDrill(game, site, 0));
    expect(drillOf(on, site)).toMatchObject({ place: 0, rack: 0 });
    const end = later(on, 30), side = end.deeds[0].outpost!.side!;
    expect(side[pocket.ore]).toBe(Math.min(SIDE, pocket.pods));
    if (pocket.pods <= SIDE) expect(drillOf(end, site).place).toBe('seam');
    // It is beside the seam, and the seam is as it was.
    expect(leftIn(end, end.deeds[0])).toBe(c.reserve - end.deeds[0].taken);
    const up = ok(collect(end, site));
    expect(ownPods(up, pocket.ore)).toBe(Math.min(side[pocket.ore]!, ownPods(up, pocket.ore)));
    expect(ownPods(up, pocket.ore)).toBeGreaterThan(0);
    const past = ok(passPocket(game, site, 0));
    expect(drillCall(past, past.deeds[0])?.pocket).not.toBe(0);
    expect(turnHold(past, past.deeds[0], 0)).toBeUndefined();
  });
  it('only a coil rig goes through the bed, and then the ground does not end', () => {
    const c = columnOf(at([]), site)!, empty = at([stand(site, { works: ['drill'] }, { taken: c.reserve, state: 'empty' })]);
    expect(refusal(turnTo(empty, site, 'under'))).toMatch(/coil rig/);
    expect(later(empty, 60).deeds[0].outpost!.pods).toBe(0);
    const bought = ok(orderRig(empty, site, 'coil'));
    expect(empty.purse - bought.purse).toBe(RIG_PRICE.coil);
    expect(refusal(orderRig(bought, site, 'hammer'))).toMatch(/on its way/);
    const stands = later(bought, 6);
    expect(drillOf(stands, site).rig).toBe('coil');
    const down = ok(turnTo(stands, site, 'under')), end = later(down, 120);
    expect(end.deeds[0].outpost!.side![c.under.ore]).toBe(SIDE);
    expect(end.deeds[0].state).toBe('held');
    expect(underPace(end.deeds[0])).toBeGreaterThan(0);
    expect(refusal(orderRig({ ...empty, call: undefined }, site, 'coil'))).toMatch(/claims office/);
    expect(refusal(orderRig({ ...empty, purse: 10 }, site, 'coil'))).toMatch(/short/);
  });
  it('the desk reads all of it, for a drill that was never talked to as well', () => {
    for (const s of sites) for (const drill of [undefined, { order: 'hard' as const }, { rig: 'coil' as const, place: 'under' as const }, { stuck: { id: 'gas' as const, since: T, until: T + DAY } }]) {
      const game = drill ? with_(at([stand(s.id)]), s.id, drill) : at([stand(s.id)]), desk = drillDesk(game, s.id)!;
      expect(desk.orders).toHaveLength(3);
      expect(desk.known).toBeGreaterThan(0);
      expect(drillAdvice(game, desk)).toMatch(/[.?]$/);
    }
    expect(drillDesk(at([]), 'the-sisters')).toBeUndefined();
  });
});

describe('a base and its drill', () => {
  const id = rocks(6).find((r) => rockOf(r)!.solid && rockOf(r)!.metres >= 350)!;
  const base = (store: Record<string, number>, ready?: number): Deed => stand(id, { works: ['drill'] }, { base: shaft, gallery: { store, bays: [{ id: 'reactor', since: T, ready: T }, { id: 'habitat', since: T, ready: T }, { id: 'deepbore', since: T, ready }] } });
  it('a deep bore brings the ore under the bed into the store, and asks for drill heads', () => {
    const game = at([base({ bits: 1, cells: 2, food: 9, filters: 3 }, T)]), rows = flows(game, game.deeds[0]);
    expect(rows.find((f) => f.goods === boreOre(id))!.in).toBeGreaterThan(0);
    expect(rows.find((f) => f.goods === 'bits')!.out).toBeCloseTo(0.03, 6);
    const empty = at([base({}, T)]);
    expect(needs(empty, empty.deeds[0]).some((n) => n.goods === 'bits')).toBe(true);
  });
  it('fills the rack from the store, and takes up what lies beside the bunker', () => {
    const deed = base({ bits: 2 }, T), told = { ...deed, outpost: { ...deed.outpost!, side: { cobalt: 5 }, drill: { ...freshDrill(T), head: 'diamond' as const, rack: 0 } } };
    const after = tendDrill(told, 40);
    expect(after.gallery!.store).toEqual({ bits: 1, cobalt: 5 });
    expect(after.outpost!.side).toBeUndefined();
    expect(after.outpost!.drill!.rack).toBe(HEADS_A_CASE);
    expect(tendDrill(deed, 40)).toBe(deed);
  });
});

describe('a save', () => {
  it('from before there was a drill desk opens as it was, and one with a drill comes back whole', () => {
    const old = at([stand('the-sisters', { works: ['drill'] })]);
    const back = readGame(JSON.parse(JSON.stringify(old)))!;
    expect(back.deeds[0].outpost!.drill).toBeUndefined();
    expect(later(back, 20).deeds[0]).toEqual(later(old, 20).deeds[0]);
    const now = later(ok(setOrder(ok(stockHeads(with_(old, 'the-sisters', { odd: { id: 'lump', until: T + 9 * DAY }, met: true, pockets: [2], past: [0], stuck: { id: 'jam', since: T, until: T + DAY, left: true }, comes: { rig: 'coil', ready: T + DAY } }), 'the-sisters')), 'the-sisters', 'hard')), 0.5);
    const side: Game = { ...now, deeds: [{ ...now.deeds[0], outpost: { ...now.deeds[0].outpost!, side: { cobalt: 3 } } }] };
    expect(readGame(JSON.parse(JSON.stringify(side)))!.deeds).toEqual(JSON.parse(JSON.stringify(side.deeds)));
  });
  it('is cut from a kit that somebody sells: no port has drill heads, so they can only make it run better', () => {
    for (const goods of Object.keys(bays.deepbore.kit) as GoodsId[]) expect(nearTownIds.some((town) => sellsHere(town, goods)), goods).toBe(true);
    expect(townIds.some((town) => sellsHere(town, 'bits'))).toBe(false);
  });
  it('leaves the store as it was when it stands in the dark', () => {
    const gallery = { bays: [], store: { metals: 2 } };
    expect(boreDay(gallery, 'the-sisters', 1, 0, 40)).toEqual({ store: gallery.store, ran: 0 });
    expect(boreDay(gallery, 'the-sisters', 1, 1, 40).ran).toBeCloseTo(0.4);
  });
});
