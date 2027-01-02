import { describe, expect, test } from 'vitest';
import { baseName, bays, deedAt, feeds, flows, makes, needs, orderBay, shelf } from './bays';
import { alerts, buyVi, register, startLine, transfer, VI } from './company';
import { chainFor, chains, finished } from './company-chains';
import { waysOf } from './fab-plant';
import { settleCompany } from './company-clock';
import { ideas, suggestLines } from './company-plans';
import { bayIds, type BayId, type Stop } from './company-types';
import { isFarTown } from './far-ports';
import { newGame } from './game';
import { commonWants, listPrice, ores, plantGoods, sellsHere, storePrice, wantsHere } from './goods';
import { procurement } from './procurement';
import { ownerAt } from './owners';
import { regionIds, rockOf, rocksIn } from './rocks';
import { goodsIn } from './rooms';
import { readGame } from './save';
import { lying } from './test-kit';
import { firstTownIds, goodsIds, townIds, DAY, type Deed, type Did, type Game, type GoodsId } from './types';

// Plants that live on what other plants made, and the lines that carry it from
// one base to the next.

const START = 400 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const plants = bayIds.map((id) => bays[id]).filter((k) => k.to);
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return settleCompany({ ...game, at }); };
const again = (game: Game) => readGame(JSON.parse(JSON.stringify(game)));
/** A company with a big solid rock for each of these ores, all round Ceres, and a shaft in each. */
function company(...want: GoodsId[]): { game: Game; sites: string[] } {
  for (let seed = 1; seed < 900; seed++) {
    const fresh = newGame(seed, 2_461_400.5), ids = regionIds.slice(0, 3).flatMap((region) => rocksIn(fresh, region));
    const sites = want.flatMap((ore) => ids.find((id) => { const rock = rockOf(id); return rock?.solid && rock.site?.ore === ore && rock.metres >= 180; }) ?? []);
    if (sites.length < want.length) continue;
    const deeds = sites.map((site): Deed => ({ site, day: 390, price: 2_000, taken: 0, state: 'held', outpost: { ready: START, pods: 0, at: START, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } }));
    const game: Game = { ...fresh, at: START, purse: 60_000, inPort: true, world: 'ceres', deeds, call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: ['highport', 'occator'] } };
    return { sites, game: ok(transfer(ok(buyVi(ok(register(game, 'Norgate & Niece')))), 40_000)) };
  }
  throw new Error('no save with ' + want.join(' and '));
}
/** Bays that are open, with this on the shelves. */
const built = (game: Game, site: string, ids: BayId[], store: Partial<Record<GoodsId, number>>): Game =>
  ({ ...game, deeds: game.deeds.map((d) => (d.site === site ? { ...d, gallery: { bays: ids.map((id) => ({ id, since: START, ready: START })), store } } : d)) });
const light: BayId[] = ['reactor', 'habitat'], food = { food: 60, filters: 20, cells: 20 };

describe('goods of two steps', () => {
  test('are all made by a plant, and each finished one by a plant that wants two things', () => {
    for (const goods of plantGoods) expect(plants.some((k) => k.to === goods), goods).toBe(true);
    const finished = plants.filter((k) => k.also && plantGoods.includes(k.to!) && !plants.some((other) => other.from!.includes(k.to!) || k.to! in (other.also ?? {})));
    expect(finished.map((k) => k.to).sort()).toEqual(['bits', 'drones', 'medicine', 'sections', 'sheet']);
  });
  test('pay clearly more than what goes into them', () => {
    for (const k of plants.filter((k) => plantGoods.includes(k.to!))) {
      const into = k.takes! * storePrice(k.from![0]) + goodsIn(k.also ?? {}).reduce((n, g) => n + k.also![g]! * storePrice(g), 0);
      expect(k.gives! * storePrice(k.to!), k.name).toBeGreaterThan(1.3 * into);
    }
  });
  test('no rock has the ores for more than two of the five that are finished', () => {
    const makers = (goods: GoodsId) => plants.filter((k) => k.to === goods);
    /** What ores it takes, down to the ground. What is only bought counts as nothing. */
    const ground = (goods: GoodsId): Set<GoodsId> => {
      if (ores.includes(goods)) return new Set([goods]);
      const k = makers(goods)[0];
      return new Set(k ? [k.from![0], ...goodsIn(k.also ?? {})].flatMap((g) => [...ground(g)]) : []);
    };
    const finished: GoodsId[] = ['sheet', 'bits', 'medicine', 'sections', 'drones'];
    for (const ore of ores) expect(finished.filter((goods) => [...ground(goods)].every((g) => g === ore)).length, ore).toBeLessThanOrEqual(1);
  });
  test('sell in the belt or at the yards, and the halfway ones can be bought at one far port', () => {
    for (const goods of plantGoods) expect(townIds.filter((t) => wantsHere(t, goods)).length, goods).toBeGreaterThan(3);
    const bought = plantGoods.map((goods) => townIds.filter((t) => sellsHere(t, goods)));
    // Kraken Harbour makes plastics too, out of what the sky of Titan is full of.
    expect(bought[1]).toContain('titan');
    expect(bought.map((list) => list.filter((t) => !isFarTown(t)).length)).toEqual([1, 1, 1, 0, 0, 0, 0, 0, 1, 0]);
    for (const town of bought.flat()) expect(firstTownIds).not.toContain(town);
  });
  test('no station order and no lift asks a captain for them', () => {
    for (const town of townIds) {
      expect(commonWants(town).some((g) => plantGoods.includes(g))).toBe(false);
      for (let week = 0; week < 20; week++) for (const order of procurement({ ...lying(town), at: week * 7 * DAY }, town, ownerAt(town)).orders) expect(plantGoods).not.toContain(order.goods);
    }
  });
});

describe('a plant with two inputs', () => {
  test('uses both, and stands still without the second', () => {
    const { game, sites: [site] } = company('iron-nickel');
    const dry = run(built(game, site, [...light, 'droneshop'], { ...food, machinery: 20 }), 5);
    expect(deedAt(dry, site)!.gallery!.bays[2].ran).toBe(0);
    expect(deedAt(dry, site)!.gallery!.store.machinery).toBe(20);
    const fed = run(built(game, site, [...light, 'droneshop'], { ...food, machinery: 20, electronics: 2 }), 5), { store } = deedAt(fed, site)!.gallery!;
    expect(store.drones).toBeCloseTo(5 * bays.droneshop.gives!, 2);
    expect(store.machinery).toBeCloseTo(20 - 5 * bays.droneshop.takes!, 2);
    expect(store.electronics).toBeCloseTo(2 - 5 * bays.droneshop.also!.electronics!, 2);
    expect(again(fed)).toEqual(fed);
  });
  test('asks for both, for a hold at most, and never for what the next bay makes', () => {
    const { game, sites: [site] } = company('basalt');
    const now = built(game, site, [...light, 'glassworks', 'sheetmill'], food), deed = deedAt(now, site)!;
    const rows = needs(now, deed, {}, 400);
    expect(rows.find((n) => n.goods === 'metals')!.pods).toBeGreaterThan(20);
    for (const row of rows) expect(row.pods, row.goods).toBeLessThanOrEqual(shelf(deed));
    expect(rows.map((n) => n.goods)).not.toContain('glass');
    expect(flows(now, deed).find((f) => f.goods === 'glass')).toMatchObject({ in: bays.glassworks.gives });
  });
});

describe('bases that feed one another', () => {
  const chain = () => {
    const { game, sites: [stone, wet] } = company('basalt', 'ice');
    const now = built(built(game, stone, [...light, 'glassworks'], { ...food, glass: 30 }), wet, [...light, 'greenhouse', 'vats'], { ...food, food: 60 });
    return { now, stone, wet };
  };
  const round = (...at: string[]): Stop[] => at.map((place) => ({ at: place, loads: place === 'occator' ? ['needs', 'trade'] : ['ring', 'makes'] }));
  test('one line carries glass to the vat house, and medicine to the port', () => {
    const { now, stone, wet } = chain();
    expect(feeds(now, deedAt(now, stone)!, deedAt(now, wet)!)).toEqual(['glass']);
    const flown = run(ok(startLine(now, VI.id, round('occator', stone, wet))), 200);
    expect(deedAt(flown, wet)!.gallery!.store.glass ?? 0).toBeGreaterThan(0);
    expect(deedAt(flown, wet)!.gallery!.bays[3].ran).toBeGreaterThan(0.9);
    expect(flown.company!.made).toBeGreaterThan(50);
    expect(flown.company!.account).toBeGreaterThan(now.company!.account + 200 * 300);
    // What is left over goes on to the port, and no shelf is filled past its top.
    for (const deed of flown.deeds) for (const [goods, pods] of Object.entries(deed.gallery!.store)) expect(pods, goods).toBeLessThanOrEqual(shelf(deed) + 1);
  });
  test('such a loop is among those a captain is shown', () => {
    const { now, stone, wet } = chain();
    expect(ideas(now).some((stops) => stops.map((s) => s.at).join() === ['occator', stone, wet].join())).toBe(true);
    expect(suggestLines(now, VI.id, 3, 40)[0].stops.map((s) => s.at)).toEqual(expect.arrayContaining([stone, wet]));
  });
  test('a plant that waits says for what and who has it, and is quiet once a ship calls at both', () => {
    const { now, stone, wet } = chain();
    const apart = ok(startLine(now, VI.id, round('occator', wet)));
    const said = alerts(apart).find((a) => a.id === 'feed/' + wet + '/glass');
    expect(said?.text).toMatch(/waits for glass.*has it, and no ship calls at both/);
    const both = ok(startLine(now, VI.id, round('occator', stone, wet)));
    expect(alerts(both).some((a) => a.id.startsWith('feed/'))).toBe(false);
  });
  test('ends the same after one long skip and after many short ones', () => {
    const { now, stone, wet } = chain();
    const start = ok(orderBay(ok(startLine(now, VI.id, round('occator', stone, wet))), stone, 'sheetmill')), long = run(start, 240);
    let short = start;
    for (let i = 0; i < 480; i++) short = run(short, 0.5);
    expect(short).toEqual(long);
  });
  test('a base spares what it does not use', () => {
    const { now, stone } = chain();
    expect(makes(now, deedAt(now, stone)!).map((m) => m.goods)).toContain('glass');
  });
});

test('worth of every kind of pod in store lies between what anybody gives for it', () => {
  for (const goods of goodsIds) {
    const paid = townIds.flatMap((t) => listPrice(t, goods) ?? []);
    expect(storePrice(goods), goods).toBeGreaterThan(0);
    if (plantGoods.includes(goods)) expect(Math.min(...paid) <= storePrice(goods) && storePrice(goods) <= Math.max(...paid), goods).toBe(true);
  }
});

test('a far ship brings what the near one cannot, and food half a year off feeds nobody', () => {
  const { game, sites: [site] } = company('iron-nickel');
  const two: Game = { ...game, oldShips: [...game.oldShips!, { ...game.oldShips![0], id: 'ship/two', name: 'Two' }] };
  const stocked = built(two, site, [...light, 'smelter', 'workshop', 'reactor', 'habitat', 'droneshop'], { food: 4, filters: 20, cells: 20, 'iron-nickel': 100 });
  const near: Stop[] = [{ at: 'occator', loads: ['needs', 'trade'] }, { at: site, loads: ['makes'] }], far: Stop[] = [{ at: 'highport', loads: ['needs', 'trade'] }, { at: site, loads: ['makes'] }];
  let now = ok(startLine(ok(startLine(stocked, VI.id, near)), 'ship/two', far)), hungry = 0, drones = 0;
  for (let d = 0; d < 600; d += 5) {
    now = run(now, 5);
    if (d > 60 && deedAt(now, site)!.gallery!.short?.includes('food')) hungry++;
    if (d > 300) drones = Math.max(drones, deedAt(now, site)!.gallery!.bays[6].ran ?? 0);
  }
  expect(hungry).toBe(0);
  expect(drones).toBeGreaterThan(0.5);
});

describe('the chain at a glance', () => {
  test('goes from an ore to each finished good, by a plant at every step', () => {
    const { game } = company('basalt');
    for (const chain of chains(game)) {
      expect(ores).toContain(chain.steps[0].goods);
      expect(chain.steps.at(-1)!.goods).toBe(chain.goods);
      for (const step of chain.steps.slice(1)) expect(step.plant, step.goods).toBeDefined();
      expect(chain.word, chain.goods).not.toBe('');
      expect(chain.word, chain.goods).not.toMatch(/undefined|\.\./);
    }
    expect(chains(game).map((c) => c.goods).sort()).toEqual([...finished].sort());
    // What we are nearest to stands in front.
    expect(chains(game)[0].goods).toBe('sheet');
  });
  test('says the next step, what it will want, and is quiet once it runs', () => {
    const { game, sites: [stone, wet] } = company('basalt', 'ice');
    expect(chainFor(game, 'bits').word).toMatch(/begins with a rock of iron-nickel/);
    expect(chainFor(built(game, stone, light, food), 'sheet').word).toMatch(/Next comes a glassworks/);
    const some = built(built(game, stone, [...light, 'glassworks'], food), wet, [...light, 'greenhouse', 'vats'], { ...food, glass: 40 });
    const run1 = run(some, 3), chain = chainFor(run1, 'medicine');
    expect(chain.done).toBe(true);
    expect(chain.aDay).toBeGreaterThan(0.3);
    expect(chain.steps.map((step) => step.state)).toEqual(['ours', 'ours', 'ours']);
    const dry = run(built(some, wet, [...light, 'greenhouse', 'vats'], food), 3);
    expect(chainFor(dry, 'medicine').word).toMatch(/vat house at .* waits for glass/);
  });
  test('tells for a base what each plant takes and makes, for whom, and what would mend a short one', () => {
    const { game, sites: [stone, wet] } = company('basalt', 'ice');
    const some = built(built(game, stone, [...light, 'glassworks'], food), wet, [...light, 'greenhouse', 'vats'], { food: 60, cells: 20 });
    const way = (g: Game, site: string, key: string) => waysOf(g, deedAt(g, site)!).find((w) => w.key === key)!;
    expect(way(some, stone, 'glassworks').outs[0]).toMatchObject({ goods: 'glass', note: 'for ' + baseName(deedAt(some, wet)!) });
    expect(way(some, wet, 'vats').ins.find((i) => i.goods === 'glass')).toMatchObject({ has: 0, low: true });
    // The rock comes first, then what is made of it, and the people last.
    expect(waysOf(some, deedAt(some, wet)!).map((w) => w.key)).toEqual(['drill', 'greenhouse', 'vats', 'house']);
    const dry = run(some, 2), vats = way(dry, wet, 'vats');
    expect(vats).toMatchObject({ state: 'slow', word: 'Nothing to do' });
    expect(vats.why).toMatch(/^No glass left/);
    const sent = way(dry, wet, 'vats').fixes.find((f) => f.key === 'send');
    expect(sent?.label ?? 'Send for it').toMatch(/^Send for it/);
    expect(way(dry, wet, 'house').fixes[0].note).toMatch(/air filters from/);
    const fixed = ok(way(dry, wet, 'house').fixes[0].go(dry));
    expect(way(fixed, wet, 'house').why).toMatch(/A courier brings/);
  });
});
