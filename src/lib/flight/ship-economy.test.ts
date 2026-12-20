import { it, expect } from 'vitest';
import { parse } from 'valibot';
import { initialGrid, advanceGrid, distribute } from './aurora/grid';
import { buyers, sources, suppliers, saleTotal, type Market, type Source } from './ship-freight';
import {
  advanceMission,
  startRoute,
  dispatch,
  emptyFleet,
  fleetSchema,
  replaceShuttle,
  type Fleet,
  type Petrel,
} from './ship-dispatch';
import { beltSite } from './ship-belt';
import { survey, operate, miningSchema, type Mining } from './ship-mining';
import {
  assignedPods,
  account,
  marketAt,
  offerFor,
  portQuote,
  rollMarkets,
  signContract,
  shiftMs,
  shieldRate,
} from './ship-economy';
import { purchase } from './ship-upgrades';

function unload(fleet: Fleet, id: Petrel, source: Source, port: Market, pods = 4, own = false) {
  const arrived = replaceShuttle(fleet, id, { ...fleet.shuttles[id], at: port, cargo: { source, pods, own } });
  return dispatch(arrived, id, { kind: 'sell', pods }, {}, 0);
}
const finish = (fleet: Fleet, id: Petrel) => advanceMission(fleet, id, 30, {}, 0);
const reload = (fleet: Fleet) => parse(fleetSchema, JSON.parse(JSON.stringify(fleet)));
function funded() {
  const f = emptyFleet();
  f.shuttles[0].earned = 10000;
  return f;
}

it('reserves an inbound load once, keeps both bids through a shift and settles in reverse order', () => {
  let fleet = emptyFleet();
  const before = marketAt(fleet, 'driver', 'selene');
  const other = marketAt(fleet, 'driver', 'ares');
  const unrelated = marketAt(fleet, 'ice', 'selene');
  fleet = unload(fleet, 0, 'driver', 'selene');
  const next = marketAt(fleet, 'driver', 'selene');
  expect(next.bid).toBeLessThan(before.bid);
  expect(next.inbound).toBe(200);
  expect(marketAt(fleet, 'driver', 'ares')).toEqual(other);
  expect(marketAt(fleet, 'ice', 'selene')).toEqual(unrelated);
  fleet = unload(fleet, 1, 'driver', 'selene');
  expect(fleet.shuttles.map((f) => f.job?.bid)).toEqual([35, 23]);
  expect(account(fleet, {}).balance).toBe(0);
  fleet.exchange = rollMarkets(rollMarkets(fleet.exchange, 100), 100 + shiftMs);
  fleet = finish(reload(fleet), 1);
  expect(marketAt(fleet, 'driver', 'selene')).toMatchObject({ inbound: 200, delivered: 200 });
  fleet = finish(reload(fleet), 0);
  expect(fleet.shuttles.map((f) => f.earned)).toEqual([3800, 1400]);
  expect(marketAt(fleet, 'driver', 'selene')).toMatchObject({ inbound: 0, delivered: 400 });
  expect(account(finish(fleet, 0), {}).balance).toBe(5200);
});

it('consumes stock by wall time, catches up in one pass and never rewinds on clock corrections', () => {
  const f = finish(unload(emptyFleet(), 0, 'ice', 'gateway'), 0);
  const start = rollMarkets(f.exchange, 1000);
  expect(rollMarkets(start, start.nextMs - 1)).toBe(start);
  const tick = rollMarkets(start, start.nextMs);
  expect(tick.stock.gateway?.ice).toBe(100);
  expect(rollMarkets(tick, 10)).toBe(tick);
  const later = rollMarkets(start, 1000 + shiftMs * 30);
  expect(later).toMatchObject({ shift: 30, stock: {}, nextMs: 1000 + shiftMs * 31 });
  expect(marketAt({ ...f, exchange: later }, 'ice', 'gateway').bid).toBeGreaterThan(marketAt(f, 'ice', 'gateway').bid);
});

it('varies demand and supply at all terminals while keeping saturated consignments solvent', () => {
  const f = emptyFleet();
  for (const p of buyers)
    for (const id of sources) {
      const bids = new Set(),
        demand = new Set(),
        supply = new Set();
      for (let i = 0; i < 30; i++) {
        f.exchange.shift = i;
        const m = marketAt(f, id, p);
        bids.add(m.bid);
        demand.add(m.demand);
        supply.add(m.supply);
        const floor = marketAt(f, id, p, 100000);
        expect(floor.bid).toBe(suppliers[id].cost + 1);
        expect(m.bid).toBeGreaterThanOrEqual(floor.bid);
        expect(m.bid).toBeLessThanOrEqual(m.base * 2);
      }
      for (const set of [bids, demand, supply]) expect(set.size).toBeGreaterThan(1);
    }
});

it('combines only matching deliveries from both Petrels, pays one bonus, and preserves the receipt', () => {
  let f = emptyFleet();
  const terms = offerFor(f, 'selene');
  expect(terms).toMatchObject({ source: 'quarry', pods: 6, bonus: 1200 });
  expect(signContract(f, { ...terms, bonus: 99999 }, true)).toBe(f);
  f = signContract(f, terms, true);
  expect(signContract(f, terms, true)).toBe(f);
  f = finish(unload(f, 0, 'ice', 'selene'), 0);
  f = finish(unload(f, 1, 'quarry', 'ares'), 1);
  expect(f.exchange.contracts[0].delivered).toBe(0);
  f = finish(unload(f, 0, 'quarry', 'selene', 2, true), 0);
  f.exchange.shift = 3;
  f = reload(f);
  expect(offerFor(f, 'selene')).toEqual({ ...terms, delivered: 2 });
  const net = portQuote(f, { source: 'quarry', pods: 4, own: false }, 'selene').net;
  const prior = account(f, {}).balance;
  f = finish(unload(f, 1, 'quarry', 'selene'), 1);
  expect(f.exchange).toMatchObject({ rewards: 1200, completed: 1, contracts: [] });
  expect(account(f, {}).balance - prior).toBe(net + 1200);
  f = finish(unload(f, 0, 'quarry', 'selene'), 0);
  expect(f.exchange.rewards).toBe(1200);
  expect(saleTotal(reload(f).shuttles[1].receipt!)).toBe(net + 1200);
  expect(f.exchange.history.reduce((sum, row) => sum + row.change, 0)).toBe(account(f, {}).balance);
});

it('reserves the unsold portion of a route and releases future runs when it stops', () => {
  let fleet = emptyFleet();
  const c = offerFor(fleet, 'selene');
  fleet = signContract(fleet, c, true);
  fleet = startRoute(fleet, 1, { mode: 'trade', source: c.source, port: c.port, own: false, runs: 2, pods: 3 }, {}, 0);
  expect(assignedPods(fleet, c)).toBe(6);
  for (let i = 0; i < 4; i++) fleet = finish(fleet, 1);
  expect(fleet.exchange.contracts[0].delivered).toBe(3);
  expect(assignedPods(fleet, c)).toBe(3);
  fleet.shuttles[1].route = undefined;
  expect(assignedPods(fleet, c)).toBe(0);
});

it('rejects expired offers and removes only the cancelled order, keeping partial sales', () => {
  let f = emptyFleet();
  const terms = offerFor(f, 'gateway');
  f.exchange.shift = 1;
  expect(signContract(f, terms, true)).toBe(f);
  f.exchange.shift = 0;
  f = signContract(f, terms, true);
  f = signContract(f, offerFor(f, 'ares'), true);
  f = finish(unload(f, 1, terms.source, 'gateway', 1), 1);
  const credits = account(f, {}).balance;
  f = signContract(f, offerFor(f, 'gateway'), false);
  expect(account(f, {}).balance).toBe(credits);
  expect(f.exchange.contracts.map((c) => c.port)).toEqual(['ares']);
  f = finish(unload(f, 0, terms.source, 'gateway'), 0);
  expect(f.exchange.rewards).toBe(0);
});

it('prevents stale confirmations, wrong equipment, overspending and third tiers', () => {
  const empty = emptyFleet(),
    order = { asset: 1, part: 'drive', level: 0 } as const;
  expect(purchase(empty, {}, 0, order)).toBe(empty);
  const base = funded();
  expect(purchase(base, {}, 0, { ...order, asset: 'aurora' })).toBe(base);
  const installed = purchase(base, {}, 0, order);
  expect(purchase(installed, {}, 0, order)).toBe(installed);
  const max = purchase(installed, {}, 0, { ...order, level: 1 });
  expect(account(max, {})).toMatchObject({ spent: 2700, balance: 7300 });
  expect(purchase(max, {}, 0, { ...order, level: 2 })).toBe(max);
  expect(() => parse(fleetSchema, { ...max, exchange: { ...max.exchange, upgrades: { drive1: 3 } } })).toThrow();
});

it('accelerates only the upgraded shuttle, from departure through loading and unloading', () => {
  let f = purchase(funded(), {}, 0, { asset: 1, part: 'drive', level: 0 });
  f = purchase(f, {}, 0, { asset: 1, part: 'handler', level: 0 });
  for (const id of [0, 1] as const) {
    f = dispatch(f, id, { kind: 'fly', to: 'ice' }, {}, 0);
    f = advanceMission(f, id, 20, {}, 0);
  }
  expect(f.shuttles.map((s) => s.at)).toEqual(['aurora', 'ice']);
  f = dispatch(f, 1, { kind: 'load', pods: 4, own: false }, {}, 0);
  f = advanceMission(f, 1, 9, {}, 0);
  expect(f.shuttles[1].cargo?.pods).toBe(4);
  f = finish(dispatch(f, 1, { kind: 'fly', to: 'ares' }, {}, 0), 1);
  f = dispatch(f, 1, { kind: 'sell', pods: 4 }, {}, 0);
  expect(advanceMission(f, 1, 9, {}, 0).shuttles[1].earned).toBe(1800);
});

it('changes real lifter cycles and shield recovery without overcharging a damaged system', () => {
  let f = purchase(funded(), {}, 0, { asset: 'aurora', part: 'lift', level: 0 });
  f = purchase(f, {}, 0, { asset: 'aurora', part: 'shield', level: 0 });
  const cargo = { source: 'ice', own: false, pods: 4 } as const;
  f.shuttles[0].cargo = cargo;
  f = dispatch(f, 0, { kind: 'stow', ...cargo }, {}, 0);
  f = advanceMission(f, 0, 14, {}, 0);
  f = dispatch(f, 1, { kind: 'withdraw', ...cargo }, {}, 0);
  expect(advanceMission(f, 1, 14, {}, 0).shuttles[1].cargo).toEqual(cargo);
  const grid = { ...initialGrid(), shield: 20, health: { shield: 80 } };
  const rate = shieldRate(f.exchange.upgrades.shield);
  expect(advanceGrid(grid, distribute(grid), 1, rate).shield).toBe(26);
  expect(advanceGrid(grid, distribute(grid), 60, rate).shield).toBe(80);
});

it('checkpoints production before upgrading an active rig and keeps a full bin stopped after expansion', () => {
  const m: Mining = {},
    site = beltSite('vesta')!;
  operate(m, site, 0, 'start');
  let f = purchase(funded(), m, 3600, { asset: 'vesta', part: 'drill', level: 0 });
  expect(survey(m, site, 3600)).toMatchObject({ stored: 100, rate: 150, active: true });
  expect(survey(m, site, 7200)).toMatchObject({ stored: 250, stopped: true });
  f = purchase(f, m, 9000, { asset: 'vesta', part: 'silo', level: 0 });
  expect(survey(m, site, 9500)).toMatchObject({ stored: 250, active: false, capacity: 500 });
  operate(m, site, 9500, 'start');
  expect(survey(parse(miningSchema, m), site, 13100)).toMatchObject({ stored: 400, active: true });
  expect(survey(m, beltSite('ceres')!, 13100)).toMatchObject({ rate: 125, capacity: 250 });
  expect(account(f, m).balance).toBe(8750);
});
