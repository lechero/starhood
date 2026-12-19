import * as v from 'valibot';
import { materials, type Materials } from '../economy/production';
import type { Bin } from '../economy/traffic';
import { registry } from '../flight/registry';
import { HULLS, hasYard, type Hull } from './fleet';
import { PORT_IDS } from './ports';

// Each yard stocks one ready ship of each class and has one slipway.
// A sale adds that class to the replacement queue. Only the head can
// have material committed (remaining > 0). A shift lasts six hours.
const ports = PORT_IDS.filter(hasYard);
export const yardSchema = v.pipe(
  v.array(
    v.object({
      port: v.picklist(ports),
      queue: v.pipe(v.array(v.picklist(HULLS)), v.maxLength(HULLS.length)),
      remaining: v.pipe(v.number(), v.integer(), v.minValue(0)),
    }),
  ),
  v.length(ports.length),
  v.check(
    (yards) =>
      new Set(yards.map((y) => y.port)).size === ports.length &&
      yards.every(
        (y) =>
          y.queue.length === new Set(y.queue).size &&
          y.remaining <= (y.queue.length ? blueprint(y.queue[0]).shifts : 0),
      ),
  ),
);
export type Yard = v.InferOutput<typeof yardSchema>[number];
export const openYards = (): Yard[] => ports.map((port) => ({ port, queue: [], remaining: 0 }));

export function blueprint(hull: Hull) {
  const { dry, tank } = registry[hull];
  const parts = Math.ceil(dry / 3);
  const inputs: Materials = { Metals: dry - parts, Machinery: parts, Propellant: tank };
  return { inputs, shifts: 2 * parts };
}

export function buildShips(yard: Yard, bins: Bin[]) {
  let completed: Hull | undefined;
  if (yard.remaining > 0) {
    yard.remaining--;
    if (!yard.remaining) completed = yard.queue.shift();
  }
  if (!yard.remaining && yard.queue.length) {
    const plan = blueprint(yard.queue[0]);
    const needs = materials(bins, plan.inputs);
    if (needs.every((n) => !n.missing)) {
      for (const n of needs) n.bin.stock -= n.tonnes;
      yard.remaining = plan.shifts;
    }
  }
  return completed;
}
