import * as v from 'valibot';
import { bayIds } from './company-types';
import { pieceIds, printIds } from './fab-types';
import { hullIds } from './old-hulls';
import { ownerIds } from './owners';
import { contractKinds, rivalIds } from './powers-types';
import { goodsIds, townIds } from './types';

// How the powers and the other companies are read back out of a save. A save
// from before there were any has none of this, and plays on without it until
// the end of the week.

const n = v.pipe(v.number(), v.finite()), count = v.pipe(n, v.minValue(0)), whole = v.pipe(count, v.integer());
const text = v.pipe(v.string(), v.maxLength(400)), id = v.pipe(v.string(), v.maxLength(80));
const owner = v.picklist(ownerIds);
const each = <S extends v.GenericSchema>(schema: S) => v.object(Object.fromEntries(ownerIds.map((k) => [k, v.optional(schema)])) as Record<(typeof ownerIds)[number], v.OptionalSchema<S, undefined>>);
const contract = v.pipe(
  v.object({
    id, of: owner, kind: v.picklist(contractKinds), title: text, town: v.optional(v.picklist(townIds)), goods: v.optional(v.picklist(goodsIds)), bay: v.optional(v.picklist(bayIds)),
    want: v.pipe(whole, v.minValue(1)), days: count, each: count, prize: count, advance: v.optional(count), open: n, versus: v.optional(id), signed: v.optional(n), done: v.optional(whole),
    piece: v.optional(v.picklist(pieceIds)), print: v.optional(v.picklist(printIds)), forPrint: v.optional(v.boolean()),
  }),
  v.check((c) => (c.kind === 'build' ? !!c.bay : !!c.town && (c.kind !== 'supply' || !!c.goods) && (c.kind !== 'piece' || !!c.piece))),
);
export const powersSchema = v.object({
  regard: each(v.pipe(n, v.integer(), v.minValue(-200), v.maxValue(200))),
  marks: v.pipe(v.array(v.object({ at: n, of: owner, by: n, why: text, key: v.optional(id), n: v.optional(count) })), v.maxLength(60)),
  fed: each(count), seen: each(n),
  guard: v.optional(count), taken: v.optional(count), fetched: v.optional(count),
  sides: v.optional(each(v.object({ id, at: n }))),
  offers: v.pipe(v.array(contract), v.maxLength(8)),
  signed: v.pipe(v.array(v.pipe(contract, v.check((c) => c.signed !== undefined && c.done !== undefined))), v.maxLength(4)),
  ended: v.pipe(v.array(v.object({ id, of: owner, at: n, how: v.picklist(['done', 'late', 'rival']), by: v.optional(v.picklist(rivalIds)), text })), v.maxLength(12)),
  rivals: v.pipe(v.array(v.object({
    id: v.picklist(rivalIds), account: n,
    ships: v.pipe(v.array(v.object({ hull: v.picklist(hullIds), name: text, lane: v.pipe(whole, v.maxValue(3)) })), v.maxLength(12)),
    rocks: v.pipe(v.array(id), v.maxLength(4)), last: n, named: whole, thin: v.optional(whole),
    gone: v.optional(v.object({ at: n, how: v.picklist(['failed', 'ours']) })),
  })), v.maxLength(rivalIds.length)),
});
