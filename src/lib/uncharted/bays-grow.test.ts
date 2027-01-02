import { describe, expect, test } from 'vitest';
import { balance, bays, bayWorth, deedAt, dropBay, flows, growBay, growDays, growHold, kindAt, lacking, needs, orderBay, peopleIn } from './bays';
import { buyVi, register, transfer } from './company';
import { settleCompany } from './company-clock';
import { bayIds, type BayId } from './company-types';
import { bayRows, bayWord, growWords } from './company-views';
import { newGame } from './game';
import { goodsIn } from './rooms';
import { regionIds, rockOf, rocksIn } from './rocks';
import { readGame } from './save';
import { DAY, type Deed, type Did, type Game, type GoodsId } from './types';

// A bay made twice and three times the size it was cut: what it takes, what it
// does then, and that it works on in the meantime.

const START = 400 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return settleCompany({ ...game, at }); };
const again = (game: Game) => readGame(JSON.parse(JSON.stringify(game)));
function base(ids: BayId[], store: Partial<Record<GoodsId, number>>, ore: GoodsId = 'iron-nickel') {
  for (let seed = 1; seed < 400; seed++) {
    const fresh = newGame(seed, 2_461_400.5);
    const site = regionIds.slice(0, 3).flatMap((region) => rocksIn(fresh, region)).find((id) => { const rock = rockOf(id); return rock?.solid && rock.site?.ore === ore && rock.metres >= 350; });
    if (!site) continue;
    const deed: Deed = { site, day: 390, price: 2_000, taken: 0, state: 'held', outpost: { ready: START, pods: 0, at: START, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 }, gallery: { bays: ids.map((id) => ({ id, since: START, ready: START })), store } };
    const game: Game = { ...fresh, at: START, purse: 60_000, inPort: true, world: 'ceres', deeds: [deed], call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: ['highport', 'occator'] } };
    return { site, game: ok(transfer(ok(buyVi(ok(register(game, 'Norgate & Niece')))), 40_000)) };
  }
  throw new Error('no such rock');
}
const food = { food: 60, filters: 30, cells: 40 };
const withKit = (id: BayId, level: 0 | 1) => { const store: Partial<Record<GoodsId, number>> = { ...food }; for (const goods of goodsIn(bays[id].grow![level])) store[goods] = (store[goods] ?? 0) + bays[id].grow![level][goods]!; return store; };

describe('a larger bay', () => {
  test('is there for every one but the slip, and its second size takes what only our plants make', () => {
    const made: GoodsId[] = ['glass', 'plastics', 'alloy', 'sheet', 'bits', 'medicine', 'sections', 'drones'];
    for (const id of bayIds) {
      if (id === 'slip') { expect(bays[id].grow).toBeUndefined(); continue; }
      const [first, second] = bays[id].grow!;
      expect(goodsIn(first).some((g) => made.includes(g)), id).toBe(false);
      expect(goodsIn(second).some((g) => made.includes(g)), id).toBe(true);
    }
  });
  test('does twice and three times the work, for less than that in light and hands', () => {
    for (const id of bayIds) for (const level of [1, 2] as const) {
      const first = bays[id], now = kindAt(id, level);
      if (first.gives) expect(now.gives).toBeCloseTo(first.gives * (level + 1), 9);
      if (first.power > 0) expect(now.power).toBe(first.power * (level + 1));
      if (first.power < 0) { expect(-now.power).toBeGreaterThan(-first.power); expect(-now.power).toBeLessThanOrEqual(-first.power * (level + 1)); }
    }
  });
  test('works on at the old size while the drill is at it, and at the new one after', () => {
    const { game, site } = base(['reactor', 'habitat', 'smelter'], { ...withKit('habitat', 0), 'iron-nickel': 100 });
    const ordered = ok(growBay(game, site, 1)), days = growDays('habitat', 0);
    expect(deedAt(ordered, site)!.gallery!.bays[1].more?.ready).toBe(START + days * DAY);
    expect(deedAt(ordered, site)!.gallery!.store.filters).toBe(food.filters);
    expect(peopleIn(deedAt(ordered, site)!, ordered.at)).toBe(6);
    const before = run(ordered, days - 1), after = run(ordered, days + 1);
    expect(peopleIn(deedAt(before, site)!, before.at)).toBe(6);
    expect(deedAt(before, site)!.gallery!.bays[2].ran).toBe(1);
    expect(peopleIn(deedAt(after, site)!, after.at)).toBe(12);
    expect(deedAt(after, site)!.gallery!.bays[1]).toMatchObject({ level: 1 });
    expect(deedAt(after, site)!.gallery!.bays[1].more).toBeUndefined();
    expect(after.company!.news.some((l) => /habitat at .* is twice the size/.test(l.text))).toBe(true);
    expect(again(after)).toEqual(after);
    expect(again(ordered)).toEqual(ordered);
  });
  test('waits for its parts, which our ships are asked for, and can be taken back until then', () => {
    const { game, site } = base(['reactor', 'habitat', 'smelter'], food), ordered = ok(growBay(game, site, 2)), deed = deedAt(ordered, site)!;
    expect(lacking(deed)).toEqual(bays.smelter.grow![0]);
    expect(needs(ordered, deed).slice(0, 2).map((n) => n.goods).sort()).toEqual(['machinery', 'metals']);
    expect(bayWord(deed, deed.gallery!.bays[2], ordered.at)).toMatch(/waits for .* to grow/);
    expect(growHold(ordered, site, 2)).toBeTruthy();
    const back = ok(dropBay(ordered, site, 2));
    expect(lacking(deedAt(back, site)!)).toEqual({});
    expect(deedAt(back, site)!.gallery!.bays).toHaveLength(3);
  });
  test('is cut one at a time, with the new ones', () => {
    const { game, site } = base(['reactor', 'habitat'], { ...withKit('reactor', 0), machinery: 20, metals: 20, filters: 30, electronics: 4 });
    const two = ok(orderBay(ok(growBay(game, site, 0)), site, 'smelter')), at = deedAt(two, site)!.gallery!.bays;
    expect(at[0].more?.ready).toBeDefined();
    expect(at[2].ready).toBeUndefined();
    const done = run(two, growDays('reactor', 0));
    expect(deedAt(done, site)!.gallery!.bays[2].ready).toBe(START + (growDays('reactor', 0) + bays.smelter.days) * DAY);
  });
  test('stops at three times, asks for an open one, and never touches the slip', () => {
    const { game, site } = base(['reactor', 'slip'], food);
    expect(growHold(game, site, 1)).toBeTruthy();
    const great: Game = { ...game, deeds: game.deeds.map((d) => ({ ...d, gallery: { ...d.gallery!, bays: d.gallery!.bays.map((b) => (b.id === 'reactor' ? { ...b, level: 2 as const } : b)) } })) };
    expect(growHold(great, site, 0)).toMatch(/roof/);
    expect(balance(deedAt(great, site)!, great.at).light).toBe(3 * bays.reactor.power);
    expect(bayWorth(deedAt(great, site)!)).toBeGreaterThan(bayWorth(deedAt(game, site)!));
    expect(growHold(ok(orderBay(game, site, 'sun')), site, 2)).toMatch(/open first/);
  });
  test('asks for more to eat and to work on', () => {
    const { game, site } = base(['reactor', 'habitat', 'smelter'], food);
    const large: Game = { ...game, deeds: game.deeds.map((d) => ({ ...d, gallery: { ...d.gallery!, bays: d.gallery!.bays.map((b) => ({ ...b, level: 1 as const })) } })) };
    const out = (g: Game, goods: GoodsId) => flows(g, deedAt(g, site)!).find((f) => f.goods === goods)!.out;
    expect(out(large, 'food')).toBeCloseTo(2 * out(game, 'food'), 6);
    expect(out(large, 'iron-nickel')).toBeCloseTo(2 * out(game, 'iron-nickel'), 6);
  });
  test('ends the same after one long skip and after many short ones', () => {
    const { game, site } = base(['reactor', 'habitat', 'smelter', 'workshop'], { ...food, metals: 60, machinery: 60, electronics: 10 });
    const start = ok(growBay(ok(growBay(ok(growBay(game, site, 3)), site, 0)), site, 1)), long = run(start, 120);
    let short = start;
    for (let i = 0; i < 240; i++) short = run(short, 0.5);
    expect(short.deeds).toEqual(long.deeds);
    expect(short.company!.news).toEqual(long.company!.news);
    expect(deedAt(long, site)!.gallery!.bays.map((b) => b.level ?? 0)).toEqual([1, 1, 0, 1]);
  });
  test('tells what it takes, and warns where the bay has too little to do as it is', () => {
    expect(growWords('smelter', 0)).toMatch(/^Twice what it did .* more power and .* It takes 5 machinery, 7 metals, about /);
    expect(growWords('smelter', 0, 0.3)).toMatch(/runs at 30% as it is/);
    expect(growWords('smelter', 1, 1)).not.toMatch(/as it is/);
    const { game, site } = base(['reactor', 'sun', 'sun'], food);
    expect(bayRows(deedAt(game, site)!, game.at).map((r) => [r.id, r.n, r.grows])).toEqual([['reactor', 1, 'can'], ['sun', 2, 'can']]);
  });
});
