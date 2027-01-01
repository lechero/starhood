import type { ReachId } from '../flight/belt-reaches';
import { mooredAt, spotName, stopAt } from './anchorages';
import { beltLog, clusterState, nextTo, reachHere, signal, thereIs, CONTACT } from './belt-scout';
import type { ClusterId } from './clusters';
import { goodsNames, listPrice, ownPods, unstow } from './goods';
import { book, pay } from './money';
import { owners, type OwnerId } from './owners';
import { regions, regionsOf, rockOf, rocksIn } from './rocks';
import { daysOf, cr, dayOf, did, no, DAY, HOUR, type Did, type Game, type GoodsId } from './types';
import { tonnes } from './readings';

// The people of the long belt. Two companies and a handful of freeholders run
// its four camps. They buy what a captain digs, and they pay for charts: a
// cluster nobody knows is worth more to somebody with forty rigs than to
// somebody with two shuttles. Where a company buys, its people follow, and the
// first thing that comes out is a fuel tender.

/** Who runs each camp. */
export const campOwner: Record<'ahead-60' | 'astern-60' | 'ahead-120' | 'astern-120', OwnerId> = {
  'ahead-60': 'freehold', 'astern-60': 'halden', 'ahead-120': 'occator', 'astern-120': 'freehold',
};
export const ownerOfCamp = (id: string | undefined) => owners[campOwner[id as keyof typeof campOwner]];

/** What a company goes out for. */
const appetite: Partial<Record<OwnerId, GoodsId[]>> = {
  occator: ['hydrate', 'ice', 'ammonia', 'tar', 'deuterium'],
  halden: ['iron-nickel', 'cobalt', 'pgm', 'basalt'],
  freehold: ['pallasite', 'tar', 'cobalt', 'hydrate'],
};
/** Days until a company's tender is at a reach. */
export const TENDER_DAYS = 45;
const CHART_LEAST = 900;
/** The part of the rocks' worth a company pays for the chart, and what the public register pays of that. */
const CHART_SHARE = 0.085, REGISTER_SHARE = 0.3;

export interface ChartOffer {
  to: OwnerId | 'register';
  name: string;
  cr: number;
  /** Where its tender goes, if it sends one. */
  tender?: ReachId;
}
const round = (credits: number) => Math.round(credits / 50) * 50;
/** What the rocks that are not on her plot yet would be worth on paper. */
function worth(game: Game, id: ClusterId, goods?: GoodsId[]) {
  const from = game.prospects?.seen[id] ?? 0;
  return rocksIn(game, id).slice(from).reduce((sum, rock) => {
    const site = rockOf(rock)?.site;
    return sum + (site && (!goods || goods.includes(site.ore)) ? site.price : 0);
  }, 0);
}
export function chartHold(game: Game, id: ClusterId): string | undefined {
  const region = regions[id];
  if (region.sign!.known === 'charted') return region.name + ' is on everybody’s chart.';
  if (clusterState(game, id) !== 'chart') return 'There is no chart of it to sell yet.';
  if (beltLog(game).sold[id]) return 'The chart is sold.';
  if (!game.inPort) return 'A chart is sold from a berth or a buoy.';
}
/** Who would buy the chart of a cluster, the best offer first. */
export function chartOffers(game: Game, id: ClusterId): ChartOffer[] {
  if (chartHold(game, id)) return [];
  const near = regions[id].near as ReachId;
  const bids = (Object.keys(appetite) as OwnerId[]).map((to): ChartOffer => ({
    to, name: owners[to].name, cr: round(CHART_LEAST + CHART_SHARE * worth(game, id, appetite[to])),
    tender: !stopAt(game, near) && !beltLog(game).tenders[near] ? near : undefined,
  })).sort((a, b) => b.cr - a.cr);
  return [...bids.slice(0, 2), { to: 'register', name: 'The public register', cr: round(CHART_LEAST * 0.5 + REGISTER_SHARE * CHART_SHARE * worth(game, id)) }];
}
export function sellChart(game: Game, id: ClusterId, to: ChartOffer['to']): Did {
  const hold = chartHold(game, id);
  if (hold) return no(hold);
  const offer = chartOffers(game, id).find((o) => o.to === to);
  if (!offer) return no('They have no use for that one.');
  const { name } = regions[id], log = beltLog(game);
  const paid = book(game, 'Claim', 'Chart of ' + name + ', ' + offer.name, offer.cr);
  const tenders = offer.tender && to !== 'register' ? { ...log.tenders, [offer.tender]: { owner: to, from: game.at + TENDER_DAYS * DAY } } : log.tenders;
  return did(
    { ...paid, belt: { ...log, tenders, sold: { ...log.sold, [id]: { to, day: dayOf(game.at), cr: offer.cr } } } },
    offer.name + (to === 'register' ? ' puts ' + name + ' on the chart under your name. ' : ' pays ' + cr(offer.cr) + ' for ' + name + '. The rocks on your plot stay yours. ') +
      (offer.tender ? 'Their tender is at ' + spotName(offer.tender) + ' in ' + daysOf(TENDER_DAYS) + '.' : to === 'register' ? cr(offer.cr) + ' for the trouble.' : ''),
  );
}
/** Who works a cluster by now, for the view and the board. */
export function workedBy(game: Game, id: ClusterId): { name: string; ink: string } | undefined {
  const region = regions[id], sale = beltLog(game).sold[id];
  if (sale && sale.to !== 'register') return { name: owners[sale.to].name, ink: owners[sale.to].ink };
  if (region.sign!.known !== 'charted') return;
  const camp = ownerOfCamp(region.near) ?? (regions[id].near === 'astern-30' ? owners.halden : owners.occator);
  return { name: camp.name, ink: camp.ink };
}

// ── At a camp ──────────────────────────────────────────────────────────

/** What a camp pays for ore, next to the exchange at Occator. It saves the way there. */
export const DESK_SHARE = 0.62;
export const deskPrice = (camp: string, goods: GoodsId) => {
  const owner = campOwner[camp as keyof typeof campOwner];
  const list = listPrice('occator', goods);
  return owner && list && appetite[owner]!.includes(goods) ? Math.round(list * DESK_SHARE) : undefined;
};
/** Her ore that the camp's desk takes, with what it pays for a pod. */
export const deskRows = (game: Game) => {
  const camp = mooredAt(game);
  return camp ? [...new Set(game.hold.filter((lot) => !lot.job).map((lot) => lot.goods))].flatMap((goods) => {
    const price = deskPrice(camp.id, goods), pods = ownPods(game, goods);
    return price && pods ? [{ goods, pods, price }] : [];
  }) : [];
};
export function sellAtDesk(game: Game, goods: GoodsId): Did {
  const row = deskRows(game).find((r) => r.goods === goods), camp = mooredAt(game);
  if (!row || !camp) return no('The desk here does not buy ' + goodsNames[goods].toLowerCase() + '.');
  const total = row.pods * row.price;
  const sold = book(game, 'Ore', row.pods + ' pods of ' + goodsNames[goods].toLowerCase() + ', ' + camp.name, total);
  return did(
    { ...sold, hold: unstow(sold.hold, goods, row.pods), tally: { ...sold.tally, deals: sold.tally.deals + 1, oreSold: sold.tally.oreSold + row.pods } },
    row.pods + ' pods of ' + goodsNames[goods].toLowerCase() + ' go to ' + ownerOfCamp(camp.id).name + ' for ' + cr(total) + '.',
  );
}

/** Old miners who sell what they think they saw, by camp. */
const talkers: Record<keyof typeof campOwner, string> = {
  'ahead-60': 'Marta Oyelaran', 'astern-60': 'a shift boss with no name tag', 'ahead-120': 'the lamp keeper', 'astern-120': 'Grandfather Tobiah',
};
export interface Tip { id: ClusterId; who: string; cr: number }
/** What somebody at this camp would tell her, for money: a cluster within two steps that she knows nothing of. */
export function tipHere(game: Game): Tip | undefined {
  const reach = reachHere(game);
  if (!reach?.camp) return;
  const near = nextTo(reach), wide = [reach, ...near, ...near.flatMap(nextTo)];
  const log = beltLog(game);
  const id = [...new Set(wide.map((r) => r.id))].flatMap((r) => regionsOf(r).map((region) => region.id as ClusterId))
    .find((c) => !log.found.includes(c) && thereIs(game, c) && regions[c].sign!.known !== 'charted' && signal(game, c) < CONTACT);
  if (!id) return;
  return { id, who: talkers[reach.id as keyof typeof talkers], cr: 250 + 150 * log.tips.length };
}
export function buyTip(game: Game): Did {
  const tip = tipHere(game);
  if (!tip) return no('Nobody here knows anything you don’t.');
  const paid = pay(game, 'Claim', 'A word from ' + tip.who, tip.cr);
  if ('no' in paid) return paid;
  const region = regions[tip.id];
  return did(
    { ...paid.game, belt: { ...beltLog(game), tips: [...beltLog(game).tips, tip.id] } },
    'Look by ' + spotName(region.near) + ', bearing ' + region.bearing + '. You didn’t hear it from me.',
  );
}

// ── When it goes wrong ─────────────────────────────────────────────────

const RELIEF_DAYS = 12, RELIEF_CR = 1_800;
/** Fuel brought out to a ship that cannot leave a dark reach. It takes days, and costs what is in the purse at most. */
export function reliefQuote(game: Game, kg: number) {
  return { days: RELIEF_DAYS, cr: Math.min(game.purse, RELIEF_CR + Math.round((kg * 300) / 1_000)) };
}
export function relief(game: Game, kg: number): Did {
  const reach = reachHere(game);
  if (!reach) return no('She lies at no reach of the belt.');
  const quote = reliefQuote(game, kg);
  const paid = book(game, 'Fuel', tonnes(kg) + ' brought out to ' + reach.name, -quote.cr);
  return did(
    { ...paid, busy: { until: Math.max(game.busy?.until ?? 0, game.at) + quote.days * 24 * HOUR, what: 'Waiting for the relief tender' } },
    'A tender is on its way with ' + tonnes(kg) + '. ' + daysOf(quote.days) + ', ' + cr(quote.cr) + ', and a story they will tell at every camp.',
  );
}
/** Whether a place is one a company's people have come out to. */
export const settledBy = (game: Game, reach: string) => {
  const tender = beltLog(game).tenders[reach];
  return tender && { name: owners[tender.owner].name, ink: owners[tender.owner].ink, there: tender.from <= game.at, days: Math.max(0, Math.ceil((tender.from - game.at) / DAY)) };
};
