import { wayStations } from './anchorages';
import { bays, baseName, bayWorth, feeds, flows, inStore, isEaten, isTown, lacking, makes, needs, peopleIn, shelf, storeWorth, waitsFor } from './bays';
import { siteOf } from './claims';
import { enter, lineOf, tell } from './company-books';
import { BEST, type Line, type Stop } from './company-types';
import { isLiner } from './passengers';
import { aboard, canFly, firstStop, freeShips, leaveConvoy, placeName, sail, settleTrip, shipOf, sourcesOf, stands, asTown, STOPS_MOST, worldAt } from './lines';
import { book, note, pay } from './money';
import { hullClasses, working, type OldShip } from './old-hulls';
import { goodsNames, storePrice, wantsHere } from './goods';
import { earnings, outpostPrice } from './outposts';
import { fleetPay, perDay } from './old-ships';
import { keepOrder, refitOf, yardDays } from './refit-orders';
import { powerCalls } from './powers-views';
import { goodsIn, hasRoom, kitPods, rooms, RIG } from './rooms';
import { magpie } from './ship';
import { towns } from './towns';
import { cr, daysOf, did, no, DAY, type Deed, type Did, type Game, type GoodsId } from './types';
import { isRock } from './rocks';
import { suppliesOf } from './fuel-supply';
import { tanksWorth } from './fuel-tanks';
import { convoyOf, convoysOf, raidWords } from './tanker-convoy';
import { gangAsks } from './comet-watch';
import { starCalls } from './star-work';
import { callsLine, drillCalls } from './drill';

// The company: a name, an account, and the orders a captain gives it from
// anywhere. What its ships and bases do with them is in `lines.ts` and
// `bays.ts`, and the clock that runs them in `company-clock.ts`.

export const CHARTER = 500;
export const COMPANY_TOWN = 'occator';
/** What the company begins with in its account, out of the fee. */
const FLOAT = 200;
/** An old ore carrier that flew for the mine of the captain's aunt. */
export const VI = { id: 'ship/auntie-vi', name: 'Auntie Vi', price: 3_600, sound: 71 } as const;
/** What a hull off our own slip counts for, and how its papers begin. */
export const OWN_HULL = 'ship/own/';

export const ranks = [
  { name: 'One rock', worth: 0, lines: 2, papers: 6 },
  { name: 'A shipper', worth: 25_000, lines: 4, papers: 6 },
  { name: 'A house', worth: 80_000, lines: 6, papers: 9 },
  { name: 'A concern', worth: 250_000, lines: 9, papers: 12 },
  { name: 'Mogul', worth: 1_000_000, lines: 24, papers: 24 },
] as const;

/** Everything the company and its captain are worth. */
export function worth(game: Game) {
  const ships = (game.oldShips ?? []).reduce((n, s) => n + s.cost, 0);
  const ground = game.deeds.reduce((n, d) => n + d.price * (d.state === 'empty' && !d.base ? 0 : 1) + (d.outpost ? (isRock(d.site) ? 250 * kitPods(RIG) : outpostPrice(siteOf(d.site)!)) : 0) +
    (d.base?.rooms ?? []).slice(0, d.base?.cut ?? 0).reduce((m, r) => m + 250 * kitPods(rooms[r.id].kit), 0) + bayWorth(d) + storeWorth(d), 0);
  const cargo = (game.company?.lines ?? []).reduce((n, l) => n + l.cargo.reduce((m, c) => m + c.pods * storePrice(c.goods), 0), 0);
  return Math.round(game.purse + (game.company?.account ?? 0) + ships + ground + cargo + tanksWorth(game));
}
export function rankOf(game: Game) {
  const has = worth(game);
  const i = ranks.findLastIndex((r) => has >= r.worth);
  return { ...ranks[i], n: i, has, next: ranks[i + 1] as (typeof ranks)[number] | undefined };
}
/** Papers for this many old ships. Without a company it is what one captain may have. */
export const papersFor = (game: Game) => (game.company ? rankOf(game).papers : ranks[0].papers);

// ── The charter ────────────────────────────────────────────────────────

/** Why no company can be entered now, or nothing. */
export function charterHold(game: Game): string | undefined {
  if (game.company) return game.company.name + ' is in the register already.';
  if (game.call?.town !== COMPANY_TOWN) return 'The registrar at Occator Exchange enters companies.';
  if (!game.deeds.some((d) => d.outpost)) return 'A company needs something to do. A rig on a claim of ours will do.';
  if (game.purse < CHARTER) return 'You are ' + cr(CHARTER - game.purse) + ' short.';
}
export function register(game: Game, name: string): Did {
  const hold = charterHold(game);
  if (hold) return no(hold);
  const title = name.trim().replace(/\s+/g, ' ').slice(0, 32) || magpie.name + ' & Company';
  const paid = book(game, 'Papers', title + ', entered at Occator Exchange', -CHARTER);
  const day = Math.floor(game.at / DAY);
  const next: Game = { ...paid, company: { name: title, since: game.at, account: FLOAT, day, lines: [], weeks: [], news: [], made: 0 } };
  return did(tell(note(next, title + ' is in the register.'), title + ' is in the register. Everything we own works for her from today.'), title + ' is entered, Captain. ' + cr(FLOAT) + ' of the fee is in her account.');
}
/** Money between the purse and the account, in any port. Plus is paid in. */
export function transfer(game: Game, amount: number): Did {
  const sum = Math.round(amount), c = game.company;
  if (!c) return no('There is no company to pay.');
  if (!game.call) return no('The bank is in port, Captain. Any port will do.');
  if (!sum) return no('Say how much.');
  if (sum > game.purse) return no('The purse holds ' + cr(game.purse) + '.');
  if (-sum > c.account) return no('The account holds ' + cr(Math.max(0, c.account)) + '.');
  return did({ ...book(game, 'Fleet', (sum > 0 ? 'Paid in to ' : 'Drawn from ') + c.name, -sum), company: { ...c, account: c.account + sum } }, sum > 0 ? cr(sum) + ' is in the account.' : cr(-sum) + ' is in the purse.');
}
/** Whether the old ore carrier is still for sale. */
export const viForSale = (game: Game) => !!game.company && !game.taken.includes(VI.id);
export function buyVi(game: Game): Did {
  if (!viForSale(game)) return no('She is ours already.');
  if (game.call?.town !== COMPANY_TOWN) return no('She lies at Occator Exchange.');
  if ((game.oldShips ?? []).length >= papersFor(game)) return no('We have papers for no more ships. Sell one first.');
  const paid = pay(game, 'Fleet', VI.name + ', an old Mule', VI.price);
  if ('no' in paid) return paid;
  const works = wayStations.find((w) => w.works)!.id;
  const ship: OldShip = { id: VI.id, hull: 'mule', name: VI.name, sound: VI.sound, cost: VI.price, works, due: game.at, use: 'freighter', ready: game.at, paid: game.at, berth: 'ceres' };
  return did({ ...paid.game, taken: [...paid.game.taken, VI.id], oldShips: [...(paid.game.oldShips ?? []), ship] }, VI.name + ' is ours. She knows the way to every rock out here.');
}

// ── Orders for the ships ───────────────────────────────────────────────

/** What is wrong with a list of stops, or nothing. A liner is told that she is one. */
export function stopsHold(game: Game, stops: Stop[], ship?: Pick<OldShip, 'use'>): string | undefined {
  if (stops.length < 2) return 'A line has two stops at least.';
  if (stops.length > STOPS_MOST) return 'Four stops is as much as a crew remembers.';
  if (stops.some((s, i) => s.at === stops[(i + 1) % stops.length].at)) return 'Two stops in a row are the same place.';
  if (stops.every((s) => s.at === BEST)) return 'She has to know one place.';
  if (ship && isLiner(ship) && !stops.every((s) => asTown(s.at))) return 'Nobody buys a ticket to a rock, or to wherever it pays best. A liner calls at ports we can name.';
  const gone = stops.find((s) => !stands(game, s.at));
  if (gone) return 'Nothing of ours stands on ' + placeName(game, gone.at) + '.';
  if (!stops.some((s) => s.at === BEST || asTown(s.at))) return 'Somebody has to buy it. A line needs a port.';
}
/** Why a ship cannot be put on a line, or nothing. */
export function lineHold(game: Game, id: string): string | undefined {
  const ship = shipOf(game, id);
  if (!game.company) return 'The company comes first. The registrar at Occator Exchange enters it.';
  if (!ship || !working(game, ship)) return 'She is not ready to fly.';
  if (!canFly(ship)) return 'Only a freighter, a fuel tender or a liner flies a line.';
  if (lineOf(game, id)) return ship.name + ' has a line already.';
  const { lines, name, next } = rankOf(game);
  if (game.company.lines.length >= lines) return name + ' has ' + lines + ' ships on lines at most.' + (next ? ' More come with a worth of ' + cr(next.worth) + '.' : '');
}
export function startLine(game: Game, id: string, stops: Stop[]): Did {
  const hold = lineHold(game, id) ?? stopsHold(game, stops, shipOf(game, id));
  if (hold) return no(hold);
  const ship = shipOf(game, id)!;
  // What she earned for others until today is ours, and ends here.
  const owing = fleetPay(game).rows.find((r) => r.id === id)?.cr ?? 0, from = ship.berth ?? ship.works;
  let next = enter({ ...game, oldShips: game.oldShips!.map((s) => (s === ship ? { ...s, paid: game.at } : s)) }, 'hire', owing);
  const line: Line = { ship: id, stops, next: -1, to: from, due: game.at, from, left: game.at, cargo: [], since: game.at, loops: 0, sum: 0, began: game.at };
  next = opensStores({ ...next, company: { ...next.company!, lines: [...next.company!.lines, line] } }, stops);
  next = sail(next, id, from, game.at, 0, firstStop(game, stops, from, game.at));
  return did(tell(next, ship.name + ' has a line: ' + stops.map((s) => placeName(game, s.at)).join(', ') + '.', game.at, id), ship.name + ' has her orders.');
}
/** A base a line calls at keeps its ore in store from then on, and no longer in the bunker. */
export const opensStores = (game: Game, stops: Stop[]): Game => ({ ...game, deeds: game.deeds.map((d) => (!d.gallery && hasRoom(d, 'shaft') && stops.some((s) => s.at === d.site) ? { ...d, gallery: { bays: [], store: {} } } : d)) });
const change = (game: Game, id: string, to: (line: Line, ship: OldShip) => Line): Game => ({ ...game, company: { ...game.company!, lines: game.company!.lines.map((l) => (l.ship === id ? to(l, shipOf(game, id)!) : l)) } });
/** A ship, and those that fly with her. */
const flock = (game: Game, id: string) => convoyOf(game, id)?.ships.filter((s) => lineOf(game, s)) ?? [id];
/** New stops for a ship under way. She finishes the leg she is on, sells what she can there, and begins the new loop. */
export function changeStops(game: Game, id: string, stops: Stop[]): Did {
  const line = lineOf(game, id), hold = line ? stopsHold(game, stops, shipOf(game, id)) : 'She flies no line.';
  if (hold) return no(hold);
  // A convoy flies one loop, so all of it has the new orders.
  let next = game;
  const crew = flock(game, id);
  for (const ship of crew) next = keepOrder(opensStores(change(next, ship, (l) => ({ ...l, stops, next: stops.findIndex((s) => s.at === l.to), rest: undefined, muster: undefined })), stops), ship);
  for (const ship of crew) if (lineOf(game, ship)!.laid) next = sail(next, ship, lineOf(game, ship)!.to, game.at, yardDays(shipOf(game, ship)!, game.at));
  return did(next, shipOf(game, id)!.name + (crew.length > 1 ? ' and her convoy have' : ' has') + ' new orders.');
}
export function escortLine(game: Game, id: string, escort: boolean): Did {
  return lineOf(game, id) ? did(change(game, id, (l) => ({ ...l, escort: escort || undefined })), escort ? 'A cutter joins her at the next stop.' : 'The cutter goes home at the next stop.') : no('She flies no line.');
}
/** Call her in at the next stop, or send her off again. */
export function restLine(game: Game, id: string, rest: boolean): Did {
  const line = lineOf(game, id);
  if (!line) return no('She flies no line.');
  const crew = flock(game, id);
  let next = game;
  for (const ship of crew) next = change(next, ship, (l) => ({ ...l, rest: rest || undefined }));
  if (!rest) for (const ship of crew) { const l = lineOf(next, ship)!; if (l.laid && !l.muster) next = sail(next, ship, l.to, game.at, yardDays(shipOf(game, ship)!, game.at)); }
  if (crew.length > 1) return did(next, rest ? 'They wait at ' + placeName(game, line.to) + ' when they get there.' : 'They are under way again.');
  return did(next, rest ? 'She waits at ' + placeName(game, line.to) + ' when she gets there.' : 'She is under way again.');
}
/** Take her off her line. She is hired out from then on, and what she carried is sold for half. */
export function endLine(whole: Game, id: string): Did {
  const game = leaveConvoy(whole, id, true);
  const line = lineOf(game, id), ship = shipOf(game, id);
  if (!line || !ship) return no('She flies no line.');
  const back = Math.round(line.cargo.reduce((n, c) => n + c.pods * storePrice(c.goods), 0) / 2);
  // One that is in the yard comes out of it first.
  const free = Math.max(game.at, refitOf(game, ship)?.until ?? 0);
  const next = enter(settleTrip({ ...game, oldShips: game.oldShips!.map((s) => (s === ship ? { ...s, ...(free > game.at ? { ready: free } : {}), paid: free, berth: worldAt(line.to) } : s)) }, id, game.at), 'sold', back);
  return did(keepOrder({ ...next, company: { ...next.company!, lines: next.company!.lines.filter((l) => l !== line && l.ship !== id) } }, id),
    ship.name + ' is for hire again, at ' + cr(perDay(ship)) + ' a day.' + (aboard(line) ? ' Her cargo went for ' + cr(back) + '.' : line.guests ? ' Her passengers got off, and paid nothing.' : ''));
}

// ── What others owe, and what waits for an answer ──────────────────────

/** Once a week the tugs and the ships that are hired out pay into the account. */
export function payIn(game: Game, at: number): Game {
  let next = game;
  const tugs = earnings(game), hire = fleetPay(game);
  if (tugs.cr) {
    next = enter(next, 'tugs', tugs.cr, at);
    next = { ...next, deeds: next.deeds.map((d) => (d.outpost?.tug?.cr ? { ...d, outpost: { ...d.outpost, tug: { ...d.outpost.tug, pods: 0, cr: 0, paid: at } } } : d)), tally: { ...next.tally, oreSold: next.tally.oreSold + tugs.pods } };
  }
  if (hire.cr) {
    const paid = new Set(hire.rows.map((r) => r.id));
    next = enter({ ...next, oldShips: next.oldShips!.map((s) => (paid.has(s.id) ? { ...s, paid: next.at } : s)) }, 'hire', hire.cr, at);
  }
  return next;
}
export interface Alert {
  id: string;
  /** What to open for it. */
  about?: string;
  kind: 'money' | 'ship' | 'base' | 'power' | 'comet' | 'star' | 'fuel';
  text: string;
}
/** Credits a day below which a ship had better fly something else. */
const LITTLE = 10;
const shortWords = { power: 'power', people: 'people', food: 'food', filters: 'air filters', cells: 'power cells' } as const;
/** What keeps the company from running as it could, the worst first. */
export function alerts(game: Game): Alert[] {
  const c = game.company;
  if (!c) return [];
  const list: Alert[] = [];
  if (c.account < 0) list.push({ id: 'debt', kind: 'money', text: 'The account is ' + cr(-c.account) + ' short. Nobody buys a cargo until it is paid in.' });
  const word = gangAsks(game);
  if (word) list.push({ id: 'gang', about: game.comets!.chase!.comet, kind: 'comet', text: word });
  const served = new Set(c.lines.filter((l) => !l.rest).flatMap((l) => l.stops.map((s) => s.at)));
  for (const deed of game.deeds) {
    if (!deed.gallery) continue;
    const name = baseName(deed), wait = deed.gallery.bays.find((b) => waitsFor(b)), short = deed.gallery.short;
    if (short?.length) list.push({ id: 'short/' + deed.site, about: deed.site, kind: 'base', text: name + ' is short of ' + short.map((w) => shortWords[w]).join(' and ') + '.' });
    if (!served.has(deed.site) && needs(game, deed).length) list.push({ id: 'unserved/' + deed.site, about: deed.site, kind: 'base', text: 'No ship of ours calls at ' + name + (wait && kitPods(lacking(deed)) ? ', and the ' + bays[wait.id].name.toLowerCase() + ' waits for parts.' : ', and it runs on what is in store.') });
  }
  for (const call of drillCalls(game)) if (call.kind === 'stuck') list.push({ id: 'drill/' + call.site, about: 'drill/' + call.site, kind: 'base', text: callsLine([call])! });
  const makers = (goods: GoodsId, but: Deed) => game.deeds.filter((d) => d !== but && d.gallery && (inStore(d.gallery, goods) >= 20 || flows(game, d).some((f) => f.goods === goods && f.in > f.out)));
  /** Who has what a base waits for, when no ship brings it. */
  const has = (goods: GoodsId, ours: Deed[], base: string) => {
    const from = sourcesOf(goods, base).slice(0, 2).map((f) => towns[f.town].name);
    return ours.length ? baseName(ours[0]) + ' has it, and no ship calls at both.' : from.length ? from.join(' and ') + (from.length > 1 ? ' sell' : ' sells') + ' it, and no ship on this line calls there.' : 'Nobody sells it, and no base of ours has it.';
  };
  // A bay that waits for something none of her ports has.
  for (const deed of game.deeds) for (const goods of goodsIn(lacking(deed))) {
    const calls = c.lines.filter((l) => l.stops.some((s) => s.at === deed.site)), from = sourcesOf(goods, deed.site), ours = makers(goods, deed);
    if (!calls.length || calls.some((l) => l.stops.some((s) => (s.at === BEST && from.length) || from.some((f) => f.town === s.at) || ours.some((d) => d.site === s.at)))) continue;
    if (ours.length || !from.length) { list.push({ id: 'source/' + deed.site + '/' + goods, about: deed.site, kind: 'base', text: baseName(deed) + ' waits for ' + goodsNames[goods].toLowerCase() + '. ' + has(goods, ours, deed.site) }); continue; }
    list.push({ id: 'source/' + deed.site + '/' + goods, about: deed.site, kind: 'base', text: baseName(deed) + ' waits for ' + goodsNames[goods].toLowerCase() + '. They are sold at ' + from.slice(0, 2).map((f) => towns[f.town].name).join(' and ') + ', and no ship on this line calls there.' });
  }
  // A plant that stands still for something no ship on its lines can bring.
  for (const deed of game.deeds) for (const { goods, in: comes, out, store } of deed.gallery && served.has(deed.site) ? flows(game, deed) : []) {
    if (comes >= out || store > 0 || isEaten(goods) || goods === siteOf(deed.site)?.ore) continue;
    const calls = c.lines.filter((l) => l.stops.some((s) => s.at === deed.site)), sold = sourcesOf(goods, deed.site), ours = makers(goods, deed);
    if (calls.some((l) => l.stops.some((s) => (s.at === BEST && sold.length) || sold.some((f) => f.town === s.at) || ours.some((d) => d.site === s.at)))) continue;
    list.push({ id: 'feed/' + deed.site + '/' + goods, about: deed.site, kind: 'base', text: baseName(deed) + ' waits for ' + goodsNames[goods].toLowerCase() + '. ' + has(goods, ours, deed.site) });
  }
  // A shelf that is full of something none of her ports buys: the plant has stopped.
  for (const deed of game.deeds) {
    if (!deed.gallery || !served.has(deed.site)) continue;
    const calls = c.lines.filter((l) => l.stops.some((s) => s.at === deed.site));
    for (const { goods } of makes(game, deed)) {
      if ((deed.gallery.store[goods] ?? 0) < shelf(deed, goods) - 1) continue;
      const buys = (at: string) => at === BEST || !!asTown(at) && wantsHere(asTown(at)!, goods);
      if (calls.some((l) => l.stops.some((s) => buys(s.at)))) continue;
      const ports = (Object.keys(towns) as (keyof typeof towns)[]).filter((t) => wantsHere(t, goods)).slice(0, 2);
      if (ports.length) list.push({ id: 'unsold/' + deed.site + '/' + goods, about: deed.site, kind: 'base', text: 'The store at ' + baseName(deed) + ' is full of ' + goodsNames[goods].toLowerCase() + '. ' + ports.map((t) => towns[t].name).join(' and ') + (ports.length > 1 ? ' buy' : ' buys') + ' it, and no ship on this line calls there.' });
    }
  }
  for (const convoy of convoysOf(game)) if (convoy.raid?.asked) list.unshift({ id: 'raid/' + convoy.id, about: 'convoy/' + convoy.id, kind: 'ship', text: raidWords(convoy) + ' They wait for a word.' });
  for (const line of c.lines) if (line.laid && !line.muster) list.push({ id: 'laid/' + line.ship, about: line.ship, kind: 'ship', text: shipOf(game, line.ship)?.name + ' waits at ' + placeName(game, line.to) + ' for orders.' });
  // The first loop begins empty, and says nothing yet.
  const bases = new Map(game.deeds.map((d) => [d.site, d]));
  // One that brings the goods of one base to the plants of another earns nothing herself, and the base would stand still without her.
  const feeder = (line: Line) => line.stops.some((a) => line.stops.some((b) => a.at !== b.at && bases.has(a.at) && bases.has(b.at) && feeds(game, bases.get(a.at)!, bases.get(b.at)!).length));
  for (const line of c.lines) if (!line.laid && line.loops > 1 && line.last!.cr < LITTLE * line.last!.days && !feeder(line)) list.push({ id: 'loss/' + line.ship, about: line.ship, kind: 'ship', text: shipOf(game, line.ship)?.name + ' brings in next to nothing. Another line would suit her better.' });
  for (const call of powerCalls(game)) list.push({ id: call.id, about: call.about, kind: 'power', text: call.text });
  for (const s of suppliesOf(game)) {
    const left = s.due - game.at;
    if (s.ahead >= s.pods || left > 40 * DAY) continue;
    const sent = c.lines.reduce((n, l) => n + (!l.laid && l.to === s.town && l.due <= s.due ? l.cargo.reduce((m, x) => m + (x.goods === s.goods ? x.pods : 0), 0) : 0), 0);
    if (s.ahead + sent < s.pods) list.push({ id: 'supply/' + s.id, about: 'supply/' + s.id, kind: 'fuel', text: towns[s.town].name + ' wants ' + Math.ceil(s.pods - s.ahead - sent) + ' more pods of ' + goodsNames[s.goods].toLowerCase() + ' in ' + daysOf(Math.max(1, Math.ceil(left / DAY))) + '.' });
  }
  const free = freeShips(game)[0];
  if (free && c.lines.length < rankOf(game).lines) list.push({ id: 'free/' + free.id, about: free.id, kind: 'ship', text: free.name + ' is hired out at ' + cr(perDay(free)) + ' a day. She could fly for us.' });
  list.push(...starCalls(game, rankOf(game).n));
  return list;
}
/** The bases of the company, towns first. */
export const basesOf = (game: Game) => game.deeds.filter((d) => d.outpost).sort((a, b) => peopleIn(b, game.at) - peopleIn(a, game.at));
export const townsOf = (game: Game) => game.deeds.filter((d) => isTown(d, game.at));
export const hullName = (ship: OldShip) => hullClasses[ship.hull].name;
