import * as v from 'valibot';
import { drillOrders, headIds, oddIds, rigIds, stuckIds } from './drill-types';

// The drill of an outpost in a save. Everything in it is left out of a save
// from before the drill desk, and then the drill digs as it always did.

const n = v.pipe(v.number(), v.finite()), count = v.pipe(n, v.minValue(0)), whole = v.pipe(count, v.integer());
const few = v.pipe(v.array(whole), v.maxLength(8));
export const drillSchema = v.object({
  order: v.picklist(drillOrders), head: v.picklist(headIds), worn: count, rack: whole,
  rig: v.optional(v.picklist(rigIds)), comes: v.optional(v.object({ rig: v.picklist(rigIds), ready: n })), cased: v.optional(v.boolean()),
  place: v.union([v.picklist(['seam', 'under']), whole]), off: n, strain: count, troubles: whole, still: v.optional(n),
  stuck: v.optional(v.object({ id: v.picklist(stuckIds), since: n, until: n, left: v.optional(v.boolean()) })),
  odd: v.optional(v.object({ id: v.picklist(oddIds), until: n })), met: v.optional(v.boolean()),
  pockets: v.optional(few), past: v.optional(few), under: whole, log: v.optional(v.boolean()), room: v.optional(whole),
  news: v.pipe(v.array(v.object({ at: n, text: v.pipe(v.string(), v.maxLength(400)) })), v.maxLength(20)), told: n,
});
