import * as v from 'valibot';
import { terminals, GOODS } from '../economy/traffic';
import { PORT_IDS, PORTS, type PortId } from './ports';
import { registry } from '../flight/registry';

// Career prices are balanced around the initial 5,000 cr and the starter
// courier's earnings. The standalone ship registry keeps its list prices.
export const HULLS = ['Courier', 'Hauler', 'Tanker', 'Prospector', 'Bulk freighter'] as const;
export type Hull = (typeof HULLS)[number];
export const hullPrice = (hull: Hull) => registry[hull].price! / 50;
export const FLEET_LIMIT = 50;
export const hasYard = (id: PortId) => PORTS[id].services.includes('shipyard');
export const terminalIndex = (id: PortId) => terminals.findIndex((t) => t.body === PORTS[id].bodyId);
export const portId = (index: number) => PORT_IDS.find((id) => PORTS[id].bodyId === terminals[index].body)!;

export const scheduleSchema = v.object({
  stops: v.pipe(
    v.array(v.object({ port: v.picklist(PORT_IDS), load: v.picklist(['auto', 'empty', ...GOODS]) })),
    v.minLength(2),
    v.maxLength(6),
  ),
  limit: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(160)),
  reserve: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1e12)),
  drive: v.picklist([1, 2, 3]),
});
export const serviceSchema = v.object({
  ...scheduleSchema.entries,
  index: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(5)),
  paused: v.boolean(),
  next: v.pipe(v.number(), v.finite()),
  reason: v.pipe(v.string(), v.maxLength(120)),
});
export type Schedule = v.InferOutput<typeof scheduleSchema>;
export type Service = v.InferOutput<typeof serviceSchema>;
export type Stop = Schedule['stops'][number];

export function optionsFor(from: PortId, to: PortId) {
  const source = terminals[terminalIndex(from)].rates;
  const buyer = terminals[terminalIndex(to)];
  return GOODS.filter((g) => (source[g] ?? 0) > 0 && ((buyer.rates[g] ?? 0) < 0 || buyer.yardImports?.includes(g)));
}
export function routeIssue(config: Schedule, hull: Hull, drive: number) {
  if (!v.is(scheduleSchema, config) || config.limit > registry[hull].hold || config.drive > drive)
    return 'Check the hold limit, cash reserve and thrust.';
  let trading = false;
  for (const [i, stop] of config.stops.entries()) {
    const to = config.stops[(i + 1) % config.stops.length].port;
    if (stop.port === to) return 'Consecutive stops must be different.';
    if (stop.load === 'empty') continue;
    const available = optionsFor(stop.port, to);
    if (!available.length || (stop.load !== 'auto' && !available.includes(stop.load)))
      return 'Choose a compatible cargo or fly this leg empty.';
    trading = true;
  }
  return trading ? '' : 'Choose cargo for at least one leg.';
}

export function defaultRoute(port: PortId, hull: Hull): Schedule {
  const candidates = PORT_IDS.filter((id) => id !== port);
  const twoWay = candidates.find((id) => optionsFor(port, id).length && optionsFor(id, port).length);
  const dest = twoWay ?? candidates.find((id) => optionsFor(port, id).length) ?? candidates[0];
  return {
    stops: [
      { port, load: 'auto' },
      { port: dest, load: optionsFor(dest, port).length ? 'auto' : 'empty' },
    ],
    limit: registry[hull].hold,
    reserve: 0,
    drive: 1,
  };
}

export type FleetCommand =
  | { kind: 'purchase'; port: PortId; hull: Hull; name: string; price: number }
  | { kind: 'assign'; shipId: string; schedule: Schedule }
  | { kind: 'pause' | 'resume' | 'cancel'; shipId: string };
