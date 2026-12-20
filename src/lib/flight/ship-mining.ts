import * as v from 'valibot';
import { mines, type Mine } from './ship-belt';

export const binCapacity = 250;
const amount = v.pipe(v.number(), v.finite(), v.minValue(0));
export const tier = v.picklist([0, 1, 2]);
export const storageLimit = (level = 0) => binCapacity * (1 + level);
export const extractionRate = (site: Mine, level = 0) => site.rate * (1 + level * 0.5);
const rig = v.object({
  drill: v.optional(tier),
  silo: v.optional(tier),
  extracted: amount,
  sold: v.pipe(amount, v.integer()),
  shipped: v.optional(v.pipe(amount, v.integer())),
  started: v.nullable(amount),
});
export const miningSchema = v.pipe(
  v.partial(v.object({ ceres: rig, vesta: rig, pallas: rig, psyche: rig })),
  v.check((data) =>
    mines.every((site) => {
      const r = data[site.id];
      if (!r) return true;
      const removed = r.sold + (r.shipped ?? 0);
      return removed <= r.extracted && r.extracted <= Math.min(site.reserve, removed + storageLimit(r.silo));
    }),
  ),
);
export type Mining = v.InferOutput<typeof miningSchema>;
export type MiningAction = 'start' | 'stop' | 'sell';

// Station rigs run on elapsed flight time, including while away. Reading
// does not mutate the ledger. A full bin shuts down until explicitly restarted.
export function miningCredits(data: Mining) {
  return mines.reduce((sum, m) => sum + (data[m.id]?.sold ?? 0) * m.bid, 0);
}

export function survey(data: Mining, site: Mine, elapsed: number) {
  const { extracted, sold, shipped = 0, started } = data[site.id] ?? { extracted: 0, sold: 0, started: null };
  const capacity = storageLimit(data[site.id]?.silo);
  const rate = extractionRate(site, data[site.id]?.drill);
  const limit = Math.min(site.reserve, sold + shipped + capacity);
  const seconds = started === null ? 0 : Math.max(0, elapsed - started);
  const total = Math.min(limit, extracted + (seconds * rate) / 3600);
  const credits = miningCredits(data);
  return {
    site,
    rate,
    capacity,
    credits,
    total,
    stored: total - sold - shipped,
    remaining: site.reserve - total,
    active: started !== null && total < limit,
    stopped: total === limit,
  };
}
export type Survey = ReturnType<typeof survey>;

export function operate(data: Mining, site: Mine, elapsed: number, action: MiningAction) {
  const { total, stored, active, stopped } = survey(data, site, elapsed);
  if (action === 'start' && stopped) return false;
  if (action === 'sell' && stored < 1) return false;
  data[site.id] = {
    ...data[site.id],
    extracted: total,
    sold: (data[site.id]?.sold ?? 0) + (action === 'sell' ? Math.floor(stored) : 0),
    started: action === 'start' || (active && action === 'sell') ? elapsed : null,
  };
  return true;
}
