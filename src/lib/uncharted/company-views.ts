import { wayStation } from './anchorages';
import { balance, baseName, bays, canRest, deedAt, flows, galleryFor, growDays, growPrice, inStore, isTown, kindAt, lacking, levelOf, opened, peopleIn, waitsFor } from './bays';
import { kitWords } from './bases';
import { bedUnder, siteOf } from './claims';
import { faceOf } from './moon-look';
import { nightAt, skyDate, warmth } from './moon-works';
import { alerts, basesOf, CHARTER, charterHold, COMPANY_TOWN, papersFor, rankOf, ranks, type Alert } from './company';
import { lineOf, weekNet, weekOf } from './company-books';
import { bySoon, ideas, type Forecast, type Plan } from './company-plans';
import { BEST, loadKinds, sums, type Bay, type BayId, type Line, type Load, type Stop, type Sum } from './company-types';
import { goodsNames, ownPods, sellsHere } from './goods';
import { asTown, canFly, coming, placeName, shipOf, sourcesOf, takesGoods, whereIs } from './lines';
import { working, type OldShip } from './old-hulls';
import { isLiner } from './passengers';
import { left } from './readings';
import { ownMade, ringClosed, ringLeft, ringPays, RING_TOWN, stageNow } from './ring-orders';
import { powersWord } from './powers-views';
import { market, NOTICE, type Swing } from './market';
import { goodsIn, type Kit } from './rooms';
import { towns } from './towns';
import { cr, DAY, daysOf, goodsIds, townIds, type Deed, type Game, type GoodsId } from './types';
import { talkedOf } from './far-ports';

// What the pages of the company read off the game. The rules are in
// `company.ts`, `lines.ts` and `bays.ts`. Nothing here changes a game.

// ── The desk ───────────────────────────────────────────────────────────

/** There is something to say about a company: it is entered, or there is ground to enter one for. */
export const companyShown = (game: Pick<Game, 'company' | 'deeds'>) => !!game.company || game.deeds.length > 0;
export type CompanyPageId = 'company' | 'lines' | 'bases' | 'powers';
/** The page an alert or a line of news opens: a ship lies on the lines, a claim among the bases. */
export function pageAbout(game: Pick<Game, 'oldShips' | 'deeds'>, about?: string): CompanyPageId {
  if (about && (shipOf(game, about) || /^(supply|tank|convoy)\//.test(about))) return 'lines';
  if (about && /^(power|rival|contract)\//.test(about)) return 'powers';
  return about && deedAt(game, about) ? 'bases' : 'company';
}
/** A ship that earns her hire could do better, and a contract could be signed. That is no alarm. */
export const isSoft = (a: Pick<Alert, 'id'>) => a.id.startsWith('free/') || a.id.startsWith('offer/');
/** What will not wait. */
export const pressing = (list: readonly Alert[]) => list.filter((a) => !isSoft(a));

/** What the one at the desk says of each page. */
export function companyWord(game: Game, page: CompanyPageId): string {
  const c = game.company;
  if (page === 'powers') return powersWord(game);
  if (!c) {
    const hold = charterHold(game);
    if (page === 'lines') return 'A ship on a line of our own earns more than one that is hired out. The company comes first, Captain.';
    if (page === 'bases') return 'With a company behind it, a rock can grow into a town.';
    return hold ? 'We could be a company, Captain. ' + hold : 'The registrar is ready for us. All that is missing is a name.';
  }
  const list = alerts(game), bad = pressing(list);
  if (page === 'lines') {
    const laid = c.lines.filter((l) => l.laid), loss = bad.find((a) => a.kind === 'ship'), free = list.find((a) => a.kind === 'ship' && a.id.startsWith('free/'));
    if (laid.length) return laid.length === 1 ? shipOf(game, laid[0].ship)?.name + ' waits for orders at ' + placeName(game, laid[0].to) + '.' : laid.length + ' of our ships wait for orders.';
    // What needs an answer comes before what could be better.
    if (loss) return loss.text;
    if (free) return free.text;
    if (!c.lines.length) return 'No ship of ours flies a line yet.';
    const next = c.lines.reduce((a, b) => (b.due < a.due ? b : a));
    return shipOf(game, next.ship)?.name + ' is the next to come in, at ' + placeName(game, next.to) + ' in ' + daysOf(Math.max(1, Math.ceil((next.due - game.at) / DAY))) + '.';
  }
  if (page === 'bases') {
    const about = bad.find((a) => a.kind === 'base');
    if (about) return about.text;
    const own = basesOf(game), people = own.reduce((n, d) => n + peopleIn(d, game.at), 0);
    if (!own.length) return 'Nothing of ours stands on a rock yet.';
    return people ? people + ' people live on our rocks, Captain.' : 'The rocks are ours. Nobody lives on them yet.';
  }
  if (c.account < 0) return 'The account is ' + cr(-c.account) + ' short, Captain. Let’s pay something in.';
  if (bad.length) return bad.length === 1 ? 'One thing waits for an answer, Captain.' : bad.length + ' things wait for an answer, Captain.';
  const last = weekBars(game).at(-2);
  if (last?.net) return last.net > 0 ? 'Last week left us ' + cr(last.net) + '.' : 'Last week cost us ' + cr(-last.net) + '. Ships buy before they sell.';
  return 'Everything runs, Captain. The account holds ' + cr(c.account) + '.';
}

// ── The charter ────────────────────────────────────────────────────────

/** What it takes to be entered, and what of it is there. With all of it done `charterHold` has nothing left to say. */
export const charterSteps = (game: Game) => [
  { id: 'rig', text: 'A rig on a claim of ours', done: game.deeds.some((d) => d.outpost) },
  { id: 'fee', text: cr(CHARTER) + ' for the register', done: game.purse >= CHARTER },
  { id: 'town', text: 'A call at ' + towns[COMPANY_TOWN].name, done: game.call?.town === COMPANY_TOWN },
];

// ── The account ────────────────────────────────────────────────────────

export const sumNames: Record<Sum, string> = {
  sold: 'Cargo sold', fares: 'Fares', tugs: 'Ore tugs', hire: 'Ships for hire', docking: 'Docking fees', ring: 'The Ring', contracts: 'Contracts', bought: 'Cargo bought', wages: 'Crews', fuel: 'Fuel', yard: 'Refits', lost: 'Taken by raiders', pumps: 'Fuel sold at our hoses', tanks: 'Our tanks, and what fills them', tolls: 'Tolls, and what raiders left behind', spared: 'Our own fuel, in our own ships',
};
export interface WeekBar {
  n: number;
  /** The second it began. */
  at: number;
  net: number;
  rows: { sum: Sum; name: string; cr: number }[];
  /** What raiders took. It was never in the account. */
  lost: number;
  /** What our ships would have paid for the fuel they had from us. */
  spared: number;
  /** The company was not there yet. */
  before: boolean;
}
const WEEKS = 12;
/** The last dozen weeks, the one that runs last. A week in which nothing moved is there as well. */
export function weekBars(game: Game): WeekBar[] {
  const now = weekOf(game.at), kept = new Map((game.company?.weeks ?? []).map((w) => [w.n, w])), first = weekOf(game.company?.since ?? game.at);
  return Array.from({ length: WEEKS }, (_, i) => {
    const n = now - WEEKS + 1 + i, week = kept.get(n) ?? { n };
    return {
      n, at: n * 7 * DAY, net: weekNet(week), lost: Math.abs(week.lost ?? 0), spared: week.spared ?? 0, before: n < first,
      rows: sums.filter((sum) => sum !== 'lost' && sum !== 'spared' && week[sum]).map((sum) => ({ sum, name: sumNames[sum], cr: week[sum]! })),
    };
  });
}
const even = [100, 250, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];
/** Sums that are easy to move: three round ones, and everything there is. */
export function easySums(most: number): number[] {
  const all = Math.floor(most);
  return all < 1 ? [] : [...even.filter((n) => n < all).slice(-3), all];
}

// ── The rank ───────────────────────────────────────────────────────────

export function standing(game: Game) {
  const { name, n, has, lines, next, worth } = rankOf(game);
  return {
    name, n, of: ranks.length, has, next, lines, papers: papersFor(game),
    /** How far from this rank to the next. */
    share: next ? Math.max(0, Math.min(1, (has - worth) / (next.worth - worth))) : 1,
  };
}

// ── The Ring ───────────────────────────────────────────────────────────

/** What the captain's own hold has for the Ring, and what is paid for it, with the prize where that closes the stage. */
export function ringAboard(game: Game) {
  const stage = stageNow(game), wants = goodsIn(stage?.wants ?? {});
  const rows = wants.map((goods) => ({ goods, pods: Math.min(ownMade(game, goods), ringLeft(game, goods)) }));
  const pods = rows.reduce((n, r) => n + r.pods, 0), closes = pods > 0 && rows.every((r) => r.pods === ringLeft(game, r.goods));
  return { pods, cr: rows.reduce((n, r) => n + r.pods * ringPays[r.goods]!, 0) + (closes ? stage!.prize : 0), closes, here: game.call?.town === RING_TOWN };
}

// ── Ships and their lines ──────────────────────────────────────────────

/** On a line, free for one, still in tow or in the works, or made into something that flies none. */
export type ShipState = 'line' | 'free' | 'busy' | 'other';
export const shipState = (game: Game, ship: OldShip): ShipState =>
  lineOf(game, ship.id) ? 'line' : !working(game, ship) ? 'busy' : canFly(ship) ? 'free' : 'other';
const order: ShipState[] = ['line', 'free', 'busy', 'other'];
/** All of them, those that fly for us first. */
export const fleetOf = (game: Game) => (game.oldShips ?? []).map((ship) => ({ ship, state: shipState(game, ship) })).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));

const SHORT = 19;
/** A place on a drawing. The full name is beside it. */
export function shortPlace(game: Game, at: string) {
  const name = at === BEST ? 'The best port' : placeName(game, at);
  return name.length > SHORT ? name.slice(0, SHORT - 1).trimEnd() + '…' : name;
}
/** Her loop as a drawing: the stops, and where on it she is, from nought at the first stop to the number of stops when she is back there. */
export function loopOf(game: Game, line: Line) {
  const { moving, share, text } = whereIs(game, line);
  // With new stops she may still be bound for a place that is none of them: then she comes in at the first.
  const to = Math.max(0, line.next), leg = (to || line.stops.length) - 1;
  return {
    stops: line.stops.map((s, i) => ({ at: s.at, name: shortPlace(game, i === line.next ? line.to : s.at), base: s.at !== BEST && !asTown(s.at), next: i === line.next })),
    at: line.laid ? to : moving ? leg + share : leg,
    state: line.laid ? ('waits' as const) : moving ? ('flies' as const) : ('loads' as const),
    share, text,
  };
}
/** Where a ship lies that flies no line: at a world, or at the works that made her over. */
export const liesAt = (game: Game, ship: OldShip) => { const at = ship.berth ?? ship.works; return wayStation(at)?.name ?? placeName(game, at); };
/** The stops in words, as on a suggestion. */
export const stopNames = (game: Game, stops: readonly Stop[]) => stops.map((s) => (s.at === BEST ? 'The best port' : placeName(game, s.at)));

// ── A line on the table ────────────────────────────────────────────────

/** The names of what a stop loads, one after the other in a sentence. */
export const loadsWords = (loads: readonly Load[]) => loads.map((load) => (load === 'ring' ? 'for the Ring' : loadName(load).toLowerCase())).join(', ');
const loadNames: Record<(typeof loadKinds)[number], string> = { needs: 'What our bases need', ring: 'For the Ring', makes: 'What the base can spare', trade: 'What pays more further on' };
export const loadName = (load: Load) => loadNames[load as keyof typeof loadNames] ?? goodsNames[load as GoodsId];
/** A stop as it is first put down: with what a line usually loads there. A liner loads nothing, people walk. */
export const newStop = (at: string, ship?: Pick<OldShip, 'use'>): Stop => ({ at, loads: ship && isLiner(ship) ? [] : at === BEST || asTown(at) ? ['needs', 'trade'] : ['ring', 'makes'] });
/** Where a stop can be: our bases, the ports we know, and the rest of them. A liner has the ports. */
export function placesFor(game: Game, ship?: Pick<OldShip, 'use'>) {
  const known = new Set<string>(game.tally.visited), port = (at: (typeof townIds)[number]) => ({ at: at as string, name: towns[at].name });
  const liner = !!ship && isLiner(ship);
  return [
    { name: 'Our bases', places: liner ? [] : basesOf(game).map((d) => ({ at: d.site, name: baseName(d) })) },
    { name: 'Ports we know', places: [...(liner ? [] : [{ at: BEST as string, name: 'The best port on the day' }]), ...townIds.filter((t) => known.has(t)).map(port)] },
    { name: 'Other ports', places: talkedOf(game).filter((t) => !known.has(t)).map(port) },
  ].filter((group) => group.places.length);
}
/** A loop to begin with on an empty table: the port she lies at or the one we know best, and the base that stands first. */
export function firstLoop(game: Game, ship?: Pick<OldShip, 'use'>): Stop[] {
  const port = game.tally.visited.at(-1) ?? RING_TOWN, base = ship && isLiner(ship) ? undefined : basesOf(game)[0]?.site;
  const other = base ?? game.tally.visited.find((t) => t !== port) ?? (port === RING_TOWN ? 'shackleton' : RING_TOWN);
  return [newStop(port, ship), newStop(other, ship)];
}
/** What she can be told to load at one stop of a loop. What is ordered already stays on the list. */
export function loadsFor(game: Game, ship: Pick<OldShip, 'hull' | 'use'>, stops: readonly Stop[], i: number): Load[] {
  if (isLiner(ship)) return [];
  const stop = stops[i], town = asTown(stop.at), list: Load[] = [];
  if (town || stop.at === BEST) {
    if (stops.some((s) => s.at !== BEST && !asTown(s.at))) list.push('needs');
    list.push('trade');
    if (town) list.push(...goodsIds.filter((g) => sellsHere(town, g) && takesGoods(ship, g)));
  } else {
    if (!ringClosed(game) && stops.some((s) => s.at === RING_TOWN || s.at === BEST)) list.push('ring');
    list.push('makes');
    const ore = siteOf(stop.at)?.ore, made = new Set<GoodsId>((deedAt(game, stop.at)?.gallery?.bays ?? []).flatMap((b) => bays[b.id].to ?? []));
    if (ore) made.add(ore);
    list.push(...goodsIds.filter((g) => made.has(g) && takesGoods(ship, g)));
  }
  return [...list, ...stop.loads.filter((l) => !list.includes(l) && !loadKinds.includes(l as never))];
}
/** Put on the list as the last thing she loads, or taken off it. */
export const withLoad = (stop: Stop, load: Load): Stop => ({ ...stop, loads: stop.loads.includes(load) ? stop.loads.filter((l) => l !== load) : [...stop.loads, load] });

/** Loops to look at for a ship. A worker reckons them, so they may be more than `suggestLines` looks at. */
export const loopsToTry = (game: Game, most = 48, ship?: Pick<OldShip, 'use'>) => ideas(game, ship).slice(0, most);
/** The best few once they are reckoned, as `suggestLines` picks them. */
export const bestPlans = (tried: readonly Stop[][], said: readonly (Forecast | undefined)[], count = 3): Plan[] =>
  tried.flatMap((stops, i) => (said[i] && said[i].perDay > 0 ? [{ stops, said: said[i] }] : [])).sort(bySoon).slice(0, count);

// ── Bases ──────────────────────────────────────────────────────────────

/** How a bay stands: waiting for its parts, being cut, told to stand still, or open. */
export type BayState = 'waits' | 'cutting' | 'rests' | 'open';
export const bayState = (bay: Bay, at: number): BayState => (bay.ready === undefined ? 'waits' : !opened(bay, at) ? 'cutting' : bay.rest ? 'rests' : 'open');
/** How far the drill is through it. */
export const cutShare = (bay: Bay, at: number) => (bay.ready === undefined ? 0 : Math.max(0, Math.min(1, 1 - (bay.ready - at) / (bays[bay.id].days * DAY))));
/** Being made larger, while it works on. */
export const growing = (bay: Bay, at: number) => bay.more?.ready !== undefined && bay.more.ready > at;
/** What of a list of parts is not in store yet, in words. */
function shortOf(deed: Deed, kit: Kit) {
  const short = goodsIn(kit).filter((goods) => inStore(deed.gallery, goods) < kit[goods]!);
  return kitWords(Object.fromEntries(short.map((g) => [g, Math.ceil(kit[g]! - inStore(deed.gallery, g))])));
}
/** A bay by its size. */
export const sizedName = (id: BayId, level: 0 | 1 | 2) => (level ? (level > 1 ? 'Great ' : 'Large ') + bays[id].name.toLowerCase() : bays[id].name);
/** What it means to enlarge a bay, and what it takes: for the one who is to say yes. */
export function growWords(id: BayId, level: 0 | 1, ran = 1) {
  const now = kindAt(id, level), then = kindAt(id, (level + 1) as 1 | 2), power = now.power - then.power, people = now.people - then.people;
  const asks = [power > 0 ? power + ' more power' : '', people > 0 ? (people > 1 ? people + ' more people' : 'one more hand') : ''].filter(Boolean).join(' and ');
  return (level ? 'Three times' : 'Twice') + ' what it did when it was cut' + (asks ? ', for ' + asks : '') + '. It takes ' + kitWords(bays[id].grow![level]) + ', about ' + growPrice(id, level) + ', and ' + daysOf(growDays(id, level)) + '.' + (ran < 0.7 ? ' It runs at ' + Math.round(100 * ran) + '% as it is, for want of work or hands: more of it would only stand idle.' : '');
}
export function bayWord(deed: Deed, bay: Bay, at: number): string {
  switch (bayState(bay, at)) {
    case 'waits': {
      const short = shortOf(deed, bays[bay.id].kit);
      return short ? 'Waits for ' + short : 'Its parts are here, and the drill comes to it next';
    }
    case 'cutting': return 'Being cut, ' + left(bay.ready! - at) + ' to go';
    case 'rests': return 'Stands still';
    case 'open':
      if (growing(bay, at)) return 'Runs, and is being enlarged, ' + left(bay.more!.ready! - at) + ' to go';
      if (waitsFor(bay)) { const short = shortOf(deed, waitsFor(bay)!); return short ? 'Runs, and waits for ' + short + ' to grow' : 'Runs, and the drill comes to it next'; }
      if (bay.ran === undefined || bay.ran >= 0.995) return 'Runs';
      return bay.ran < 0.005 ? 'Open, with nothing to do' : 'Runs at ' + Math.round(100 * bay.ran) + '%';
  }
}
/** The bays as the list shows them. Those that only stand there and run alike are one row, and a row with an order of its own is one bay. */
export interface BayRow { id: BayId; index: number; n: number; state: BayState; word: string; level: 0 | 1 | 2; grows: 'can' | 'waits' | 'no'; ran: number }
export function bayRows(deed: Deed, at: number): BayRow[] {
  const rows: BayRow[] = [];
  (deed.gallery?.bays ?? []).forEach((bay, index) => {
    const state = bayState(bay, at), word = bayWord(deed, bay, at), level = levelOf(bay, at), busy = growing(bay, at) || !!waitsFor(bay), alone = state === 'waits' || busy || (canRest(bay.id) && state !== 'cutting');
    const like = alone ? undefined : rows.find((row) => row.id === bay.id && row.state === state && row.word === word && row.level === level);
    if (like) like.n++;
    else rows.push({ id: bay.id, index, n: 1, state, word, level, ran: bay.rest || !bays[bay.id].to ? 1 : (bay.ran ?? 1), grows: state !== 'open' && state !== 'rests' ? 'no' : waitsFor(bay) ? 'waits' : bays[bay.id].grow && level < 2 && !growing(bay, at) ? 'can' : 'no' });
  });
  return rows;
}
/** Money that came or went, with its sign, and which of the two it was. */
export const signed = (amount: number) => (Math.round(amount) ? (amount < 0 ? '−' : '+') + cr(Math.abs(amount)) : cr(0));
export const signOf = (amount: number) => (Math.round(amount) ? (amount < 0 ? 'out' : 'in') : 'none');
/** What a base is, for the head of its card. */
export function baseView(game: Game, deed: Deed) {
  const face = faceOf(deed.site), jd = skyDate(game), { light, lightWant, hands, machines } = balance(deed, game.at, jd);
  return {
    name: baseName(deed), face, sky: nightAt(deed.site, jd), machines, warmth: warmth(deed), ore: siteOf(deed.site)?.ore, people: peopleIn(deed, game.at), town: isTown(deed, game.at),
    light, lightWant, hands, of: bedUnder(deed) ? galleryFor(bedUnder(deed)!.metres) : 0, taken: deed.gallery?.bays.length ?? 0,
  };
}
/** Our ships that call at a base. */
export const callersAt = (game: Game, site: string) => (game.company?.lines ?? []).filter((l) => l.stops.some((s) => s.at === site)).flatMap((l) => shipOf(game, l.ship) ?? []);
/** The parts a base still waits for, where each is sold, and how much of it is on its way in our ships. */
export function wantedAt(game: Game, deed: Deed) {
  const lacks = lacking(deed), on = coming(game, deed.site);
  return goodsIn(lacks).map((goods) => ({ goods, pods: lacks[goods]!, coming: Math.min(lacks[goods]!, on[goods] ?? 0), from: sourcesOf(goods, deed.site).slice(0, 2).map((s) => ({ name: towns[s.town].name, each: s.each })) }));
}
/** She lies by it, so pods can go over by hand. */
export const liesBy = (game: Game, site: string) => !!game.inPort && !!game.world && game.world === siteOf(site)?.near;
/** What is ours in the hold and could be left there. */
export const handOvers = (game: Game) => goodsIds.flatMap((goods) => { const pods = ownPods(game, goods); return pods ? [{ goods, pods }] : []; });
// ── What goes on at the ports ──────────────────────────────────────────

export interface MarketRow extends Swing { running: boolean; rows: { goods: GoodsId; ours?: 'makes' | 'aboard' }[]; whisper: boolean }
/** The news of the markets, for the ports we know. What is good for a thing of ours stands in front, and then what is soonest. */
export function marketRows(game: Game): MarketRow[] {
  const made = new Set((game.deeds ?? []).flatMap((deed) => (deed.gallery ? flows(game, deed).filter((f) => f.in > f.out).map((f) => f.goods) : [])));
  const aboard = new Set(game.hold.filter((lot) => !lot.job).map((lot) => lot.goods));
  const rows = market(game).filter((one) => game.tally.visited.includes(one.town)).map((one): MarketRow => ({
    ...one, running: one.from <= game.at, whisper: one.from > game.at + NOTICE * DAY,
    rows: one.goods.map((goods) => ({ goods, ours: made.has(goods) ? 'makes' : aboard.has(goods) ? 'aboard' : undefined })),
  }));
  const good = (row: MarketRow) => (row.by > 1 && row.rows.some((r) => r.ours) ? 1 : 0);
  return rows.map((row, i) => ({ row, i })).sort((a, b) => good(b.row) - good(a.row) || a.i - b.i).map(({ row }) => row);
}
