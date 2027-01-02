import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { bays, balance, deedAt, galleryFor, lacking, leaveAt, makes, nameBase, needs, orderBay, peopleIn, restBay, SHELF, takeAt, TOWN } from './bays';
import { alerts, basesOf, buyVi, changeStops, charterHold, CHARTER, endLine, lineHold, papersFor, register, startLine, stopsHold, transfer, VI, worth } from './company';
import { weekNet } from './company-books';
import { settleCompany } from './company-clock';
import { bySoon, forecast, suggestLines } from './company-plans';
import { bayRows, draftRows, glassRows, growRows, hallRows, payRow, probeRows, rankRows, refitRows, stageRows, starWords, trimRows } from './company-tables';
import { BEST, bayIds, type Gallery, type Stock, type Stop } from './company-types';
import { newGame } from './game';
import { aboard, carries, daysBetween, legCost } from './lines';
import { trimOf } from './refits';
import { hullClasses, hullIds } from './old-hulls';
import { fleetPay } from './old-ships';
import { giveRing, ringClosed, ringLeft, ringRows, stages } from './ring-orders';
import { regionIds, rockOf, rocksIn } from './rocks';
import { goodsIn, kitPods } from './rooms';
import { readGame } from './save';
import { draftOf, drafts, draftWorth, layHull, planHull } from './slip';
import { DAY, type Deed, type Did, type Game, type GoodsId } from './types';

const START = 200 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
/** A solid rock round Ceres with this ore in it, in some save. */
function found(ore: GoodsId, metres = 0) {
  for (let seed = 1; seed < 400; seed++) {
    const game = newGame(seed, 2_461_400.5);
    for (const region of regionIds.slice(0, 3)) for (const id of rocksIn(game, region)) {
      const rock = rockOf(id);
      if (rock?.solid && rock.site?.ore === ore && rock.metres >= metres) return { game, id };
    }
  }
  throw new Error('no such rock');
}
function captain(ore: GoodsId = 'iron-nickel', metres = 350): { game: Game; site: string } {
  const { game, id } = found(ore, metres);
  const deed: Deed = { site: id, day: 190, price: 2_000, taken: 0, state: 'held', outpost: { ready: START, pods: 0, at: START, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } };
  return { site: id, game: { ...game, at: START, purse: 20_000, inPort: true, world: 'ceres', deeds: [deed], call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...game.tally, visited: ['highport', 'shackleton', 'phobos-yard', 'occator'] } } };
}
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return settleCompany({ ...game, at }); };
const needsThenHome = (site: string, town = 'occator'): Stop[] => [{ at: town, loads: ['needs', 'trade'] }, { at: site, loads: ['makes'] }];
function company(ore?: GoodsId, metres?: number) {
  const { game, site } = captain(ore, metres);
  return { site, game: ok(transfer(ok(buyVi(ok(register(game, 'Norgate & Niece')))), 8_000)) };
}
const again = (game: Game) => readGame(JSON.parse(JSON.stringify(game)));

describe('the company', () => {
  test('is entered at Occator, once there is something to run', () => {
    const { game } = captain();
    expect(charterHold({ ...game, deeds: [] })).toMatch(/rig/);
    expect(charterHold({ ...game, call: undefined })).toMatch(/Occator/);
    const entered = ok(register(game, '  Norgate   & Niece '));
    expect(entered.company!.name).toBe('Norgate & Niece');
    expect(entered.purse).toBe(game.purse - CHARTER);
    expect(charterHold(entered)).toMatch(/already/);
    expect(again(entered)).toEqual(entered);
  });
  test('moves money between the purse and the account, and never makes any', () => {
    const { game } = company();
    const before = game.purse + game.company!.account;
    const drawn = ok(transfer(game, -3_000));
    expect(drawn.purse + drawn.company!.account).toBe(before);
    expect(transfer(game, game.purse + 1)).toHaveProperty('no');
    expect(transfer(game, -game.company!.account - 1)).toHaveProperty('no');
    expect(transfer({ ...game, call: undefined }, 100)).toHaveProperty('no');
  });
  test('a save from before it stays the same game', () => {
    const { game } = captain();
    expect(settleCompany(game)).toBe(game);
    expect(again(game)).toEqual(game);
  });
});

describe('a line', () => {
  test('brings ore in and food out, and earns more than hire', () => {
    const { game, site } = company();
    const hired = run(game, 900);
    const flown = run(ok(startLine(game, VI.id, needsThenHome(site, 'highport'))), 900);
    expect(flown.company!.lines[0].loops).toBeGreaterThan(1);
    expect(flown.company!.account).toBeGreaterThan(hired.company!.account);
    // What she flies for us is not hired out as well.
    expect(fleetPay(flown).cr).toBe(0);
  });
  test('ends the same after one long skip and after many short ones', () => {
    const { game, site } = company();
    let start = ok(startLine(game, VI.id, needsThenHome(site, 'phobos-yard')));
    for (const bay of ['sun', 'habitat', 'smelter'] as const) start = ok(orderBay(start, site, bay));
    const long = run(start, 500);
    let short = start;
    for (let i = 0; i < 1_000; i++) short = run(short, 0.5);
    expect(short).toEqual(long);
  });
  test('depends on the date: the same trip is twice as long in a bad month', () => {
    const { game } = company();
    const days = Array.from({ length: 30 }, (_, i) => daysBetween(game, 'occator', 'phobos-yard', game.at + i * 30 * DAY));
    expect(Math.max(...days)).toBeGreaterThan(2 * Math.min(...days));
  });
  test('and on the ship: a faster one takes fewer days, and a bad month is as bad for her', () => {
    const { game } = company();
    const trip = (hull: 'mule' | 'starling', month: number) => daysBetween(game, 'occator', 'phobos-yard', game.at + month * 30 * DAY, hullClasses[hull].trim!.pace);
    for (let month = 0; month < 30; month++) expect(trip('mule', month) / trip('starling', month)).toBeCloseTo(hullClasses.starling.trim!.pace);
  });
  test('a Mule and an Ox fly as they did before the classes differed', () => {
    const { game } = company(), line = {}, mule = game.oldShips![0], ox = { ...mule, hull: 'ox' as const };
    expect([trimOf(mule), trimOf(ox)]).toEqual([{ pods: 100, pace: 1, wage: 12, fuel: 1, turn: 1 }, { pods: 200, pace: 1, wage: 24, fuel: 2, turn: 1 }]);
    expect(legCost(game, ox, line, 'highport', 50, 2, game.at).wages).toBe(2 * legCost(game, mule, line, 'highport', 50, 2, game.at).wages);
    expect(hullIds.filter((id) => !hullClasses[id].trim)).toEqual(['cathedral']);
  });
  test('a free stop goes where the day pays best', () => {
    const { game, site } = company();
    const start = ok(startLine(game, VI.id, [{ at: site, loads: ['makes'] }, { at: BEST, loads: ['needs'] }]));
    const ports = new Set<string>();
    let now = start;
    for (let i = 0; i < 300; i++) { now = run(now, 9.3); ports.add(now.company!.lines[0].to); }
    expect([...ports].filter((p) => p !== site).length).toBeGreaterThan(0);
    expect(now.company!.account).toBeGreaterThan(start.company!.account);
  });
  test('never carries more than she holds, and every save on the way loads again', () => {
    const { game, site } = company();
    let now = ok(orderBay(ok(orderBay(ok(startLine(game, VI.id, needsThenHome(site, 'highport'))), site, 'sun')), site, 'habitat'));
    for (let i = 0; i < 120; i++) {
      now = run(now, 7);
      expect(aboard(now.company!.lines[0])).toBeLessThanOrEqual(carries(now.oldShips![0]));
      expect(again(now)).toEqual(now);
    }
  });
  test('nobody trades at a loss, however many ships share the run', () => {
    const { game } = company();
    const ships = Array.from({ length: 4 }, (_, i) => ({ ...game.oldShips![0], id: 'ship/' + i }));
    let now: Game = { ...game, purse: 40_000, oldShips: ships };
    for (const ship of ships) { const next = startLine(now, ship.id, [{ at: 'highport', loads: ['trade'] }, { at: 'shackleton', loads: ['trade'] }]); if ('game' in next) now = next.game; }
    now = run(now, 400);
    expect(now.company!.weeks.reduce((n, w) => n + (w.sold ?? 0) + (w.bought ?? 0), 0)).toBeGreaterThan(0);
    expect(now.company!.account).toBeGreaterThan(game.company!.account);
  });
  test('the loops that are suggested beat hire, and one that begins far away stands behind one that pays at once', () => {
    const { game } = company();
    const plans = suggestLines(game, VI.id);
    expect(plans).toHaveLength(3);
    expect(plans[0].said.perDay).toBeGreaterThan(80);
    expect([...plans].sort(bySoon)).toEqual(plans);
    const near = { stops: [], said: { days: 5, cr: 950, perDay: 190, loops: 9, there: 1 } }, far = { stops: [], said: { days: 6, cr: 1_218, perDay: 203, loops: 9, there: 70 } };
    expect([far, near].sort(bySoon)).toEqual([near, far]);
    for (const plan of plans) expect(stopsHold(game, plan.stops)).toBeUndefined();
  });
  test('a ship on a long loop leaves enough to last until she is back', () => {
    const { game, site } = company();
    let now = ok(startLine(ok(orderBay(ok(orderBay(game, site, 'sun')), site, 'habitat')), VI.id, [{ at: 'highport', loads: ['needs'] }, { at: 'occator', loads: ['needs'] }, { at: site, loads: ['makes'] }]));
    while (now.company!.lines[0].loops < 2) now = run(now, 5);
    expect(now.company!.lines[0].last!.days).toBeGreaterThan(90);
    expect(peopleIn(deedAt(now, site)!, now.at)).toBe(6);
    for (let day = 0; day < 400; day += 5) {
      now = run(now, 5);
      expect(now.deeds[0].gallery!.short ?? []).not.toContain('food');
      expect(now.deeds[0].gallery!.short ?? []).not.toContain('filters');
    }
  });
  test('says so when a ship brings in next to nothing, and not in her first loops', () => {
    const { game } = company();
    let now = ok(startLine(game, VI.id, [{ at: 'highport', loads: [] }, { at: 'shackleton', loads: [] }]));
    expect(alerts(now).map((a) => a.id)).not.toContain('loss/' + VI.id);
    while (now.company!.lines[0].loops < 3) now = run(now, 5);
    expect(alerts(now).map((a) => a.id)).toContain('loss/' + VI.id);
  });
  test('a hull is built on a slip, for as many ships as there are papers', () => {
    const { game, site } = company();
    const deed = deedAt(game, site)!, ready: Game = { ...game, deeds: [{ ...deed, gallery: { bays: [{ id: 'slip', since: START, ready: START }], store: { ...draftOf().kit } } }] };
    expect(layHull(game, site, 'First')).toHaveProperty('no');
    const laid = ok(layHull(ready, site, 'First'));
    expect(deedAt(laid, site)!.gallery!.store).toEqual({});
    expect(again(laid)).toEqual(laid);
    const built = run(laid, draftOf().days + 1);
    expect(built.oldShips!.map((s) => s.name)).toContain('First');
    expect(ok(startLine(built, built.oldShips!.at(-1)!.id, needsThenHome(site))).company!.lines).toHaveLength(1);
    const many: Game = { ...ready, oldShips: Array.from({ length: papersFor(ready) }, (_, i) => ({ ...ready.oldShips![0], id: 'ship/' + i })) };
    expect(layHull(many, site, 'One too many')).toEqual({ no: expect.stringContaining('papers') });
  });
  test('a slip builds what it is told to, and an Ox where nobody said anything', () => {
    const { game, site } = company(), deed = deedAt(game, site)!;
    const slip = (store: Stock, more: Partial<Gallery> = {}): Game => ({ ...game, purse: 300_000, deeds: [{ ...deed, gallery: { bays: [{ id: 'slip', since: START, ready: START }], store, ...more } }] });
    for (const draft of drafts) {
      const planned = ok(planHull(slip({ ...draft.kit }), site, draft.hull)), built = run(ok(layHull(planned, site, 'First')), draft.days + 1), ship = built.oldShips!.at(-1)!;
      expect(ship).toMatchObject({ hull: draft.hull, use: draft.use, sound: 100, cost: draftWorth(draft) });
      expect(hullClasses[draft.hull].uses).toContain(draft.use);
      expect(again(built)).toEqual(built);
      // The store has room for all of it, and the parts are not sold in the meantime.
      for (const goods of goodsIn(draft.kit)) expect(draft.kit[goods]!).toBeLessThanOrEqual(SHELF);
      expect(makes(planned, deedAt(planned, site)!)).toEqual([]);
    }
    expect(planHull({ ...slip({}), purse: 0 }, site, 'windjammer')).toEqual({ no: expect.stringMatching(/a concern/) });
    // A keel from before there was a choice.
    const old = run(slip({}, { hull: { name: 'Old', ready: START + 5 * DAY } }), 6);
    expect(old.oldShips!.at(-1)).toMatchObject({ name: 'Old', hull: 'ox', use: 'freighter', cost: 16_000 });
    expect(needs(slip({}), deedAt(slip({}), site)!).map((n) => [n.goods, n.pods])).toEqual(expect.arrayContaining([['metals', 24], ['machinery', 12], ['electronics', 4]]));
  });
  test('refuses what cannot be flown', () => {
    const { game, site } = company();
    expect(stopsHold(game, [{ at: 'occator', loads: [] }])).toMatch(/two stops/);
    expect(stopsHold(game, [{ at: 'occator', loads: [] }, { at: 'occator', loads: [] }])).toMatch(/same place/);
    expect(stopsHold(game, [{ at: 'kerwan', loads: [] }, { at: 'occator', loads: [] }])).toMatch(/stands/);
    const on = ok(startLine(game, VI.id, needsThenHome(site)));
    expect(lineHold(on, VI.id)).toMatch(/already/);
  });
  test('takes new orders under way, and goes back to hire', () => {
    const { game, site } = company();
    const on = run(ok(startLine(game, VI.id, needsThenHome(site, 'highport'))), 30);
    const turned = run(ok(changeStops(on, VI.id, needsThenHome(site, 'occator'))), 300);
    expect(['occator', site]).toContain(turned.company!.lines[0].to);
    const home = ok(endLine(turned, VI.id));
    expect(home.company!.lines).toEqual([]);
    expect(fleetPay({ ...home, at: home.at + 10 * DAY }).cr).toBe(800);
    expect(again(home)).toEqual(home);
  });
  test('ground that is handed back leaves the line without a stop, and nothing breaks', () => {
    const { game, site } = company();
    const on = run(ok(startLine(game, VI.id, needsThenHome(site, 'phobos-yard'))), 60);
    const lost = run({ ...on, deeds: [] }, 400);
    expect(lost.company!.lines[0].laid).toBe(true);
    expect(alerts(lost).some((a) => a.kind === 'ship')).toBe(true);
  });
  test('the account is what the weeks add up to', () => {
    const { game, site } = company();
    const start = { ...game, company: { ...game.company!, account: 5_000, weeks: [] } };
    const end = run(ok(startLine(start, VI.id, needsThenHome(site, 'highport'))), 80);
    expect(end.company!.account).toBe(5_000 + end.company!.weeks.reduce((n, w) => n + weekNet(w), 0));
  });
  test('a forecast is close to what happens, and changes nothing', () => {
    const { game, site } = company();
    const stops = needsThenHome(site, 'highport'), copy = structuredClone(game);
    const said = forecast(game, VI.id, stops);
    expect(game).toEqual(copy);
    expect(said.loops).toBeGreaterThan(1);
    const end = settleCompany({ ...ok(startLine(game, VI.id, stops)), at: game.at + 900 * DAY }, game.at + 900 * DAY, true);
    expect(said.perDay).toBeGreaterThan(0);
    expect(end.company!.lines[0].last!.cr).toBeGreaterThan(0);
  });
});

describe('a base', () => {
  const stocked = (site: string, game: Game): Game => ({ ...game, deeds: game.deeds.map((d) => (d.site === site ? { ...d, gallery: { bays: [], store: { metals: 50, machinery: 40, cells: 10, filters: 12, food: 30, electronics: 10, ceramics: 4 } } } : d)) });
  test('cuts bays one after another, as many as the rock has room for', () => {
    const { game, site } = company();
    let now = stocked(site, game);
    const room = galleryFor(rockOf(site)!.metres);
    for (let i = 0; i < room; i++) now = ok(orderBay(now, site, 'sun'));
    expect(orderBay(now, site, 'sun')).toHaveProperty('no');
    expect(deedAt(now, site)!.gallery!.bays.filter((b) => b.ready !== undefined)).toHaveLength(1);
    now = run(now, 2 * room + 2);
    expect(balance(deedAt(now, site)!, now.at).light).toBe(3 * room);
  });
  test('turns ore into metal once there is light and somebody to do it', () => {
    const { game, site } = company();
    let now = stocked(site, game);
    for (const bay of ['smelter', 'sun', 'sun', 'habitat'] as const) now = ok(orderBay(now, site, bay));
    now = run(now, 8);
    expect(deedAt(now, site)!.gallery!.bays[0].ran ?? 0).toBe(0);
    const metal = deedAt(now, site)!.gallery!.store.metals!;
    now = run(now, 9);
    expect(deedAt(now, site)!.gallery!.bays[0].ran).toBe(1);
    expect(deedAt(now, site)!.gallery!.store.metals!).toBeGreaterThan(metal);
    expect(makes(now, deedAt(now, site)!).some((row) => row.goods === 'metals')).toBe(true);
  });
  test('works slower without food, and goes on when it comes', () => {
    const { game, site } = company();
    let now = stocked(site, game);
    for (const bay of ['sun', 'sun', 'habitat', 'smelter'] as const) now = ok(orderBay(now, site, bay));
    now = run(now, 400);
    expect(deedAt(now, site)!.gallery!.short).toContain('food');
    expect(peopleIn(deedAt(now, site)!, now.at)).toBe(6);
    expect(needs(now, deedAt(now, site)!).slice(0, 2).map((n) => n.goods)).toEqual(['filters', 'food']);
    now = { ...now, inPort: true, world: 'ceres', hold: [{ goods: 'food', pods: 20 }, { goods: 'filters', pods: 5 }] };
    now = run(ok(leaveAt(ok(leaveAt(now, site, 'food', 20)), site, 'filters', 5)), 2);
    expect(deedAt(now, site)!.gallery!.short ?? []).not.toContain('food');
  });
  test('nothing in store is ever below nothing, whatever is built', () => {
    const { game, site } = company();
    for (let n = 0; n < 12; n++) {
      let now = ok(startLine(stocked(site, game), VI.id, needsThenHome(site, n % 2 ? 'occator' : 'highport')));
      for (let i = 0; i < 8; i++) { const next = orderBay(now, site, bayIds[(n * 3 + i * 7) % bayIds.length]); if ('game' in next) now = next.game; }
      for (let i = 0; i < 40; i++) {
        now = run(now, 9);
        const deed = deedAt(now, site)!;
        for (const pods of Object.values(deed.gallery!.store)) expect(pods).toBeGreaterThan(0);
        expect(deed.outpost!.pods).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(deed.outpost!.pods)).toBe(true);
      }
      expect(again(now)).toEqual(now);
    }
  });
  test('a supply line builds it from nothing', () => {
    const { game, site } = company();
    let now = ok(startLine(game, VI.id, needsThenHome(site, 'occator')));
    for (const bay of ['sun', 'habitat', 'sun', 'smelter'] as const) now = ok(orderBay(now, site, bay));
    expect(kitPods(lacking(deedAt(now, site)!))).toBeGreaterThan(5);
    now = run(now, 60);
    expect(deedAt(now, site)!.gallery!.bays.filter((b) => b.ready !== undefined && b.ready <= now.at)).toHaveLength(4);
  });
  test('a plant stands still when told to, and what it used is left for others', () => {
    const { game, site } = company();
    let now = stocked(site, game);
    for (const bay of ['sun', 'sun', 'habitat', 'smelter'] as const) now = ok(orderBay(now, site, bay));
    now = run(now, 20);
    const still = run(ok(restBay(now, site, 3, true)), 5), on = run(now, 5);
    expect(deedAt(still, site)!.gallery!.store.metals!).toBeLessThan(deedAt(on, site)!.gallery!.store.metals!);
    expect(restBay(now, site, 0, true)).toHaveProperty('no');
    expect(again(still)).toEqual(still);
  });
  test('the captain can leave pods there and take them out again', () => {
    const { game, site } = company();
    const has = { ...stocked(site, game), hold: [{ goods: 'electronics' as const, pods: 3, cost: 1_800 }] };
    const left = ok(leaveAt(has, site, 'electronics', 9));
    expect([left.hold, deedAt(left, site)!.gallery!.store.electronics]).toEqual([[], 13]);
    const back = ok(takeAt(left, site, 'electronics', 3));
    expect([back.hold[0].pods, deedAt(back, site)!.gallery!.store.electronics]).toEqual([3, 10]);
    expect(leaveAt({ ...has, world: 'earth' }, site, 'electronics', 1)).toHaveProperty('no');
  });
  test('twelve people make it a town, and it can have a name', () => {
    const { game, site } = company();
    let now = stocked(site, game);
    for (const bay of ['sun', 'habitat', 'habitat'] as const) now = ok(orderBay(now, site, bay));
    now = run(now, 30);
    expect(peopleIn(deedAt(now, site)!, now.at)).toBe(TOWN);
    expect(now.company!.weeks.reduce((n, w) => n + (w.docking ?? 0), 0)).toBeGreaterThan(0);
    expect(ok(nameBase(now, site, 'Norgate')).deeds[0].gallery!.name).toBe('Norgate');
    expect(basesOf(now)).toHaveLength(1);
  });
  test('every bay has a name, a kit and something it does', () => {
    for (const id of bayIds) expect(kitPods(bays[id].kit) > 0 && bays[id].does.length > 10 && bays[id].id === id).toBe(true);
  });
});

describe('the Ring', () => {
  test('is closed stage by stage, and pays for each pod and each stage', () => {
    let { game } = captain();
    game = { ...game, call: { town: 'highport', since: 0, berthPaid: true, rounds: 0 } };
    for (const stage of stages) {
      const rows = ringRows(game), purse = game.purse;
      game = ok(giveRing({ ...game, hold: rows.map((r) => ({ goods: r.goods, pods: r.want + 5 })) }));
      expect(game.purse - purse).toBe(stage.prize + rows.reduce((n, r) => n + r.want * r.pays, 0));
      expect(game.hold.every((lot) => lot.pods === 5)).toBe(true);
      expect(again(game)).toEqual(game);
    }
    expect(ringClosed(game)).toBe(true);
    expect(giveRing(game)).toHaveProperty('no');
  });
  test('gets what we made from a line of ours, and nothing that was bought', () => {
    const { game, site } = company();
    const metal = { ...game, deeds: game.deeds.map((d) => ({ ...d, gallery: { bays: [], store: { metals: 50 } } })) };
    const made = run(ok(startLine(metal, VI.id, [{ at: site, loads: ['ring'] }, { at: 'highport', loads: [] }])), 200);
    expect(ringLeft(made, 'metals')).toBe(10);
    expect(made.company!.weeks.reduce((n, w) => n + (w.ring ?? 0), 0)).toBe(50 * 360);
    const bought = run(ok(startLine(game, VI.id, [{ at: 'shackleton', loads: ['metals'] }, { at: 'highport', loads: [] }])), 200);
    expect(ringLeft(bought, 'metals')).toBe(60);
    const moon = { ...game, call: { ...game.call!, town: 'highport' as const }, hold: [{ goods: 'metals' as const, pods: 20, cost: 2_000 }] };
    expect(giveRing(moon)).toHaveProperty('no');
  });
});
test('worth counts what is owned, and a charter does not change it by much', () => {
  const { game } = captain();
  expect(Math.abs(worth(ok(register(game, 'X'))) - worth(game))).toBeLessThan(CHARTER);
});
test('the document says what the rules say', () => {
  const doc = readFileSync('docs/COMPANY.md', 'utf8');
  for (const row of [...bayRows(), ...growRows(), ...stageRows(), ...rankRows(), ...trimRows(), ...refitRows(), ...draftRows(), ...hallRows(), ...glassRows(), ...probeRows(), ...starWords(), payRow()]) expect(doc, row).toContain(row);
});
