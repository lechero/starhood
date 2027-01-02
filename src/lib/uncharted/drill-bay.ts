import { underOre } from './drill-ground';
import { HEADS_A_CASE } from './drill-run';
import { deepShare } from './rocks';
import { siteOf } from './claims';
import type { Gallery } from './company-types';
import type { Deed, GoodsId } from './types';

// What a base does for its drill, and the bay that goes where no shaft does.
// A deep bore is a shaft of its own from the floor of a gallery, through the
// bed, to the ore under it. It eats drill heads for as long as it runs.

/** Pods a day from under the bed, where that ore is not a rare one, and the drill heads it goes through. */
export const BORE_RATE = 1.5;
export const BORE_EATS = 0.03;
/** Without heads it scrapes along at this part of its pace. */
const BLUNT = 0.4;

/** The ore a deep bore brings up here. */
export const boreOre = (site: string): GoodsId | undefined => { const s = siteOf(site); return s && underOre(site, s.ore); };
export const boreRate = (site: string, size: number) => { const ore = boreOre(site); return ore ? BORE_RATE * deepShare(site, ore) * size : 0; };
/** One day of a deep bore: what it leaves in the store, and the part of a full day it ran. */
export function boreDay(g: Gallery, site: string, size: number, pace: number, most: number): { store: Gallery['store']; ran: number } {
  const ore = boreOre(site), rate = boreRate(site, size), eats = BORE_EATS * size;
  if (!ore || !rate) return { store: g.store, ran: 0 };
  const sharp = Math.min(1, (g.store.bits ?? 0) / eats), run = pace * (BLUNT + (1 - BLUNT) * sharp), dug = Math.min(rate * run, Math.max(0, most - (g.store[ore] ?? 0)));
  // In the dark, or with the shelf full, it leaves nothing, and nothing is no good of its own.
  if (!dug) return { store: g.store, ran: 0 };
  const store = { ...g.store, [ore]: (g.store[ore] ?? 0) + dug }, ate = eats * pace * sharp * (rate * run ? dug / (rate * run) : 0);
  if (ate > 0) store.bits = Math.max(0, store.bits! - ate);
  if (store.bits !== undefined && store.bits < 1e-6) delete store.bits;
  return { store, ran: dug / rate };
}
/** The other ore goes up the shaft into the store of the base, and the rack of the drill is filled from it. */
export function tendDrill(deed: Deed, most: number): Deed {
  const o = deed.outpost, g = deed.gallery;
  if (!o || !g || (!o.side && !o.drill)) return deed;
  let store = g.store, side = o.side, drill = o.drill;
  for (const goods of Object.keys(side ?? {}) as GoodsId[]) {
    const up = Math.min(side![goods]!, Math.floor(Math.max(0, most - (store[goods] ?? 0))));
    if (up < 1) continue;
    store = { ...store, [goods]: (store[goods] ?? 0) + up };
    side = { ...side, [goods]: side![goods]! - up };
    if (!side[goods]) delete side[goods];
  }
  if (wantsHeads(deed) && (store.bits ?? 0) >= 1) {
    store = { ...store, bits: store.bits! - 1 };
    if (store.bits! < 1e-6) delete store.bits;
    drill = { ...drill!, rack: drill!.rack + HEADS_A_CASE };
  }
  if (store === g.store) return deed;
  return { ...deed, gallery: { ...g, store }, outpost: { ...o, drill, side: side && Object.keys(side).length ? side : undefined } };
}
/** A drill that works with good heads, and has hardly any left. */
export const wantsHeads = (deed: Deed) => !!deed.outpost?.drill && deed.outpost.drill.head !== 'plain' && deed.outpost.drill.rack < 2;
