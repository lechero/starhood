import { wayStations } from './anchorages';
import { siteOf, sites } from './claims';
import { papersFor, rankOf } from './company';
import { enter, tell } from './company-books';
import { glut, goodsNames, marketPrice, push } from './goods';
import { daysBetween, laneSale } from './lines';
import { hullClasses, type HullId, type OldShip } from './old-hulls';
import type { OwnerId } from './owners';
import { Called, powers } from './powers';
import { filedByOthers, mark, withPowers } from './powers-standing';
import type { Contract, Rival, RivalId, RivalShip } from './powers-types';
import { towns } from './towns';
import { cr, DAY, did, no, roll, type Did, type Game, type GoodsId, type TownId } from './types';

// The other companies. There are three, and they go by the same prices, the same
// distances and the same clock as ours. Every four weeks each of them does its
// books: what its lanes brought at the prices of the day, less crews and desks.
// With money to spare it buys a ship or files a rock. Without any it sells one,
// and with nothing left to sell it is gone. Nothing of it happens in between, so
// a long skip ends where many short ones do.

interface Lane {
  a: TownId;
  b: TownId;
  /** What goes from `a` to `b`, and what comes back. */
  out: GoodsId;
  back?: GoodsId;
}
export interface House {
  id: RivalId;
  name: string;
  /** As it is said in a sentence. */
  called: string;
  head: { id: string; name: string; role: string; says: string; sour: string };
  is: string;
  ink: string;
  /** What her ships are painted with. */
  coat: number;
  hulls: HullId[];
  names: string[];
  lanes: Lane[];
  /** Whose contracts it goes for. */
  likes: OwnerId[];
  /** Ground it files claims on. */
  ground: string[];
  /** The part of a hold it fills, on average. */
  fills: number;
  /** How well a month goes, at worst and at best, how often something breaks, what it keeps back before it buys, and how large it gets, with what in the bank. */
  nerve: { luck: [number, number]; breaks: number; spare: number; most: number; bank: number };
}
export const houses: Record<RivalId, House> = {
  roke: {
    id: 'roke', name: 'Roke & Daughters', called: 'Roke',
    head: { id: 'imara-roke', name: 'Imara Roke', role: 'The eldest daughter', says: 'My mother began with one Mule. So did you, I hear. She would have liked you, and she would have charged you.', sour: 'I do not sell on a good day, Captain. Ask me on a bad one.' },
    is: 'Three generations on the lanes round the Earth and Mars. Careful, punctual, and never first.',
    ink: '#ff86a8', coat: 0xa32c50, hulls: ['mule', 'ox'],
    names: ['First Daughter', 'Second Daughter', 'Aunt’s Money', 'Dowry', 'Good Silver', 'Sunday Table', 'Third Daughter', 'The Son-in-Law', 'Heirloom', 'Inheritance'],
    lanes: [
      { a: 'shackleton', b: 'phobos-yard', out: 'metals', back: 'filters' },
      { a: 'highport', b: 'phobos-yard', out: 'electronics', back: 'filters' },
      { a: 'phobos-yard', b: 'occator', out: 'food', back: 'ice' },
      { a: 'highport', b: 'occator', out: 'machinery', back: 'ice' },
    ],
    likes: ['earth-accord', 'selene', 'meridian', 'mars-commonwealth'], ground: [], fills: 0.5, nerve: { luck: [0.7, 1.15], breaks: 0.03, spare: 1.9, most: 7, bank: 22_000 },
  },
  quarterstone: {
    id: 'quarterstone', name: 'Quarterstone Deep', called: 'Quarterstone',
    head: { id: 'ravindra-lisle', name: 'Ravindra Lisle', role: 'Chair, for as long as it pays', says: 'You see a rock, Captain. I see a rock that somebody else has not filed yet. We will get on badly.', sour: 'Everything has a price. Mine is at the bottom of the page, and it is not small.' },
    is: 'Money from Earth, in a hurry. It files first and drills when it remembers.',
    ink: '#ffd23f', coat: 0xc99a12, hulls: ['mule', 'ox', 'centipede'],
    names: ['Quarter One', 'Quarter Two', 'Quarter Three', 'Fourth Quarter', 'Deep Interest', 'Upside', 'Net of Tax', 'Prior Claim', 'Round Number', 'Margin Call'],
    lanes: [
      { a: 'rheasilvia', b: 'phobos-yard', out: 'metals', back: 'food' },
      { a: 'occator', b: 'highport', out: 'ice', back: 'machinery' },
      { a: 'psyche-deep', b: 'occator', out: 'cells', back: 'ice' },
      { a: 'rheasilvia', b: 'occator', out: 'glass', back: 'ice' },
    ],
    likes: ['halden', 'earth-accord', 'ironvale', 'jovian', 'titan-assembly'], ground: ['vesta', 'psyche', 'ceres'], fills: 0.4, nerve: { luck: [0.1, 1.6], breaks: 0.12, spare: 1.05, most: 10, bank: 5_000 },
  },
  corncrake: {
    id: 'corncrake', name: 'Corncrake Freight Union', called: 'the Corncrakes',
    head: { id: 'tamar-oduba', name: 'Tamar Oduba', role: 'Chosen by the crews, twice', says: 'The crews own the ships, Captain. It means every one of them has an opinion about the paint.', sour: 'I would have to ask forty people. Thirty of them like you less than I do.' },
    is: 'Ships that belong to those who fly them. Small loads, odd ports, and a vote on everything.',
    ink: '#7fd6ff', coat: 0x2f7fb8, hulls: ['mule', 'whippet', 'pelican'],
    names: ['Show of Hands', 'Second Shift', 'Equal Parts', 'Any Other Business', 'Quorum', 'Night Cook', 'Point of Order', 'Casting Vote', 'Long Meeting', 'Minutes Taken'],
    lanes: [
      { a: 'ishtar', b: 'phobos-yard', out: 'propellant', back: 'food' },
      { a: 'ishtar', b: 'rheasilvia', out: 'filters', back: 'metals' },
      { a: 'pallas-freehold', b: 'occator', out: 'machinery', back: 'ice' },
      { a: 'shackleton', b: 'occator', out: 'cells', back: 'hydrate' },
    ],
    likes: ['ishtar', 'freehold', 'occator', 'mars-commonwealth', 'longline', 'far-wardens'], ground: ['pallas', 'ceres'], fills: 0.55, nerve: { luck: [0.5, 1.3], breaks: 0.05, spare: 1.4, most: 8, bank: 12_000 },
  },
};
export const houseList = Object.values(houses);

/** Days between two books. */
export const BOOKS = 28;
const ROCKS_MOST = 2;
/** A desk ashore, a day: the more ships, the more people who talk about them. */
const DESK = 9, DESK_EACH = 2.6;
/** What a rock of theirs brings a day, and what a claim counts for. */
const ROCK_DAY = 30;
/** Every two years or so each of them has half a bad year: lanes that do not pay, crews that leave. */
const CYCLE = 26, SLUMP = 6;
const slump = (seed: number, id: RivalId, turn: number) => {
  const cycle = Math.floor(turn / CYCLE), from = 4 + Math.floor(roll(seed, 'slump', id, cycle) * (CYCLE - SLUMP - 4));
  return turn % CYCLE >= from && turn % CYCLE < from + SLUMP;
};
/** A rival’s hull as it stands: bought old, and refitted. */
const hullPrice = (hull: HullId) => Math.round(hullClasses[hull].price * 1.5);
const ROCK_LIKES = ['deep', 'drift'];

export const houseOf = (id: RivalId) => houses[id];
export const rivalsOf = (game: Pick<Game, 'powers'>): Rival[] => game.powers?.rivals ?? [];
export const flying = (game: Pick<Game, 'powers'>) => rivalsOf(game).filter((r) => !r.gone);
export const rivalWorth = (r: Rival) => Math.round(Math.max(0, r.account) + r.ships.reduce((n, s) => n + hullPrice(s.hull), 0) + r.rocks.reduce((n, id) => n + (siteOf(id)?.price ?? 0), 0));

const ship = (house: House, named: number): RivalShip => ({
  hull: house.hulls[named % house.hulls.length], name: house.names[named % house.names.length], lane: named % house.lanes.length,
});
/** They are a few ships ahead of a company that has just been entered, and further where ours has been there for years. */
export function firstRivals(game: Game, t: number): Rival[] {
  const years = Math.min(4, Math.max(0, Math.floor((t - game.company!.since) / (200 * DAY))));
  return houseList.map((house, i) => {
    const n = 2 + (i === 0 ? 1 : 0) + years;
    return { id: house.id, account: 4_000 + Math.round(roll(game.seed, 'rival', house.id) * 5_000), ships: Array.from({ length: n }, (_, k) => ship(house, k)), rocks: [], last: 0, named: n };
  });
}

/** What one of its ships brings in four weeks on a day’s prices, and what that does to the prices. */
function month(game: Game, house: House, s: RivalShip, t: number): { game: Game; cr: number } {
  const { a, b, out, back } = house.lanes[s.lane], trim = hullClasses[s.hull].trim!, now = { ...game, at: t };
  const days = 2 * (daysBetween(now, a, b, t, trim.pace) + 2 * trim.turn), trips = BOOKS / days, pods = trim.pods * house.fills;
  // A company pays and gets what ours would, with the same clerks. What it pushes, it pushes for us as well.
  const sells = (town: TownId, goods: GoodsId) => laneSale({ ...now, company: undefined } as Game, town, goods, pods);
  const buys = (town: TownId, goods: GoodsId) => pods * (marketPrice(now, town, goods) ?? 0) * 1.05;
  let sum = sells(b, out) - buys(a, out), next = now;
  const shove = (town: TownId, goods: GoodsId, n: number) => { if (marketPrice(now, town, goods)) next = { ...next, glut: push(next, town, goods, n) }; };
  shove(b, out, pods / 4);
  if (back) { sum += sells(a, back) - buys(b, back); shove(a, back, pods / 4); }
  const fuel = trim.fuel * (80 + 3 * days);
  return { game: { ...next, at: game.at }, cr: trips * (sum - fuel) - trim.wage * BOOKS };
}

const put = (game: Game, r: Rival): Game => withPowers(game, { rivals: rivalsOf(game).map((o) => (o.id === r.id ? r : o)) });
const Cap = (text: string) => text[0].toUpperCase() + text.slice(1);
const says = (house: House) => Cap(house.called);
/** Some of the Roke ships have a The of their own. */
const theShip = (name: string) => (name.startsWith('The ') ? name : 'the ' + name);
const many = (house: House) => house.id === 'corncrake';

/** The books of one of them, for the four weeks that end now. */
function books(game: Game, id: RivalId, t: number): Game {
  let r = rivalsOf(game).find((o) => o.id === id)!, next = game;
  if (r.gone) return game;
  const house = houses[id], turn = Math.round(t / DAY / BOOKS), { nerve } = house, [low, high] = nerve.luck;
  const luck = (low + roll(game.seed, 'luck', id, turn) * (high - low)) * (slump(game.seed, id, turn) ? 0.15 : 1);
  let sum = 0;
  for (const s of r.ships) { const m = month(next, house, s, t); next = m.game; sum += m.cr > 0 ? m.cr * luck : m.cr; }
  sum += r.rocks.length * ROCK_DAY * BOOKS * luck - BOOKS * (DESK * r.ships.length + DESK_EACH * r.ships.length ** 2);
  const bad = roll(game.seed, 'accident', id, turn) < nerve.breaks;
  if (bad) sum -= 3_500;
  r = { ...r, account: Math.round(r.account + sum), last: Math.round(sum) };
  const told = (text: string) => { next = tell(next, text, t, 'rival/' + id); };
  if (r.account < 0) {
    const last = r.ships.at(-1);
    if (r.ships.length > 1) { r = { ...r, account: r.account + Math.round(hullPrice(last!.hull) * 0.55), ships: r.ships.slice(0, -1), thin: (r.thin ?? 0) + 1 }; told(says(house) + (many(house) ? ' have' : ' has') + ' sold ' + theShip(last!.name) + ' to pay the crews.'); }
    else if (r.rocks.length) { r = { ...r, account: r.account + Math.round((siteOf(r.rocks.at(-1)!)?.price ?? 0) * 0.5), rocks: r.rocks.slice(0, -1), thin: (r.thin ?? 0) + 1 }; }
    else { r = { ...r, ships: [], rocks: [], gone: { at: t, how: 'failed' } }; told(house.name + (many(house) ? ' are' : ' is') + ' gone. The ships went to the breakers, and the lanes are free.'); }
  } else {
    r = { ...r, thin: undefined };
    const fresh = ship(house, r.named), price = hullPrice(fresh.hull), rock = r.rocks.length < ROCKS_MOST && house.ground.length ? claimFor(next, house, turn) : undefined;
    if (rock && r.account > rock.price * nerve.spare && roll(game.seed, 'files', id, turn) < 0.35) { r = { ...r, account: r.account - rock.price, rocks: [...r.rocks, rock.id] }; told(says(house) + (many(house) ? ' have' : ' has') + ' filed ' + rock.name + '. It is off the lists.'); }
    else if (r.ships.length < nerve.most && r.account > price * nerve.spare) { r = { ...r, account: r.account - price, ships: [...r.ships, fresh], named: r.named + 1 }; if (r.ships.length % 3 === 0) told(says(house) + (many(house) ? ' fly ' : ' flies ') + r.ships.length + ' ships now. The newest is ' + theShip(fresh.name) + '.'); }
  }
  // What a large company does not need goes to whoever owns it.
  if (r.ships.length >= nerve.most && r.account > nerve.bank) r = { ...r, account: nerve.bank };
  return put(next, r);
}
/** A claim it would file: never one a small captain could begin with, and never one of ours. */
function claimFor(game: Game, house: House, turn: number) {
  const held = new Set([...game.deeds.map((d) => d.site), ...filedByOthers(game)]);
  const free = sites.filter((s) => ROCK_LIKES.includes(s.ring) && s.grade !== 'D' && house.ground.includes(s.near) && !held.has(s.id));
  // Somebody has to leave a few for the rest of us.
  return free.length > 3 ? free[Math.floor(roll(game.seed, 'claim', house.id, turn) * free.length)] : undefined;
}
/** The books of all of them. */
export const weekOfRivals = (game: Game, t: number): Game => flying(game).reduce((next, r) => books(next, r.id, t), game);

// ── Contracts ──────────────────────────────────────────────────────────

/** Who else is after a contract, or nobody. It is settled the day it is offered, and the card says so. */
export function rivalFor(game: Game, c: Contract): RivalId | undefined {
  const after = flying(game).filter((r) => houses[r.id].likes.includes(c.of) && r.ships.length > 1 && ((c.kind !== 'build' && c.kind !== 'piece') || r.rocks.length > 0));
  return after.length && roll(game.seed, c.id, 'rival') < 0.75 ? after[Math.floor(roll(game.seed, c.id, 'which') * after.length)].id : undefined;
}
export function rivalWins(game: Game, id: RivalId, c: Contract, t: number): Game {
  const r = rivalsOf(game).find((o) => o.id === id)!, house = houses[id];
  return tell(put(game, { ...r, account: r.account + Math.round((c.prize + c.each * c.want) * 0.35) }), says(house) + ' signed what we left: ' + powers[c.of].called + ', ' + cr(c.prize + c.each * c.want) + '.', t, 'rival/' + id);
}

// ── Buying one out ─────────────────────────────────────────────────────

/** The rank a company needs before anybody takes its offer seriously. */
export const BUY_RANK = 3;
/** What they ask: more on a good day than after a few bad months. */
export function buyoutPrice(r: Rival) {
  const hulls = r.ships.reduce((n, s) => n + hullPrice(s.hull), 0), rocks = r.rocks.reduce((n, id) => n + (siteOf(id)?.price ?? 0), 0);
  return Math.round(((hulls + rocks) * ((r.thin ?? 0) > 1 ? 1 : 1.35) + 13 * Math.max(0, r.last)) / 100) * 100;
}
/** How many of its ships we have papers for. The rest is sold with the desks, and that is in the price. */
export const buyoutShips = (game: Game, r: Rival) => Math.max(0, Math.min(r.ships.length, papersFor(game) - (game.oldShips ?? []).length));
export function buyoutHold(game: Game, r: Rival): string | undefined {
  if (!game.company || rankOf(game).n < BUY_RANK) return 'Nobody sells a house to a smaller one. It takes a concern.';
  if (r.gone) return 'There is nothing left to buy.';
  const short = buyoutPrice(r) - game.company.account;
  if (short > 0) return 'The account is ' + cr(short) + ' short.';
}
export function buyOut(game: Game, id: RivalId): Did {
  const r = rivalsOf(game).find((o) => o.id === id);
  if (!r) return no('Nobody goes by that name.');
  const hold = buyoutHold(game, r), house = houses[id];
  if (hold) return no(hold);
  const ours = r.ships.slice(0, buyoutShips(game, r)).map((s, i): OldShip => {
    const near = towns[house.lanes[s.lane].a].world;
    return { id: 'ship/' + id + '/' + i, hull: s.hull, name: s.name, sound: 80, cost: hullPrice(s.hull), works: wayStations.find((w) => w.works)!.id, due: game.at, use: s.hull === 'pelican' ? 'tanker' : 'freighter', ready: game.at, paid: game.at, berth: near };
  });
  let next = enter(game, 'yard', -buyoutPrice(r));
  next = { ...put(next, { ...r, account: 0, ships: [], rocks: [], gone: { at: game.at, how: 'ours' } }), oldShips: [...(game.oldShips ?? []), ...ours] };
  for (const like of house.likes.slice(0, 2)) next = mark(next, like, 4, 'We kept the crews of ' + house.name, game.at, 'bought/' + id);
  return did(tell(next, house.name + ' is ours, with ' + (ours.length === 1 ? 'one ship' : ours.length + ' ships') + '.', game.at, 'rival/' + id), house.name + ' is ours. ' + (ours.length ? ours.length + ' of the ships wait for a line.' : 'We have papers for none of the ships, so they were sold.'));
}

// ── What is seen of them ───────────────────────────────────────────────

/** How long a ship of theirs lies at a port, in days. */
const LIES = 14;
/** And how much longer the list names her, so that she is seen to go. */
const GOES = 0.8;
/** When one of theirs is at a port: she comes, lies two weeks for a full load and goes, by a timetable that needs nothing but the clock. */
export interface Seen { id: string; house: House; ship: RivalShip; due?: number; left?: number }
const usual = new Map<string, number>();
export function rivalsAt(game: Game, town: TownId, t = game.at): Seen[] {
  return flying(game).flatMap((r) => r.ships.flatMap((s, i): Seen[] => {
    const house = houses[r.id], lane = house.lanes[s.lane], end = lane.a === town ? 0 : lane.b === town ? 1 : -1;
    if (end < 0) return [];
    const key = lane.a + '/' + lane.b, pace = hullClasses[s.hull].trim!.pace;
    // The distance of one day will do for a timetable: who comes early waits outside.
    if (!usual.has(key)) usual.set(key, Math.max(4, daysBetween({ ...game, epoch: undefined }, lane.a, lane.b, 0)));
    const way = usual.get(key)! / pace, round = 2 * (way + LIES), begins = roll(game.seed, r.id, s.name) * round + end * (way + LIES);
    const into = (((t / DAY - begins) % round) + round) % round, came = t - into * DAY, id = 'rival/' + r.id + '/' + i;
    // In port, just gone, or due within the day.
    if (into < LIES + GOES) return [{ id, house, ship: s, due: came, left: came + LIES * DAY }];
    return round - into < 0.5 ? [{ id, house, ship: s, due: t + (round - into) * DAY }] : [];
  }));
}
/** What they trade at a port, for the one who reads the market there. */
export const rivalTrade = (game: Game, town: TownId) => flying(game).flatMap((r) => {
  const house = houses[r.id], count = (at: 'a' | 'b') => r.ships.filter((s) => house.lanes[s.lane][at] === town);
  const sells = new Set([...count('b').map((s) => house.lanes[s.lane].out), ...count('a').flatMap((s) => house.lanes[s.lane].back ?? [])]);
  return sells.size ? [{ house, ships: count('a').length + count('b').length, goods: [...sells] }] : [];
});
/** How much of a price is down because others sold here this month. */
export const pushed = (game: Game, town: TownId, goods: GoodsId) => glut(game, town, goods);
export const laneSay = (house: House, lane: number) => { const l = house.lanes[lane]; return goodsNames[l.out] + ', ' + towns[l.a].name + ' to ' + towns[l.b].name; };
export const moodOf = (r: Rival) => r.gone ? (r.gone.how === 'ours' ? 'Ours' : 'Gone') : (r.thin ?? 0) > 1 ? 'Nearly out of money' : r.last < 0 ? 'A bad month' : r.ships.length >= 7 ? 'Very large' : r.ships.length >= 4 ? 'Growing' : 'Small';
export const likesSay = (house: House) => house.likes.slice(0, 2).map((id) => Called(id)).join(' and ');
