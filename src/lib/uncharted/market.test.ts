import { talkedOf } from './far-ports';
import { describe, expect, test } from 'vitest';
import { holdsTrue, rumoursAt } from './bar';
import { buyersOf } from './belt-works';
import { sites } from './claims';
import { buyVi, register, startLine, transfer, VI } from './company';
import { settleCompany } from './company-clock';
import { BEST, type Stop } from './company-types';
import { marketRows } from './company-views';
import { listPrice, marketPrice, quoteBuy, quoteSell, sellsHere, wantsHere } from './goods';
import { daysBetween, laneSale, pick } from './lines';
import { happenings, market, NOTICE, opensAt, swingBehind, swingOn, swingsAt, swingSign } from './market';
import { readGame } from './save';
import { lying } from './test-kit';
import { DAY, goodsIds, townIds, type Did, type Game, type GoodsId, type TownId } from './types';

// Prices that move: when, by how much, that it is known beforehand, and that
// every price in the game moves with it.

const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const at = (town: TownId, day: number, seed = 7): Game => ({ ...lying(town), epoch: 2_461_400.5, seed, at: day * DAY });
/** A day on which a port pays more, or less, for something it buys. */
function busy(town: TownId, up: boolean, from = 230): { game: Game; goods: GoodsId; by: number } {
  for (let day = from; day < from + 900; day++) {
    const game = at(town, day), one = swingsAt(game, town, game.at).find((s) => s.by > 1 === up);
    const goods = one?.goods.find((g) => wantsHere(town, g) && !sellsHere(town, g));
    if (one && goods) return { game, goods, by: swingOn(game, town, goods) };
  }
  throw new Error('nothing at ' + town);
}

describe('what goes on at the ports', () => {
  test('is about goods the port trades in, and never makes dearer what it sells', () => {
    for (const town of townIds) {
      expect(happenings[town].up).toHaveLength(5);
      expect(happenings[town].down).toHaveLength(3);
      for (const [name, kind, goods, word] of happenings[town].up) {
        expect(kind, name).not.toBe('flood');
        for (const g of goods) expect(wantsHere(town, g) && !sellsHere(town, g), town + ' ' + name + ' ' + g).toBe(true);
        expect(word.length, name).toBeLessThan(90);
      }
      for (const [name, kind, goods] of happenings[town].down) {
        expect(kind, name).toBe('flood');
        for (const g of goods) expect(wantsHere(town, g) !== sellsHere(town, g), town + ' ' + name + ' ' + g).toBe(true);
      }
    }
  });
  test('says itself in six words at most, and never twice the same', () => {
    const names = townIds.flatMap((t) => [...happenings[t].up, ...happenings[t].down].map(([name]) => name));
    for (const name of names) expect(name.split(' ').length, name).toBeLessThanOrEqual(6);
    expect(new Set(names).size).toBe(names.length);
  });
  test('wants every good that only a plant makes somewhere', () => {
    const wanted = new Set(townIds.flatMap((t) => happenings[t].up.flatMap(([, , goods]) => goods)));
    for (const goods of ['glass', 'plastics', 'alloy', 'sheet', 'bits', 'medicine', 'sections', 'drones'] as const) expect(wanted.has(goods), goods).toBe(true);
  });
  test('leaves the early weeks alone, and begins with a company', () => {
    for (const town of townIds) for (let day = 0; day < 200; day += 5) for (const goods of goodsIds) expect(swingOn(at(town, day), town, goods)).toBe(1);
    expect(market(at('occator', 150))).toEqual([]);
    const company = { ...at('occator', 150), company: { since: 120 * DAY } } as Game;
    expect(opensAt(company)).toBe(120 * DAY);
  });
  test('comes and goes: some of the time, for some weeks, and not the same thing again at once', () => {
    for (const town of townIds) {
      let on = 0, last = '', same = 0;
      const met = new Set<string>();
      for (let day = 250; day < 3_250; day += 5) {
        const ups = swingsAt(at(town, day), town, day * DAY).filter((s) => s.by > 1);
        if (ups.length) on++;
        for (const one of ups) {
          expect(one.until - one.from).toBeGreaterThanOrEqual(50 * DAY);
          expect(one.until - one.from).toBeLessThan(80 * DAY);
          if (one.id !== last && met.size && last.split('#')[1] === one.name) same++;
          met.add(one.name);
          last = one.id;
        }
      }
      expect(on / 600, town).toBeGreaterThan(0.35);
      expect(on / 600, town).toBeLessThan(0.7);
      expect(met.size, town).toBe(5);
      expect(same).toBe(0);
    }
  });
  test('keeps to its bounds, and near Earth to smaller ones', () => {
    for (let seed = 1; seed < 12; seed++) for (const town of townIds) for (let day = 250; day < 1_500; day += 20) for (const one of swingsAt(at(town, day, seed), town, day * DAY)) {
      const near = town === 'highport' || town === 'shackleton';
      expect(one.by).toBeGreaterThanOrEqual(near ? 0.75 : 0.6);
      expect(one.by).toBeLessThanOrEqual(near ? 1.45 : 1.7);
      expect(one.by).not.toBe(1);
    }
  });
  test('is known before: no crossing ends in something the news did not have', () => {
    for (const town of townIds) for (let day = 230; day < 1_200; day += 30) {
      const now = at(town, day), known = new Set(market(now).map((s) => s.id));
      for (const to of talkedOf(now)) for (const ahead of [0, 40, NOTICE]) for (const one of swingsAt(now, to, now.at + ahead * DAY)) expect(known.has(one.id), one.id).toBe(true);
    }
  });
});

describe('a price that moves', () => {
  test('shows in what a port pays, in what a line gets, and in the list of buyers', () => {
    for (const up of [true, false]) {
      const { game, goods, by } = busy('occator', up), quiet = { ...game, at: 100 * DAY, glut: {} };
      expect(marketPrice(game, 'occator', goods)).toBeCloseTo(listPrice('occator', goods)! * by, 6);
      expect(quoteSell(game, 'occator', goods, 1)! / quoteSell(quiet, 'occator', goods, 1)!).toBeCloseTo(by, 1);
      expect(laneSale(game, 'occator', goods, 10) / laneSale(quiet, 'occator', goods, 10)).toBeCloseTo(by, 1);
      expect(buyersOf(goods, game).find((b) => b.town === 'occator')!.price).toBe(Math.round(listPrice('occator', goods)! * by));
      expect(swingBehind(game, 'occator', goods)?.goods).toContain(goods);
    }
    expect(swingSign(1.35)).toBe('+35%');
    expect(swingSign(0.7)).toBe('−30%');
  });
  test('never lets a captain buy and sell in one port at a gain', () => {
    for (const town of townIds) for (let day = 230; day < 1_500; day += 10) for (const goods of goodsIds) {
      const game = at(town, day);
      if (sellsHere(town, goods) && wantsHere(town, goods)) expect(quoteSell(game, town, goods, 5)!).toBeLessThan(quoteBuy(game, town, goods, 5)!);
    }
  });
  test('is found by a line that goes to the best port', () => {
    const ports: TownId[] = ['shackleton', 'phobos-yard', 'terminator', 'pallas-freehold'], stop: Stop = { at: BEST, loads: ['needs'] }, cargo = [{ goods: 'drones' as GoodsId, pods: 40, cost: 0 }];
    let moved = 0;
    for (let day = 230; day < 1_400; day += 15) {
      const game: Game = { ...at('occator', day), tally: { ...at('occator', day).tally, visited: ports } };
      // The same sum by hand, once with what goes on there when she comes in, and once without.
      const rows = ports.map((town) => { const days = daysBetween(game, 'occator', town, game.at), then = { ...game, at: game.at + days * DAY }; return { town, rate: laneSale(then, town, 'drones', 40) / (days + 2), by: swingOn(then, town, 'drones') }; });
      const best = [...rows].sort((a, b) => b.rate - a.rate)[0], calm = [...rows].sort((a, b) => b.rate / b.by - a.rate / a.by)[0];
      expect(pick(game, { cargo, stops: [stop] }, stop, 'occator', game.at)).toBe(best.town);
      if (best.town !== calm.town) { moved++; expect(best.by).toBeGreaterThan(calm.by); }
    }
    expect(moved).toBeGreaterThan(5);
  });
  test('is whispered at the bars before the news has it, and what they say is true', () => {
    let told = 0;
    for (const town of townIds) for (let day = 210; day < 900; day += 45) {
      const game = at(town, day), heard = rumoursAt(game, town).filter((r) => r.id.includes(':swing/'));
      expect(heard.length).toBeLessThanOrEqual(2);
      for (const r of heard) {
        told++;
        expect(holdsTrue(game, r), r.text).toBe(true);
        expect(r.text).toMatch(/It is not in the news yet/);
        const id = r.id.split(':swing/')[1].split('@')[0];
        expect(market(game).some((s) => s.id === id)).toBe(false);
        const wise = { ...game, rumours: [r] };
        expect(market(wise).some((s) => s.id === id)).toBe(true);
        expect(readGame(JSON.parse(JSON.stringify(wise)))).toEqual(wise);
      }
    }
    expect(told).toBeGreaterThan(20);
    for (const town of townIds) expect(rumoursAt(at(town, 120), town).some((r) => r.id.includes('swing'))).toBe(false);
  });
  test('tells first of what is good for our own goods, and only of ports we know', () => {
    const game = at('occator', 300), rows = marketRows({ ...game, tally: { ...game.tally, visited: ['occator', 'phobos-yard'] } });
    expect(new Set(rows.map((r) => r.town)).size).toBeLessThanOrEqual(2);
    const one = market(game).find((s) => s.by > 1 && game.tally.visited.includes(s.town));
    if (one) expect(marketRows({ ...game, hold: [{ goods: one.goods[0], pods: 3, cost: 0 }] })[0].rows.some((r) => r.ours === 'aboard')).toBe(true);
  });
  test('ends the same after one long skip and after many short ones', () => {
    const fresh = at('occator', 400), game = ok(transfer(ok(buyVi(ok(register({ ...fresh, purse: 60_000, deeds: [{ site: sites[0].id, day: 1, price: 1, taken: 0, state: 'held', outpost: { ready: 0, pods: 0, at: 400 * DAY, works: [], seen: 0 } }], tally: { ...fresh.tally, visited: [...townIds] } }, 'Norgate & Niece')))), 30_000));
    const start = ok(startLine(game, VI.id, [{ at: 'occator', loads: ['trade'] }, { at: BEST, loads: ['trade'] }]));
    const go = (g: Game, days: number) => { const t = g.at + days * DAY; return settleCompany({ ...g, at: t }); };
    const long = go(start, 500);
    let short = start;
    for (let i = 0; i < 1_000; i++) short = go(short, 0.5);
    expect(short).toEqual(long);
    expect(long.company!.lines[0].loops).toBeGreaterThan(1);
  });
});
