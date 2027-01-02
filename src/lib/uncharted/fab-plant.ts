import { balance, baseName, bayHold, bayPrice, bays, canRest, deedAt, flows, hasBay, inStore, levelOf, opened, orderBay, restBay, shelf, SIZES, growBay, growHold } from './bays';
import { siteOf } from './claims';
import { bestBuyer, plantFor, type Buyer } from './company-chains';
import type { Bay, BayId, Gallery } from './company-types';
import { bayRows, wantedAt, type BayRow } from './company-views';
import { basketFor, comingTo, sendAll } from './fab-crates';
import { lackOf, paceFor } from './fab-orders';
import { pieces } from './fab-pieces';
import { goodsNames } from './goods';
import { listed } from './partners';
import { powersOf } from './powers-standing';
import { goodsIn, type Kit } from './rooms';
import { cr, DAY, daysOf, type Deed, type Did, type Game, type GoodsId } from './types';

// A base as one story, for the page: what goes into each plant, what comes out
// and who wants that, and where something is short, why, and the orders that
// would mend it. Every order here is one the rules know already.

export interface Side { goods: GoodsId; has: number; aDay: number; low: boolean; note: string }
export interface Fix { key: string; label: string; note?: string; quiet?: boolean; hold?: string; go: (game: Game) => Did }
export interface Way {
  key: string;
  name: string;
  /** How it stands, in a few words, and its share of a whole day. */
  word: string;
  state: 'runs' | 'slow' | 'stands' | 'waits' | 'order';
  share: number;
  ins: Side[];
  outs: Side[];
  why?: string;
  fixes: Fix[];
  /** The bays behind it, for who wants to enlarge one or let it rest. */
  rows: BayRow[];
}

const low = (goods: GoodsId) => goodsNames[goods].toLowerCase();
const near0 = (n: number) => Math.round(n * 100) / 100;
const lasts = (has: number, aDay: number) => (has >= aDay * 90 ? 'plenty' : has < aDay ? 'none left' : 'for ' + daysOf(Math.floor(has / aDay)));
/** Goods a courier can bring, as one order with its price. */
export function courier(game: Game, site: string, kit: Kit, label = 'Send for it'): Fix[] {
  const basket = basketFor(game, site, kit);
  if (!basket.parts.length) return [];
  const names = [...new Set(basket.parts.map((p) => p.name))];
  return [{
    key: 'send', label: label + ' · ' + cr(basket.cr), note: listed(basket.parts.map((p) => p.pods + ' ' + low(p.goods))) + ' from ' + listed(names) + ', in ' + daysOf(basket.days),
    hold: game.company && game.company.account < basket.cr ? 'The account has ' + cr(game.company.account) + '.' : undefined, go: (g) => sendAll(g, site, kit),
  }];
}
/** What is on its way by courier, in a line. */
export function onTheWay(game: Game, site: string, goods: GoodsId) {
  const c = comingTo(game, site).find((one) => one.goods === goods);
  return c && 'A courier brings ' + c.pods + ' in ' + daysOf(Math.max(1, Math.ceil((c.due - game.at) / DAY))) + '.';
}
const build = (game: Game, site: string, id: BayId): Fix[] => (bayHold(game, site, id) ? [] : [{ key: 'build/' + id, label: 'Order ' + (/^[aeiou]/i.test(bays[id].name) ? 'an ' : 'a ') + bays[id].name.toLowerCase(), note: 'Parts for about ' + bayPrice(id), quiet: true, go: (g) => orderBay(g, site, id) }]);

/** What the base has of light or beds, a size larger: for a rock with no room for another bay. */
const larger = (game: Game, deed: Deed, ids: BayId[]): Fix[] => {
  const at = deed.gallery?.bays.findIndex((b, i) => ids.includes(b.id) && !growHold(game, deed.site, i)) ?? -1, { site } = deed;
  return at < 0 ? [] : [{ key: 'grow/' + at, label: 'Enlarge the ' + bays[deed.gallery!.bays[at].id].name.toLowerCase(), go: (now) => growBay(now, site, at) }];
};

/** How far a plant stands from the rock: what feeds it comes before it on the page. */
const depth = (id: BayId): number => { const from = bays[id].from?.[0], by = from && plantFor(from); return by && by !== id ? 1 + depth(by) : 1; };

function inputs(game: Game, deed: Deed, id: BayId, per: number): Side[] {
  const k = bays[id], ore = siteOf(deed.site)?.ore, main = k.from!.find((f) => f === ore) ?? k.from!.find((f) => inStore(deed.gallery, f) >= 1) ?? k.from![0];
  return [[main, k.takes!] as const, ...goodsIn(k.also ?? {}).map((g) => [g, k.also![g]!] as const)].map(([goods, n]) => {
    const has = inStore(deed.gallery, goods) + (goods === ore ? deed.outpost?.pods ?? 0 : 0), aDay = near0(n * per);
    return { goods, has: Math.floor(has + 1e-6), aDay, low: has < aDay, note: lasts(has, aDay) };
  });
}
function output(game: Game, deed: Deed, goods: GoodsId, aDay: number): Side {
  const has = Math.floor(inStore(deed.gallery, goods) + 1e-6);
  return { goods, has, aDay: near0(aDay), low: has >= shelf(deed) - 1, note: wantedBy(game, deed, goods) };
}
/** Who a good is for: a plant here, another base, or the port that pays most. */
function wantedBy(game: Game, deed: Deed, goods: GoodsId) {
  const eats = (d: Deed) => (d.gallery?.bays ?? []).find((b) => opened(b, game.at) && (bays[b.id].from?.includes(goods) || bays[b.id].also?.[goods]));
  const here = eats(deed), other = here ? undefined : game.deeds.find((d) => d !== deed && eats(d)), best: Buyer | undefined = here || other ? undefined : bestBuyer(game, goods);
  return here ? 'for the ' + bays[here.id].name.toLowerCase() : other ? 'for ' + baseName(other) : best ? best.name + ' ' + cr(best.price) : 'nobody buys it';
}

function plantWay(game: Game, deed: Deed, id: BayId, rows: BayRow[]): Way {
  const { site } = deed, g = deed.gallery!, k = bays[id], all = g.bays.filter((b) => b.id === id), open = all.filter((b) => opened(b, game.at) && !b.rest);
  const per = open.reduce((n, b) => n + SIZES[levelOf(b, game.at)], 0), size = per || 1;
  const laid = g.cradle && pieces[g.cradle.piece].plant === id ? g.cradle.laid : undefined;
  const ran = per ? open.reduce((n, b) => n + (b.ran ?? 1) * SIZES[levelOf(b, game.at)], 0) / per : 0;
  const ins = inputs(game, deed, id, size), outs = [output(game, deed, k.to!, k.gives! * (per ? size * (laid === undefined ? ran : 0) : 0)), ...goodsIn(k.beside ?? {}).map((goods) => output(game, deed, goods, k.beside![goods]! * per * ran))];
  const way: Way = { key: id, name: rows.length === 1 && rows[0].n === 1 ? sized(id, rows[0].level) : k.name + (all.length > 1 ? ' × ' + all.length : ''), word: '', state: 'runs', share: laid ?? ran, ins, outs, fixes: [], rows };
  const waiting = all.find((b) => b.ready === undefined), cutting = all.find((b) => b.ready !== undefined && !opened(b, game.at)), resting = all.filter((b) => b.rest && opened(b, game.at));
  if (laid !== undefined) return { ...way, state: 'order', word: 'On an order: ' + pieces[g.cradle!.piece].name + ', ' + Math.round(100 * laid) + '%' };
  if (!open.length) {
    if (resting.length) return { ...way, state: 'stands', word: 'Stands still', share: 0, fixes: [{ key: 'run', label: 'Run again', go: (now) => restBay(now, site, g.bays.indexOf(resting[0]), false) }] };
    if (waiting) return { ...way, state: 'waits', word: 'To be cut', share: 0, ...waitsFor(game, deed, k.kit) };
    return { ...way, state: 'waits', word: 'Being cut, ' + daysOf(Math.max(1, Math.ceil((cutting!.ready! - game.at) / DAY))) + ' to go', share: 1 - (cutting!.ready! - game.at) / (k.days * DAY) };
  }
  if (ran >= 0.95) return { ...way, word: 'Runs all day' };
  const word = ran < 0.02 ? 'Nothing to do' : 'Runs ' + Math.round(100 * ran) + '% of the day', state = 'slow' as const;
  // Light and hands are the same for all of them, and the page says so above.
  const { light, lightWant, people, hands } = balance(deed, game.at), pace = Math.min(1, light / Math.max(1, lightWant), people / Math.max(1, hands));
  if (ran >= pace - 0.05) for (const i of ins) if (i.low) { i.low = false; i.note = 'used as it comes'; }
  const short = ran >= pace - 0.05 ? undefined : ins.find((i) => i.low), full = outs.find((o) => o.low && o.goods === k.to);
  if (full) return { ...way, state, word, why: 'The store is full of ' + low(full.goods) + '. A ship has to fetch it, or the plant can rest.', fixes: canRest(id) ? [{ key: 'rest', label: 'Let it rest', quiet: true, go: (now) => restBay(now, site, g.bays.indexOf(open[0]), true) }] : [] };
  if (short) {
    const by = plantFor(short.goods), there = by && by !== id && hasBay(deed, by, game.at), dug = siteOf(site)?.ore === short.goods, want = Math.min(40, Math.max(3, Math.ceil(short.aDay * 20)));
    const way2 = onTheWay(game, site, short.goods);
    return {
      ...way, state, word, why: (dug ? 'It eats more ' + low(short.goods) + ' than we dig. ' : there ? 'The ' + bays[by].name.toLowerCase() + (g.cradle?.laid !== undefined && pieces[g.cradle.piece].plant === by ? ' here is on an order, and makes no ' : ' here makes too little ') + low(short.goods) + '. ' : 'No ' + low(short.goods) + ' left. ') + (way2 ?? ''),
      fixes: dug ? build(game, site, 'drill') : [...(way2 ? [] : courier(game, site, { [short.goods]: want })), ...(by && !g.bays.some((b) => b.id === by) ? build(game, site, by) : [])],
    };
  }
  return { ...way, state: ran >= 0.5 ? 'runs' : 'slow', word };
}
const sized = (id: BayId, level: 0 | 1 | 2) => (level ? (level > 1 ? 'Great ' : 'Large ') + bays[id].name.toLowerCase() : bays[id].name);
/** Parts of a bay that are still to come, and the courier who could bring them. */
function waitsFor(game: Game, deed: Deed, kit: Kit): Pick<Way, 'why' | 'fixes'> {
  const lacks = Object.fromEntries(goodsIn(kit).flatMap((goods) => { const n = Math.ceil(kit[goods]! - inStore(deed.gallery, goods) - 1e-6); return n > 0 ? [[goods, n]] : []; })) as Kit, list = goodsIn(lacks);
  if (!list.length) return { why: 'Its parts are here. The drill comes to it next.', fixes: [] };
  const coming = list.every((goods) => comingTo(game, deed.site).some((c) => c.goods === goods)), ours = wantedAt(game, deed).reduce((n, row) => n + row.coming, 0);
  return { why: 'Waits for ' + listed(list.map((goods) => lacks[goods] + ' ' + low(goods))) + (coming ? ', and couriers have all of it.' : ours ? '. Our ships have ' + ours + ' of it aboard.' : '. Our ships bring that, or a courier does.'), fixes: coming ? [] : courier(game, deed.site, lacks) };
}

/** Everything that works in a base, from the rock to what leaves it. */
export function waysOf(game: Game, deed: Deed): Way[] {
  const g = deed.gallery, ore = siteOf(deed.site)?.ore, rows = bayRows(deed, game.at), ways: Way[] = [];
  if (!g) return ways;
  const plants = [...new Set(g.bays.map((b) => b.id))].filter((id) => bays[id].to).sort((a, b) => depth(a) - depth(b));
  const drills = rows.filter((r) => r.id === 'drill'), run = flows(game, deed, true);
  if (ore && deed.outpost) {
    const dug = run.find((f) => f.goods === ore)?.in ?? 0, out = output(game, deed, ore, dug), has = out.has + deed.outpost.pods;
    ways.push({ key: 'drill', name: drills.length ? 'Rig and deep drill' : 'The rig', word: dug ? 'Digs' : 'Dug out', state: dug ? 'runs' : 'stands', share: dug ? 1 : 0, ins: [], outs: [{ ...out, has, low: false }], fixes: [], rows: drills });
  }
  for (const id of plants) ways.push(plantWay(game, deed, id, rows.filter((r) => r.id === id)));
  const rest = rows.filter((r) => r.id !== 'drill' && !bays[r.id].to), uses = (['food', 'filters', 'cells'] as GoodsId[]).flatMap((goods): Side[] => {
    const f = run.find((one) => one.goods === goods), want = g.bays.reduce((n, b) => n + (opened(b, game.at) ? bays[b.id].uses?.[goods as 'food'] ?? 0 : 0), 0), has = Math.floor(inStore(g, goods) + 1e-6);
    return f && want ? [{ goods, has, aDay: near0(want), low: has < want, note: lasts(has, want) }] : [];
  });
  if (rest.length) {
    const short = uses.find((u) => u.low), wait = rest.find((r) => r.state === 'waits'), on = short && onTheWay(game, deed.site, short.goods);
    ways.push({
      key: 'house', name: 'Light and people', word: rest.reduce((n, r) => n + r.n, 0) + (rest.length === 1 && rest[0].n === 1 ? ' bay' : ' bays'), state: short ? 'slow' : wait ? 'waits' : 'runs', share: 1, ins: uses, outs: [], rows: rest,
      ...(short ? { why: 'No ' + low(short.goods) + ' left, and everything here goes slower. ' + (on ?? ''), fixes: on ? [] : [...courier(game, deed.site, { [short.goods]: Math.max(6, Math.ceil(short.aDay * 30)) }), ...(short.goods === 'food' ? build(game, deed.site, 'greenhouse') : [])] }
        : wait ? waitsFor(game, deed, bays[wait.id].kit) : { fixes: [] }),
    });
  }
  return ways;
}
/** What would help where light or hands are short. */
export function vitalFixes(game: Game, deed: Deed): Fix[] {
  const s = deed.gallery?.short ?? [], coming = (ids: BayId[]) => !!deed.gallery?.bays.some((b: Bay) => ids.includes(b.id) && (!opened(b, game.at) || (b.more && !(b.more.ready! <= game.at))));
  const mend = (word: 'power' | 'people', ids: BayId[]): Fix[] => {
    if (!s.includes(word) || coming(ids)) return [];
    const more = ids.flatMap((id) => build(game, deed.site, id));
    return more.length ? more : larger(game, deed, ids);
  };
  return [...mend('power', ['reactor', 'sun']), ...mend('people', ['habitat'])];
}

/** The order a base works on, for its page. */
export interface CradleView { id: string; title: string; name: string; laid?: number; word: string; lacks: { goods: GoodsId; has: number; want: number }[]; fixes: Fix[] }
export function cradleView(game: Game, deed: Deed): CradleView | undefined {
  const g: Gallery | undefined = deed.gallery, cradle = g?.cradle, c = cradle && powersOf(game).signed.find((o) => o.id === cradle.order);
  if (!g || !cradle || !c) return;
  const piece = pieces[cradle.piece], pace = paceFor(game, deed, cradle.piece), lacks = lackOf(game, deed), all = c.want - c.done! <= 0;
  const left = cradle.laid === undefined || !pace ? undefined : Math.max(1, Math.ceil(((1 - cradle.laid) * piece.days) / pace));
  return {
    id: c.id, title: c.title, name: piece.name, laid: cradle.laid,
    word: left ? 'The next one leaves in ' + daysOf(left) + '.' : !pace ? 'Its plant stands still.' : all ? 'All of them are done.' : goodsIn(lacks).length ? 'It begins when the parts are here. Until then the plant makes its own goods.' : 'The parts are here. It begins tomorrow.',
    lacks: cradle.laid === undefined ? goodsIn(piece.kit).map((goods) => ({ goods, want: piece.kit[goods]!, has: Math.min(piece.kit[goods]!, Math.floor(inStore(g, goods) + 1e-6)) })) : [],
    fixes: goodsIn(lacks).length ? courier(game, deed.site, lacks, 'Send for the parts') : [],
  };
}
export const baseNamed = (game: Game, site: string) => { const deed = deedAt(game, site); return deed ? baseName(deed) : ''; };
