import * as v from 'valibot';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { GOODS, createMarkets, price, terminals, transponders, type Good, type Bin } from '../economy/traffic';
import {
  BASE,
  beltSchema,
  canHaul,
  keyOf,
  shuttleSchema,
  validBelt,
  validFlight,
  type BeltCommand,
  type Outpost,
  type OutpostCommand,
} from './belt';
import { recordsSchema, validRecords } from './trade-records';
import { produce } from '../economy/production';
import { buildShips, yardSchema } from './shipbuilding';
import { G } from '../flight/controls';
import { registry } from '../flight/registry';
import type { Career } from './career';
import { PORT_IDS, type PortId } from './ports';

import { FLEET_LIMIT, routeIssue, serviceSchema, terminalIndex } from './fleet';
import type { FleetCommand } from './fleet';
export { terminalIndex, portId } from './fleet';
export const courier = registry.Courier;
export const tankKg = courier.tank * 1000;

const number = v.pipe(v.number(), v.finite());
const integer = v.pipe(number, v.integer(), v.minValue(0));
const tonnes = v.pipe(integer, v.minValue(1), v.maxValue(160));
const good = v.picklist(GOODS);
const port = v.picklist(PORT_IDS);
const vector = v.tuple([number, number, number]);
const roster = transponders();
const vessel = v.pipe(integer, v.minValue(1), v.maxValue(roster.length));
const plan = v.pipe(
  v.object({
    from: port,
    to: port,
    at: number,
    drive: v.pipe(number, v.minValue(1), v.maxValue(3)),
    longCoast: v.boolean(),
    departure: number,
    cutoff: number,
    brake: number,
    arrival: number,
    outbound: vector,
    inbound: vector,
  }),
  v.check(
    (p) =>
      p.from !== p.to &&
      p.at <= p.departure &&
      p.departure < p.cutoff &&
      p.cutoff + 60 <= p.brake &&
      p.brake < p.arrival &&
      p.arrival - p.at < 1000 * DAY &&
      Math.hypot(...p.outbound) <= p.drive * G + 1e-8 &&
      Math.hypot(...p.inbound) <= p.drive * G + 1e-8,
  ),
);
/** A berth-to-berth course, as every saved trip keeps it. */
export const TripSchema = plan;

const cargoSchema = v.pipe(v.array(v.object({ good, tonnes, cost: integer })), v.maxLength(GOODS.length));
const vesselState = v.object({
  id: v.pipe(v.string(), v.minLength(1), v.maxLength(40)),
  cargo: cargoSchema,
  trip: v.nullable(plan),
  service: v.nullable(serviceSchema),
  shuttle: v.optional(shuttleSchema),
  profit: v.pipe(number, v.integer()),
  delivered: integer,
});
export const TradeSchema = v.object({
  epoch: v.pipe(number, v.minValue(2400000), v.maxValue(2600000)),
  time: v.pipe(number, v.minValue(0)),
  production: number,
  auction: number,
  retry: v.pipe(v.array(v.tuple([port, port, number])), v.maxLength(81)),
  yards: yardSchema,
  belt: v.optional(beltSchema),
  records: v.optional(recordsSchema),
  stocks: v.pipe(v.array(v.pipe(v.array(number), v.maxLength(GOODS.length))), v.length(terminals.length)),
  docks: v.pipe(v.array(v.tuple([vessel, port, number])), v.maxLength(roster.length)),
  routes: v.pipe(v.array(v.object({ id: vessel, good, tonnes, plan })), v.maxLength(roster.length)),
  delivered: integer,
  fleet: v.pipe(v.array(vesselState), v.minLength(1), v.maxLength(FLEET_LIMIT)),
});
export type TradeSave = v.InferOutput<typeof TradeSchema>;
export type Freight = v.InferOutput<typeof vesselState>;
export type Trip = NonNullable<Freight['trip']>;
export type Manifest = Freight['cargo'];
export const emptyFreight = (id: string): Freight => ({
  id,
  cargo: [],
  trip: null,
  service: null,
  profit: 0,
  delivered: 0,
});
export const loadTonnes = (cargo: Manifest) => cargo.reduce((sum, c) => sum + c.tonnes, 0);

export function validTrade(c: Career) {
  const save = c.trade;
  if (new Set(c.ships.map((s) => s.id)).size !== c.ships.length) return false;
  if (!save)
    return (
      c.ships.length === 1 && c.ships[0].class === 'Courier' && !!c.ships[0].dockedAt && c.ships[0].fuelKg <= 20000
    );
  const { time } = save;
  if (save.records && !validRecords(save.records, time, save.fleet.length)) return false;
  if (
    save.epoch + time / DAY > c.clock.jd + 1e-7 ||
    save.production <= time ||
    save.production > time + DAY / 4 ||
    save.auction <= time ||
    save.auction > time + 3 * DAY ||
    save.fleet.length !== c.ships.length
  )
    return false;
  if (save.belt && !validBelt(c, save.belt)) return false;
  const bins = createMarkets();
  for (const [index, state] of save.fleet.entries()) {
    const ship = c.ships[index],
      spec = registry[ship.class];
    const { cargo, trip, service, shuttle } = state;
    if (
      state.id !== ship.id ||
      loadTonnes(cargo) > spec.hold ||
      new Set(cargo.map((c) => c.good)).size !== cargo.length ||
      ship.fuelKg > spec.tank * 1000 ||
      (!!trip || (!!shuttle && shuttle.phase !== 'berth') || save.belt?.run?.shipId === ship.id) === !!ship.dockedAt ||
      (trip && (trip.at > time || trip.arrival <= time || trip.drive > ship.drive))
    )
      return false;
    if (shuttle) {
      const { phase, site, flight, from, limit, next, lot } = shuttle;
      const outpost = save.belt?.outposts?.find((s) => keyOf(s) === site);
      if (
        !outpost ||
        !canHaul(ship.class) ||
        trip ||
        service ||
        limit > spec.hold ||
        lot > limit ||
        next <= time ||
        !!flight !== (phase === 'pickup' || phase === 'delivery') ||
        (flight &&
          (flight.arrival !== next ||
            flight.drive > ship.drive ||
            flight.startFuel !== spec.tank * 1000 ||
            !validFlight(flight, time))) ||
        (!flight && next > time + 3 * DAY) ||
        (phase === 'berth' ? ship.dockedAt !== from || lot !== 0 : !lot)
      )
        return false;
      if (phase === 'delivery') {
        if (cargo.length !== 1 || cargo[0].good !== 'Ore' || cargo[0].tonnes !== lot || cargo[0].cost !== 0)
          return false;
        bins[terminalIndex(shuttle.buyer)].find((b) => b.good === 'Ore')!.inbound += lot;
      } else if (cargo.length) return false;
    }
    if (!service) continue;
    if (routeIssue(service, ship.class, ship.drive) || service.index >= service.stops.length) return false;
    const here = service.stops[service.index],
      next = service.stops[(service.index + 1) % service.stops.length];
    if (here.port !== (trip?.from ?? ship.dockedAt)) return false;
    if (!trip) {
      if (cargo.length || (!service.paused && service.next <= time)) return false;
    } else {
      if (trip.to !== next.port || trip.drive !== service.drive || cargo.length !== (here.load === 'empty' ? 0 : 1))
        return false;
      for (const item of cargo) {
        const source = bins[terminalIndex(here.port)].find((b) => b.good === item.good);
        const buyer = bins[terminalIndex(next.port)].find((b) => b.good === item.good);
        if (
          !source ||
          source.rate <= 0 ||
          !buyer ||
          buyer.rate >= 0 ||
          item.tonnes > service.limit ||
          (here.load !== 'auto' && here.load !== item.good)
        )
          return false;
        buyer.inbound += item.tonnes;
      }
    }
  }
  for (const site of save.belt?.outposts ?? []) {
    if (availableOre(site, save.fleet) < 0) return false;
    const flying = save.fleet.reduce(
      (t, s) => t + (s.shuttle?.site === keyOf(site) && s.shuttle.phase === 'delivery' ? s.shuttle.lot : 0),
      0,
    );
    if (site.remaining + site.stock + site.sold + flying !== site.initial) return false;
  }
  const ids = new Set<number>();
  for (const [id, , ready] of save.docks) {
    if (ids.has(id) || roster[id - 1].patrol || ready > time + DAY / 4) return false;
    ids.add(id);
  }
  for (const route of save.routes) {
    const ship = roster[route.id - 1],
      p = route.plan;
    const source = bins[terminalIndex(p.from)].find((b) => b.good === route.good);
    const buyer = bins[terminalIndex(p.to)].find((b) => b.good === route.good);
    if (
      ids.has(ship.id) ||
      ship.patrol ||
      route.tonnes > registry[ship.hull].hold ||
      p.at > time ||
      p.arrival <= time ||
      !source ||
      source.rate <= 0 ||
      !buyer ||
      buyer.rate >= 0
    )
      return false;
    buyer.inbound += route.tonnes;
    ids.add(ship.id);
  }
  return bins.every(
    (market, i) =>
      save.stocks[i].length === market.length &&
      market.every((b, j) => {
        const stock = save.stocks[i][j];
        return stock >= 0 && stock + b.inbound <= 2 * b.target;
      }),
  );
}

export type TradeOrder = { kind: 'buy' | 'sell'; port: PortId; good: Good; tonnes: number; total: number };
export type LaunchOrder = { kind: 'fly'; from: PortId; to: PortId; drive: number; longCoast: boolean };
export type Command = ((TradeOrder | LaunchOrder) & { shipId?: string }) | FleetCommand | BeltCommand | OutpostCommand;

// A pickup reserves ore at the site. Only a loaded departure reserves
// capacity at the buyer. Simultaneous launches cannot sell the same lot.
export function availableOre(site: Outpost, fleet: Freight[]) {
  return fleet.reduce(
    (n, s) =>
      n -
      (s.shuttle?.site === keyOf(site) && (s.shuttle.phase === 'pickup' || s.shuttle.phase === 'loading')
        ? s.shuttle.lot
        : 0),
    site.stock + site.remaining,
  );
}

export function cargoPlan(s: Freight): Pick<Trip, 'from' | 'to' | 'arrival'> | null {
  if (s.shuttle?.phase === 'delivery') return { from: BASE, to: s.shuttle.buyer, arrival: s.shuttle.next };
  return s.trip;
}

export function inboundFreight(save: TradeSave, exclude?: string) {
  return save.fleet.flatMap((s) => {
    const plan = cargoPlan(s);
    return s.id !== exclude && (s.service || s.shuttle) && plan ? s.cargo.map((item) => ({ ...item, plan })) : [];
  });
}

export function marketsFor(save: TradeSave) {
  const bins = createMarkets();
  for (const [i, market] of bins.entries()) for (const [j, bin] of market.entries()) bin.stock = save.stocks[i][j];
  for (const r of [...save.routes, ...inboundFreight(save)])
    bins[terminalIndex(r.plan.to)].find((b) => b.good === r.good)!.inbound += r.tonnes;
  return bins;
}

// Price each tonne against the stock it removes or replaces. Splitting orders
// cannot improve the price or turn an immediate buyback into a profit.
export function totalPrice(bin: Bin, kind: TradeOrder['kind'], amount: number) {
  let total = 0;
  for (let i = 0; i < amount; i++) total += price({ ...bin, stock: bin.stock + (kind === 'buy' ? -1 - i : i) });
  return total;
}

/** Project known arrivals and scheduled local consumption only. Traders can
 * still launch after this quote, so settlement always uses the actual bin. */
export function expectedStock(save: TradeSave, destination: PortId, bin: Bin, arrival: number, exclude?: string) {
  return projectStock(save, destination, bin, [arrival], exclude)[0];
}

// Replay the station once for an ordered set of future samples. This is
// the same projection used for the ship's arrival quote and the price plot.
export function projectStock(save: TradeSave, destination: PortId, bin: Bin, times: number[], exclude?: string) {
  const index = terminalIndex(destination);
  const bins = marketsFor(save)[index];
  const projected = bins.find((b) => b.good === bin.good)!;
  projected.stock = bin.stock;
  const yard = structuredClone(save.yards.find((y) => y.port === destination));
  let tick = save.production;
  const through = (until: number, inclusive: boolean) => {
    while (tick < until || (inclusive && tick === until)) {
      produce(index, bins);
      if (yard) buildShips(yard, bins);
      tick += DAY / 4;
    }
  };
  // Replay *all* goods, since a water delivery can resume fuel production.
  // NPCs unload before the shift, then crews unload, as in LivingMarket.
  const deliveries = [...save.routes, ...inboundFreight(save, exclude)]
    .filter((r) => r.plan.to === destination)
    .sort((a, b) => a.plan.arrival - b.plan.arrival);
  let next = 0;
  return times.map((at, i) => {
    if (!Number.isFinite(at) || at < (i ? times[i - 1] : save.time)) throw Error('Invalid forecast time.');
    while (next < deliveries.length && deliveries[next].plan.arrival <= at) {
      const delivery = deliveries[next++];
      through(delivery.plan.arrival, !('id' in delivery));
      const b = bins.find((b) => b.good === delivery.good)!;
      b.inbound -= delivery.tonnes;
      b.stock += delivery.tonnes;
    }
    through(at, true);
    return projected.stock;
  });
}

export function maximum(bin: Bin, kind: TradeOrder['kind'], cargo: Manifest, credits: number, hold = courier.hold) {
  if (kind === 'sell')
    return Math.min(
      cargo.find((c) => c.good === bin.good)?.tonnes ?? 0,
      Math.floor(2 * bin.target - bin.stock - bin.inbound),
    );
  if (bin.rate < 0) return 0;
  let n = Math.max(0, Math.min(hold - loadTonnes(cargo), Math.floor(bin.stock - bin.target)));
  while (n && totalPrice(bin, 'buy', n) > credits) n--;
  return n;
}
