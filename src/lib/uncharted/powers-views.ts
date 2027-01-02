import { canCarry } from './powers-lanes';
import { goodsNames } from './goods';
import { owners, type OwnerId } from './owners';
import { listed } from './partners';
import { buysAt, Called, groundOf, homesOf, membersOf, meridianSay, nameOf, powerList, powers, type Favour } from './powers';
import { contractHow, contractLeft, contractPays, contractTerms, offerOf, signCost, signHold, signsMost } from './powers-contracts';
import { coldSay, powersOf, quarrelAt, quarrelSay, sideHold, standingWith, tierFrom, tierOf, type Tier } from './powers-standing';
import type { Contract, Rival } from './powers-types';
import { buyoutHold, buyoutPrice, buyoutShips, houseList, houseOf, laneSay, moodOf, rivalFor, rivalsOf, rivalTrade, rivalWorth } from './rivals';
import { siteOf } from './claims';
import { hullClasses } from './old-hulls';
import { dateAt } from './readings';
import { towns } from './towns';
import { cr, daysOf, type Game, type GoodsId, type TownId } from './types';

// What the Powers page, the offices and Pip read off the game about the powers
// and the other companies. Nothing here changes a game.

/** Somebody who speaks for a power or runs a house: the whole figure, and a square of the head. */
export const envoyPicture = (id: string, small = false) => '/uncharted/envoys/' + id + (small ? '-small' : '') + '.webp';

/** Every picture of them, for the list of what ships. */
export const envoyPictures = (): string[] => [...powerList.map((p) => p.envoy.id), ...houseList.map((h) => h.head.id)].flatMap((id) => [envoyPicture(id), envoyPicture(id, true)]);

const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
/** Somebody we have met: we have been where they buy. */
export const met = (game: Pick<Game, 'tally'>, id: OwnerId) => buysAt(id).some((town) => game.tally.visited.includes(town));

// ── Who they are ───────────────────────────────────────────────────────

export interface PowerSheet {
  id: OwnerId;
  name: string;
  ink: string;
  kind: string;
  is: string;
  envoy: { id: string; name: string; role: string };
  livesOn: string;
  short: { goods: GoodsId; name: string }[];
  friends: string;
  foe?: string;
  /** Where it buys, in words. */
  where: string;
  ground?: string;
}
const kinds = { government: 'Government', corporation: 'Company' } as const;
/** What anybody can read about a power, from the first day on. */
export function powerSheet(id: OwnerId): PowerSheet {
  const p = powers[id], homes = homesOf(id), owner = owners[id];
  const own = (['ceres', 'vesta', 'psyche', 'pallas'] as const).filter((near) => groundOf(near) === id);
  return {
    id, name: owner.name, ink: owner.ink, kind: id === 'far-wardens' ? 'Keepers of the edge' : id === 'ishtar' || id === 'freehold' ? 'Run by its people' : kinds[owner.kind], is: p.is, envoy: p.envoy, livesOn: p.livesOn,
    short: p.short.map((goods) => ({ goods, name: goodsNames[goods] })),
    friends: p.friends.length ? listed(p.friends.map((f) => powers[f].called)) : 'nobody in particular',
    foe: p.foe && powers[p.foe].called,
    where: listed([...homes.map((t) => towns[t].name), ...(p.desk ? [(homes.length ? 'a desk at ' : 'A desk at ') + towns[p.desk].name] : [])]),
    ground: own.length ? 'The ground round ' + listed(own.map((n) => n[0].toUpperCase() + n.slice(1))) : undefined,
  };
}

// ── What they think of us ──────────────────────────────────────────────

export interface FavourRow { say: string; at: number; on: boolean }
export interface PowerView {
  value: number;
  tier: Tier;
  says: string;
  /** What it gives, and where that begins. */
  gives: FavourRow[];
  /** What it costs us to be in its bad books, or what it would. */
  cold?: string;
  /** What is left to the next thing worth having. */
  next?: string;
  why: { by: string; sign: 'in' | 'out'; text: string; when: string }[];
}
const favour = (f: Favour, at: number, value: number): FavourRow => ({ say: f.say, at, on: value >= at });
export function powerView(game: Game, id: OwnerId): PowerView {
  const p = powers[id], value = standingWith(game, id), tier = tierOf(value);
  const ahead = value < tierFrom.Trusted ? { at: tierFrom.Trusted, what: 'it trusts us' } : value < tierFrom.Partner ? { at: tierFrom.Partner, what: 'it calls us a partner' } : undefined;
  return {
    value, tier, says: value >= tierFrom.Trusted ? p.envoy.trusted : value < tierFrom.Known ? p.envoy.cold : p.envoy.known,
    gives: [favour(p.trusted, tierFrom.Trusted, value), favour(p.partner, tierFrom.Partner, value)],
    cold: value < tierFrom.Known ? coldSay(id) + '.' : undefined,
    next: ahead && ahead.at - value + ' more and ' + ahead.what,
    why: powersOf(game).marks.filter((m) => m.of === id && m.by).slice(0, 6).map((m) => ({ by: signed(m.by), sign: m.by < 0 ? 'out' : 'in', text: m.why, when: dateAt(game, m.at) })),
  };
}
/** How its standing is moved, in a line: what a captain can do about it. */
export function movesSay(id: OwnerId): string {
  const p = powers[id], short = listed(p.short.map((g) => goodsNames[g].toLowerCase()));
  if (id === 'meridian') return 'Carry people where its liners do not go. Between ' + meridianSay + ' the passengers are its own.';
  if (id === 'ironvale') return 'Every cutter we hire is business for it, and so is a contract kept.';
  if (!homesOf(id).length) return 'Bring ' + short + ' to its desk at ' + towns[p.desk!].name + ', and keep a contract with it.';
  return 'Whatever we bring to ' + listed(homesOf(id).map((t) => towns[t].name)) + ' counts, and ' + short + ' count double.';
}
export interface MemberRow { id: string; name: string; is: string; wants: string; ours: boolean; hold?: string }
export const memberRows = (game: Game, id: OwnerId): MemberRow[] => membersOf(id).map((m) => {
  const ours = powersOf(game).sides?.[id]?.id === m.id;
  return { id: m.id, name: m.name, is: m.is, wants: 'Pays a tenth more for ' + listed(m.wants.map((g) => goodsNames[g].toLowerCase())), ours, hold: ours ? undefined : sideHold(game, m) };
});
/** Those we have met come first, and of them those who have most to say about us. */
export const powerRows = (game: Game) => powerList.map((p) => ({ id: p.id, name: nameOf(p.id), met: met(game, p.id), value: standingWith(game, p.id) }))
  .sort((a, b) => Number(b.met) - Number(a.met) || Math.abs(b.value) - Math.abs(a.value));

// ── Contracts ──────────────────────────────────────────────────────────

export interface ContractView {
  id: string;
  of: OwnerId;
  name: string;
  ink: string;
  envoy: { id: string; name: string };
  title: string;
  terms: string;
  pays: string;
  how: string;
  days: number;
  left: number;
  /** What is done of it, once it is signed. */
  done?: number;
  want: number;
  unit: string;
  /** Who else is after it. */
  rival?: string;
  /** What signing costs us elsewhere. */
  cost?: string;
  versus?: string;
  hold?: string;
  /** What keeps a signed one from moving. */
  stuck?: string;
}
const units = { supply: 'pods', people: 'people', build: 'open', piece: 'made' } as const;
export function contractView(game: Game, c: Contract): ContractView {
  const p = powers[c.of], cost = signCost(c), by = c.signed === undefined ? rivalFor(game, c) : undefined, other = c.versus && offerOf(game, c.versus);
  return {
    id: c.id, of: c.of, name: nameOf(c.of), ink: owners[c.of].ink, envoy: p.envoy, title: c.title, terms: contractTerms(c), pays: cr(contractPays(c) + (c.advance ?? 0)), how: contractHow(c),
    days: c.days, left: contractLeft(game, c), done: c.signed === undefined ? undefined : c.done ?? 0, want: c.want, unit: units[c.kind],
    rival: by && houseOf(by).name + (by === 'corncrake' ? ' want' : ' wants') + ' it too.',
    cost: cost && Called(cost.foe) + ' will mind: ' + signed(cost.by) + '.',
    versus: other ? Called(other.of) + ' asks for the opposite favour. We can sign with one of them.' : undefined,
    hold: c.signed === undefined ? signHold(game, c) : undefined,
    stuck: c.signed === undefined ? undefined : canCarry(game, c),
  };
}
export const contractRoom = (game: Game) => { const most = signsMost(game), n = powersOf(game).signed.length; return { n, most }; };
const ended = { done: 'Kept', late: 'Not kept', rival: '' } as const;
export const endedRows = (game: Game) => powersOf(game).ended.slice(0, 4).map((e) => ({
  id: e.id, sign: e.how === 'done' ? 'in' : e.how === 'late' ? 'out' : 'none', word: e.by ? houseOf(e.by).name : ended[e.how], text: e.text, when: dateAt(game, e.at),
}));
/** Two that have fallen out, and what it means for us. */
export const quarrelWord = (game: Game) => { const q = quarrelAt(game, game.at); return q && quarrelSay(q) + ' Until ' + dateAt(game, q.until) + ' both pay half as much again for a contract.'; };

// ── The other companies ────────────────────────────────────────────────

export interface RivalView {
  id: string;
  name: string;
  ink: string;
  head: { id: string; name: string; role: string };
  says: string;
  is: string;
  mood: string;
  gone: boolean;
  worth: string;
  last: number;
  ships: { name: string; hull: string; lane: string }[];
  rocks: string[];
  likes: string;
  price: number;
  hold?: string;
  /** What we get for it. */
  gets: string;
}
export function rivalView(game: Game, r: Rival): RivalView {
  const house = houseOf(r.id), papers = buyoutShips(game, r);
  return {
    id: r.id, name: house.name, ink: house.ink, head: house.head, is: house.is, mood: moodOf(r), gone: !!r.gone, worth: cr(rivalWorth(r)), last: r.last,
    says: r.gone ? (r.gone.how === 'ours' ? 'You have the desk, Captain. Mind the third drawer.' : 'We had a good run.') : buyoutHold(game, r) ? house.head.says : house.head.sour,
    ships: r.ships.map((s) => ({ name: s.name, hull: hullClasses[s.hull].name, lane: laneSay(house, s.lane) })),
    rocks: r.rocks.flatMap((id) => siteOf(id)?.name ?? []), likes: listed(house.likes.map((id) => powers[id].called)), price: buyoutPrice(r), hold: buyoutHold(game, r),
    gets: papers === r.ships.length ? 'All ' + papers + ' ships come with it, ready for a line.' : papers ? papers + ' of the ' + r.ships.length + ' ships come with it. We have papers for no more.' : 'We have papers for none of the ships, so this buys us the lanes.',
  };
}
export const rivalViews = (game: Game) => rivalsOf(game).map((r) => rivalView(game, r));
/** Who else sells at a port, for somebody who looks at its prices. */
export const othersAt = (game: Game, town: TownId) => rivalTrade(game, town).map(({ house, ships, goods }) => ({
  id: house.id, name: house.name, ink: house.ink, head: house.head.id, ships, goods: goods.map((g) => ({ id: g, name: goodsNames[g] })),
}));

// ── What waits for an answer ───────────────────────────────────────────

export interface PowerCall { id: string; about: string; text: string; soft?: boolean }
const SOON = 30;
/** A contract that runs out, one that nothing of ours works on, and one we could sign. */
/** An offer that has run out stays in the save until the week ends. Nobody is shown it. */
export const openOffers = (game: Game) => powersOf(game).offers.filter((c) => game.at <= c.open);
export function powerCalls(game: Game): PowerCall[] {
  if (!game.powers) return [];
  const list: PowerCall[] = [];
  for (const c of game.powers.signed) {
    const left = contractLeft(game, c), stuck = canCarry(game, c);
    if (left <= SOON) list.push({ id: 'due/' + c.id, about: c.id, text: c.title + ': ' + daysOf(Math.max(0, left)) + ' left, and ' + (c.want - (c.done ?? 0)) + ' to go.' });
    else if (stuck) list.push({ id: 'stuck/' + c.id, about: c.id, text: c.title + '. ' + stuck });
  }
  const offer = game.powers.offers.filter((c) => !signHold(game, c)).sort((a, b) => contractPays(b) - contractPays(a))[0];
  if (offer) list.push({ id: 'offer/' + offer.id, about: offer.id, soft: true, text: Called(offer.of) + ' offers a contract worth ' + cr(contractPays(offer)) + ': ' + offer.title + '.' });
  return list;
}

/** What the one at the desk says of the page. */
export function powersWord(game: Game): string {
  if (!game.company) return 'These are the ones who run the ports, Captain. They will have an opinion of us as soon as there is an us.';
  const calls = powerCalls(game), hard = calls.find((c) => !c.soft), soft = calls.find((c) => c.soft), quarrel = quarrelAt(game, game.at);
  if (hard) return hard.text;
  if (quarrel) return quarrelSay(quarrel) + ' Both pay well for friends.';
  if (soft) return soft.text;
  const best = powerRows(game)[0];
  return best.value >= tierFrom.Trusted ? Called(best.id) + ' thinks best of us, Captain.' : 'Nobody asks for anything this week. Keep the ports fed, and they will.';
}
