import * as v from 'valibot';
import { kitIds, pieceIds, printIds } from './fab-types';
import { goodsIds } from './types';

// How our drawings, our crates and the order on a cradle are read back out of a
// save. One from before there were any has none of it, and opens as it did.

const n = v.pipe(v.number(), v.finite()), whole = v.pipe(n, v.integer(), v.minValue(0)), id = v.pipe(v.string(), v.maxLength(80));
export const cradleSchema = v.object({ order: id, piece: v.picklist(pieceIds), laid: v.optional(v.pipe(n, v.minValue(0), v.maxValue(1))) });
export const fabSchema = v.object({
  prints: v.pipe(v.array(v.picklist(printIds)), v.maxLength(printIds.length)),
  study: v.optional(v.object({ print: v.picklist(printIds), until: n })),
  kits: v.optional(v.object(Object.fromEntries(kitIds.map((k) => [k, v.optional(whole)])) as Record<(typeof kitIds)[number], v.OptionalSchema<typeof whole, undefined>>)),
  eyes: v.optional(v.pipe(v.array(id), v.maxLength(24))),
  coming: v.optional(v.pipe(v.array(v.object({ to: id, from: id, due: n, goods: v.optional(v.picklist(goodsIds)), pods: whole })), v.maxLength(40))),
  ask: v.optional(v.object({ id, by: id, part: whole, cr: whole, until: n, ready: v.optional(n) })),
  asked: v.optional(v.pipe(v.array(id), v.maxLength(8))),
});
