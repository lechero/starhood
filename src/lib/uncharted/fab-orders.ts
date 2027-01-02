import { rankOf } from './company';
import { enter, tell } from './company-books';
import { baseName, bays, deedAt, hasBay, inStore, opened, put, SIZES, levelOf, swap } from './bays';
import { kitWords } from './bases';
import type { BayId } from './company-types';
import { learn, prints } from './fab-prints';
import { cradleKit, knows, pieces, unbegun } from './fab-pieces';
import { pieceIds, printIds, type PieceId } from './fab-types';
import { storePrice } from './goods';
import { daysBetween, sourcesOf } from './lines';
import type { OwnerId } from './owners';
import { buysAt, Called } from './powers';
import { inQuarrel, powersOf, QUARREL_PAYS, withPowers } from './powers-standing';
import { count, contractUntil } from './powers-signed';
import type { Contract } from './powers-types';
import { goodsIn, kitPods, type Kit } from './rooms';
import { towns } from './towns';
import { cr, DAY, daysOf, did, no, roll, type Deed, type Did, type Game, type GoodsId, type TownId } from './types';

// Orders for things that are made and not dug: a clinic for a dome, a pump
// house, frames for a yard. They stand among the contracts of the powers, are
// signed there and end there. What is different is that a base of ours works on
// one: its plant makes nothing else meanwhile, and the parts come out of its
// store. Whoever ordered fetches each piece, and we pay for the way, so a base
// near by earns more than one that is far off.

/** Days of work for one plant, by the rank of the company, and the share of orders that are in a hurry. */
const WORK = [9, 18, 40, 70, 110], RUSH = 0.35;
/** What they pay over the parts, and for a day of a plant next to what it makes of itself. */
const PARTS = 1.2, DAYWORK = 1.3, FEE = 70, HURRY = 1.25;
/** What the way to them costs, for a pod and a day, and the share of the price it takes at most. */
const HAUL = 2.5, HAUL_MOST = 0.45;

const kitWorth = (kit: Kit) => goodsIn(kit).reduce((n, goods) => n + kit[goods]! * storePrice(goods), 0);
/** What a plant of the first size earns in a day when nobody orders anything. */
export function dayOfPlant(id: BayId) {
  const k = bays[id];
  return !k.to ? 0 : k.gives! * storePrice(k.to) + kitWorth(k.beside ?? {}) - k.takes! * storePrice(k.from![0]) - kitWorth(k.also ?? {});
}
export const piecePrice = (id: PieceId) => { const p = pieces[id]; return (p.rare ?? 1) * (PARTS * kitWorth(p.kit) + p.days * (DAYWORK * dayOfPlant(p.plant) + FEE)); };
/** Days one of the first size is busy with a piece in all: some are made of what the plant itself has to make first. */
export const lengthOf = (id: PieceId) => { const { days, kit, plant } = pieces[id], { to, gives } = bays[plant]; return days + (to && kit[to] ? kit[to]! / gives! : 0); };
/** Bases of ours that have the plant for it. */
export const makersOf = (game: Game, id: PieceId) => game.deeds.filter((d) => (d.gallery?.bays ?? []).some((b) => b.id === pieces[id].plant && opened(b, game.at)));
/** Plant-days a base does in one day for a piece, by the size of its plants. */
export const paceFor = (game: Game, deed: Deed, id: PieceId) => (deed.gallery?.bays ?? []).reduce((n, b) => n + (b.id === pieces[id].plant && opened(b, game.at) && !b.rest ? SIZES[levelOf(b, game.at)] : 0), 0);

const many = (id: PieceId, n: number) => (n === 1 ? pieces[id].name : pieces[id].many);
export const pieceTitle = (id: PieceId, n: number, town: TownId) => (n === 1 ? 'A ' : n + ' ') + many(id, n) + ' for ' + towns[town].name;
const round = (n: number, to: number) => Math.max(to, Math.round(n / to) * to);

/** Whether we can lay hands on a good at all: a base of ours makes it, or a port we know sells it. */
const canGet = (game: Game, goods: GoodsId) => sourcesOf(goods).some((s) => game.tally.visited.includes(s.town)) || game.deeds.some((d) => (d.gallery?.bays ?? []).some((b) => opened(b, game.at) && (bays[b.id].to === goods || !!bays[b.id].beside?.[goods])));
/** What a power orders from us by the piece, if it wants a thing we have the plant for. */
export function pieceOffer(game: Game, of: OwnerId, id: string, t: number): Contract | undefined {
  const r = (what: string) => roll(game.seed, 'contract', id, what), at = buysAt(of).filter((town) => game.tally.visited.includes(town));
  const fits = pieceIds.filter((p) => pieces[p].asks.includes(of) && makersOf(game, p).length && goodsIn(pieces[p].kit).every((goods) => canGet(game, goods)));
  if (!at.length || !fits.length || r('piece') >= 0.5) return;
  return orderFor(game, { id, of, piece: fits[Math.floor(r('which') * fits.length)], town: at[Math.floor(r('town') * at.length)] }, r, t);
}
/** One order on paper: how many, by when and for how much. `r` is the dice of that offer. */
export function orderFor(game: Game, who: { id: string; of: OwnerId; piece: PieceId; town: TownId }, r: (what: string) => number, t = game.at): Contract {
  const { id, of, piece, town } = who, days = lengthOf(piece), { n } = rankOf(game);
  const want = Math.max(1, Math.round((WORK[n] * (0.75 + r('want') / 2)) / days)), work = want * days, rush = n > 1 && want > 1 && r('rush') < RUSH;
  const each = piecePrice(piece) * (rush ? HURRY : 1) * (inQuarrel(game, of, t) ? QUARREL_PAYS : 1);
  // Somebody who has drawings we lack would sooner part with those than with money.
  const lacks = printIds.filter((p) => !knows(game, p) && prints[p].price < each * want * 0.9), print = lacks.length && r('print') < 0.4 ? lacks[Math.floor(r('drawing') * lacks.length)] : undefined;
  return {
    id, of, kind: 'piece', piece, town, want, title: pieceTitle(piece, want, town), days: round(rush ? 45 + work / 2.3 : 90 + work * 1.3, 5),
    each: round(each * 0.7, 10), prize: round(each * want * 0.3, 100), open: t + 42 * DAY, ...(print ? { print } : {}),
  };
}
/** How many plants of the first size it takes to be in time, with three weeks for the parts to get there. */
export const plantsFor = (c: Contract) => Math.max(1, Math.ceil((c.want * lengthOf(c.piece!)) / Math.max(1, c.days - 21)));

// ── Which base ─────────────────────────────────────────────────────────

/** What the way from a base to them takes off every piece. */
export function haulOf(game: Game, c: Contract, site: string) {
  const days = daysBetween(game, site, c.town!, game.at);
  return Math.round(Math.min(HAUL_MOST * c.each, kitPods(pieces[c.piece!].kit) * days * HAUL));
}
export interface Maker {
  site: string;
  name: string;
  /** Plant-days a day, the days it takes alone, and what the way takes off a piece. */
  pace: number;
  days: number;
  haul: number;
  /** What its plant makes for us in those days, in credits. */
  gives: number;
  lacks: Kit;
  on: boolean;
  laid?: number;
  /** Why it cannot take it on. */
  hold?: string;
}
/** Every base that could work on an order, the best first. */
export function makersFor(game: Game, c: Contract): Maker[] {
  const p = pieces[c.piece!], left = c.want - (c.done ?? 0);
  return makersOf(game, c.piece!).map((deed): Maker => {
    const g = deed.gallery!, on = g.cradle?.order === c.id, pace = paceFor(game, deed, c.piece!), days = pace ? Math.ceil((left * lengthOf(c.piece!)) / pace) : Infinity;
    const lacks = Object.fromEntries(goodsIn(p.kit).flatMap((goods) => { const n = Math.ceil(p.kit[goods]! - inStore(g, goods)); return n > 0 ? [[goods, n]] : []; })) as Kit;
    return {
      site: deed.site, name: baseName(deed), pace, days, haul: haulOf(game, c, deed.site), gives: pace ? Math.round(dayOfPlant(p.plant) * left * p.days) : 0, lacks, on, laid: on ? g.cradle!.laid : undefined,
      hold: g.cradle && !on ? 'It works on another order.' : pace ? undefined : 'Its ' + bays[p.plant].name.toLowerCase() + ' stands still.',
    };
  }).sort((a, b) => Number(!!a.hold) - Number(!!b.hold) || a.haul / c.each + a.days / 200 - b.haul / c.each - b.days / 200);
}
const signedOf = (game: Game, id: string) => powersOf(game).signed.find((c) => c.id === id);
/** Put a base on an order, or take it off. What lies half done on its cradle is melted down, and half the parts come back. */
export function setMaker(game: Game, id: string, site: string, on: boolean): Did {
  const c = signedOf(game, id), deed = deedAt(game, site);
  if (!c?.piece || !deed?.gallery) return no('There is no such order.');
  const { plant, name } = pieces[c.piece];
  if (!on) return deed.gallery.cradle?.order === id ? did(swap(game, cleared(deed)), baseName(deed) + ' goes back to its own work.') : no('It does not work on that.');
  const hold = makersFor(game, c).find((m) => m.site === site)?.hold;
  if (hold || !hasBay(deed, plant, game.at)) return no(hold ?? 'It has no ' + bays[plant].name.toLowerCase() + '.');
  const next = { ...deed, gallery: { ...deed.gallery, cradle: { order: id, piece: c.piece } } }, lacks = lackOf(swap(game, next), next);
  return did(swap(game, next), baseName(deed) + ' takes it on. ' + (kitPods(lacks) ? 'For the first ' + name + ' it lacks ' + kitWords(lacks) + '. Our lines bring that, or a courier does.' : 'It begins tomorrow.'));
}
/** The base without its order: what was laid down is taken apart again. */
function cleared(deed: Deed): Deed {
  const { cradle, ...g } = deed.gallery!;
  let store = g.store;
  if (cradle?.laid !== undefined) for (const goods of goodsIn(pieces[cradle.piece].kit)) store = put(store, goods, Math.floor(pieces[cradle.piece].kit[goods]! / 2));
  return { ...deed, gallery: { ...g, store } };
}
/** What the store still lacks for the next piece. */
export function lackOf(game: Game, deed: Deed): Kit {
  const g = deed.gallery;
  if (!g?.cradle || g.cradle.laid !== undefined) return {};
  const kit = cradleKit(game, g);
  return Object.fromEntries(goodsIn(kit).flatMap((goods) => { const n = Math.ceil(kit[goods]! - inStore(g, goods) - 1e-6); return n > 0 ? [[goods, n]] : []; }));
}

// ── Signing, and a day's work ──────────────────────────────────────────

/** They keep the prize, and we get the drawings. Asked for before we sign. */
export function forDrawings(game: Game, id: string, on: boolean): Did {
  const offer = powersOf(game).offers.find((c) => c.id === id);
  if (!offer?.print) return no('They have no drawings for us.');
  return did(withPowers(game, { offers: powersOf(game).offers.map((c) => (c === offer ? { ...c, forPrint: on || undefined } : c)) }), on ? 'They keep the ' + cr(offer.prize) + ', and we get the drawings.' : 'We take the money.');
}
/** Once it is signed: the prize is off the paper where we took the drawings, and the best base begins. */
export function begunOrder(game: Game, id: string): Game {
  const c = signedOf(game, id);
  if (!c?.piece) return game;
  const next = c.forPrint ? withPowers(game, { signed: powersOf(game).signed.map((o) => (o === c ? { ...c, prize: 0 } : o)) }) : game;
  const best = makersFor(next, c).find((m) => !m.hold), put = best && setMaker(next, id, best.site, true);
  return put && !('no' in put) ? put.game : next;
}
/** What a day did for the orders: pieces that are done go to whoever wants them, and a base whose order has ended goes back to its own work. */
export function orderDay(game: Game, site: string, lifted: number | undefined, t: number, dry: boolean): Game {
  const deed = deedAt(game, site), cradle = deed?.gallery?.cradle;
  if (!deed || !cradle) return game;
  const c = signedOf(game, cradle.order);
  let next = game;
  if (c && lifted) {
    next = enter(count(next, c, lifted, t), 'contracts', -haulOf({ ...game, at: t }, c, site) * lifted, t);
    const done = !signedOf(next, c.id);
    if (!dry && !done) next = tell(next, (lifted > 1 ? lifted + ' ' : 'A ') + many(c.piece!, lifted) + ' left ' + baseName(deed) + ' for ' + towns[c.town!].name + '.', t, site);
    if (done && c.forPrint && c.print) next = learn(next, c.print, Called(c.of) + ' paid us with them.', t);
  }
  return signedOf(next, cradle.order) ? next : swap(next, cleared(deedAt(next, site)!));
}

// ── In words ───────────────────────────────────────────────────────────

export const pieceTerms = (c: Contract) => cr(c.each) + ' for each' + (c.forPrint ? ', and the drawings: ' + prints[c.print!].name.toLowerCase() : ', and ' + cr(c.prize) + ' at the end');
export function pieceHow(c: Contract) {
  const p = pieces[c.piece!], n = plantsFor(c), plant = bays[p.plant].name.toLowerCase();
  return daysOf(Math.round(lengthOf(c.piece!))) + ' of work for each in one ' + plant + ', out of ' + kitWords(p.kit) + '.' + (n > 1 ? ' One ' + plant + ' is too slow for the day they name: it takes ' + (n === 2 ? 'two' : n === 3 ? 'three' : n) + ', or a larger one.' : '');
}
/** What keeps an order from moving, or nothing. */
export function pieceStuck(game: Game, c: Contract): string | undefined {
  const on = game.deeds.filter((d) => d.gallery?.cradle?.order === c.id), p = pieces[c.piece!];
  if (!on.length) return 'No base of ours works on it.';
  if (on.every((d) => !paceFor(game, d, c.piece!))) return 'The ' + bays[p.plant].name.toLowerCase() + ' at ' + baseName(on[0]) + ' stands still.';
  const pace = on.reduce((n, d) => n + paceFor(game, d, c.piece!), 0), work = (c.want - c.done!) * lengthOf(c.piece!) - on.reduce((n, d) => n + (d.gallery!.cradle!.laid ?? 0) * p.days, 0), left = (contractUntil(c) - game.at) / DAY;
  if (work / pace > left + 1) return 'At this pace it will be ' + daysOf(Math.ceil(work / pace - left)) + ' late. Another base would help.';
  if (on.some((d) => d.gallery!.cradle!.laid !== undefined) || unbegun(game, c.id) < 1) return;
  const lacks = lackOf(game, on[0]);
  return kitPods(lacks) ? baseName(on[0]) + ' waits for ' + kitWords(lacks) + '.' : undefined;
}
