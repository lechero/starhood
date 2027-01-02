import { deedAt, baseName, hasBay, inStore, makes, podWords, put, shelf, swap } from './bays';
import { rigHold } from './bases';
import { enter, tell } from './company-books';
import { knows } from './fab-pieces';
import { fabOf, withFab } from './fab-prints';
import type { Coming } from './fab-types';
import { goodsNames, stow } from './goods';
import { daysBetween, sourcesOf } from './lines';
import { windowOf } from './outposts';
import { goodsIn, hasRoom, RIG, type Kit } from './rooms';
import { bedUnder, siteOf } from './claims';
import { towns } from './towns';
import { cr, DAY, daysOf, did, HOUR, no, type Deed, type Did, type Game, type GoodsId } from './types';

// Couriers: the quick and dear way to what a base lacks. Somebody else's ship
// brings it from a port, or from another base of ours, and is paid when it is
// sent for. A line does the same for a fraction, but not this month. A rig in
// crates goes the same way, to a claim nobody has to fly to.

/** What a courier asks over the price, and for a pod and a day of the way. */
const OVER = 1.35, WAY = 2;
/** Pods in one order, and orders under way at once. */
export const CRATE_MOST = 60, COMING_MOST = 24;
/** A day to load, and a pace between that of a freighter and a cutter. */
const PACE = 1.2, LOAD = 1;

const daysTo = (game: Game, from: string, to: string) => Math.ceil(daysBetween(game, from, to, game.at, PACE) + LOAD);
export const comingTo = (game: Game, site: string) => (game.fab?.coming ?? []).filter((c) => c.to === site).sort((a, b) => a.due - b.due);
/** Pods of a good that are on their way by courier. */
export const comingPods = (game: Game, site: string, goods: GoodsId) => comingTo(game, site).reduce((n, c) => n + (c.goods === goods ? c.pods : 0), 0);

export interface Offer { from: string; name: string; pods: number; cr: number; days: number; own: boolean }
/** Who could send so many pods to a base: another base of ours that has them to spare, and the port that is the best mix of cheap and soon. */
export function offersFor(game: Game, site: string, goods: GoodsId, want: number): Offer[] {
  const pods = Math.min(CRATE_MOST, Math.ceil(want));
  if (pods < 1) return [];
  const own = game.deeds.filter((d) => d.site !== site && d.gallery).flatMap((d): Offer[] => {
    const spare = Math.min(pods, makes(game, d).find((m) => m.goods === goods)?.pods ?? 0), days = daysTo(game, d.site, site);
    return spare > 0 ? [{ from: d.site, name: baseName(d), pods: spare, cr: Math.round(spare * days * WAY), days, own: true }] : [];
  }).sort((a, b) => b.pods - a.pods || a.cr - b.cr).slice(0, 1);
  const bought = sourcesOf(goods, site).filter((s) => game.tally.visited.includes(s.town)).map((s): Offer => {
    const days = daysTo(game, s.town, site);
    return { from: s.town, name: towns[s.town].name, pods, cr: Math.round(pods * (s.each * OVER + days * WAY)), days, own: false };
    // Two months on the way weigh as much as the price again.
  }).sort((a, b) => a.cr * (1 + a.days / 60) - b.cr * (1 + b.days / 60)).slice(0, 1);
  return [...own, ...bought];
}
export function sendFor(game: Game, site: string, goods: GoodsId, want: number, from: string): Did {
  const deed = deedAt(game, site), offer = offersFor(game, site, goods, want).find((o) => o.from === from);
  if (!deed || !hasRoom(deed, 'shaft')) return no('There is no store there yet.');
  if (!offer || !game.company) return no('Nobody can send that now.');
  if (game.company.account < offer.cr) return no('The account is ' + cr(offer.cr - game.company.account) + ' short.');
  const now = fabOf(game).coming ?? [];
  if (now.length >= COMING_MOST) return no('Every courier we know is out for us already.');
  let next = enter(game, 'bought', -offer.cr);
  const source = deedAt(next, from);
  if (source) {
    // The bunker is the first to give, as it does when a ship loads.
    const shelfHas = Math.floor(inStore(source.gallery, goods)), up = Math.max(0, offer.pods - shelfHas);
    next = swap(next, { ...source, gallery: { ...source.gallery!, store: put(source.gallery!.store, goods, up - offer.pods) }, ...(up && source.outpost ? { outpost: { ...source.outpost, pods: source.outpost.pods - up } } : {}) });
  }
  const crate: Coming = { to: site, from, goods, pods: offer.pods, due: game.at + offer.days * DAY };
  return did(withFab(next, { coming: [...now, crate] }), podWords(goods, offer.pods) + ' from ' + offer.name + ' for ' + cr(offer.cr) + '. There in ' + daysOf(offer.days) + '.');
}

/** Everything a base lacks of a list, from whoever has it: our own bases first, and the cheapest port for the rest. */
export interface Basket { cr: number; days: number; parts: { goods: GoodsId; pods: number; from: string; name: string }[]; missing: GoodsId[] }
export function basketFor(game: Game, site: string, kit: Kit): Basket {
  const basket: Basket = { cr: 0, days: 0, parts: [], missing: [] };
  for (const goods of goodsIn(kit)) {
    let left = Math.ceil(kit[goods]! - comingPods(game, site, goods));
    for (const offer of left > 0 ? offersFor(game, site, goods, left) : []) {
      const pods = Math.min(left, offer.pods);
      if (pods < 1) continue;
      basket.parts.push({ goods, pods, from: offer.from, name: offer.name });
      basket.cr += offersFor(game, site, goods, pods).find((o) => o.from === offer.from)!.cr;
      basket.days = Math.max(basket.days, offer.days);
      left -= pods;
    }
    if (left > 0) basket.missing.push(goods);
  }
  return basket;
}
/** Send for all of it at once. */
export function sendAll(game: Game, site: string, kit: Kit): Did {
  const { parts, days, cr: sum } = basketFor(game, site, kit);
  if (!parts.length) return no('Nobody we know has it.');
  if (!game.company || game.company.account < sum) return no('The account is ' + cr(sum - (game.company?.account ?? 0)) + ' short.');
  let next = game;
  for (const part of parts) { const sent = sendFor(next, site, part.goods, part.pods, part.from); if ('no' in sent) return sent; next = sent.game; }
  return did(next, 'Sent for, for ' + cr(sum) + '. All of it is there in ' + daysOf(days) + '.');
}

// ── A rig in crates ────────────────────────────────────────────────────

/** What a workshop packs into the crates, and the hours they take to stand. */
export const CRATE_KIT: Kit = { machinery: 2, metals: 8, cells: 1 };
export const CRATE_HOURS = 4;
/** Why no rig can be sent to a claim, or nothing. */
export function claimHold(game: Game, to: string): string | undefined {
  const deed = deedAt(game, to), s = siteOf(to);
  if (!deed || !s) return 'We hold no such claim.';
  if (deed.outpost) return 'A rig stands there already.';
  if (!bedUnder(deed)) return 'That ground takes the builders of an office.';
  if (deed.state === 'empty') return s.name + ' is worked out.';
  if (comingTo(game, to).length) return 'One is on its way.';
}
/** The base that can send one soonest, and what it lacks for it. */
export function rigFrom(game: Game, to: string): { site: string; name: string; days: number; cr: number; hold?: string } | undefined {
  if (!knows(game, 'crates') || claimHold(game, to)) return;
  return game.deeds.filter((d) => hasBay(d, 'workshop', game.at)).map((d) => {
    const days = daysTo(game, d.site, to), lacks = goodsIn(CRATE_KIT).filter((goods) => inStore(d.gallery, goods) < CRATE_KIT[goods]!);
    return { site: d.site, name: baseName(d), days, cr: Math.round(11 * days * WAY), hold: lacks.length ? baseName(d) + ' has too little ' + lacks.map((g) => goodsNames[g].toLowerCase()).join(' and ') + ' for it.' : undefined };
  }).sort((a, b) => Number(!!a.hold) - Number(!!b.hold) || a.days - b.days)[0];
}
export function sendRig(game: Game, to: string): Did {
  const from = rigFrom(game, to);
  if (!from) return no(claimHold(game, to) ?? 'It takes the drawings, and a base with a workshop.');
  if (from.hold) return no(from.hold);
  if (game.company!.account < from.cr) return no('The account is ' + cr(from.cr - game.company!.account) + ' short.');
  const deed = deedAt(game, from.site)!;
  let store = deed.gallery!.store;
  for (const goods of goodsIn(CRATE_KIT)) store = put(store, goods, -CRATE_KIT[goods]!);
  const next = swap(enter(game, 'bought', -from.cr), { ...deed, gallery: { ...deed.gallery!, store } });
  return did(withFab(next, { coming: [...(fabOf(game).coming ?? []), { to, from: from.site, pods: 0, due: game.at + from.days * DAY }] }), 'A rig leaves ' + from.name + ' in crates. It is at ' + siteOf(to)!.name + ' in ' + daysOf(from.days) + ' and stands by that evening.');
}
const standing = (deed: Deed, at: number): Deed => ({ ...deed, outpost: { ready: at, pods: 0, at, works: [], seen: windowOf(at) } });
/** Why the crates aboard cannot be set down here. The same ground a rig from parts asks for. */
export function crateHold(game: Game, site: string): string | undefined {
  if (!game.fab?.kits?.crates) return 'There is no rig in crates aboard.';
  // With the parts of a rig aboard, what is left is what the ground says.
  return rigHold(goodsIn(RIG).reduce((g, goods) => ({ ...g, hold: stow(g.hold, goods, RIG[goods]!) }), game), site);
}
export function setCrates(game: Game, site: string): Did {
  const hold = crateHold(game, site);
  if (hold) return no(hold);
  const ready = game.at + CRATE_HOURS * HOUR, { kits } = fabOf(game);
  return did(withFab(swap(game, standing(deedAt(game, site)!, ready)), { kits: { ...kits, crates: kits!.crates! - 1 } }), 'The crates are down on ' + siteOf(site)!.name + '. Four hours, and it digs by itself.');
}

// ── Coming in ──────────────────────────────────────────────────────────

/** Whatever a courier brought by the end of a day. */
export function cratesDay(game: Game, t: number, dry: boolean): Game {
  const all = game.fab?.coming;
  if (!all?.some((c) => c.due <= t)) return game;
  let next = withFab(game, { coming: all.filter((c) => c.due > t) });
  for (const c of all.filter((o) => o.due <= t)) {
    const deed = deedAt(next, c.to);
    if (!deed) continue;
    if (!c.goods) {
      if (!deed.outpost) next = swap(next, standing(deed, t));
      if (!dry) next = tell(next, 'The rig from ' + baseName(deedAt(next, c.from) ?? deed) + ' stands on ' + siteOf(c.to)!.name + ' and digs.', t, c.to);
      continue;
    }
    const g = deed.gallery ?? { bays: [], store: {} };
    next = swap(next, { ...deed, gallery: { ...g, store: put(g.store, c.goods, Math.min(c.pods, Math.max(0, shelf(deed) + CRATE_MOST - inStore(g, c.goods)))) } });
    if (!dry) next = tell(next, 'A courier brought ' + podWords(c.goods, c.pods) + ' to ' + baseName(deed) + '.', t, c.to);
  }
  return next;
}
