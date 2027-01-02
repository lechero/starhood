import type { ReachId } from '../flight/belt-reaches';
import { credit, mateAt } from './crew';
import { letsGround } from './moon-office';
import { groundsOf, isMoonSite, moonBed, moonOf, moonSite } from './moon-sites';
import type { MoonPort } from './moons';
import { flying, pilotSkill, roster, runsOf } from './shuttle-roster';
import { freePods, goodsNames, listPrice, stow } from './goods';
import { portDues } from './harbour';
import { DRILL_PACK } from './yard';
import { book, note, pay } from './money';
import { assayShare, filedByOthers, groundShare } from './powers-standing';
import { isRemote, nearName, regions, rockOf, type Rock } from './rocks';
import { hasRoom } from './rooms';
import { towns } from './towns';
import { cr, did, no, roll, dayOf, HOUR, type Assay, type Craft, type Deed, type Did, type Game, type GoodsId, type TownId } from './types';
import { answer, say } from './words';

// Sixteen places in the belt that can be bought, in three rings. The paper
// gives a range. The true reserve is drawn once for a save and lies inside
// it, except at two sites that are better than their paper.
//
// A rock her own crew found is a site too, once a core says what is in it.
// It is read from its id (`rocks.ts`), so everything below works on both. So is
// the ground of a moon (`moon-sites.ts`), which the port over it lets to a company.

export type Ring = 'ground' | 'drift' | 'deep' | 'moon';
export type Grade = 'A' | 'B' | 'C' | 'D';
export interface Site {
  id: string;
  name: string;
  ring: Ring;
  /** The world or the reach of the belt it goes round the Sun with. For the ground of a moon, the world whose port serves it. */
  near: 'ceres' | 'vesta' | 'pallas' | 'psyche' | ReachId | MoonPort;
  ore: GoodsId;
  grade: Grade;
  /** Pods, as listed. */
  reserve: [low: number, high: number];
  price: number;
  risk: 'quiet' | 'watched' | 'raided';
  /** What the registrar reads out. */
  paper: string;
  /** Where it lies: latitude and longitude on Ceres, or bearing and thousands of km for a rock. */
  at: [number, number];
  better?: boolean;
}

const site = (
  id: string, name: string, ring: Ring, near: Site['near'], ore: GoodsId, grade: Grade,
  reserve: [number, number], price: number, risk: Site['risk'], at: [number, number], paper: string, better = false,
): Site => ({ id, name, ring, near, ore, grade, reserve, price, risk, at, paper, better });

export const sites: Site[] = [
  // Ceres ground: named after real craters. Ahuna Mons, Occator and Ernutet belong to another story.
  site('kerwan-shelf', 'Kerwan Shelf', 'ground', 'ceres', 'hydrate', 'D', [40, 80], 2_200, 'quiet', [-10.8, 123.9], 'Surveyed nine years ago, from orbit. Nobody has stood on it.', true),
  site('haulani-rim', 'Haulani Rim', 'ground', 'ceres', 'ice', 'D', [50, 80], 1_800, 'quiet', [5.8, 10.8], 'Bright ejecta. Sampled once by a company that folded.'),
  site('dantu-flats', 'Dantu Flats', 'ground', 'ceres', 'hydrate', 'C', [100, 180], 4_600, 'quiet', [24.3, 138.2], 'Low ground, easy landing. Two cores on file.'),
  site('yalode-deep', 'Yalode Deep', 'ground', 'ceres', 'ice', 'C', [140, 220], 5_200, 'watched', [-42.6, 292.5], 'An old floor with ice under a metre of dust. One core.'),
  site('urvara-terrace', 'Urvara Terrace', 'ground', 'ceres', 'hydrate', 'C', [120, 220], 6_400, 'quiet', [-45.7, 249.2], 'A terrace on the inner wall. The survey is recent and signed.'),
  site('juling-shade', 'Juling Shade', 'ground', 'ceres', 'ice', 'D', [40, 70], 1_400, 'quiet', [-35.9, 168.5], 'Ice on a wall that never sees the Sun. Hard to work, easy to find.'),
  // Ceres drift: rocks that go round Ceres.
  site('piazzis-crumb', 'Piazzi’s Crumb', 'drift', 'ceres', 'hydrate', 'C', [100, 200], 4_200, 'quiet', [40, 3.2], 'A loose rock on a slow orbit. Mapped by radar only.'),
  site('the-sisters', 'The Sisters', 'drift', 'ceres', 'iron-nickel', 'B', [300, 520], 14_500, 'watched', [115, 5.6], 'Two rocks that touch. The seam between them is metal.'),
  site('lantern-rock', 'Lantern Rock', 'drift', 'ceres', 'iron-nickel', 'C', [120, 210], 6_800, 'watched', [200, 4.1], 'It glints. That is all the paper says about it.', true),
  site('cold-harbour', 'Cold Harbour', 'drift', 'ceres', 'hydrate', 'B', [320, 600], 12_800, 'quiet', [265, 7.4], 'A hollow rock ships have sheltered behind. Never assayed.'),
  site('tin-kettle', 'Tin Kettle', 'drift', 'ceres', 'iron-nickel', 'C', [110, 190], 5_900, 'raided', [330, 6.3], 'Worked once and left in a hurry. The paper does not say why.'),
  // The deep belt: each beside its world, past her first provisions.
  site('vestalia-ledge', 'Vestalia Ledge', 'deep', 'vesta', 'basalt', 'B', [380, 600], 12_000, 'watched', [1, 0], 'A shelf of clean basalt over the works. Halden has not asked for it yet.'),
  site('divalia-trench', 'Divalia Trench', 'deep', 'vesta', 'iron-nickel', 'B', [300, 560], 17_500, 'watched', [2, 0], 'A trench that cuts into the old core. Two surveys that do not agree.'),
  site('freeholders-luck', 'Freeholder’s Luck', 'deep', 'pallas', 'iron-nickel', 'A', [800, 1_300], 36_000, 'raided', [3, 0], 'Sold three times and never worked. The deed is clean. The lane is not.'),
  site('panthia-lode', 'Panthia Lode', 'deep', 'psyche', 'pgm', 'A', [800, 1_100], 58_000, 'raided', [4, 0], 'Platinum group in a metal wall. The richest paper in this cabinet.'),
  site('the-long-pour', 'The Long Pour', 'deep', 'psyche', 'iron-nickel', 'A', [1_000, 1_500], 42_000, 'watched', [5, 0], 'A frozen river of metal. It will outlast whoever buys it.'),
];
export const siteOf = (id: string): Site | undefined => sites.find((s) => s.id === id) ?? moonSite(id) ?? rockOf(id)?.site;
/** The rock under a deed her own crew filed, or nothing for a paper from the cabinet. */
export const rockUnder = (deed: Pick<Deed, 'site'>): Rock | undefined => rockOf(deed.site);
/** What rooms and bays are cut in: a rock of her own, or the ground of a moon. Nothing for a paper of the belt. */
export const bedUnder = (deed: Pick<Deed, 'site'>): Pick<Rock, 'name' | 'metres' | 'solid'> | undefined => rockUnder(deed) ?? moonBed(deed.site);
export const MAX_DEEDS = 8;
/** Deeds out past Neptune, of comets and on moons are kept in a book of their own, with as many pages. */
export const farDeed = (deed: Pick<Deed, 'site'>) => { if (isMoonSite(deed.site)) return true; const rock = rockOf(deed.site); return !!rock && (!!regions[rock.region].comet || isRemote(regions[rock.region].near)); };
export const deedsNear = (game: Pick<Game, 'deeds'>) => game.deeds.filter((d) => !farDeed(d)).length;
/** Deeds in the same book as a site: those of the belt, or those outside it. */
export const deedsBeside = (game: Pick<Game, 'deeds'>, site: string) => (farDeed({ site }) ? game.deeds.length - deedsNear(game) : deedsNear(game));
export const ASSAY_SHARE = 0.05;
export const ASSAY_HOURS = 6;
/** Days between one site leaving the list and another coming. */
export const LISTING_DAYS = 6;
/** What a deed costs less where nobody checks its paper, and the share of a fair price that table pays to take one back. */
export const LOOSE_OFF = 0.25;
export const LOOSE_BACK = 0.4;

type Here = Pick<Game, 'call'> & Partial<Pick<Game, 'company'>>;
/** The claims office of the port she lies in, or none. A port by a moon has one once there is a company to let the ground to. */
export const officeHere = (game: Here): TownId | undefined => (game.call && (towns[game.call.town].cabinet || letsGround(game, game.call.town)) ? game.call.town : undefined);
/** The claims office she stands in: this port's own, or the registrar at Occator when she is anywhere else. */
export const officeOf = (game: Here): TownId => officeHere(game) ?? 'occator';

/** The true reserve of a site in this save, in pods. An assay never moves it. */
export function trueReserve(game: Pick<Game, 'seed'>, s: Site) {
  const [low, high] = s.reserve;
  const r = roll(game.seed, 'reserve', s.id);
  return Math.round(s.better ? high * (1.15 + 0.25 * r) : low + (high - low) * r);
}
export const leftIn = (game: Pick<Game, 'seed'>, deed: Deed) => Math.max(0, trueReserve(game, siteOf(deed.site)!) - deed.taken);

/** The sites in the order this save's registrar brings them out. */
function order(game: Pick<Game, 'seed'>) {
  return [...sites].sort((a, b) => roll(game.seed, 'list', a.id) - roll(game.seed, 'list', b.id));
}
/** Sites somebody else bought when they left the list: gone for this save. */
function gone(game: Pick<Game, 'seed'>, window: number) {
  const ring = order(game);
  const lost = new Set<string>();
  for (let w = 1; w <= window; w++) {
    const left = ring[(w - 1) % ring.length];
    if (left.grade !== 'D' && roll(game.seed, 'sold', left.id, w) < 0.12) lost.add(left.id);
  }
  return lost;
}
/**
 * What an office has on offer today: three or four sites, one of them always
 * small enough to start with. The registrar at Occator holds every ring. An
 * office with a ring of its own shows three from it, and a table where nobody
 * checks the paper turns the cabinet over from another end.
 */
export function listing(game: Game, town: TownId = officeOf(game)): Site[] {
  const window = Math.floor(dayOf(game.at) / LISTING_DAYS);
  const held = new Set([...game.deeds.map((d) => d.site), ...filedByOthers(game)]);
  // A moon does not drift off, and nobody else asks for a hole in it: all of its papers are there every day.
  if (letsGround(game, town)) return groundsOf(towns[town].world).filter((s) => !held.has(s.id));
  const lost = gone(game, window);
  const { rings, unchecked } = towns[town].cabinet ?? {};
  const free = order(game).filter((s) => !held.has(s.id) && !lost.has(s.id) && (!rings || rings.includes(s.ring)));
  if (!free.length) return [];
  const shown: Site[] = [];
  const most = rings ? 3 : 4;
  const from = window + (unchecked ? 7 : 0);
  for (let i = 0; i < free.length && shown.length < most; i++) shown.push(free[(from + i) % free.length]);
  const small = free.find((s) => s.grade === 'D');
  if (small && !shown.some((s) => s.grade === 'D')) shown[shown.length - 1] = small;
  return shown;
}

/** The range as the player may read it: the paper, or the assay. */
export const knownRange = (game: Game, s: Site): [number, number] => {
  const assay = game.assays[s.id];
  return assay ? [assay.low, assay.high] : s.reserve;
};
/** The price today. Good news from an assay raises it by a third after a day's grace. */
export function priceOf(game: Game, s: Site, town: TownId = officeOf(game)) {
  const assay = game.assays[s.id];
  const list = assay?.graceUntil !== undefined && dayOf(game.at) > assay.graceUntil ? Math.round((s.price * 4) / 3 / 50) * 50 : s.price;
  // Whoever’s ground it is may have put in a word.
  const word = groundShare(game, s.near), price = word === 1 ? list : Math.round((list * word) / 50) * 50;
  // A table that checks no paper asks a quarter less for it.
  return towns[town].cabinet?.unchecked ? Math.round((price * (1 - LOOSE_OFF)) / 50) * 50 : price;
}
export const assayFee = (s: Site, game?: Game) => Math.round(s.price * ASSAY_SHARE * (game ? assayShare(game) : 1));

/** What can actually go into a first dig once the port and crew are paid. */
export function claimBudget(game: Game, site: Site) {
  const price = priceOf(game, site);
  const ready = game.craft.some((c) => c.kind === 'harvester' || c.pack);
  const pack = !ready && game.craft.some((c) => c.kind === 'wren') ? DRILL_PACK : 0;
  const dues = portDues(game);
  return { price, pack, dues, left: game.purse - dues - price - pack };
}

/** A prospector aboard reads the ground before you pay: a quarter either side, free. */
export function look(game: Game, id: string): Did {
  const s = siteOf(id);
  if (!s) return no('No such site.');
  if (!mateAt(game, 'prospector')) return did(game, answer(game, game.call?.town, 'claims', 'paper', s.paper));
  if (game.assays[id]) return did(game, answer(game, game.call?.town, 'claims', 'paper', s.paper));
  const real = trueReserve(game, s);
  const assay: Assay = { day: dayOf(game.at), low: Math.round(real * 0.75), high: Math.round(real * 1.25) };
  return did(
    { ...game, assays: { ...game.assays, [id]: assay } },
    answer(game, game.call?.town, 'claims', 'paper', s.paper + ' ' + mateAt(game, 'prospector')!.name + ' reads the samples: ' + assay.low + ' to ' + assay.high + ' pods.'),
  );
}
/** A prospector’s free reading can still be refined by a paid assay. */
export function assayed(game: Game, site: Site) {
  const known = game.assays[site.id];
  return !!known && known.high - known.low <= trueReserve(game, site) * 0.21;
}
export function assay(game: Game, id: string): Did {
  const s = siteOf(id);
  if (towns[officeOf(game)].cabinet?.unchecked) return no('Nobody at this table checks a paper. An assay is bought at a registrar’s office: Occator Exchange or Rheasilvia Works.');
  if (!s || !listing(game).some((x) => x.id === id)) return no(answer(game, game.call?.town, 'claims', 'gone', 'That site is not on offer today.'));
  const known = game.assays[id];
  const real = trueReserve(game, s);
  if (known && assayed(game, s)) return no(answer(game, game.call?.town, 'claims', 'assayed', 'It has been assayed: ' + known.low + ' to ' + known.high + ' pods.'));
  const fee = assayFee(s, game);
  const paid = pay(game, 'Claim', say.booking('assay', { site: s.name }), fee);
  if ('no' in paid) return no(answer(game, game.call?.town, 'claims', 'short', paid.no));
  const above = real > s.reserve[1];
  const result: Assay = {
    day: dayOf(game.at),
    low: Math.round(real * 0.9),
    high: Math.round(real * 1.1),
    graceUntil: above ? dayOf(game.at) + 1 : undefined,
  };
  return did(
    {
      ...paid.game,
      assays: { ...game.assays, [id]: result },
      busy: { until: Math.max(game.busy?.until ?? 0, game.at) + ASSAY_HOURS * HOUR, what: 'Waiting for the assay of ' + s.name },
    },
    answer(game, game.call?.town, 'claims', above ? 'above' : 'assay', 'The assay says ' + result.low + ' to ' + result.high + ' pods' +
      (above ? '. That is above the paper, and the seller reads it too: buy by tomorrow or the price goes up by a third.' : '.')),
  );
}
export function buyClaim(game: Game, id: string): Did {
  const s = siteOf(id);
  if (!s) return no('No such site.');
  if (game.deeds.some((d) => d.site === id)) return no('The deed is yours already.');
  if (!listing(game).some((x) => x.id === id)) return no(answer(game, game.call?.town, 'claims', 'gone', 'That site is not on offer today.'));
  if (deedsBeside(game, id) >= MAX_DEEDS) return no(answer(game, game.call?.town, 'claims', 'limit', 'Eight deeds is the limit. Hand one back first.'));
  const price = priceOf(game, s);
  const loose = !!towns[officeOf(game)].cabinet?.unchecked;
  const paid = pay(game, 'Claim', say.booking('deed', { site: s.name }), price);
  if ('no' in paid) return no(answer(game, game.call?.town, 'claims', 'short', paid.no));
  return did(
    { ...paid.game, deeds: [...game.deeds, { site: id, day: dayOf(game.at), at: game.at, price, taken: 0, state: 'held', ...(loose ? { loose } : {}) }] },
    answer(game, game.call?.town, 'claims', 'claim', s.name + ' is yours for ' + cr(price) + '. The deed puts it on your chart.' + (loose ? ' No registrar has a record of it.' : '')),
  );
}
/** What a deed fetches when handed back: 60% of a fair price for what is left in the ground, and 40% at a table that checks no paper. */
export function sellBackValue(game: Game, deed: Deed, town: TownId = officeOf(game)) {
  const s = siteOf(deed.site)!;
  // Deep ore does not run out, so a rock with a shaft is always worth its fee back.
  const worth = hasRoom(deed, 'shaft') ? Infinity : leftIn(game, deed) * (listPrice('occator', s.ore) ?? 0) * 0.45;
  const value = Math.round((worth * (towns[town].cabinet?.unchecked ? LOOSE_BACK : 0.6)) / 50) * 50;
  // The office gives back part of a filing fee and no more: a rock is not found to be sold on.
  return bedUnder(deed) ? Math.min(value, Math.round((deed.price * 0.6) / 10) * 10) : value;
}
export function sellBackHold(game: Game, deed: Deed) {
  const id = deed.site;
  if (game.craft.some((c) => c.away?.site === id)) return 'A craft is working it. Recall it first.';
  if (deed.loose && !towns[officeOf(game)].cabinet?.unchecked) return 'The registrar has no record of that deed. Only a table that checks no paper takes it back.';
  // The outpost goes with the deed. What it dug is hers and is brought up first.
  if (deed.outpost && deed.outpost.pods >= 1) return 'The bunker at ' + siteOf(id)!.name + ' holds ' + deed.outpost.pods + ' pods. Bring them up first.';
}
export function sellBack(game: Game, id: string): Did {
  const deed = game.deeds.find((d) => d.site === id);
  if (!deed) return no('You hold no deed of that site.');
  const hold = sellBackHold(game, deed);
  if (hold) return no(hold);
  const gain = sellBackValue(game, deed);
  const s = siteOf(id)!;
  // What her tug sold is hers, and is paid out before the deed goes.
  const sold = deed.outpost?.tug;
  const paid = sold?.cr ? book(game, 'Ore', sold.pods + ' pods from ' + s.name + ', sold by tug', sold.cr) : game;
  const next = gain ? book(paid, 'Claim', say.booking('deedBack', { site: s.name }), gain) : paid;
  return did(
    { ...next, deeds: next.deeds.filter((d) => d.site !== id) },
    answer(game, game.call?.town, 'claims', gain ? 'back' : 'empty', gain ? 'The office takes ' + s.name + ' back for ' + cr(gain) + '.' : s.name + ' is empty. Handing the deed back is free.'),
  );
}

// ── Digging ────────────────────────────────────────────────────────────

/** Hours a craft takes for one trip, and the pods it brings. */
export function trip(game: Game, craft: Craft, s: Site) {
  const pilot = pilotSkill(game, craft.away ? craft.away.pilot : roster(game).pilot?.id);
  const base = craft.kind === 'harvester' ? 3.2 : 3 / (1 + 0.1 * pilot);
  // A dock cut into the rock loads a craft while it waits. The trip is the one it sets out on.
  const docked = hasRoom(game.deeds.find((d) => d.site === s.id), 'dock', craft.away?.since ?? game.at);
  const hours = base * (s.ring === 'ground' ? 1 : (moonOf(s.id)?.trip ?? 1.5)) * (docked ? 2 / 3 : 1);
  const pods = (craft.kind === 'harvester' ? 4 : 2) * (mateAt(game, 'prospector') ? 1.25 : 1);
  return { hours: Math.round(hours * 100) / 100, pods, aDay: Math.round((24 / hours) * pods) };
}
/** When a craft at work has filled the hold or emptied the site: the return worth waiting for. */
export function lastTrip(game: Game, craft: Craft) {
  const away = craft.away!;
  const s = siteOf(away.site);
  const deed = game.deeds.find((d) => d.site === away.site);
  if (away.task || !s || !deed || !game.tally.dug) return away.until;
  const t = trip(game, craft, s);
  const trips = Math.ceil((Math.min(freePods(game), leftIn(game, deed)) - away.pods) / t.pods);
  return away.until + Math.max(0, trips - 1) * t.hours * HOUR;
}
/** Why a craft cannot leave its cradle for work round a world now, or nothing. Digging, looking and coring all ask this. */
export function craftHold(game: Game, index: number, near: Site['near'], drill: boolean, to: string) {
  const craft = game.craft[index];
  if (!craft) return 'No such craft.';
  if (craft.away) return craft.name + ' is out already.';
  if (flying(game, index)) return 'Wait for this shuttle to return first.';
  if (craft.kind === 'fighter') return 'A fighter does not dig.';
  if (drill && craft.kind === 'lark') return craft.name + ' takes no drill. Send a Wren.';
  if (drill && craft.kind === 'wren' && !craft.pack) return craft.name + ' needs a drill pack. A yard or the outfitter fits one for ' + cr(DRILL_PACK) + '.';
  if (!game.inPort || game.world !== near) return 'She must lie at ' + nearName(near) + ' to ' + to + '.';
  if (runsOf(game).length >= roster(game).seats)
    return mateAt(game, 'pilot') ? 'All pilots are busy. Recall a craft or hire another shuttle pilot.' : 'One craft out at a time without a shuttle pilot.';
}
/** Why a craft cannot be sent to a site now, or nothing. */
export function digHold(game: Game, index: number, id: string) {
  const s = siteOf(id);
  const deed = game.deeds.find((d) => d.site === id);
  if (!game.craft[index] || !s) return 'No such craft or site.';
  if (!deed) return 'You hold no deed of ' + s.name + '.';
  const hold = craftHold(game, index, s.near, true, 'work it');
  if (hold) return hold;
  if (leftIn(game, deed) <= 0) return s.name + ' is empty.';
  if (freePods(game) < 1) return 'The hold is full.';
}
export function dig(game: Game, index: number, id: string): Did {
  const hold = digHold(game, index, id);
  if (hold) return no(hold);
  const s = siteOf(id)!;
  const craft = game.craft[index];
  const t = trip(game, craft, s);
  const pilot = roster(game).pilot?.id;
  return did(
    {
      ...game,
      craft: game.craft.map((c, i) => (i === index ? { ...c, away: { site: id, since: game.at, until: game.at + t.hours * HOUR, pods: 0, goods: s.ore, pilot } } : c)),
    },
    craft.name + ' is away to ' + s.name + ': about ' + t.aDay + ' pods of ' + goodsNames[s.ore].toLowerCase() + ' a day.',
  );
}
export function recall(game: Game, index: number): Did {
  const craft = game.craft[index];
  if (!craft?.away) return no('It is in its cradle.');
  return did(
    { ...game, craft: game.craft.map((c, i) => (i === index ? { ...c, away: undefined } : c)) },
    craft.name + ' is called back. The trip it was on brings nothing.',
  );
}
/** Bring home the trips that are done. Digging stops when the hold is full or the site is empty. */
export function settleDigs(game: Game): Game {
  let next = game;
  for (let i = 0; i < next.craft.length; i++) {
    // An errand is not a dig: `prospecting.ts` settles it.
    if (next.craft[i].away?.task) continue;
    let guard = 0;
    while (next.craft[i].away && next.craft[i].away!.until <= next.at && guard++ < 400) {
      const craft = next.craft[i];
      const away = craft.away!;
      const s = siteOf(away.site)!;
      const deed = next.deeds.find((d) => d.site === away.site);
      const t = trip(next, craft, s);
      const carried = away.pods + t.pods;
      const whole = Math.max(0, Math.min(Math.floor(carried), freePods(next), deed ? leftIn(next, deed) : 0));
      const left = deed ? leftIn(next, deed) - whole : 0;
      const full = freePods(next) - whole < 1;
      next = {
        ...next,
        hold: whole ? stow(next.hold, away.goods, whole) : next.hold,
        deeds: next.deeds.map((d) => (d.site === away.site ? { ...d, taken: d.taken + whole, state: left <= 0 ? 'empty' : d.state } : d)),
        tally: { ...next.tally, dug: next.tally.dug + whole, shuttleRuns: next.tally.shuttleRuns + 1 },
      };
      next = credit(next, 'prospector', whole);
      if (away.pilot) next = credit(next, 'pilot', 1, away.pilot);
      const stop = !deed || left <= 0 || full;
      next = {
        ...next,
        craft: next.craft.map((c, j) =>
          j === i ? { ...c, away: stop ? undefined : { ...away, since: away.until, until: away.until + t.hours * HOUR, pods: carried - Math.floor(carried) } } : c,
        ),
      };
      if (stop) next = note(next, left <= 0 ? say.log('craftBackEmpty', { craft: craft.name, site: s.name }) : say.log('craftBackFull', { craft: craft.name }));
    }
  }
  return next;
}
