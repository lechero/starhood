import * as v from 'valibot';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { GOODS, createMarkets, price, terminals, transponders, type Good, type Bin } from '../economy/traffic';
import { G } from '../flight/controls';
import { registry } from '../flight/registry';
import type { Career } from './career';
import { PORT_IDS, PORTS, type PortId } from './ports';

// Port IDs, rather than display names, are stable across the career and the chart.
export const terminalIndex = (id: PortId) => terminals.findIndex((t) => t.body === PORTS[id].bodyId);
export const portId = (index: number) => PORT_IDS.find((id) => PORTS[id].bodyId === terminals[index].body)!;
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

export const TradeSchema = v.object({
  epoch: v.pipe(number, v.minValue(2400000), v.maxValue(2600000)),
  time: v.pipe(number, v.minValue(0)),
  production: number,
  auction: number,
  retry: v.pipe(v.array(v.tuple([port, port, number])), v.maxLength(81)),
  stocks: v.pipe(v.array(v.pipe(v.array(number), v.maxLength(GOODS.length))), v.length(terminals.length)),
  docks: v.pipe(v.array(v.tuple([vessel, port, number])), v.maxLength(roster.length)),
  routes: v.pipe(v.array(v.object({ id: vessel, good, tonnes, plan })), v.maxLength(roster.length)),
  delivered: integer,
  cargo: v.pipe(v.array(v.object({ good, tonnes, cost: integer })), v.maxLength(GOODS.length)),
  trip: v.nullable(plan),
});
export type TradeSave = v.InferOutput<typeof TradeSchema>;
export type Trip = NonNullable<TradeSave['trip']>;
export type Manifest = TradeSave['cargo'];
export const loadTonnes = (cargo: Manifest) => cargo.reduce((sum, c) => sum + c.tonnes, 0);

export function validTrade(c: Career) {
  const save = c.trade;
  if (!save) return !!c.ships[0].dockedAt;
  const { time, cargo, trip } = save;
  if (
    save.epoch + time / DAY > c.clock.jd + 1e-7 ||
    save.production <= time ||
    save.production > time + DAY / 4 ||
    save.auction <= time ||
    save.auction > time + 3 * DAY ||
    loadTonnes(cargo) > courier.hold ||
    new Set(cargo.map((c) => c.good)).size !== cargo.length ||
    c.ships[0].fuelKg > tankKg ||
    !!trip === !!c.ships[0].dockedAt ||
    (trip && (trip.at > time || trip.arrival <= time || trip.drive > c.ships[0].drive))
  )
    return false;
  const bins = createMarkets();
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
export type Command = TradeOrder | LaunchOrder;

export function marketsFor(save: TradeSave) {
  const bins = createMarkets();
  for (const [i, market] of bins.entries()) for (const [j, bin] of market.entries()) bin.stock = save.stocks[i][j];
  for (const r of save.routes) bins[terminalIndex(r.plan.to)].find((b) => b.good === r.good)!.inbound += r.tonnes;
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
export function expectedStock(save: TradeSave, destination: PortId, bin: Bin, arrival: number) {
  let stock = bin.stock,
    tick = save.production;
  const consume = (until: number, inclusive: boolean) => {
    if (until < tick) return;
    const count = Math.floor((until - tick) / (DAY / 4)) + 1;
    const steps = !inclusive && tick + ((count - 1) * DAY) / 4 === until ? count - 1 : count;
    stock = Math.min(2 * bin.target, Math.max(0, stock + (steps * bin.rate) / 4));
    tick += (steps * DAY) / 4;
  };
  const deliveries = save.routes
    .filter((r) => r.plan.to === destination && r.good === bin.good && r.plan.arrival <= arrival)
    .sort((a, b) => a.plan.arrival - b.plan.arrival);
  for (const delivery of deliveries) {
    consume(delivery.plan.arrival, false);
    stock += delivery.tonnes;
  }
  consume(arrival, true);
  return stock;
}

export function maximum(bin: Bin, kind: TradeOrder['kind'], cargo: Manifest, credits: number) {
  if (kind === 'sell')
    return Math.min(
      cargo.find((c) => c.good === bin.good)?.tonnes ?? 0,
      Math.floor(2 * bin.target - bin.stock - bin.inbound),
    );
  if (bin.rate < 0) return 0;
  let n = Math.max(0, Math.min(courier.hold - loadTonnes(cargo), Math.floor(bin.stock - bin.target)));
  while (n && totalPrice(bin, 'buy', n) > credits) n--;
  return n;
}
