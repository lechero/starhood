import { isEaten, begin, baseName, deedAt, flows, inStore, isMade, lacking, makes, needs, podWords, put, shelf, STORES, STORES_DEAR, swap } from './bays';
import { partPrices, sellsParts } from './bases';
import { siteOf } from './claims';
import { enterFor, lineOf, putLine, tell } from './company-books';
import { BEST, type Cargo, type Convoy, type Line, type Load, type Stock, type Stop } from './company-types';
import { depthOf, farGoods, glut, listPrice, marketPrice, push, sellsHere, storePrice, swingOf, wantsHere } from './goods';
import { baseHose } from './fuel-farm';
import { hosePrice } from './fuel-market';
import { supplyWants } from './fuel-supply';
import { drawFuel, hasFuel, pourIn, tankAt, tankRoom, tankSells } from './fuel-tanks';
import { berthsFor, boils, charted, daysUnder, deepOf, drinks, netMost, roped, stillGoods, watches, type Flown } from './far-lanes';
import { leg } from './legs';
import { convoyOf, convoyShare, convoysOf, CONVOY_LEAST, drawRaid, guardPay, guards, lure, putConvoy, settleRaid, shipsIn, withConvoys } from './tanker-convoy';
import { hullClasses, working, type OldShip, type Trim } from './old-hulls';
import { beginRefit, refitOf, yardDays, yardName } from './refit-orders';
import { board, isLiner, land, people, robbed } from './passengers';
import { clerkFor, riskFor, trimOf } from './refits';
import { digTo, riskOf } from './outposts';
import { tenantPrice, tenantSource } from './moon-store';
import { liftCost, throwsFor } from './moon-works';
import { clerkShare, escortShare, fed, fuelShare, laneShare, priceShare, ringStage, riskShare } from './powers-standing';
import { brought, extraFor, owes } from './powers-signed';
import { PATROLLED_AU } from './raiders';
import { RING_TOWN, ringLeft, ringPays, supply } from './ring-orders';
import { nearName } from './rocks';
import { jobLeft, starTakes } from './star-work';
import { hasRoom } from './rooms';
import { dateOf, towns, USUAL_JD } from './towns';
import { cr, daysOf, goodsIds, roll, townIds, DAY, type Game, type GoodsId, type TownId } from './types';
import { nearTownIds } from './far-ports';

// A line: an old ship of ours that goes round the same few stops, for as long
// as nobody tells her otherwise. How long she is under way is how far apart
// the worlds are on the day, so the same loop takes five months in one year
// and eight in the next.

/** Pods a Mule carries on a line. What the others carry, and how fast, is in the row of their class. */
export const HAUL = hullClasses.mule.trim!.pods;
export const tankGoods: GoodsId[] = ['ice', 'hydrate', 'propellant', 'deuterium', ...charted('helium3', 'nitrogen', 'comet-ice'), 'oxygen', 'methane'];
/** What an ore train takes: whatever can lie in an open barge. */
export const bulkGoods: GoodsId[] = ['ice', 'hydrate', 'iron-nickel', 'basalt', 'metals', 'alloy', 'ammonia', 'tar', 'cobalt', 'pallasite', ...charted('nitrogen', 'tholin', 'comet-ice'), 'ilmenite', 'sulfur'];
export const STOPS_MOST = 4;
/** The engine of a Mule: a twentieth of a g. The other classes take her days and divide them by their pace, so it is still the distance that counts. */
const DRIVE = 0.05;
const TOWN_DAYS = 2, BASE_DAYS = 2, DOCK_DAYS = 1, LOCAL_DAYS = 0.5;
/** Credits a day for a cutter beside her, and what a loading clerk keeps of a price. */
export const ESCORT = 20;
const CLERK = 0.05;
/** Nobody fills a hold for less than this a pod. */
const MARGIN = 6;
/** Lines push a price a quarter as far as the captain does: they sell to the same buyers every time. */
const PUSH = 1 / 4;
/** The chance of raiders on a leg past the patrols, and the share of the cargo they take. */
export const LANE_RISK = 0.08, LANE_SHARE = 1 / 3;

const isTownId = (place: string): place is TownId => (townIds as readonly string[]).includes(place);
export const asTown = (place: string): TownId | undefined => (isTownId(place) ? place : undefined);
/** Pods, or the berths of a liner. */
export function carries(ship: Pick<OldShip, 'hull' | 'fit' | 'use'>) {
  const { trim, berths } = hullClasses[ship.hull], { pods } = trimOf(ship);
  return isLiner(ship) && berths ? Math.round((pods * berths) / trim!.pods) : pods;
}
/** A ship that takes cargo round, and one that flies a line at all: a liner takes people. */
export const hauls = (ship: Pick<OldShip, 'use'>) => ship.use === 'freighter' || ship.use === 'tanker';
export const canFly = (ship: Pick<OldShip, 'use'>) => hauls(ship) || isLiner(ship);
export const takesGoods = (ship: Pick<OldShip, 'hull' | 'use'>, goods: GoodsId) =>
  (ship.use !== 'tanker' || tankGoods.includes(goods)) && (!hullClasses[ship.hull].bulk || bulkGoods.includes(goods));
export const aboard = (line: Pick<Line, 'cargo'>) => line.cargo.reduce((n, c) => n + c.pods, 0);
const aboardOf = (line: Pick<Line, 'cargo'>, goods: GoodsId) => line.cargo.reduce((n, c) => n + (c.goods === goods && !c.for ? c.pods : 0), 0);
export const shipOf = (game: Pick<Game, 'oldShips'>, id: string) => game.oldShips?.find((s) => s.id === id);

/** The world a stop goes round with. A ship out of a works starts from its balance point. */
export const worldAt = (place: string) => (isTownId(place) ? towns[place].world : (siteOf(place)?.near ?? place));
export function placeName(game: Game, place: string) {
  if (place === BEST) return 'The best port on the day';
  if (isTownId(place)) return towns[place].name;
  const deed = deedAt(game, place);
  return deed ? baseName(deed) : (siteOf(place)?.name ?? nearName(place as never));
}
/** A port, or ground of ours with a drill on it. */
export const stands = (game: Game, place: string) => place === BEST || isTownId(place) || !!deedAt(game, place)?.outpost;

/** Days between two stops for a ship that casts off at a moment. Without a pace they are those of a Mule. */
export function daysBetween(game: Game, from: string, to: string, at: number, pace = 1) {
  const a = worldAt(from), b = worldAt(to);
  return (a === b ? LOCAL_DAYS : leg(a, b, dateOf(game, at) ?? USUAL_JD, DRIVE).days * laneShare(game, Math.max(auOf(from), auOf(to)))) / pace;
}
/** The same for a ship of ours, with her net so full. On a long way a class of the far lanes is faster or slower than her pace says. */
const shipDays = (game: Game, ship: Flown, from: string, to: string, at: number, share = 0) => daysUnder(ship, daysBetween(game, from, to, at), share);
/** What hangs in the net of a tug. It takes no room in her hold. */
export const inNet = (ship: Flown, line: Pick<Line, 'cargo'>) => (deepOf(ship).net ? line.cargo.reduce((n, c) => n + (c.net ? c.pods : 0), 0) : 0);
const fullNet = (ship: Flown, line: Pick<Line, 'cargo'>) => { const most = netMost(ship); return most ? inNet(ship, line) / most : 0; };
const auOf = (place: string) => (isTownId(place) ? towns[place].au : (Object.values(towns).find((t) => t.world === siteOf(place)?.near)?.au ?? 2.77));
/** Whether raiders may come on a leg, and how likely. Eyes at a base on either end make it half. */
export function legRisk(game: Game, line: Pick<Line, 'escort' | 'ship'> & Partial<Pick<Line, 'cargo'>>, from: string, to: string) {
  const convoy = convoyOf(game, line.ship);
  if (convoy?.formed) return convoyRisk(game, convoy, from, to);
  // Fuel is what they want most. One cutter keeps the usual ones away, and not all of those who come for that.
  const drawn = lure(line.cargo ?? []);
  return Math.min(RISK_MOST, laneChance(game, from, to) * riskFor(shipOf(game, line.ship)) * (line.escort ? (drawn - 1) * guards.cutter.risk : drawn));
}
const RISK_MOST = 0.75;
/** The same for a convoy, which is met once, and not ship by ship. */
export const convoyRisk = (game: Game, convoy: Convoy, from: string, to: string, at = game.at) => Math.min(RISK_MOST, laneChance(game, from, to) * convoyShare(game, convoy, from, to, at));
function laneChance(game: Game, from: string, to: string) {
  if (worldAt(from) === worldAt(to) || Math.max(auOf(from), auOf(to)) <= PATROLLED_AU) return 0;
  const eyes = [from, to].some((p) => { const deed = deedAt(game, p); return !!deed?.outpost && (deed.outpost.works.includes('beacon') || hasRoom(deed, 'watch')) && riskOf(deed) === 'quiet'; }) || [from, to].some((p) => !!game.fab?.eyes?.includes(worldAt(p)));
  return (eyes ? LANE_RISK / 2 : LANE_RISK) * riskShare(game, !isTownId(from) || !isTownId(to));
}
/** What a leg costs: her crew for the days of it and of the stop before, and fuel, which is free where a still of ours stands. */
export function legCost(game: Game, ship: OldShip, line: Pick<Line, 'escort'> & Partial<Pick<Line, 'cargo'>>, from: string, days: number, stay: number, at: number): NonNullable<Line['bill']> {
  const trim = trimOf(ship), town = asTown(from), { awake, asleep, share } = watches(ship, days);
  // A ship with a still of her own flies on her cargo, as long as some of it is ice.
  const ice = drinks(ship, days), own = ice > 0 && ice <= (line.cargo ?? []).reduce((n, c) => n + (!c.for && stillGoods.includes(c.goods) ? c.pods : 0), 0);
  const price = own ? 0 : Math.round(trim.fuel * (40 + 3 * awake) * ((town ? hosePrice(town, game, at) : 90) / 80) * fuelShare(game, town));
  // Fuel of our own: where a base of ours makes it or has it in tanks, and out of our tanks at a port.
  const t = Math.round((trim.fuel * (40 + 3 * awake)) / 8) / 10, hose = town ? { free: hasFuel(game, town, t), store: t } : baseHose(deedAt(game, from), at, t);
  const fuel = hose.free ? 0 : price;
  const beside = line.escort ? ESCORT * escortShare(game) : (convoyLed(game, ship.id) ?? 0);
  return { ...(own ? { ice } : hose.free ? { spared: price, ...(hose.store ? { t: hose.store } : {}) } : {}), wages: Math.round((trim.wage + beside) * (awake + stay) + (trim.wage * share + beside) * asleep), fuel };
}
/** What the guard of a convoy costs a day. The ship in front has it on her bill. */
const convoyLed = (game: Game, id: string) => { const convoy = convoyOf(game, id); return convoy && shipsIn(game, convoy)[0]?.id === id ? guardPay(game, convoy) : undefined; };
const stayAt = (game: Game, place: string, trim: Trim) => trim.turn * (isTownId(place) ? TOWN_DAYS : hasRoom(deedAt(game, place), 'dock') || throwsFor(deedAt(game, place), game.at) ? DOCK_DAYS : BASE_DAYS);

// ── Prices ─────────────────────────────────────────────────────────────

/** What a line gets for so many pods at a port, or pays for them. Selling more brings the price down for everybody. */
export function laneSale(game: Game, town: TownId, goods: GoodsId, pods: number, clerk = 1) {
  const base = marketPrice(game, town, goods);
  if (!base || !wantsHere(town, goods)) return 0;
  const pushed = (glut(game, town, goods) + (pods * PUSH) / 2) / depthOf(town, goods);
  return Math.round(pods * base * (1 - swingOf(town) * Math.max(-1, Math.min(1, pushed))) * (1 - CLERK * clerk * clerkShare(game, town)) * priceShare(game, town, goods));
}
/** The same with what a contract of ours adds to it. */
const laneWorth = (game: Game, town: TownId, goods: GoodsId, pods: number, clerk = 1) => laneSale(game, town, goods, pods, clerk) + extraFor(game, town, goods, pods);
/** What so many pods cost a line at a port that sells them. Buying more brings the price up. */
function laneCost(game: Game, town: TownId, goods: GoodsId, pods: number, clerk = 1) {
  const pushed = (-glut(game, town, goods) + (pods * PUSH) / 2) / depthOf(town, goods);
  return Math.round(pods * marketPrice(game, town, goods)! * (1 + swingOf(town) * Math.max(-1, Math.min(1, pushed))) * (1 + CLERK * clerk * clerkShare(game, town)));
}
/** What a pod costs a line at a port. For a base it takes what the outfitters have as well, at their price, and for a named one on a moon what its port has for it. */
export function laneBuy(town: TownId, goods: GoodsId, forBase: boolean | string = false, game?: Game): number | undefined {
  if (sellsHere(town, goods)) return (game ? marketPrice(game, town, goods)! : listPrice(town, goods)!) * (1 + CLERK);
  return forBase && sellsParts(town) ? partPrices[goods] : typeof forBase === 'string' ? tenantPrice(town, goods, forBase) : undefined;
}
/** The ports that have something a base wants, the cheapest first. A base on a moon can ask its own port too. */
export const sourcesOf = (goods: GoodsId, base?: string) => {
  const list = (farGoods.includes(goods) ? townIds : nearTownIds).flatMap((town) => { const each = laneBuy(town, goods, true); return each ? [{ town, each: Math.round(each) }] : []; });
  return [...list, ...(base ? tenantSource(goods, base).filter((own) => !list.some((s) => s.town === own.town)) : [])].sort((a, b) => a.each - b.each);
};

// ── A stop ─────────────────────────────────────────────────────────────

const townsOn = (line: Pick<Line, 'stops'>) => line.stops.flatMap((s) => asTown(s.at) ?? []);
const basesOn = (line: Pick<Line, 'stops'>) => line.stops.map((s) => s.at).filter((at) => at !== BEST && !isTownId(at));
const openEnd = (line: Pick<Line, 'stops'>) => line.stops.some((s) => s.at === BEST);
/** The best price for a cargo among the ports a line calls at, and every port we know where she may choose. With a place and a day, each on the day she could be there. */
function bestOn(game: Game, line: Pick<Line, 'stops'>, goods: GoodsId, but?: string, from?: { place: string; t: number; ship: Flown }) {
  const on = (t: TownId) => (from ? marketPrice({ ...game, at: from.t + shipDays(game, from.ship, from.place, t, from.t) * DAY }, t, goods) : listPrice(t, goods));
  const list = openEnd(line) ? [...new Set([...townsOn(line), ...game.tally.visited])] : townsOn(line);
  return list.reduce((n, t) => (t !== but && wantsHere(t, goods) ? Math.max(n, on(t) ?? 0) : n), 0);
}
/** The same for what we made ourselves: the Ring pays more, as long as it wants some. */
function madeFor(game: Game, line: Pick<Line, 'stops'>, goods: GoodsId, but?: string, from?: { place: string; t: number; ship: Flown }) {
  const ring = but !== RING_TOWN && ringLeft(game, goods) > 0 && line.stops.some((s) => s.ring !== false && (s.at === RING_TOWN || (s.at === BEST && game.tally.visited.includes(RING_TOWN))));
  // What the yard waits for at Highport, for something of our own, is not sold on the way there.
  const stars = but !== RING_TOWN && jobLeft(game, goods) > 0 && line.stops.some((s) => s.ring !== false && s.at === RING_TOWN);
  return Math.max(bestOn(game, line, goods, but, from), ring ? ringPays[goods]! : 0, stars ? 1e5 : 0);
}
const put1 = (cargo: Cargo[], add: Cargo): Cargo[] => {
  if (add.pods < 1) return cargo;
  const same = cargo.find((c) => c.goods === add.goods && c.for === add.for && c.from === add.from && c.net === add.net);
  return same ? cargo.map((c) => (c === same ? { ...c, pods: c.pods + add.pods, cost: c.cost + add.cost } : c)) : [...cargo, add];
};
/** Everything on its way to a base, in every ship of ours. With a day, the others count for food, filters and cells only if they are there by then: nobody can eat what is half a year off. */
export function coming(game: Game, site: string, soon?: { by: number; but: string }): Stock {
  const on: Stock = {};
  for (const line of game.company?.lines ?? []) for (const c of line.cargo) if (c.for === site && (!soon || line.ship === soon.but || !isEaten(c.goods) || (line.to === site && line.due <= soon.by))) on[c.goods] = (on[c.goods] ?? 0) + c.pods;
  return on;
}

/** What a plant of ours made, and ore that was sold, each on its own count. */
export const made = (game: Game, goods: GoodsId, pods: number): Game => (isMade(goods)
  ? { ...game, company: { ...game.company!, made: game.company!.made + pods } }
  : { ...game, tally: { ...game.tally, oreSold: game.tally.oreSold + pods } });
function sellAt(game: Game, id: string, town: TownId, stop: Stop, t: number): Game {
  let next = game;
  const line = lineOf(game, id)!, ship = shipOf(game, id)!, clerk = clerkFor(ship);
  for (const lot of line.cargo) {
    // Meant for a base that is still on the loop: nobody touches it.
    if (lot.from === town || (lot.for && basesOn(line).includes(lot.for))) continue;
    let pods = lot.pods, got = 0;
    // The Ring takes only what we made ourselves.
    if (stop.ring !== false && town === RING_TOWN && !lot.cost) {
      const ring = supply(next, lot.goods, pods);
      if (ring.taken) {
        next = fed(made(enterFor(ring.game, id, 'ring', ring.cr, t), lot.goods, ring.taken), town, lot.goods, ring.taken);
        if (ring.done) next = ringStage(tell(next, ring.done.name + ' of the Ring is closed, with our metal.', t, id), t);
        pods -= ring.taken;
      }
      const stars = starTakes(next, lot.goods, pods, t);
      if (stars.taken) { next = made(stars.game, lot.goods, stars.taken); pods -= stars.taken; }
    }
    const here = marketPrice({ ...next, at: t }, town, lot.goods) ?? 0;
    if (pods > 0 && wantsHere(town, lot.goods) && (stop.at === BEST || owes(next, town, lot.goods) > 0 || supplyWants(next, town, lot.goods) > 0 || (lot.cost ? bestOn : madeFor)(next, { stops: line.stops.filter((s) => s.at !== BEST) }, lot.goods, town, { place: town, t, ship }) <= here * 1.1)) {
      got = laneSale({ ...next, at: t }, town, lot.goods, pods, clerk);
      next = { ...next, glut: push({ ...next, at: t }, town, lot.goods, pods * PUSH) };
      next = enterFor(next, id, 'sold', got, t);
      if (!lot.cost) next = made(next, lot.goods, pods);
      next = brought(fed(next, town, lot.goods, pods), town, lot.goods, pods, t, id);
      pods = 0;
    }
    // Where nobody buys it by the pod it goes into our own tanks.
    if (pods > 0 && lot.goods === 'propellant' && !wantsHere(town, 'propellant')) {
      const poured = pourIn(next, town, pods, Math.round((lot.cost * pods) / lot.pods));
      next = poured.game;
      pods -= poured.taken;
    }
    const now = lineOf(next, id)!;
    next = putLine(next, { ...now, cargo: now.cargo.flatMap((c) => (c.goods === lot.goods && c.for === lot.for && c.from === lot.from && c.net === lot.net ? (pods > 0 ? [{ ...c, cost: Math.round((c.cost * pods) / c.pods), pods }] : []) : [c])) });
  }
  return next;
}
function leaveHere(game: Game, id: string, site: string, t: number): Game {
  let next = game;
  const line = lineOf(game, id)!;
  let deed = digTo(game, deedAt(game, site)!, t);
  const uses = new Set([...flows(next, deed).filter((f) => f.out > f.in).map((f) => f.goods), ...(Object.keys(lacking(deed)) as GoodsId[])]);
  const stay: Cargo[] = [];
  // A drill without a shaft has a bunker and no store.
  const store = hasRoom(deed, 'shaft');
  for (const lot of line.cargo) {
    // What is not meant for it goes as far as the shelf does. The rest is for a port.
    const pods = !store ? 0 : lot.for === site ? lot.pods : !lot.for && uses.has(lot.goods) ? Math.max(0, Math.min(lot.pods, Math.floor(shelf(deed, lot.goods) - inStore(deed.gallery, lot.goods)))) : 0;
    if (pods < lot.pods) stay.push({ ...lot, pods: lot.pods - pods, cost: Math.round((lot.cost * (lot.pods - pods)) / lot.pods) });
    if (!pods) continue;
    const g = deed.gallery ?? { bays: [], store: {} };
    deed = { ...deed, gallery: { ...g, store: put(g.store, lot.goods, pods) } };
  }
  next = swap(next, begin(deed, t));
  return putLine(next, { ...lineOf(next, id)!, cargo: stay });
}
/** Room to keep in her hold for what a base on the way to another has for it: half of it at most. */
function feedRoom(game: Game, line: Line, ship: OldShip, site: string, need: { goods: GoodsId; pods: number }[]) {
  const n = line.stops.length, at = Math.max(0, line.next), met = new Set<string>();
  for (let i = 1; i < n; i++) { const place = line.stops[(at + i) % n].at; if (place === site) break; if (!isTownId(place) && place !== BEST) met.add(place); }
  const has = [...met].flatMap((place) => { const deed = deedAt(game, place); return deed ? makes(game, deed) : []; });
  return Math.min(Math.floor(carries(ship) / 2), need.reduce((sum, row) => sum + Math.min(row.pods, has.reduce((m, h) => m + (h.goods === row.goods ? h.pods : 0), 0)), 0));
}
/** What another ship of ours can buy for it at her own ports goes to the end of the list: the hold is for what only this one can bring. */
function othersLast<T extends { goods: GoodsId }>(game: Game, line: Line, site: string, rows: T[]): T[] {
  const ports = game.company!.lines.flatMap((l) => (l.ship !== line.ship && !l.laid && l.stops.some((s) => s.at === site) ? l.stops.flatMap((s) => (isTownId(s.at) ? s.at : [])) : []));
  const theirs = (row: T) => ports.some((town) => laneBuy(town, row.goods, site));
  return [...rows.filter((row) => !theirs(row)), ...rows.filter(theirs)];
}
/** Days of stores a base must have from now to last until the ship after this one: her way there, and once round her loop. */
function storesFor(game: Game, line: Line, site: string, t: number, least = STORES) {
  const ship = shipOf(game, line.ship)!, trim = trimOf(ship);
  const n = line.stops.length, at = Math.max(0, line.next);
  let days = 0, there = 0;
  // The best port on the day could be any of them, so it is left out.
  for (let i = 1, from = line.to; i <= n; i++) {
    const to = line.stops[(at + i) % n].at;
    if (to === BEST) continue;
    days += shipDays(game, ship, from, to, t, 1) + stayAt(game, from, trim);
    if (to === site && !there) there = days;
    from = to;
  }
  // The worlds move on, and the next loop may take longer than this one.
  return Math.max(least, Math.ceil((there + days) * 1.2));
}
/** What a port pays for so many pods that were under way for so many days: a ship with a still brings part of her ice as propellant, where that pays more. */
function boiledSale(game: Game, ship: Flown, town: TownId, goods: GoodsId, pods: number, days: number, clerk: number) {
  const plain = laneWorth(game, town, goods, pods, clerk);
  if (!deepOf(ship).still || !stillGoods.includes(goods)) return plain;
  const { done, gives } = boils(ship, pods, days);
  return Math.max(plain, laneWorth(game, town, 'propellant', gives, clerk) + laneWorth(game, town, goods, pods - done, clerk));
}
interface Lots { goods: GoodsId; pods: number; cr: number }
/** What to buy here for the ports further on, with prices as far down as our own ships have pushed them. Where the next port is hers to choose, for the one that pays best for the days there and back. */
function bestLots(game: Game, ship: OldShip, on: Pick<Line, 'stops'>, town: TownId, t: number, room: number, funds: number, has: Cargo[]): Lots[] {
  const open = openEnd(on), ports = (open ? [...new Set([...townsOn(on), ...game.tally.visited])] : townsOn(on)).filter((p) => p !== town);
  const { turn } = trimOf(ship), clerk = clerkFor(ship), days = new Map(ports.map((p) => [p, shipDays(game, ship, town, p, t)]));
  const goods = goodsIds.filter((g) => sellsHere(town, g) && takesGoods(ship, g) && !has.some((c) => c.goods === g && c.from === town));
  const fill = (to: TownId[]): { lots: Lots[]; rate: number } => {
    const lots: Lots[] = [];
    let free = room, left = Math.max(0, funds);
    for (;;) {
      const next = goods.filter((g) => !lots.some((l) => l.goods === g)).flatMap((g) => [1, 0.5, 0.25].map((share): Lots => {
        const pods = Math.floor(Math.min(free * share, left / laneBuy(town, g, false, { ...game, at: t })!));
        if (pods < 1) return { goods: g, pods: 0, cr: 0 };
        return { goods: g, pods, cr: Math.max(...to.map((p) => boiledSale({ ...game, at: t + days.get(p)! * DAY }, ship, p, g, pods, days.get(p)!, clerk))) - laneCost({ ...game, at: t }, town, g, pods, clerk) };
      })).filter((l) => l.cr > MARGIN * l.pods).sort((a, b) => b.cr - a.cr)[0];
      if (!next) break;
      lots.push(next);
      free -= next.pods;
      left -= laneCost({ ...game, at: t }, town, next.goods, next.pods, clerk);
    }
    const cr = lots.reduce((n, l) => n + l.cr, 0);
    return { lots, rate: open ? cr / (2 * (days.get(to[0])! + TOWN_DAYS * turn)) : cr };
  };
  if (!ports.length) return [];
  return (open ? ports.map((p) => fill([p])) : [fill(ports)]).sort((a, b) => b.rate - a.rate)[0].lots;
}
function load(game: Game, id: string, ship: OldShip, place: string, stop: Stop | undefined, what: Load, t: number): Game {
  const line = lineOf(game, id)!, town = asTown(place);
  let next = game, free = carries(ship) - aboard(line) + inNet(ship, line);
  const take = (goods: GoodsId, pods: number, cost: number, site?: string, from?: string) => {
    const now = lineOf(next, id)!;
    next = putLine(next, { ...now, cargo: put1(now.cargo, { goods, pods, cost, ...(site ? { for: site } : {}), ...(from ? { from } : {}) }) });
    free -= pods;
  };
  if (town) {
    const buy = (goods: GoodsId, most: number, site?: string) => {
      const each = laneBuy(town, goods, site ?? false, { ...next, at: t });
      const pods = each ? Math.floor(Math.min(most, free, Math.max(0, next.company!.account) / each)) : 0;
      if (pods < 1 || !takesGoods(ship, goods)) return;
      const cost = sellsHere(town, goods) ? Math.min(laneCost({ ...next, at: t }, town, goods, pods, clerkFor(ship)), Math.max(0, next.company!.account)) : Math.round(pods * each!);
      next = enterFor(next, id, 'bought', -cost, t);
      if (sellsHere(town, goods)) next = { ...next, glut: push({ ...next, at: t }, town, goods, -pods * PUSH) };
      take(goods, pods, cost, site, site ? undefined : town);
    };
    if (what === 'needs') {
      for (const site of basesOn(line)) {
        const deed = deedAt(next, site);
        if (!deed || !hasRoom(deed, 'shaft')) continue;
        const now = { ...next, at: t }, on = coming(next, site), all = needs(now, deed, on, storesFor(now, line, site, t));
        const dear = needs(now, deed, coming(next, site, { by: t + STORES_DEAR * DAY, but: id }), storesFor(now, line, site, t, STORES_DEAR));
        // An outfitter is asked for parts, and for stores that last until she is back. The rest waits for a port that sells it cheaper.
        const room = feedRoom(now, line, ship, site, all);
        for (const row of othersLast(now, line, site, [...all, ...dear.filter((d) => !all.some((n) => n.goods === d.goods))])) buy(row.goods, Math.min(free - room, sellsHere(town, row.goods) ? row.pods : (dear.find((d) => d.goods === row.goods)?.pods ?? 0)), site);
      }
    } else if (what === 'trade') {
      // Only for a port further on: what goes round and comes back here takes the room of our own ore.
      const on = { stops: line.stops.filter((s) => s !== stop) };
      const room = Math.max(0, ...basesOn(line).map((site) => { const deed = deedAt(next, site); return deed && hasRoom(deed, 'shaft') ? feedRoom({ ...next, at: t }, line, ship, site, needs({ ...next, at: t }, deed, coming(next, site))) : 0; }));
      for (const lot of bestLots(next, ship, on, town, t, Math.max(0, free - room), next.company!.account, line.cargo)) buy(lot.goods, lot.pods);
    } else if (what !== 'makes' && what !== 'ring') buy(what, free);
    return next;
  }
  let deed = digTo(next, deedAt(next, place)!, t);
  const give = (goods: GoodsId, most: number, site?: string) => {
    const pods = Math.floor(Math.min(most, free));
    if (pods < 1 || !takesGoods(ship, goods)) return 0;
    // Off the shelf first, and the rest out of the bunker.
    const shelf = Math.min(pods, Math.floor(inStore(deed.gallery, goods) + 1e-6)), o = deed.outpost;
    if (shelf) deed = { ...deed, gallery: { ...deed.gallery!, store: put(deed.gallery!.store, goods, -shelf) } };
    if (pods > shelf && o) deed = { ...deed, outpost: { ...o, pods: o.pods - (pods - shelf), at: Math.max(o.at, t) } };
    next = swap(next, deed);
    take(goods, pods, 0, site);
    // Up from a moon every pod costs fuel, unless it is thrown up, or the fuel is our own.
    if (!throwsFor(deed, t) && !baseHose(deed, t, Infinity).free) next = enterFor(next, id, 'fuel', -liftCost(place, pods), t);
    return pods;
  };
  if (what === 'trade' || what === 'needs') return swap(next, deed);
  if (what === 'ring' || goodsIds.includes(what as GoodsId)) {
    // An order for one thing, or for the Ring, goes before what the plants put by. Only the parts for a bay stay.
    const parts = lacking(deed), ore = siteOf(place)?.ore;
    for (const goods of what === 'ring' ? goodsIds : [what as GoodsId]) {
      const others = next.company!.lines.reduce((n, l) => n + (l.ship === id ? 0 : l.cargo.reduce((m, c) => m + (c.goods === goods && !c.cost && !c.for ? c.pods : 0), 0)), 0);
      const there = Math.floor(inStore(deed.gallery, goods) + 1e-6) + (goods === ore ? (deed.outpost?.pods ?? 0) : 0);
      give(goods, Math.min(there - (parts[goods] ?? 0), what === 'ring' ? ringLeft(next, goods) + jobLeft(next, goods) - others - aboardOf(lineOf(next, id)!, goods) : Infinity));
    }
    return swap(next, deed);
  }
  const spare = makes({ ...next, at: t }, deed);
  for (const row of spare) {
    for (const site of basesOn(line)) {
      const other = site === place ? undefined : deedAt(next, site);
      const want = other && hasRoom(other, 'shaft') ? needs({ ...next, at: t }, other, coming(next, site), storesFor(next, line, site, t)).find((n) => n.goods === row.goods)?.pods ?? 0 : 0;
      if (want) row.pods -= give(row.goods, Math.min(want, row.pods), site);
    }
  }
  // Ice is worth what comes out of her still, where she has one.
  const worth = (goods: GoodsId) => Math.max(madeFor(next, line, goods), deepOf(ship).still && stillGoods.includes(goods) ? madeFor(next, line, 'propellant') : 0, goods === 'propellant' ? Math.max(0, ...townsOn(line).flatMap((p) => { const tank = tankAt(next, p); return tank && !wantsHere(p, 'propellant') && tankRoom(tank) >= 1 ? tankSells(next, p, t) : []; })) : 0);
  for (const row of spare.sort((a, b) => worth(b.goods) - worth(a.goods))) if (worth(row.goods) > 0) give(row.goods, row.pods);
  return swap(next, deed);
}

/** Where a stop turns out to be on the day she sails. A free stop goes to the port that pays most a day of the trip. */
export function pick(game: Game, line: Pick<Line, 'cargo' | 'stops'>, stop: Stop, from: string, at: number, ship: Flown = { hull: 'mule' }): string | undefined {
  if (stop.at !== BEST) return stands(game, stop.at) ? stop.at : undefined;
  const { turn } = trimOf(ship), share = fullNet(ship, line);
  // What was paid for a cargo counts against it, so nobody carries goods to a port that is near and pays too little.
  const gain = (town: TownId) => line.cargo.reduce((n, c) => {
    if (c.for || c.from === town) return n;
    // By what goes on there on the day she comes in.
    const ring = town === RING_TOWN && stop.ring !== false && !c.cost ? Math.min(c.pods, ringLeft(game, c.goods)) : 0;
    return n + ring * (ringPays[c.goods] ?? 0) + boiledSale({ ...game, at: at + daysBetween(game, from, town, at) * DAY }, ship, town, c.goods, c.pods - ring, shipDays(game, ship, from, town, at, share), 1) - c.cost;
  }, 0);
  const known = game.tally.visited.filter((t) => t !== from);
  return known.map((t) => {
    const cr = gain(t), days = 2 * (shipDays(game, ship, from, t, at, share) + TOWN_DAYS * turn);
    return { t, rate: cr > 0 ? cr / days : cr - days };
  }).sort((a, b) => b.rate - a.rate)[0]?.t;
}
/** Her crew and the fuel of the trip, paid when it is over. */
export function settleTrip(game: Game, id: string, t: number): Game {
  const line = lineOf(game, id)!;
  if (!line.bill) return game;
  return enterFor(enterFor(putLine(game, { ...line, bill: undefined }), id, 'wages', -line.bill.wages, t), id, 'fuel', -line.bill.fuel, t);
}
/** Where a loop begins for a ship that lies somewhere: at the stop that is nearest on the day. */
export function firstStop(game: Game, stops: Stop[], from: string, at: number) {
  const days = stops.map((s) => (s.at === BEST ? Infinity : daysBetween(game, from, s.at, at)));
  return days.indexOf(Math.min(...days));
}
/** What a tug has aboard when she casts off from a rock of ours: the longer the way, the larger the piece in her net. She takes it off the rock herself, so the bunker stays as it is. */
function ropes(game: Game, line: Line, ship: OldShip, from: string, mule: number): Cargo[] {
  const ore = deepOf(ship).net && siteOf(from)?.ore, deed = ore && deedAt(game, from);
  if (!deed || !hasRoom(deed, 'shaft') || !line.stops.some((s) => s.at === from && (s.loads.includes('makes') || s.loads.includes(ore)))) return line.cargo;
  const pods = roped(ship, ore, mule, storePrice(ore)) - inNet(ship, line);
  return madeFor(game, line, ore) > 0 ? put1(line.cargo, { goods: ore, pods, cost: 0, net: true }) : line.cargo;
}
/** What her still did on the way. The ice she flew on is gone, and of the rest as much as there was time for is propellant, where this port pays more for that. */
function boiled(game: Game, id: string, t: number): Game {
  const line = lineOf(game, id)!, ship = shipOf(game, id)!, town = asTown(line.to), days = (t - line.left) / DAY;
  if (!deepOf(ship).still) return game;
  let drunk = line.bill?.ice ?? 0, time = days;
  const cargo = line.cargo.flatMap((c): Cargo[] => {
    if (c.for || !stillGoods.includes(c.goods)) return [c];
    const gone = Math.min(drunk, c.pods), pods = c.pods - gone, { done, gives } = boils(ship, pods, time);
    drunk -= gone;
    const each = c.cost / c.pods, now = { ...game, at: t };
    if (!town || !gives || laneWorth(now, town, c.goods, pods) >= boiledSale(now, ship, town, c.goods, pods, time, 1)) return pods ? [{ ...c, pods, cost: Math.round(c.cost) }] : [];
    time -= done / deepOf(ship).still!.aDay;
    return [{ ...c, goods: 'propellant', pods: gives, cost: Math.round(each * (gone + done)) }, ...(pods > done ? [{ ...c, pods: pods - done, cost: Math.round(each * (pods - done)) }] : [])];
  });
  return putLine(game, { ...line, cargo });
}
/** What came out of a tank of ours for her is gone from it, and stands in the books as money nobody spent. */
function fuelled(game: Game, id: string, from: string, bill: NonNullable<Line['bill']>, at: number, line: Line): Game {
  let next = putLine(game, line);
  const town = asTown(from), deed = bill.t && !town ? deedAt(next, from) : undefined;
  if (bill.t && town) next = drawFuel(next, town, bill.t);
  if (deed?.gallery) next = swap(next, { ...deed, gallery: { ...deed.gallery, store: put(deed.gallery.store, 'propellant', -bill.t!) } });
  return bill.spared ? enterFor(next, id, 'spared', bill.spared, at) : next;
}
/** She casts off for her next stop, or waits for the others of her convoy. */
export function sail(game: Game, id: string, from: string, at: number, stay: number, begin?: number): Game {
  const convoy = convoyOf(game, id);
  return convoy ? gather(game, convoy, id, from, at, stay) : castOff(game, id, from, at, stay, begin);
}
/** The stop at which a convoy gathers the first time: the first one that is a place, and not a guess. */
export const gatherStop = (stops: Stop[]) => Math.max(0, stops.findIndex((s) => s.at !== BEST));
function gather(game: Game, convoy: Convoy, id: string, from: string, at: number, stay: number): Game {
  // The others were sold, or are gone: one ship is no convoy.
  if (shipsIn(game, convoy).length < CONVOY_LEAST) return castOff(withConvoys(game, convoysOf(game).filter((c) => c.id !== convoy.id)), id, from, at, stay);
  const line = lineOf(game, id)!, first = gatherStop(line.stops);
  // Until they have met once, each of them makes her own way there.
  if (!convoy.formed && line.stops[first].at !== from) return castOff(game, id, from, at, stay, first);
  const next = putLine(game, { ...line, next: convoy.formed ? line.next : first, to: from, laid: true, muster: { since: at, ready: at + stay * DAY } });
  const ships = shipsIn(next, convoy), lines = ships.map((s) => lineOf(next, s.id)!);
  return lines.every((l) => l.muster && l.to === from) ? together(next, convoy, ships, from) : next;
}
/** They cast off as one, when the last is ready, and fly as fast as the slowest. */
function together(game: Game, convoy: Convoy, ships: OldShip[], from: string): Game {
  const depart = Math.max(...ships.map((s) => lineOf(game, s.id)!.muster!.ready));
  let next = game, lead: Line | undefined;
  for (const { id } of ships) {
    const { since } = lineOf(next, id)!.muster!;
    next = castOff(next, id, from, since, (depart - since) / DAY, lead?.next, lead?.to);
    lead ??= lineOf(next, id)!;
  }
  if (!lead || lead.laid) return putConvoy(next, { ...convoy, formed: undefined, lane: undefined });
  const due = Math.max(...ships.map((s) => lineOf(next, s.id)!.due));
  for (const ship of ships) {
    const line = lineOf(next, ship.id)!, longer = (due - line.due) / DAY;
    next = putLine(next, { ...line, due, ...(line.bill && longer > 0 ? { bill: { ...line.bill, wages: line.bill.wages + Math.round(longer * trimOf(ship).wage) } } : {}) });
  }
  const now: Convoy = { ...convoy, formed: true, ours: undefined, legs: convoy.legs + 1, lane: { from, to: lead.to, left: depart, due } };
  next = putConvoy(next, now);
  return putConvoy(next, drawRaid(next, now, convoyRisk(next, now, from, lead.to, depart), depart, due));
}
/** Take a ship out of her convoy. What is left of it flies on, or is no convoy any more. `stays`: she does not go on by herself either. */
export function leaveConvoy(game: Game, id: string, stays = false, t = game.at): Game {
  const convoy = convoyOf(game, id);
  if (!convoy) return game;
  const rest = convoy.ships.filter((s) => s !== id && lineOf(game, s));
  let next = rest.length < CONVOY_LEAST ? withConvoys(game, convoysOf(game).filter((c) => c.id !== convoy.id)) : putConvoy(game, { ...convoy, ships: rest });
  // Who waited for her need not wait any longer.
  for (const s of [id, ...rest]) {
    const line = lineOf(next, s);
    if (!line?.muster) continue;
    if (s === id && stays) next = putLine(next, { ...line, muster: undefined });
    else next = sail(putLine(next, { ...line, muster: undefined }), s, line.to, t, Math.max(0, line.muster.ready - t) / DAY);
  }
  return next;
}
function castOff(game: Game, id: string, from: string, at: number, stay: number, begin?: number, along?: string): Game {
  const line = lineOf(game, id)!, ship = shipOf(game, id)!, n = line.stops.length;
  for (let i = 1; i <= n; i++) {
    const next = begin === undefined ? (line.next + i + n) % n : (begin + i - 1) % n, to = along ?? pick(game, line, line.stops[next], from, at, ship);
    if (!to || to === from) continue;
    const left = at + stay * DAY, mule = daysBetween(game, from, to, left), cargo = ropes(game, line, ship, from, mule), days = daysUnder(ship, mule, fullNet(ship, { cargo })), cost = legCost(game, ship, { ...line, cargo }, from, days, stay, at);
    // Round once more: what the last loop brought is settled when she leaves its first stop. What was paid for the cargo aboard belongs to the next one.
    const town = isLiner(ship) ? asTown(from) : undefined, rooms = berthsFor(ship, carries(ship), mule), on = town ? board(game, line, town, rooms.berths, mule, at, rooms) : { game };
    const round = next <= line.next && line.next >= 0, held = round ? line.cargo.reduce((cost, c) => cost + c.cost, 0) : 0;
    return fuelled(on.game, id, from, cost, at, { ...line, cargo, next, to, from, left, due: left + days * DAY, laid: undefined, muster: undefined, guests: on.guests, bill: cost, ...(round ? { loops: line.loops + 1, last: { cr: line.sum + held, days: Math.max(1, Math.round((at - line.began) / DAY)) }, sum: 0 - held, began: at } : {}) });
  }
  return tell(putLine(game, { ...line, laid: true, rest: true, muster: undefined }), ship.name + ' has nowhere to go. She waits for orders.', at, id);
}
/** She comes in: what raiders left is sold or put in store, she loads, and sails again. `dry` is for a forecast: no raiders. */
export function arrive(game: Game, id: string, dry = false): Game {
  const ship = shipOf(game, id), t = lineOf(game, id)!.due;
  if (!ship) return { ...game, company: { ...game.company!, lines: game.company!.lines.filter((l) => l.ship !== id) } };
  let next = game, line = lineOf(game, id)!;
  const convoy = convoyOf(game, id);
  // Whoever is still alongside gets an answer before she is at the pier.
  if (convoy?.raid) { next = dry ? putConvoy(next, { ...convoy, raid: undefined }) : settleRaid(next, convoy.id, t); line = lineOf(next, id)!; }
  if (!dry && !convoy?.formed && (aboard(line) || line.guests) && roll(game.seed, 'lane', id, Math.round(line.left)) < legRisk(game, line, line.from, line.to)) {
    next = robbed(next, ship, LANE_SHARE, t);
    line = lineOf(next, id)!;
    const lots = line.cargo.map((c) => ({ ...c, lost: Math.floor(c.pods * LANE_SHARE) })), lost = lots.reduce((n, c) => n + c.lost, 0);
    if (lost) {
      line = { ...line, cargo: lots.map(({ lost: gone, ...c }) => ({ ...c, pods: c.pods - gone })).filter((c) => c.pods > 0) };
      next = enterFor(putLine(next, line), id, 'lost', -lots.reduce((n, c) => n + c.lost * storePrice(c.goods), 0), t);
      next = tell(next, 'Raiders took ' + lost + ' pods off ' + ship.name + ' on the way to ' + placeName(game, line.to) + '. Nobody is hurt.', t, id);
    }
  }
  const stop = line.stops[line.next] ?? { at: line.to, loads: [] }, town = asTown(line.to);
  const calls = stands(next, line.to);
  next = boiled(next, id, t);
  if (calls) next = town ? sellAt(next, id, town, stop, t) : leaveHere(next, id, line.to, t);
  next = settleTrip(land(next, id, t), id, t);
  // What was ordered for her is fitted before she loads.
  if (calls) next = beginRefit(next, id, line.to, t);
  const fitted = shipOf(next, id)!;
  if (calls && !isLiner(fitted)) {
    for (const what of stop.loads) next = load(next, id, fitted, line.to, stop, what, t);
  }
  const now = lineOf(next, id)!;
  if (now.rest) return tell(putLine(next, { ...now, laid: true }), ship.name + ' lies at ' + placeName(next, now.to) + ', as you asked.', t, id);
  return sail(next, id, now.to, t, stayAt(next, now.to, trimOf(fitted)) + yardDays(fitted, t));
}

/** Where she is, for a page or a chart: between two stops, or at one. */
export function whereIs(game: Game, line: Line) {
  const moving = !line.laid && game.at >= line.left, ship = shipOf(game, line.ship), yard = !moving && ship && refitOf(game, ship)?.until;
  return {
    moving,
    from: line.from,
    to: line.to,
    share: line.laid ? 1 : moving ? Math.min(1, (game.at - line.left) / Math.max(1, line.due - line.left)) : 0,
    left: line.laid ? 0 : Math.max(0, line.due - game.at),
    text: yard ? 'In the yard at ' + yardName(game, line.laid ? line.to : line.from) + ', ' + daysOf(Math.max(1, Math.ceil((yard - game.at) / DAY))) : line.muster ? 'Waits for her convoy at ' + placeName(game, line.to) : line.laid ? 'Waits at ' + placeName(game, line.to) : moving ? 'To ' + placeName(game, line.to) + ', ' + daysOf(Math.max(1, Math.ceil((line.due - game.at) / DAY))) : 'Loads at ' + placeName(game, line.from),
  };
}
export const cargoWords = (line: Pick<Line, 'cargo' | 'guests'>) => (line.guests ? people(line.guests.n) + ', at ' + cr(line.guests.fare) + ' each' : undefined) ?? (line.cargo.map((c) => podWords(c.goods, c.pods) + (c.net ? ' in her net' : '')).join(', ') || 'Empty');
/** Our ships that could fly a line and do not. */
export const freeShips = (game: Game) => (game.oldShips ?? []).filter((s) => canFly(s) && working(game, s) && !lineOf(game, s.id));
