import * as v from 'valibot';
import type { Fleet, Petrel } from './ship-dispatch';
import {
  buyers,
  sources,
  suppliers,
  podKg,
  quote,
  type Source,
  type Market,
  type Cargo,
  type Freight,
  type Order,
} from './ship-freight';
import { holdingsSchema, shiftHoldings } from './ship-holdings';
import { miningCredits, tier, type Mining } from './ship-mining';
import { cycleAt, incident, manifest, rescued, shiftMs } from './ship-traffic';

const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const port = v.picklist(buyers),
  source = v.picklist(sources);
const offer = v.object({ source, port, pods: v.picklist([4, 6, 8]), delivered: amount, bonus: amount });
export type Contract = v.InferOutput<typeof offer>;
const entry = v.object({
  kind: v.picklist(['Sale', 'Bonus', 'Mining', 'Upgrade', 'Haul', 'Station', 'Dividend', 'Bounty', 'Retainer']),
  text: v.pipe(v.string(), v.maxLength(160)),
  change: v.pipe(v.number(), v.safeInteger()),
});
const ranks = v.record(v.picklist(['lift', 'shield', 'drive0', 'drive1', 'handler0', 'handler1']), tier);
const shelves = v.record(port, v.record(source, amount));
const distinctPorts = (rows: Contract[]) => new Set(rows.map((r) => r.port)).size === rows.length;
export const exchangeSchema = v.object({
  shift: amount,
  nextMs: amount,
  stock: shelves,
  contracts: v.pipe(
    v.array(offer),
    v.maxLength(buyers.length),
    v.check(
      (rows) => distinctPorts(rows) && rows.every((c) => c.delivered < c.pods && c.bonus === premium(c.source, c.pods)),
    ),
  ),
  completed: amount,
  rewards: amount,
  spent: amount,
  upgrades: ranks,
  history: v.pipe(v.array(entry), v.maxLength(24)),
  aided: v.optional(v.record(port, amount)),
  // Shares that do not read back are lost, and not the whole flight with them.
  holdings: v.optional(
    v.fallback(holdingsSchema, () => ({})),
    () => ({}),
  ),
});
export type Exchange = v.InferOutput<typeof exchangeSchema>;
export const openExchange = (): Exchange => ({
  shift: 0,
  nextMs: 0,
  stock: {},
  contracts: [],
  completed: 0,
  rewards: 0,
  spent: 0,
  upgrades: {},
  history: [],
  holdings: {},
});
export { shiftMs };
export function account(fleet: Fleet, mining: Mining) {
  const freight = fleet.shuttles.reduce((n, f) => n + f.earned, 0);
  const ore = miningCredits(mining),
    { rewards, spent } = fleet.exchange;
  return { freight, ore, rewards, spent, balance: freight + ore + rewards - spent };
}
export function recordEntry(e: Exchange, row: v.InferOutput<typeof entry>): Exchange {
  // Dividends come every shift. One line of the ledger adds them up until
  // something else is written, so they never push the trades off it.
  const [last, ...rest] = e.history;
  if (row.kind === 'Dividend' && last?.kind === 'Dividend')
    return { ...e, history: [{ ...row, change: last.change + row.change }, ...rest] };
  return { ...e, history: [row, ...e.history].slice(0, 24) };
}

// Local shipments follow a repeatable schedule in wall time. Fast-forwarding
// a course or scrubbing a replay cannot reset bids. Player deliveries are
// consumed independently at each terminal, even while the save is closed.
function usage(id: Source, p: Market) {
  return (2 + ((sources.indexOf(id) + buyers.indexOf(p)) % 3)) * podKg;
}
export function rollMarkets(e: Exchange, now: number): Exchange {
  if (!Number.isSafeInteger(now) || now < 0) return e;
  if (!e.nextMs) return { ...e, nextMs: now + shiftMs };
  if (now < e.nextMs) return e;
  const turns = 1 + Math.floor((now - e.nextMs) / shiftMs);
  const stock: Exchange['stock'] = {};
  for (const p of buyers)
    for (const id of sources) {
      const left = (e.stock[p]?.[id] ?? 0) - turns * usage(id, p);
      if (left > 0) (stock[p] ??= {})[id] = left;
    }
  const { holdings, paid } = shiftHoldings(e.holdings, turns);
  const next = { ...e, stock, holdings, shift: e.shift + turns, nextMs: e.nextMs + turns * shiftMs };
  if (!paid) return next;
  return recordEntry(
    { ...next, rewards: next.rewards + paid },
    { kind: 'Dividend', text: 'Station dividends', change: paid },
  );
}

const demandWave = [1, -2, 0, 3, -1, 0];
const supplyWave = [0, 1, -1, 2, -2];
export function marketAt(fleet: Fleet, id: Source, p: Market, extraKg = 0) {
  const e = fleet.exchange,
    local = buyers.indexOf(p),
    item = sources.indexOf(id);
  const normal = usage(id, p) + 300;
  const alert = incident(p, cycleAt(e));
  const emergency = !rescued(e, p) && alert.source === id ? alert.kg : 0;
  const previous = e.shift > 0 ? manifest(p, e.shift - 1) : undefined;
  const landed = previous?.source === id ? previous.kg : 0;
  const demand = normal + podKg * demandWave[(e.shift + item + local) % demandWave.length] + emergency;
  const localStock =
    normal + podKg * supplyWave[(e.shift * (1 + ((item + local) % (supplyWave.length - 1)))) % supplyWave.length];
  const delivered = e.stock[p]?.[id] ?? 0;
  // An accepted sale reserves its bid. A second shuttle must see those
  // inbound pods before quoting the same commodity at the same port.
  let inbound = 0;
  for (const f of fleet.shuttles) {
    const o = f.job?.order;
    if (o?.kind === 'sell' && f.at === p && f.cargo?.source === id) inbound += o.pods * podKg;
  }
  const supply = localStock + landed + delivered + inbound + extraKg;
  const base = suppliers[id].bids[local];
  // Consignment always nets at least one credit/kg, even at saturated terminals.
  const bid = Math.max(suppliers[id].cost + 1, Math.round(base * (1 + (0.8 * (demand - supply)) / demand)));
  return { bid, base, demand, supply, inbound, delivered, emergency, landed, consumption: usage(id, p) };
}

export function portQuote(fleet: Fleet, cargo: Cargo, p: Market, extraKg = 0) {
  return quote(cargo, p, marketAt(fleet, cargo.source, p, extraKg).bid);
}
export function bestPort(fleet: Fleet, id: Source) {
  return buyers.reduce((best, p) => (marketAt(fleet, id, p).bid > marketAt(fleet, id, best).bid ? p : best));
}
export function routeEstimate(fleet: Fleet, cargo: Cargo, p: Market, runs: number) {
  let net = 0;
  for (let i = 0; i < runs; i++) net += portQuote(fleet, cargo, p, i * cargo.pods * podKg).net;
  return net;
}
function premium(id: Source, pods: number) {
  return (2 + Math.ceil(suppliers[id].cost / 4)) * pods * podKg;
}
// Open orders prioritize the largest shortfall. Accepted terms stay in
// force across price changes, route cancellations and partial deliveries.
export function offerFor(fleet: Fleet, p: Market): Contract {
  const existing = fleet.exchange.contracts.find((c) => c.port === p);
  if (existing) return existing;
  const gap = (s: Source) => {
    const m = marketAt(fleet, s, p);
    return m.demand - m.supply;
  };
  const id = sources.reduce((a, b) => (gap(b) > gap(a) ? b : a));
  const pods = ([4, 6, 8] as const)[(buyers.indexOf(p) + fleet.exchange.shift) % 3];
  return { port: p, source: id, pods, delivered: 0, bonus: premium(id, pods) };
}
export function signContract(fleet: Fleet, terms: Contract, accept: boolean): Fleet {
  const e = fleet.exchange;
  const current = offerFor(fleet, terms.port);
  const active = e.contracts.some((c) => c.port === terms.port);
  if (
    active === accept ||
    current.source !== terms.source ||
    current.pods !== terms.pods ||
    current.bonus !== terms.bonus
  )
    return fleet;
  const contracts = accept ? [...e.contracts, { ...current }] : e.contracts.filter((c) => c.port !== terms.port);
  return { ...fleet, exchange: { ...e, contracts } };
}

// A returning shuttle has already sold the current run. Reserve only the
// remaining automatic runs, plus manual unloads already in progress.
export function assignedPods(fleet: Fleet, c: Contract) {
  let booked = 0;
  for (const f of fleet.shuttles) {
    const route = f.route,
      order = f.job?.order;
    if (route && route.mode !== 'collect' && route.source === c.source && route.port === c.port) {
      const sold = order?.kind === 'fly' && order.to === 'aurora';
      booked += route.pods * (route.runs - Number(sold));
    } else if (order?.kind === 'sell' && f.cargo?.source === c.source && f.at === c.port) booked += order.pods;
  }
  return Math.min(c.pods - c.delivered, booked);
}

export function settleDelivery(e: Exchange, receipt: NonNullable<Freight['receipt']>, id: Petrel) {
  const { port: p, source: s, pods } = receipt;
  const q = quote(receipt, p, receipt.bid);
  const stock = { ...e.stock, [p]: { ...e.stock[p], [s]: (e.stock[p]?.[s] ?? 0) + q.kg } };
  const label = `Petrel 0${id + 1} · ${q.kg} kg ${suppliers[s].goods.toLowerCase()} · ${p} · ${q.bid} cr/kg`;
  let next = recordEntry({ ...e, stock }, { kind: 'Sale', text: label, change: q.net });
  const c = e.contracts.find((c) => c.source === s && c.port === p);
  if (!c) return next;
  const delivered = c.delivered + pods;
  if (delivered < c.pods)
    return { ...next, contracts: e.contracts.map((row) => (row === c ? { ...row, delivered } : row)) };
  next = recordEntry(next, {
    kind: 'Bonus',
    text: suppliers[s].goods + ' · ' + p + ' · ' + c.pods * podKg + ' kg delivered',
    change: c.bonus,
  });
  return {
    ...next,
    contracts: e.contracts.filter((row) => row !== c),
    completed: e.completed + 1,
    rewards: e.rewards + c.bonus,
  };
}

export const driveSpeed = (level = 0) => 1 + 0.25 * level;
export const transferSpeed = (level = 0) => 1 + 0.5 * level;

export function serviceSpeed(e: Exchange, id: Petrel, order: Order) {
  const u = e.upgrades;
  if (order.kind === 'fly') return driveSpeed(u[`drive${id}`]);
  if (order.kind === 'stow' || order.kind === 'withdraw') return transferSpeed(u.lift);
  return transferSpeed(u[`handler${id}`]);
}
export const shieldRate = (level = 0) => 4 + 2 * level;
