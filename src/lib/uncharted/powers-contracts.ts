import { bayCost, bayHold, bays, opened } from './bays';
import { rankOf } from './company';
import { enter, tell, weekOf } from './company-books';
import type { BayId } from './company-types';
import { begunOrder, pieceHow, pieceOffer, pieceTerms } from './fab-orders';
import { goodsNames, listPrice, wantsHere } from './goods';
import { isLiner } from './passengers';
import { ownerIds, type OwnerId } from './owners';
import { buysAt, Called, powers } from './powers';
import { inQuarrel, mark, powersOf, QUARREL_PAYS, standingWith, tierFrom, withPowers } from './powers-standing';
import type { Contract } from './powers-types';
import { contractUntil, count, endContract, fail } from './powers-signed';
import { rivalFor, rivalWins } from './rivals';
import { magpie } from './ship';
import { towns } from './towns';
import { cr, DAY, daysOf, did, no, roll, type Did, type Game, type GoodsId } from './types';

// Work that is too large for one hold: a port supplied for a season, a town’s
// worth of people moved, a bay cut with a power’s money. The offers come by the
// week, whoever is looking, and somebody else takes what we leave.

/** How many wait for an answer at once, and how often a new one comes, in a week. */
const OFFERS = 3, CHANCE = 0.42;
/** Days an offer stands. */
export const OPEN_DAYS = 42;
/** What we can sign at once, by the rank of the company. */
const SIGNS = [1, 2, 2, 3, 3];
export const signsMost = (game: Game) => SIGNS[rankOf(game).n];
/** Pods and people, by rank: work that suits the size of the company. */
const PODS = [80, 140, 240, 380, 540], PEOPLE = [60, 100, 160, 260, 400];
/** What a power pays for a bay, next to its parts, and how many it wants. A house is trusted with more than a captain with one rock. */
const BUILD = [1, 1.5, 2.5, 3, 4], BUILDS = [1, 1, 1, 2, 2];
/** What the other side thinks of it. */
const FOE = -3;
/** What each power would have built, if somebody else did the digging. */
const builds: Record<OwnerId, BayId[]> = {
  'earth-accord': ['greenhouse', 'smelter'], 'mars-commonwealth': ['habitat', 'greenhouse'], selene: ['workshop', 'still'], meridian: ['habitat'],
  halden: ['smelter', 'kiln'], occator: ['still', 'habitat'], ironvale: ['reactor', 'workshop'], ishtar: ['greenhouse', 'sun'], freehold: ['habitat', 'workshop'],
  jovian: ['still', 'reactor'], 'titan-assembly': ['greenhouse', 'glassworks'], longline: ['still', 'workshop'], 'far-wardens': ['habitat', 'sun'],
};

const titled = (c: Omit<Contract, 'title'>): Contract => ({ ...c, title: c.kind === 'supply' ? c.want + ' pods of ' + goodsNames[c.goods!].toLowerCase() + ' for ' + towns[c.town!].name
  : c.kind === 'people' ? c.want + ' people to ' + towns[c.town!].name : (c.want > 1 ? 'Two bays in our rocks: ' : 'A bay in a rock of ours: ') + bays[c.bay!].name.toLowerCase() });
const round = (n: number, to: number) => Math.max(to, Math.round(n / to) * to);
/** The places of a power we have been to, or its desk. */
const places = (game: Game, id: OwnerId) => buysAt(id).filter((town) => game.tally.visited.includes(town));

function supplyOffer(game: Game, of: OwnerId, id: string, t: number): Contract | undefined {
  const r = (what: string) => roll(game.seed, 'contract', id, what), at = places(game, of);
  if (!at.length) return;
  const town = at[Math.floor(r('town') * at.length)], ours = game.deeds.flatMap((d) => (d.gallery?.bays ?? []).flatMap((b) => (b.ready !== undefined && bays[b.id].to) || []));
  const short = powers[of].short.filter((g) => wantsHere(town, g)), made = [...new Set(ours)].filter((g) => wantsHere(town, g));
  const from = made.length && r('made') < 0.4 ? made : short, goods: GoodsId | undefined = from[Math.floor(r('goods') * from.length)];
  const list = goods && listPrice(town, goods);
  if (!goods || !list) return;
  // What costs a fortune a pod is asked for by the crate.
  const want = round(PODS[rankOf(game).n] * (0.75 + r('pods') / 2) * Math.min(1, 300 / list), 10), by = inQuarrel(game, of, t) ? QUARREL_PAYS : 1;
  return titled({ id, of, kind: 'supply', town, goods, want, days: 200 + 20 * Math.floor(r('days') * 6), each: Math.round(list * 0.2 * by), prize: round(want * list * 0.2 * by, 100), open: t + OPEN_DAYS * DAY });
}
function peopleOffer(game: Game, of: OwnerId, id: string, t: number): Contract | undefined {
  const r = (what: string) => roll(game.seed, 'contract', id, what);
  if (!(game.oldShips ?? []).some(isLiner)) return;
  // Meridian has people for the places it does not fly to. Everybody else wants them at home.
  const at = of === 'meridian' ? game.tally.visited.filter((town) => towns[town].au > 2) : places(game, of);
  if (!at.length) return;
  const want = round(PEOPLE[rankOf(game).n] * (0.75 + r('people') / 2), 10), by = inQuarrel(game, of, t) ? QUARREL_PAYS : 1;
  return titled({ id, of, kind: 'people', town: at[Math.floor(r('town') * at.length)], want, days: 240 + 20 * Math.floor(r('days') * 5), each: Math.round(30 * by), prize: round(want * 40 * by, 100), open: t + OPEN_DAYS * DAY });
}
function buildOffer(game: Game, of: OwnerId, id: string, t: number): Contract | undefined {
  const r = (what: string) => roll(game.seed, 'contract', id, what);
  const bay = builds[of][Math.floor(r('bay') * builds[of].length)], price = bayCost(bay), { n } = rankOf(game);
  if (!game.deeds.some((d) => !bayHold(game, d.site, bay))) return;
  const by = inQuarrel(game, of, t) ? QUARREL_PAYS : 1;
  return titled({ id, of, kind: 'build', bay, want: BUILDS[n], days: 240, each: 0, advance: round(price * BUILDS[n] * 0.5, 100), prize: round(price * BUILDS[n] * BUILD[n] * by, 100), open: t + OPEN_DAYS * DAY });
}
const makers = { supply: supplyOffer, people: peopleOffer, build: buildOffer };

/** A new offer, if this is the week for one. In a quarrel both sides ask, and only one of them gets us. */
function newOffers(game: Game, t: number): Contract[] {
  const week = weekOf(t - 1), p = powersOf(game), r = (what: string) => roll(game.seed, 'offer', week, what);
  if (p.offers.length >= OFFERS || r('comes') >= CHANCE) return [];
  const busy = new Set([...p.offers, ...p.signed].map((c) => c.of));
  // A power that likes us asks more often, and one that is cold to us does not ask at all.
  const ask = ownerIds.filter((id) => !busy.has(id) && standingWith(game, id) >= tierFrom.Known && (buysAt(id).length === 0 || places(game, id).length > 0));
  const weight = (id: OwnerId) => 2 + Math.max(0, standingWith(game, id)) / 20 + (inQuarrel(game, id, t) ? 6 : 0), all = ask.reduce((n, id) => n + weight(id), 0);
  let left = r('who') * all;
  const of = ask.find((id) => (left -= weight(id)) < 0);
  if (!of) return [];
  const k = r('kind'), kind = k < 0.55 ? 'supply' : k < 0.78 ? 'people' : 'build', id = 'contract/' + week + '/' + of;
  const first = pieceOffer(game, of, id, t) ?? makers[kind](game, of, id, t) ?? supplyOffer(game, of, id, t), foe = powers[of].foe;
  if (!first) return [];
  if (!foe || !ask.includes(foe) || !(inQuarrel(game, of, t) || r('both') < 0.25)) return [first];
  const other = supplyOffer(game, foe, 'contract/' + week + '/' + foe, t);
  return other ? [{ ...first, versus: other.id }, { ...other, versus: first.id }] : [first];
}

// ── In words ───────────────────────────────────────────────────────────

export const contractPays = (c: Contract) => c.each * c.want + c.prize;
/** What it pays, in a line. */
export const contractTerms = (c: Contract) =>
  c.kind === 'piece' ? pieceTerms(c) : c.kind === 'build' ? cr(c.advance!) + ' in advance, and ' + cr(c.prize) + ' when it is open'
    : cr(c.each) + (c.kind === 'people' ? ' a head on top of the fare' : ' a pod on top of the price there') + ', and ' + cr(c.prize) + ' at the end';
export const contractHow = (c: Contract) =>
  c.kind === 'supply' ? 'Any ship of ours counts, and so does ' + magpie.name + '. Give a line the goods to load, and a stop there.'
    : c.kind === 'piece' ? pieceHow(c)
    : c.kind === 'people' ? 'Every passenger who gets off a liner of ours there counts.'
    : 'Order it on the Bases page. It counts from the day it is open.';
export const contractLeft = (game: Pick<Game, 'at'>, c: Contract) => Math.ceil(((c.signed === undefined ? c.open : contractUntil(c)) - game.at) / DAY);

// ── Signing ────────────────────────────────────────────────────────────

export const offerOf = (game: Game, id: string) => powersOf(game).offers.find((c) => c.id === id);
export function signHold(game: Game, c: Contract): string | undefined {
  const { signed } = powersOf(game), most = signsMost(game);
  if (!game.company) return 'They sign with a company.';
  if (signed.length >= most) return 'We have ' + (most === 1 ? 'a contract' : most + ' contracts') + ' to keep already.' + (most < 3 ? ' A larger company can sign more.' : '');
  if (game.at > c.open) return 'It is too late.';
}
/** What the other side makes of it, before we sign. */
export const signCost = (c: Contract) => { const foe = powers[c.of].foe; return foe ? { foe, by: FOE * (c.versus ? 2 : 1) } : undefined; };
export function sign(game: Game, id: string): Did {
  const c = offerOf(game, id);
  if (!c) return no('Somebody else has signed it.');
  const hold = signHold(game, c);
  if (hold) return no(hold);
  const p = powersOf(game), cost = signCost(c);
  let next = withPowers(game, { offers: p.offers.filter((o) => o !== c && o.id !== c.versus).map((o) => (o.versus === c.id ? { ...o, versus: undefined } : o)), signed: [...p.signed, { ...c, signed: game.at, done: 0 }] });
  if (c.advance) next = enter(next, 'contracts', c.advance);
  if (cost) next = mark(next, cost.foe, cost.by, 'We signed with ' + powers[c.of].called, game.at, 'foe/' + c.of);
  next = begunOrder(next, c.id);
  return did(tell(next, 'Signed with ' + powers[c.of].called + ': ' + c.title + '.', game.at, c.id), 'Signed. We have ' + daysOf(c.days) + '.');
}
/** Give one back. They will remember. */
export function breakContract(game: Game, id: string): Did {
  const c = powersOf(game).signed.find((s) => s.id === id);
  return c ? did(fail(game, c, game.at, true), 'Given back. ' + Called(c.of) + ' will remember it.') : no('We have signed no such thing.');
}

/** Once a week: what was built, what ran out, what somebody else signed, and what is new. */
export function weekOfContracts(game: Game, t: number): Game {
  let next = game;
  for (const c of powersOf(game).signed) {
    const cut = c.kind === 'build' ? game.deeds.reduce((n, d) => n + (d.gallery?.bays ?? []).filter((b) => b.id === c.bay && b.since >= c.signed! && opened(b, t)).length, 0) : 0;
    if (cut > c.done!) next = count(next, c, cut - c.done!, t);
    else if (t > contractUntil(c)) next = fail(next, c, t);
  }
  for (const c of powersOf(next).offers) {
    const cold = standingWith(next, c.of) < tierFrom.Known;
    if (t <= c.open && !cold) continue;
    const by = cold ? undefined : rivalFor(next, c);
    next = by ? rivalWins(endContract(next, c, { at: t, how: 'rival', by, text: c.title }), by, c, t) : withPowers(next, { offers: powersOf(next).offers.filter((o) => o.id !== c.id) });
  }
  const fresh = newOffers(next, t);
  return fresh.length ? withPowers(next, { offers: [...powersOf(next).offers, ...fresh] }) : next;
}
