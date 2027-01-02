import * as v from 'valibot';
import { guardIds, standings } from './company-types';
import { goodsIds, townIds } from './types';

// What the save keeps of the fuel business. A save from before it has none of this.

const n = v.pipe(v.number(), v.finite()), count = v.pipe(n, v.minValue(0)), id = v.pipe(v.string(), v.minLength(1), v.maxLength(120));
const town = v.picklist(townIds);
export const fuelSchema = v.object({
  moved: v.optional(v.object(Object.fromEntries(townIds.map((t) => [t, v.optional(v.object({ t: n, at: n }))])) as Record<(typeof townIds)[number], v.OptionalSchema<v.ObjectSchema<{ t: typeof n; at: typeof n }, undefined>, undefined>>)),
  tanks: v.optional(v.pipe(v.array(v.object({
    town, size: v.picklist([1, 2, 3]), own: v.optional(v.boolean()), since: n, t: count, cost: count,
    buy: v.optional(count), sell: v.optional(count), keep: v.optional(v.pipe(count, v.maxValue(1))),
  })), v.maxLength(townIds.length))),
  supply: v.optional(v.pipe(v.array(v.object({
    id, town, goods: v.picklist(goodsIds), pods: count, months: count, each: count, fine: count, grace: count,
    signed: n, due: n, ahead: count, kept: count, missed: count, row: count,
  })), v.maxLength(12))),
  passed: v.optional(v.pipe(v.array(id), v.maxLength(24))),
});
export const convoySchema = v.object({
  id, name: id, ships: v.pipe(v.array(id), v.minLength(1), v.maxLength(6)), guard: v.optional(v.picklist(guardIds)), standing: v.picklist(standings), trust: v.optional(v.boolean()),
  since: n, ours: v.optional(v.object({ until: n, arrival: v.optional(n) })), formed: v.optional(v.boolean()), lane: v.optional(v.object({ from: id, to: id, left: n, due: n })),
  raid: v.optional(v.object({ id, crew: id, ships: count, toll: count, at: n, until: n, asked: v.optional(v.boolean()) })),
  shy: v.optional(n), legs: count, held: count, lost: count,
});
