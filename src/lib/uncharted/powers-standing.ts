import { tell, weekOf } from './company-books';
import { clampStanding } from '../world/factions';
import { ownerAt, ownerIds, type OwnerId } from './owners';
import { Called, desksAt, groundOf, homesOf, memberOf, MEMBER_PAYS, meridianPorts, powers, shortOf, type Favour, type FavourKind, type Member } from './powers';
import type { Mark, Powers } from './powers-types';
import { DAY, daysOf, did, no, roll, type Did, type Game, type GoodsId, type TownId } from './types';

// What a power thinks of our company. It is moved by what we do anyway: what
// our ships bring, whose ground we dig, whom we sign with. It only moves once
// there is a company, so the captain of the first chapters meets no politics.

export const tiers = ['Sour', 'Cold', 'Known', 'Trusted', 'Partner'] as const;
export type Tier = (typeof tiers)[number];
/** Where each of them begins. */
export const tierFrom: Record<Tier, number> = { Sour: -100, Cold: -49, Known: -10, Trusted: 25, Partner: 60 };
export const tierOf = (value: number): Tier => tiers.findLast((t) => value >= tierFrom[t])!;

const MARKS = 60, FRESH = 120 * DAY;
/** As far as the captain’s own name carries the company, and how far trade alone does. A partner is somebody who signs. */
export const CAPTAIN_MOST = 20, TRADE_MOST = 35;
/** Pods for a point, and the points a week brings at most. */
export const PODS_A_POINT = 60;
/** People for a point with Meridian, and days of a cutter for one with Ironvale. */
const PEOPLE_A_POINT = 120, GUARD_A_POINT = 90;
/** Weeks without a pod after which good standing fades, and how far down that goes. */
const FADES = 26, FADES_TO = 25;

export const noPowers: Powers = { regard: {}, marks: [], fed: {}, seen: {}, offers: [], signed: [], ended: [], rivals: [] };
export const powersOf = (game: Pick<Game, 'powers'>): Powers => game.powers ?? noPowers;
export const withPowers = (game: Game, change: Partial<Powers>): Game => ({ ...game, powers: { ...powersOf(game), ...change } });

/** What a power thinks of us, from −100 to 100: what it makes of the company, and the name of the captain. */
export const standingWith = (game: Pick<Game, 'powers' | 'ownerTrust'>, id: OwnerId) =>
  clampStanding((game.powers?.regard[id] ?? 0) + Math.min(CAPTAIN_MOST, game.ownerTrust?.[id] ?? 0));
export const tierWith = (game: Pick<Game, 'powers' | 'ownerTrust'>, id: OwnerId) => tierOf(standingWith(game, id));
export const tierRank = (game: Pick<Game, 'powers' | 'ownerTrust'>, id: OwnerId) => tiers.indexOf(tierWith(game, id)) - tiers.indexOf('Known');

// ── What they remember ─────────────────────────────────────────────────

/** Move a standing, and write down why. Nobody is the partner of two that do not speak: the second stays just under it. */
export function mark(game: Game, id: OwnerId, by: number, why: string, at: number, key?: string, n?: number): Game {
  if (!game.company) return game;
  const was = standingWith(game, id), foe = powers[id].foe, p = powersOf(game);
  const most = foe && standingWith(game, foe) >= tierFrom.Partner ? tierFrom.Partner - 1 : 100;
  const to = by > 0 ? Math.max(was, Math.min(most, was + by)) : Math.max(-100, was + by), moved = to - was;
  const old = key ? p.marks.find((m) => m.of === id && m.key === key && at - m.at < FRESH) : undefined;
  if (!moved && !old) return game;
  const row: Mark = { at, of: id, by: (old?.by ?? 0) + moved, why, ...(key ? { key } : {}), ...(n ? { n } : {}) };
  let next = withPowers(game, {
    regard: { ...p.regard, [id]: (p.regard[id] ?? 0) + moved },
    marks: [row, ...p.marks.filter((m) => m !== old)].slice(0, MARKS),
  });
  const before = tierOf(was), after = tierOf(to);
  if (before !== after) next = tell(next, tierNews(id, after, to > was), at, 'power/' + id);
  return next;
}
const tierNews = (id: OwnerId, tier: Tier, up: boolean) => {
  const name = Called(id);
  if (tier === 'Partner') return name + ' calls us a partner. ' + powers[id].partner.say + '.';
  if (tier === 'Trusted') return up ? name + ' trusts us now. ' + powers[id].trusted.say + '.' : name + ' no longer calls us a partner.';
  if (tier === 'Known') return up ? name + ' has forgiven us, more or less.' : name + ' no longer trusts us as it did.';
  if (tier === 'Cold') return up ? name + ' is only cold to us now.' : name + ' has gone cold on us. ' + coldSay(id) + '.';
  return name + ' has had enough of us. ' + coldSay(id) + ', and worse than before.';
};
/** What bad standing costs with a power. It never closes a port. */
export const coldSay = (id: OwnerId) => powers[id].sour?.say ?? (homesOf(id).length ? 'Its clerks keep twice their share, and a berth costs half as much again' : 'It has no work for us');

/** The line that stands in the list, for a count that grows. */
function tally(game: Game, id: OwnerId, key: string, n: number, by: number, at: number, say: (n: number) => string): Game {
  const old = powersOf(game).marks.find((m) => m.of === id && m.key === key && at - m.at < FRESH), all = (old?.n ?? 0) + n;
  return mark(game, id, by, say(all), at, key, all);
}

// ── What moves it ──────────────────────────────────────────────────────

const add = (row: Partial<Record<OwnerId, number>>, id: OwnerId, n: number) => ({ ...row, [id]: (row[id] ?? 0) + n });
/** Pods of ours came ashore at a port. Its people eat better, and one with only a desk there takes what it is short of. */
export function fed(game: Game, town: TownId, goods: GoodsId, pods: number): Game {
  if (!game.company || pods <= 0) return game;
  const p = powersOf(game), host = ownerAt(town).id;
  let bucket = add(p.fed, host, pods * (shortOf(host, goods) ? 2 : 1));
  for (const id of desksAt(town)) if (shortOf(id, goods)) bucket = add(bucket, id, pods / 2);
  return withPowers(game, { fed: bucket });
}
/** People got off a liner of ours. Between its own ports they are Meridian’s, and from anywhere else they are a favour to it. */
export function carried(game: Game, from: string, to: string, n: number): Game {
  if (!game.company || n <= 0) return game;
  const p = powersOf(game), its = [from, to].every((place) => (meridianPorts as readonly string[]).includes(place));
  return withPowers(game, its ? { taken: (p.taken ?? 0) + n } : { fetched: (p.fetched ?? 0) + n });
}
/** A stage of the Ring is closed. Mars watches it from a distance. */
export function ringStage(game: Game, t: number): Game {
  const one = tally(game, 'earth-accord', 'ring', 1, 8, t, (n) => (n === 1 ? 'A stage of the Ring closed with our metal' : n + ' stages of the Ring closed with our metal'));
  return tally(one, 'mars-commonwealth', 'ring', 1, -3, t, () => 'We build Earth’s Ring');
}
/** A rig of ours stands on a claim. Halden had meant to get round to it. */
export const dug = (game: Game, site: { id: string; name: string; near: string } | undefined, t: number): Game =>
  (site && groundOf(site.near) === 'halden' ? mark(game, 'halden', -4, 'We dig at ' + site.name + ', on ground it calls its own', t, 'dug/' + site.id) : game);
/** People live in a base of ours: whoever’s ground it is on has neighbours. */
export function settled(game: Game, site: { id: string; near: string } | undefined, name: string, t: number): Game {
  const ground = groundOf(site?.near);
  return site && ground ? mark(game, ground, 6, name + ' is a town, and a neighbour', t, 'town/' + site.id) : game;
}

/** Once a week they look at what we did. */
export function weigh(game: Game, t: number): Game {
  if (!game.company) return game;
  const week = weekOf(t - 1);
  let next = game;
  // What was brought. A point a week at most, and what is over waits for three weeks.
  for (const id of ownerIds) {
    const has = powersOf(next).fed[id] ?? 0;
    if (!has) continue;
    next = withPowers(next, { seen: { ...powersOf(next).seen, [id]: week } });
    if (has < PODS_A_POINT) continue;
    const point = standingWith(next, id) < TRADE_MOST ? 1 : 0;
    next = withPowers(next, { fed: { ...powersOf(next).fed, [id]: Math.min(4 * PODS_A_POINT, has - PODS_A_POINT) } });
    if (point) next = tally(next, id, 'fed', PODS_A_POINT, 1, t, () => 'Our ships keep bringing what ' + powers[id].called + ' needs');
  }
  // A cutter beside a ship is a customer for Ironvale, and bad manners at the Freehold.
  const guarded = game.company.lines.filter((l) => l.escort && !l.laid).length * 7, p = powersOf(next);
  if (guarded) next = withPowers(next, { guard: (p.guard ?? 0) + guarded });
  while ((powersOf(next).guard ?? 0) >= GUARD_A_POINT) {
    next = withPowers(next, { guard: powersOf(next).guard! - GUARD_A_POINT });
    if (standingWith(next, 'ironvale') < TRADE_MOST) next = tally(next, 'ironvale', 'guard', GUARD_A_POINT, 1, t, (n) => 'We hired its cutters for ' + daysOf(n));
    if (standingWith(next, 'freehold') > -25) next = tally(next, 'freehold', 'guard', 1, -1, t, () => 'We fly with Ironvale’s cutters');
  }
  while ((powersOf(next).taken ?? 0) >= PEOPLE_A_POINT) {
    next = withPowers(next, { taken: powersOf(next).taken! - PEOPLE_A_POINT });
    if (standingWith(next, 'meridian') > -30) next = tally(next, 'meridian', 'taken', PEOPLE_A_POINT, -1, t, (n) => 'We took ' + n + ' people on its own lanes');
  }
  while ((powersOf(next).fetched ?? 0) >= PEOPLE_A_POINT) {
    next = withPowers(next, { fetched: powersOf(next).fetched! - PEOPLE_A_POINT });
    if (standingWith(next, 'meridian') < TRADE_MOST) next = tally(next, 'meridian', 'fetched', PEOPLE_A_POINT, 1, t, (n) => 'We brought ' + n + ' people its liners do not fly to');
  }
  // Nothing lasts: a grudge wears off, and a friend nobody calls on forgets.
  for (const id of ownerIds) {
    const now = powersOf(next), regard = now.regard[id] ?? 0, stands = standingWith(next, id);
    if (week % 4 === 0 && stands < 0 && regard < 0) next = withPowers(next, { regard: { ...now.regard, [id]: regard + 1 } });
    else if (week % 6 === 0 && stands > FADES_TO && regard > 0 && week - (now.seen[id] ?? week - FADES) >= FADES) next = mark(next, id, -1, 'They have not seen much of us lately', t, 'faded');
  }
  return next;
}

// ── What it opens ──────────────────────────────────────────────────────

/** What a power multiplies a sum with for a company with this standing. One is the usual. */
export function share(game: Pick<Game, 'powers' | 'ownerTrust' | 'company'>, id: OwnerId, kind: FavourKind): number {
  if (!game.company) return 1;
  const { trusted, partner, sour } = powers[id];
  if (partner.kind !== kind && trusted.kind !== kind && sour?.kind !== kind) return 1;
  const value = standingWith(game, id);
  if (value >= tierFrom.Partner && partner.kind === kind) return partner.by;
  if (value >= tierFrom.Trusted && trusted.kind === kind) return trusted.by;
  return value < tierFrom.Known && sour?.kind === kind ? sour.by : 1;
}
export const gives = (game: Pick<Game, 'powers' | 'ownerTrust'>, id: OwnerId): Favour[] => {
  const value = standingWith(game, id);
  return [...(value >= tierFrom.Trusted ? [powers[id].trusted] : []), ...(value >= tierFrom.Partner ? [powers[id].partner] : [])];
};
type Of = Pick<Game, 'powers' | 'ownerTrust' | 'company'>;
/** A clerk at a port that is cold to us keeps twice the share, and at one that has had enough three times. */
export function clerkShare(game: Of, town: TownId): number {
  if (!game.company) return 1;
  const id = ownerAt(town).id, value = standingWith(game, id);
  return value < tierFrom.Cold ? 3 : value < tierFrom.Known ? 2 : share(game, id, 'clerk');
}
export function berthShare(game: Of, town: TownId): number {
  if (!game.company) return 1;
  const id = ownerAt(town).id, value = standingWith(game, id);
  return value < tierFrom.Cold ? 2 : value < tierFrom.Known ? 1.5 : share(game, id, 'berth');
}
export const fuelShare = (game: Of, town: TownId | undefined) => share(game, 'jovian', 'tanks') * (town ? share(game, ownerAt(town).id, 'fuel') : 1);
export const riskShare = (game: Of, toRock: boolean) => share(game, 'freehold', 'risk') * (toRock ? share(game, 'far-wardens', 'rocks') : 1);
export const escortShare = (game: Of) => share(game, 'ironvale', 'escort');
export const fareShare = (game: Of) => share(game, 'meridian', 'fares');
export const yardShare = (game: Of, town: TownId) => share(game, ownerAt(town).id, 'yard');
export const hasteShare = (game: Of, town: TownId | undefined) => (town ? share(game, ownerAt(town).id, 'haste') : 1);
export const assayShare = (game: Of) => share(game, 'far-wardens', 'assay');
export const groundShare = (game: Of, near: string) => { const id = groundOf(near); return id ? share(game, id, 'ground') : 1; };
/** Longline’s charts are for the long legs: one end of it is in the belt or past it. */
export const laneShare = (game: Of, au: number) => (au > 2 ? share(game, 'longline', 'lane') : 1);
/** Claims another company has filed: no office shows them. */
export const filedByOthers = (game: Pick<Game, 'powers'>) => (game.powers?.rivals ?? []).flatMap((r) => (r.gone ? [] : r.rocks));
/** Selene has the dealers keep one back. */
export const firstPick = (game: Of) => !!game.company && standingWith(game, 'selene') >= tierFrom.Partner;
/** What a port pays our lines for something, next to the price on its board. */
export function priceShare(game: Of, town: TownId, goods: GoodsId): number {
  if (!game.company || !game.powers) return 1;
  const host = ownerAt(town).id;
  let by = shortOf(host, goods) ? share(game, host, 'price') : 1;
  for (const id of desksAt(town)) if (shortOf(id, goods)) by = Math.max(by, share(game, id, 'price'));
  const side = sideOf(game, host);
  return side?.wants.includes(goods) ? Math.max(by, MEMBER_PAYS) : by;
}

// ── Taking a side inside a government ──────────────────────────────────

export const SIDE_DAYS = 365;
export const sideOf = (game: Of, id: OwnerId): Member | undefined => (game.powers?.sides?.[id] && standingWith(game, id) >= tierFrom.Trusted ? memberOf(game.powers.sides[id].id) : undefined);
export function sideHold(game: Game, member: Member): string | undefined {
  const now = powersOf(game).sides?.[member.of];
  if (!game.company) return 'The company comes first.';
  if (standingWith(game, member.of) < tierFrom.Trusted) return Called(member.of) + ' has to trust us first.';
  if (now?.id === member.id) return 'We stand with them.';
  const left = now ? Math.ceil(SIDE_DAYS - (game.at - now.at) / DAY) : 0;
  if (left > 0) return 'We gave ' + memberOf(now!.id)!.name + ' our word for a year. ' + daysOf(left) + ' of it are left.';
}
export function takeSide(game: Game, id: string): Did {
  const member = memberOf(id);
  if (!member) return no('Nobody there goes by that name.');
  const hold = sideHold(game, member);
  if (hold) return no(hold);
  const next = withPowers(game, { sides: { ...powersOf(game).sides, [member.of]: { id, at: game.at } } });
  return did(tell(next, 'We stand with ' + member.name + ' for a year.', game.at, 'power/' + member.of), member.name + ' will hear of it tonight.');
}

// ── Quarrels ───────────────────────────────────────────────────────────
// Every so often two that do not get on fall out. For two months each of them
// pays more for work, and minds more whom we work for.

const QUARREL_EVERY = 210, QUARREL_DAYS = 60;
const pairs: [OwnerId, OwnerId, string][] = [
  ['earth-accord', 'mars-commonwealth', 'over who inspects whose freighters'],
  ['halden', 'occator', 'over a tonne of ore that went missing on a scale'],
  ['ironvale', 'freehold', 'over a cutter that came home without its doors'],
  ['meridian', 'longline', 'over a pier both of them had booked'],
  ['jovian', 'titan-assembly', 'over who was first with a bell'],
  ['selene', 'ishtar', 'over the price of a hose'],
];
export interface Quarrel { a: OwnerId; b: OwnerId; over: string; from: number; until: number }
export const QUARREL_PAYS = 1.5;
/** The quarrel of a moment. It is drawn from the seed and the day, so it is the same however the days go by. */
export function quarrelAt(game: Pick<Game, 'seed' | 'company'>, t: number): Quarrel | undefined {
  if (!game.company) return;
  const turn = Math.floor(t / DAY / QUARREL_EVERY), from = (turn * QUARREL_EVERY + Math.floor(roll(game.seed, 'quarrel', turn, 'day') * (QUARREL_EVERY - QUARREL_DAYS))) * DAY, until = from + QUARREL_DAYS * DAY;
  if (t < from || t >= until || from < game.company.since) return;
  const [a, b, over] = pairs[Math.floor(roll(game.seed, 'quarrel', turn, 'who') * pairs.length)];
  return { a, b, over, from, until };
}
export const inQuarrel = (game: Pick<Game, 'seed' | 'company'>, id: OwnerId, t: number) => { const q = quarrelAt(game, t); return !!q && (q.a === id || q.b === id); };
export const quarrelSay = (q: Quarrel) => Called(q.a) + ' and ' + powers[q.b].called + ' have fallen out ' + q.over + '.';
