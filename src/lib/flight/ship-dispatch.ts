import * as v from 'valibot';
import {
  advanceFreight,
  availablePods,
  canTransfer,
  claimFor,
  emptyFreight,
  freightSchema,
  holdCapacity,
  isSource,
  isMarket,
  isTransfer,
  lot,
  orderFreight,
  routeSchema,
  sameLot,
  type Freight,
  type Lot,
  type Order,
  type Source,
  type TradeRoute,
  type Transfer,
} from './ship-freight';
import { exchangeSchema, openExchange, marketAt, settleDelivery, serviceSpeed } from './ship-economy';
import { haulageSchema, openHaulage } from './ship-hauls';
import { huntsSchema, openHunts } from './ship-hunts';
import type { Mining } from './ship-mining';

export const petrels = [0, 1] as const;
export type Petrel = (typeof petrels)[number];
export const sister = (id: Petrel) => (id === 0 ? 1 : 0);
export const callSign = (id: Petrel) => (id === 0 ? 'Petrel 01' : 'Petrel 02');

const fleetState = v.object({
  exchange: v.optional(exchangeSchema, openExchange),
  haulage: v.optional(v.fallback(haulageSchema, openHaulage), openHaulage),
  // Contracts that do not read back are lost, and not the whole flight with them.
  hunts: v.optional(v.fallback(huntsSchema, openHunts), openHunts),
  shuttles: v.tuple([freightSchema, freightSchema]),
  hold: v.pipe(
    v.array(
      v.nullable(
        v.pipe(
          lot,
          v.check((item) => !item.own || !!claimFor(item.source)),
        ),
      ),
    ),
    v.length(holdCapacity),
  ),
});
export type Fleet = v.InferOutput<typeof fleetState>;
export const emptyFleet = (lead = emptyFreight()): Fleet => ({
  shuttles: [lead, emptyFreight()],
  exchange: openExchange(),
  haulage: openHaulage(),
  hunts: openHunts(),
  hold: Array(holdCapacity).fill(null),
});
export type Request = Exclude<Order, Transfer> | (({ kind: 'stow' } | { kind: 'withdraw' }) & { pods: number } & Lot);

function slotsFor(f: Freight) {
  const o = f.job?.order;
  return isTransfer(o) ? o.slots : [];
}
// A collection books space before takeoff. Once the lift starts, the
// physical slot reservation replaces that booking.
function incoming(f: Freight) {
  return f.route?.mode === 'collect' && f.job?.order.kind !== 'stow' ? f.route.pods : 0;
}
export function freeSlots(fleet: Fleet) {
  return (
    fleet.hold.filter((item) => !item).length -
    fleet.shuttles.reduce((n, f) => n + incoming(f) + (f.job?.order.kind === 'stow' ? f.job.order.pods : 0), 0)
  );
}
export const fleetSchema = v.pipe(
  fleetState,
  v.check((fleet) => {
    const slots = fleet.shuttles.flatMap(slotsFor);
    return (
      new Set(slots).size === slots.length &&
      freeSlots(fleet) >= 0 &&
      fleet.shuttles.every((f) => {
        const o = f.job?.order;
        return !isTransfer(o) || canTransfer(o, fleet.hold);
      })
    );
  }),
);

export function inventory(fleet: Fleet) {
  const booked = fleet.shuttles.flatMap(slotsFor);
  const rows: (Lot & { pods: number; available: number })[] = [];
  fleet.hold.forEach((item, i) => {
    if (!item) return;
    let row = rows.find((l) => sameLot(l, item));
    if (!row) {
      row = { ...item, pods: 0, available: 0 };
      rows.push(row);
    }
    row.pods++;
    if (!booked.includes(i)) row.available++;
  });
  return rows;
}
export function reserved(f: Freight, id: Source) {
  const o = f.job?.order;
  return f.at === id && o?.kind === 'load' && o.own ? o.pods : 0;
}
export function replaceShuttle(fleet: Fleet, id: Petrel, flight: Freight): Fleet {
  const shuttles: [Freight, Freight] = [...fleet.shuttles];
  shuttles[id] = flight;
  return { ...fleet, shuttles };
}

export function dispatch(fleet: Fleet, id: Petrel, request: Request, mining: Mining, elapsed: number): Fleet {
  const f = fleet.shuttles[id],
    other = fleet.shuttles[sister(id)];
  if (f.job || f.haul) return fleet;
  let order: Order;
  if (request.kind === 'stow' || request.kind === 'withdraw') {
    const booked = slotsFor(other);
    const stow = request.kind === 'stow';
    if (stow && freeSlots(fleet) < request.pods) return fleet;
    const matching = fleet.hold.flatMap((item, i) =>
      !booked.includes(i) && (stow ? !item : item && sameLot(item, request)) ? [i] : [],
    );
    // Fill the rows nearest the shuttle first to keep working paths short.
    const slots = (id === 0 ? matching : matching.reverse()).slice(0, request.pods);
    order = { kind: request.kind, source: request.source, own: request.own, pods: request.pods, slots };
  } else {
    if (
      request.kind === 'load' &&
      request.own &&
      isSource(f.at) &&
      request.pods + reserved(other, f.at) > availablePods(mining, f.at, elapsed)
    )
      return fleet;
    order = request;
  }
  const next = orderFreight(f, order, mining, elapsed, fleet.hold);
  if (next === f) return fleet;
  if (order.kind === 'sell' && f.cargo && isMarket(f.at) && next.job)
    next.job.bid = marketAt(fleet, f.cargo.source, f.at).bid;
  return replaceShuttle(fleet, id, next);
}

// Every automatic leg goes through the manual dispatch path, including
// the last handoff and every repeat. Stop safely if stock runs out.
export function startRoute(fleet: Fleet, id: Petrel, route: TradeRoute, mining: Mining, elapsed: number): Fleet {
  const f = fleet.shuttles[id];
  if (f.job || f.at !== 'aurora' || f.cargo || !v.is(routeSchema, route)) return fleet;
  if (route.mode === 'collect' && freeSlots(fleet) < route.pods) return fleet;
  const next = dispatch(
    fleet,
    id,
    route.mode === 'deliver'
      ? { kind: 'withdraw', pods: route.pods, source: route.source, own: route.own }
      : { kind: 'fly', to: route.source },
    mining,
    elapsed,
  );
  return next === fleet ? fleet : replaceShuttle(next, id, { ...next.shuttles[id], route: { ...route } });
}

function following(f: Freight, route: TradeRoute): Request | undefined {
  if (f.cargo) {
    if (route.mode === 'collect')
      return f.at === 'aurora' ? { kind: 'stow', ...f.cargo } : { kind: 'fly', to: 'aurora' };
    return f.at === route.port ? { kind: 'sell', pods: f.cargo.pods } : { kind: 'fly', to: route.port };
  }
  if (f.at === route.source) return { kind: 'load', pods: route.pods, own: false };
  if (f.at !== 'aurora') return { kind: 'fly', to: 'aurora' };
}

export function advanceMission(fleet: Fleet, id: Petrel, seconds: number, mining: Mining, elapsed: number): Fleet {
  const f = fleet.shuttles[id];
  if (!f.job || f.job.paused) return fleet;
  const hold = isTransfer(f.job.order) ? fleet.hold.slice() : fleet.hold;
  const next = advanceFreight(f, seconds * serviceSpeed(fleet.exchange, id, f.job.order), mining, elapsed, hold);
  if (next === f) return fleet;
  if (next.job) return replaceShuttle(fleet, id, next);
  let exchange = fleet.exchange;
  if (f.job.order.kind === 'sell' && next.receipt) {
    exchange = settleDelivery(exchange, next.receipt, id);
    next.receipt.bonus = exchange.rewards - fleet.exchange.rewards;
  }
  const arrived = replaceShuttle({ ...fleet, hold, exchange }, id, { ...next, route: undefined, recall: undefined });
  if (f.recall && next.at !== 'aurora') return dispatch(arrived, id, { kind: 'fly', to: 'aurora' }, mining, elapsed);
  if (!f.route) return arrived;
  const request = following(next, f.route);
  if (!request)
    return f.route.runs > 1
      ? startRoute(arrived, id, { ...f.route, runs: f.route.runs - 1 }, mining, elapsed)
      : arrived;
  const sent = dispatch(arrived, id, request, mining, elapsed);
  return sent === arrived ? arrived : replaceShuttle(sent, id, { ...sent.shuttles[id], route: f.route });
}
