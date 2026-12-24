import * as v from 'valibot';
import { beltSite, type Mine } from './ship-belt';
import { survey, type Mining } from './ship-mining';

// One sealed lot per flight. Local suppliers offer consignment, so a first
// flight never needs seed credits. Owner-mined stock earns the whole bid.
export const podKg = 50,
  capacity = 4;
function mined(world: Mine['id'], bids: readonly [number, number, number]) {
  const claim = beltSite(world)!;
  return { goods: claim.ore, cost: claim.bid, bids, claim };
}
export const suppliers = {
  tranquility: { goods: 'Fresh produce', cost: 3, bids: [8, 5, 10] },
  shackleton: { goods: 'Polar water', cost: 2, bids: [4, 6, 9] },
  quarry: mined('vesta', [12, 15, 10]),
  ice: mined('ceres', [8, 7, 13]),
  water: mined('pallas', [17, 14, 21]),
  driver: mined('psyche', [28, 32, 24]),
} as const;
export const buyers = ['gateway', 'selene', 'ares'] as const;
export const sources = Object.keys(suppliers) as (keyof typeof suppliers)[];
const source = v.picklist(sources);
const market = v.picklist(buyers);
const stop = v.union([source, market, v.literal('aurora')]);
export type Source = v.InferOutput<typeof source>;
export type Market = (typeof buyers)[number];
export type Stop = v.InferOutput<typeof stop>;
export function isSource(id: Stop): id is Source {
  return Object.hasOwn(suppliers, id);
}
export function isMarket(id: Stop): id is Market {
  return buyers.some((p) => p === id);
}
export function claimFor(id: Source) {
  const facility = suppliers[id];
  return 'claim' in facility ? facility.claim : undefined;
}
const pods = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(capacity));
export const holdRows = 4,
  rowLength = 8,
  holdCapacity = holdRows * rowLength;
export const lot = v.object({ source, own: v.boolean() });
export type Lot = v.InferOutput<typeof lot>;
const cargo = v.object({ ...lot.entries, pods });
const slots = v.pipe(
  v.array(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(holdCapacity - 1))),
  v.maxLength(capacity),
);
export const routeSchema = v.pipe(
  v.object({
    mode: v.picklist(['trade', 'collect', 'deliver']),
    ...cargo.entries,
    port: market,
    runs: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(5)),
  }),
  v.check((r) => !r.own || (r.mode === 'deliver' && !!claimFor(r.source))),
);
export type TradeRoute = v.InferOutput<typeof routeSchema>;
export const sameLot = (a: Lot, b: Lot) => a.source === b.source && a.own === b.own;
export type Cargo = v.InferOutput<typeof cargo>;
const order = v.variant('kind', [
  v.object({ kind: v.literal('fly'), to: stop }),
  v.object({ kind: v.literal('load'), own: v.boolean(), pods }),
  v.object({ kind: v.literal('sell'), pods }),
  v.object({ kind: v.literal('stow'), ...cargo.entries, slots }),
  v.object({ kind: v.literal('withdraw'), ...cargo.entries, slots }),
]);
export type Order = v.InferOutput<typeof order>;
export type Transfer = Extract<Order, { slots: number[] }>;
export const isTransfer = (o?: Order): o is Transfer => o?.kind === 'stow' || o?.kind === 'withdraw';
export const liftSeconds = 8,
  approachAt = 15,
  legSeconds = 25;
export const clearanceTime = legSeconds - 2.8;
export const handlingSeconds = 5;
export const handlingTime = (pods: number, transfer: boolean) => 1 + (transfer ? handlingSeconds : 3) * pods;
export function durationOf(order: Order) {
  return order.kind === 'fly' ? legSeconds : handlingTime(order.pods, isTransfer(order));
}
const bid = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(100));
const state = v.object({
  at: stop,
  route: v.optional(routeSchema),
  recall: v.optional(v.boolean()),
  // Out on a local cargo job, which the job itself keeps the time of.
  haul: v.optional(v.boolean()),
  cargo: v.nullable(cargo),
  earned: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  receipt: v.nullable(
    v.object({
      ...cargo.entries,
      port: market,
      bid: v.optional(bid),
      bonus: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
    }),
  ),
  job: v.nullable(
    v.object({
      order,
      manual: v.optional(v.boolean()),
      bid: v.optional(bid),
      time: v.pipe(v.number(), v.finite(), v.minValue(0)),
      paused: v.boolean(),
    }),
  ),
});
export type Freight = v.InferOutput<typeof state>;
export function emptyFreight(): Freight {
  return { at: 'aurora', cargo: null, earned: 0, receipt: null, job: null };
}
export function awaitingClearance(f: Freight) {
  const job = f.job;
  return !!job?.manual && job.order.kind === 'fly' && job.time === clearanceTime && job.paused;
}
export const onDeck = (f: Freight) => f.at === 'aurora' && !f.haul && f.job?.order.kind !== 'fly';
export const away = (f: Freight) => f.at !== 'aurora' || !!f.job || !!f.haul;
/** Aboard, empty and without orders. */
export const idle = (f: Freight) => !away(f) && !f.cargo;

export function quote(lot: Cargo, port: Market, lockedBid?: number) {
  const product = suppliers[lot.source],
    kg = lot.pods * podKg;
  const bid = lockedBid ?? product.bids[buyers.indexOf(port)];
  const fee = lot.own ? 0 : product.cost * kg;
  return { bid, kg, fee, gross: bid * kg, net: bid * kg - fee };
}
export function saleTotal(receipt: NonNullable<Freight['receipt']>) {
  return quote(receipt, receipt.port, receipt.bid).net + (receipt.bonus ?? 0);
}
function allowed(f: Freight, o: Order) {
  if (o.kind === 'fly') return o.to !== f.at && (o.to === 'aurora' || isSource(o.to) || isMarket(o.to));
  if (!Number.isInteger(o.pods) || o.pods < 1 || o.pods > capacity) return false;
  if (isTransfer(o))
    return (
      f.at === 'aurora' &&
      o.pods === o.slots.length &&
      new Set(o.slots).size === o.pods &&
      (!f.cargo || sameLot(o, f.cargo)) &&
      (o.kind === 'stow' ? (f.cargo?.pods ?? 0) >= o.pods : (f.cargo?.pods ?? 0) + o.pods <= capacity)
    );
  if (o.kind === 'sell') return isMarket(f.at) && !!f.cargo && f.cargo.pods >= o.pods;
  return (
    isSource(f.at) &&
    (!o.own || !!claimFor(f.at)) &&
    (!f.cargo || (f.cargo.source === f.at && f.cargo.own === o.own && f.cargo.pods + o.pods <= capacity))
  );
}
export const freightSchema = v.pipe(
  state,
  v.check(
    (f) =>
      (!f.cargo?.own || !!claimFor(f.cargo.source)) &&
      (!f.haul || (f.at === 'aurora' && !f.job && !f.cargo)) &&
      (!(f.route || f.recall) || (!!f.job && !(f.route && f.recall))) &&
      (!f.job ||
        ((!f.job.bid || (f.job.order.kind === 'sell' && !!f.cargo && f.job.bid > suppliers[f.cargo.source].cost)) &&
          allowed(f, f.job.order) &&
          f.job.time < durationOf(f.job.order))),
  ),
);
export function availablePods(mining: Mining, id: Source, elapsed: number) {
  const site = claimFor(id);
  return site ? Math.floor(survey(mining, site, elapsed).stored / podKg) : 0;
}
export type Manifest = (Lot | null)[];
export function canTransfer(o: Transfer, hold: Manifest) {
  return o.slots.every((i) => {
    const current = hold[i];
    return o.kind === 'stow' ? current === null : !!current && sameLot(o, current);
  });
}
export function orderFreight(f: Freight, o: Order, mining: Mining, elapsed: number, hold?: Manifest): Freight {
  if (isTransfer(o) && (!hold || !canTransfer(o, hold))) return f;
  if (f.job || f.haul || !allowed(f, o)) return f;
  if (o.kind === 'load' && o.own && isSource(f.at) && availablePods(mining, f.at, elapsed) < o.pods) return f;
  return { ...f, job: { order: { ...o }, time: 0, paused: false } };
}

// Only a completed handling cycle can move inventory or settle a sale.
// A paused job or a repeated tick cannot create a second payout.
export function advanceFreight(f: Freight, seconds: number, mining: Mining, elapsed: number, hold?: Manifest): Freight {
  if (!f.job || f.job.paused || !Number.isFinite(seconds) || seconds <= 0) return f;
  const { order: o } = f.job,
    time = f.job.time + seconds;
  if (o.kind === 'fly' && f.job.manual && f.job.time < clearanceTime && time >= clearanceTime) {
    return { ...f, job: { ...f.job, time: clearanceTime, paused: true } };
  }
  if (time < durationOf(o)) return { ...f, job: { ...f.job, time } };
  const next = { ...f, job: null };
  if (o.kind === 'fly') return { ...next, at: o.to };
  if (isTransfer(o)) {
    if (!hold || !canTransfer(o, hold)) return f;
    const product = { source: o.source, own: o.own };
    for (const i of o.slots) hold[i] = o.kind === 'stow' ? product : null;
    const left = (f.cargo?.pods ?? 0) + (o.kind === 'stow' ? -o.pods : o.pods);
    return { ...next, cargo: left ? { ...product, pods: left } : null };
  }
  if (o.kind === 'load' && isSource(f.at)) {
    if (o.own) {
      const site = claimFor(f.at);
      if (!site || availablePods(mining, f.at, elapsed) < o.pods) return next;
      const rig = mining[site.id]!;
      const s = survey(mining, site, elapsed);
      mining[site.id] = {
        ...rig,
        extracted: s.total,
        started: s.active ? elapsed : null,
        shipped: (rig.shipped ?? 0) + o.pods * podKg,
      };
    }
    return { ...next, cargo: { source: f.at, own: o.own, pods: (f.cargo?.pods ?? 0) + o.pods } };
  }
  if (o.kind === 'sell' && isMarket(f.at) && f.cargo) {
    const receipt = { ...f.cargo, pods: o.pods, port: f.at, bid: f.job.bid };
    const left = f.cargo.pods - o.pods;
    return {
      ...next,
      cargo: left ? { ...f.cargo, pods: left } : null,
      earned: f.earned + saleTotal(receipt),
      receipt,
    };
  }
  return next;
}
