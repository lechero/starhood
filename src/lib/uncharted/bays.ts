import { kitWords } from './bases';
import { bayIds, type Bay, type BayId, type Gallery, type Stock, type Want } from './company-types';
import { leftIn, rockUnder, siteOf } from './claims';
import { papersFor } from './company';
import { freePods, goodsNames, listPrice, ownPods, plantGoods, storePrice, stow, unstow } from './goods';
import { digTo, isDeep, paceOf } from './outposts';
import { shareOf } from './rocks';
import { goodsIn, hasRoom, kitPods, type Kit } from './rooms';
import { cr, daysOf, did, no, DAY, type Deed, type Did, type Game, type GoodsId } from './types';

// A gallery off the shaft of a base, and the bays along it: light, air and
// people first, then plants. Everything is counted by the day. A plant runs at
// the share of power, hands and ore there is, so a base that lacks something
// is slow and never lost.

export interface BayKind {
  id: BayId;
  name: string;
  kit: Kit;
  /** Days to cut it, once its parts are there. */
  days: number;
  /** What it gives of light (plus) or takes (minus), and of people. */
  power: number;
  people: number;
  /** Any one of these, so many pods a day, becomes so many of that. */
  from?: GoodsId[];
  takes?: number;
  to?: GoodsId;
  gives?: number;
  /** What goes in beside it, in pods a day. Without all of it the plant stands still. */
  also?: Stock;
  /** What it uses up by the day, whatever is made. */
  uses?: Stock;
  /** How many a gallery takes of it. Left out: as many as fit. */
  most?: number;
  does: string;
}
export const bays: Record<BayId, BayKind> = {
  sun: { id: 'sun', name: 'Sun field', kit: { metals: 2, cells: 1 }, days: 2, power: 3, people: 0, does: 'Mirrors on the surface. They feed three units of power into the rock and ask for nothing.' },
  reactor: { id: 'reactor', name: 'Reactor', kit: { machinery: 2, metals: 2, electronics: 1 }, days: 6, power: 8, people: -1, uses: { cells: 0.1 }, does: 'Eight units of power. It wears out a power cell every ten days.' },
  habitat: { id: 'habitat', name: 'Habitat', kit: { metals: 2, filters: 2, food: 2 }, days: 5, power: -1, people: 6, uses: { food: 1 / 7, filters: 0.03 }, does: 'Six people move in. They eat a pod of food a week and go through a pod of filters in a month.' },
  greenhouse: { id: 'greenhouse', name: 'Greenhouse', kit: { machinery: 1, metals: 3, cells: 1, filters: 1 }, days: 5, power: -2, people: -1, from: ['ice', 'hydrate'], takes: 0.5, to: 'food', gives: 0.5, does: 'Beans under lamps. One feeds twenty people.' },
  drill: { id: 'drill', name: 'Deep drill', kit: { machinery: 2, metals: 3 }, days: 5, power: -3, people: -2, does: 'Follows the ore down. It digs two pods a day, and the ground there does not run out.' },
  still: { id: 'still', name: 'Still', kit: { machinery: 1, metals: 2 }, days: 4, power: -1, people: -1, from: ['ice', 'hydrate'], takes: 3, to: 'propellant', gives: 2, does: 'Water in, propellant out. Ships of ours that call here fill their tanks for nothing.' },
  smelter: { id: 'smelter', name: 'Smelter', kit: { machinery: 2, metals: 3 }, days: 6, power: -3, people: -2, from: ['iron-nickel'], takes: 4, to: 'metals', gives: 4, does: 'Iron-nickel in, clean metals out.' },
  kiln: { id: 'kiln', name: 'Kiln', kit: { machinery: 1, metals: 1 }, days: 4, power: -2, people: -1, from: ['basalt'], takes: 3, to: 'ceramics', gives: 3, does: 'Basalt in, heat tiles out.' },
  workshop: { id: 'workshop', name: 'Workshop', kit: { machinery: 3, metals: 2, electronics: 1 }, days: 8, power: -3, people: -2, from: ['metals'], takes: 3, to: 'machinery', gives: 2.2, does: 'Metals in, machinery out. Everything in the belt breaks, so it sells everywhere out here.' },
  slip: { id: 'slip', name: 'Slip', kit: { machinery: 6, metals: 8, electronics: 2 }, days: 14, power: -4, people: -3, most: 1, does: 'A hall open to space at one end. A hull can be built in it.' },
  // Plants of the second step. Each wants something another kind of rock has, so they live on what our ships bring from base to base.
  glassworks: { id: 'glassworks', name: 'Glassworks', kit: { machinery: 2, metals: 2 }, days: 5, power: -3, people: -1, from: ['basalt'], takes: 3, to: 'glass', gives: 2, does: 'Basalt in, glass out. The sheet mill and the vat house live on it.' },
  cracker: { id: 'cracker', name: 'Cracker', kit: { machinery: 3, metals: 2 }, days: 6, power: -2, people: -1, from: ['tar'], takes: 2, to: 'plastics', gives: 2, does: 'Carbon tar in, plastics out, and a smell nobody gets used to.' },
  furnace: { id: 'furnace', name: 'Alloy furnace', kit: { machinery: 3, metals: 4 }, days: 7, power: -4, people: -2, from: ['metals'], takes: 2, also: { cobalt: 0.4 }, to: 'alloy', gives: 1.6, does: 'Metals and a little cobalt in, hard alloy out.' },
  sheetmill: { id: 'sheetmill', name: 'Sheet mill', kit: { machinery: 4, metals: 2, electronics: 2 }, days: 10, power: -2, people: -2, from: ['glass'], takes: 1.5, also: { metals: 0.5 }, to: 'sheet', gives: 1.4, does: 'Glass and a little metal in, solar sheet out. The further from the sun, the more they pay.' },
  toolshop: { id: 'toolshop', name: 'Tool shop', kit: { machinery: 5, metals: 3, electronics: 1 }, days: 10, power: -3, people: -3, from: ['alloy'], takes: 1, also: { machinery: 0.5 }, to: 'bits', gives: 1.4, does: 'Hard alloy and machinery in, drill heads out. Every rock wears them out.' },
  vats: { id: 'vats', name: 'Vat house', kit: { machinery: 3, filters: 4, electronics: 2 }, days: 12, power: -2, people: -3, from: ['food'], takes: 0.35, also: { glass: 0.15 }, to: 'medicine', gives: 0.42, does: 'Grown in glass, on beans. A pod in three days, and a town waits for each.' },
  frameshop: { id: 'frameshop', name: 'Frame shop', kit: { machinery: 5, metals: 6, electronics: 1 }, days: 12, power: -4, people: -3, from: ['metals'], takes: 2.5, also: { plastics: 0.6 }, to: 'sections', gives: 1.3, does: 'Metals and plastics in, hull sections out. Only yards buy them.' },
  droneshop: { id: 'droneshop', name: 'Drone shop', kit: { machinery: 3, metals: 2, electronics: 4 }, days: 12, power: -2, people: -3, from: ['machinery'], takes: 1, also: { electronics: 0.2 }, to: 'drones', gives: 1, does: 'Machinery and a few chips in, work drones out. They go where nobody wants to.' },
};
/** Pods a day from a deep drill, where the ore is not a rare one. */
export const DRILL_RATE = 2;
/** Pods of one kind a base keeps, and with a vault. A plant stops when its shelf is full. */
export const SHELF = 120;
export const SHELF_VAULT = 240;
/** People it takes for a base to be a town, and what its dock then earns a day from ships that are not ours. */
export const TOWN = 12;
export const DOCKING = 35;
/** A hull off our own slip: an Ox to the old drawings, with nothing worn. */
export const HULL_KIT: Kit = { metals: 24, machinery: 12, electronics: 4 };
export const HULL_DAYS = 40;
/** Days of food, filters and cells a line brings where they are cheap, and where only an outfitter has them, and days of ore and metal for the plants. */
export const STORES = 150, STORES_DEAR = 30;
const STOCK = 40, OWN_STOCK = 8;
/** Pods of a light input a ship brings at once, when that lasts longer than those days. */
const FEED = 60;

/** How many bays a rock has the size for. */
export const galleryFor = (metres: number) => (metres < 180 ? 3 : metres < 350 ? 5 : 8);
const near0 = (n: number) => Math.round(n * 1000) / 1000;
export const inStore = (g: Gallery | undefined, goods: GoodsId) => g?.store[goods] ?? 0;
export function put(store: Stock, goods: GoodsId, pods: number): Stock {
  const left = near0((store[goods] ?? 0) + pods);
  const next = { ...store };
  if (left > 0) next[goods] = left;
  else delete next[goods];
  return next;
}
export const deedAt = (game: Pick<Game, 'deeds'>, site: string) => game.deeds.find((d) => d.site === site);
export const swap = (game: Game, deed: Deed): Game => (game.deeds.includes(deed) ? game : { ...game, deeds: game.deeds.map((d) => (d.site === deed.site ? deed : d)) });
export const opened = (bay: Bay, at: number) => bay.ready !== undefined && bay.ready <= at;
/** The bays that are cut by a moment and do not stand still. */
export const working = (deed: Deed, at: number) => (deed.gallery?.bays ?? []).filter((b) => opened(b, at) && !b.rest);
/** Whether a base has such a bay at work. */
export const hasBay = (deed: Deed | undefined, id: BayId, at: number) => !!deed && working(deed, at).some((b) => b.id === id);
/** People who live in a base: nobody before the first habitat. */
export const peopleIn = (deed: Deed, at: number) => working(deed, at).filter((b) => b.id === 'habitat').length * bays.habitat.people;
export const isTown = (deed: Deed, at: number) => peopleIn(deed, at) >= TOWN;
export const baseName = (deed: Deed) => deed.gallery?.name ?? siteOf(deed.site)?.name ?? 'the rock';
export const shelf = (deed: Deed) => (hasRoom(deed, 'vault') ? SHELF_VAULT : SHELF);

// ── Orders ─────────────────────────────────────────────────────────────

/** Why no bay can be ordered for a base, or nothing. */
export function bayHold(game: Game, site: string, id: BayId): string | undefined {
  const deed = deedAt(game, site), rock = deed && rockUnder(deed);
  if (!game.company) return 'The company comes first. The registrar at Occator Exchange enters it.';
  if (!deed || !rock) return 'A gallery is cut in a rock of our own.';
  if (!hasRoom(deed, 'shaft')) return 'The shaft comes first.';
  const begun = deed.gallery?.bays ?? [];
  if (begun.length >= galleryFor(rock.metres)) return 'A rock of ' + rock.metres + ' m has no room for more bays.';
  const { most, name } = bays[id];
  if (most && begun.filter((b) => b.id === id).length >= most) return baseName(deed) + ' has a ' + name.toLowerCase() + ' already.';
}
/** Order a bay, from anywhere. It is cut once its parts are in store, one bay at a time. */
export function orderBay(game: Game, site: string, id: BayId): Did {
  const hold = bayHold(game, site, id);
  if (hold) return no(hold);
  const deed = deedAt(game, site)!, g = deed.gallery ?? { bays: [], store: {} };
  const next = begin({ ...deed, gallery: { ...g, bays: [...g.bays, { id, since: game.at }] } }, game.at);
  const bay = next.gallery!.bays.at(-1)!;
  return did(swap(game, next), bays[id].name + ' for ' + baseName(deed) + '. ' +
    (bay.ready ? 'The parts are in store. It is open in ' + daysOf(bays[id].days) + '.' : 'It is cut as soon as its parts are there: ' + kitWords(lacking(next)) + '.'));
}
/** Take back an order nobody has begun on. */
export function dropBay(game: Game, site: string, index: number): Did {
  const deed = deedAt(game, site), bay = deed?.gallery?.bays[index];
  if (!deed || !bay) return no('There is no such order.');
  if (bay.ready !== undefined) return no('The drill is in the rock already.');
  return did(swap(game, { ...deed, gallery: { ...deed.gallery!, bays: deed.gallery!.bays.filter((b) => b !== bay) } }), bays[bay.id].name + ' is off the list.');
}
/** Let a plant stand still, or go on. Light and people are never turned off. */
export const canRest = (id: BayId) => !!bays[id].to || id === 'drill';
export function restBay(game: Game, site: string, index: number, rest: boolean): Did {
  const deed = deedAt(game, site), bay = deed?.gallery?.bays[index];
  if (!deed || !bay || bay.ready === undefined || !canRest(bay.id)) return no('There is nothing to turn off there.');
  return did(swap(game, { ...deed, gallery: { ...deed.gallery!, bays: deed.gallery!.bays.map((b) => (b === bay ? { ...b, rest: rest || undefined, ran: rest ? 0 : b.ran } : b)) } }), 'The ' + bays[bay.id].name.toLowerCase() + (rest ? ' stands still.' : ' runs again.'));
}
/** Leave pods out of the captain's own hold at a base she lies by. */
export function leaveAt(game: Game, site: string, goods: GoodsId, pods: number): Did {
  const deed = deedAt(game, site), s = siteOf(site);
  if (!deed || !s || !hasRoom(deed, 'shaft')) return no('There is no store there yet. The shaft comes first.');
  if (!game.inPort || game.world !== s.near) return no('We have to lie by ' + baseName(deed) + ' for that.');
  const give = Math.min(Math.floor(pods), ownPods(game, goods));
  if (give < 1) return no('We have none of our own aboard.');
  const g = deed.gallery ?? { bays: [], store: {} };
  const next = begin({ ...deed, gallery: { ...g, store: put(g.store, goods, give) } }, game.at);
  return did(swap({ ...game, hold: unstow(game.hold, goods, give) }, next), podWords(goods, give) + ' for ' + baseName(deed) + '.');
}
/** Take pods out of the store into the captain's own hold, as far as they fit. */
export function takeAt(game: Game, site: string, goods: GoodsId, pods: number): Did {
  const deed = deedAt(game, site), s = siteOf(site);
  if (!deed?.gallery || !s) return no('There is no store there.');
  if (!game.inPort || game.world !== s.near) return no('We have to lie by ' + baseName(deed) + ' for that.');
  const take = Math.min(Math.floor(pods), Math.floor(inStore(deed.gallery, goods) + 1e-6), freePods(game));
  if (take < 1) return no(freePods(game) < 1 ? 'The hold is full.' : 'There is none of it in store.');
  return did(swap({ ...game, hold: stow(game.hold, goods, take) }, { ...deed, gallery: { ...deed.gallery, store: put(deed.gallery.store, goods, -take) } }), podWords(goods, take) + ' aboard.');
}
/** Put a hull on the slip. */
export function hullHold(game: Game, site: string): string | undefined {
  const deed = deedAt(game, site);
  if (!deed || !hasBay(deed, 'slip', game.at)) return 'A hull is built on a slip.';
  if (deed.gallery!.hull) return deed.gallery!.hull.name + ' is on the slip.';
  if ((game.oldShips ?? []).length + game.deeds.filter((d) => d.gallery?.hull).length >= papersFor(game)) return 'We have papers for no more ships. A higher rank brings more.';
  const short = goodsIn(HULL_KIT).filter((goods) => inStore(deed.gallery, goods) < HULL_KIT[goods]!);
  if (short.length) return 'The store lacks ' + kitWords(Object.fromEntries(short.map((goods) => [goods, Math.ceil(HULL_KIT[goods]! - inStore(deed.gallery, goods))]))) + '.';
}
export function layHull(game: Game, site: string, name: string): Did {
  const hold = hullHold(game, site);
  if (hold) return no(hold);
  const deed = deedAt(game, site)!;
  let store = deed.gallery!.store;
  for (const goods of goodsIn(HULL_KIT)) store = put(store, goods, -HULL_KIT[goods]!);
  const title = name.trim().slice(0, 24) || 'Firstborn';
  return did(swap(game, { ...deed, gallery: { ...deed.gallery!, store, hull: { name: title, ready: game.at + HULL_DAYS * DAY } } }), 'The keel of ' + title + ' is down. She flies in ' + daysOf(HULL_DAYS) + '.');
}
export function nameBase(game: Game, site: string, name: string): Did {
  const deed = deedAt(game, site), title = name.trim().slice(0, 24);
  if (!deed?.gallery || !title) return no('It needs a name.');
  return did(swap(game, { ...deed, gallery: { ...deed.gallery, name: title } }), 'The chart says ' + title + ' from now on.');
}

export const podWords = (goods: GoodsId, pods: number) => pods + ' ' + (pods === 1 ? 'pod' : 'pods') + ' of ' + goodsNames[goods].toLowerCase();
/** Parts that are still to come, for every bay that waits for them. */
export function lacking(deed: Deed): Kit {
  const want: Kit = {};
  for (const bay of deed.gallery?.bays ?? []) if (bay.ready === undefined) for (const goods of goodsIn(bays[bay.id].kit)) want[goods] = (want[goods] ?? 0) + bays[bay.id].kit[goods]!;
  const lacks: Kit = {};
  for (const goods of goodsIn(want)) {
    const pods = Math.ceil(want[goods]! - inStore(deed.gallery, goods));
    if (pods > 0) lacks[goods] = pods;
  }
  return lacks;
}
/** Start on the first bay whose parts are there, unless one is being cut. */
export function begin(deed: Deed, t: number): Deed {
  const g = deed.gallery;
  if (!g || g.bays.some((b) => b.ready !== undefined && b.ready > t)) return deed;
  const bay = g.bays.find((b) => b.ready === undefined && goodsIn(bays[b.id].kit).every((goods) => inStore(g, goods) >= bays[b.id].kit[goods]!));
  if (!bay) return deed;
  let store = g.store;
  for (const goods of goodsIn(bays[bay.id].kit)) store = put(store, goods, -bays[bay.id].kit[goods]!);
  return { ...deed, gallery: { ...g, store, bays: g.bays.map((b) => (b === bay ? { ...b, ready: t + bays[b.id].days * DAY } : b)) } };
}

// ── A day ──────────────────────────────────────────────────────────────

/** Light and hands on a day, with the store as it is. */
export function balance(deed: Deed, at: number) {
  const open = working(deed, at);
  const sum = (pick: (k: BayKind) => number) => open.reduce((n, b) => n + Math.max(0, pick(bays[b.id])), 0);
  const cold = open.some((b) => b.id === 'reactor') && inStore(deed.gallery, 'cells') <= 0;
  const light = sum((k) => k.power) - (cold ? open.filter((b) => b.id === 'reactor').length * bays.reactor.power : 0);
  const people = sum((k) => k.people);
  return { light, lightWant: sum((k) => -k.power), people, hands: sum((k) => -k.people), cold };
}
const share = (have: number, want: number) => (want > 0 ? Math.min(1, have / want) : 1);

/** One whole day of a base, up to the moment it ends. */
export function dayAt(game: Game, deed: Deed, t: number): { deed: Deed; docking: number } {
  let next = digTo(game, deed, t);
  if (!next.gallery) return { deed: next, docking: 0 };
  const open = working(next, t - DAY / 2);
  const b = balance(next, t - DAY / 2);
  const short: Want[] = [];
  let g = next.gallery!;
  const ore = siteOf(next.site)?.ore, most = shelf(next);
  let pods = next.outpost?.pods ?? 0;
  // The ore goes up the shaft into the store, where no jumper gets at it. A tug of its own takes it from the bunker.
  if (ore && pods && !next.outpost!.tug) {
    const up = Math.min(pods, Math.floor(Math.max(0, most - (g.store[ore] ?? 0))));
    pods -= up;
    g = { ...g, store: put(g.store, ore, up) };
  }
  const eat = (goods: 'food' | 'filters' | 'cells') => {
    const want = open.reduce((n, bay) => n + (bays[bay.id].uses?.[goods] ?? 0), 0);
    if (!want) return 1;
    const have = inStore(g, goods);
    g = { ...g, store: put(g.store, goods, -Math.min(have, want)) };
    if (have < want) short.push(goods);
    return have < want ? 0.5 : 1;
  };
  const fit = Math.min(eat('food'), eat('filters'));
  eat('cells');
  const light = share(b.light, b.lightWant), hands = share(b.people * fit, b.hands);
  if (light < 1) short.push('power');
  if (b.people < b.hands) short.push('people');
  const pace = Math.min(light, hands), ran = new Map<Bay, number>();
  for (const bay of open) {
    const k = bays[bay.id];
    if (bay.id === 'drill' && ore) {
      const dug = Math.min(DRILL_RATE * shareOf(ore) * pace, Math.max(0, most - (g.store[ore] ?? 0)));
      g = { ...g, store: put(g.store, ore, dug) };
      ran.set(bay, dug / (DRILL_RATE * shareOf(ore)));
    } else if (k.from && k.to) {
      const goods = k.from.find((f) => (g.store[f] ?? 0) + (f === ore ? pods : 0) >= 0.01);
      const room = Math.max(0, most - (g.store[k.to] ?? 0)) / k.gives!;
      let run = goods ? Math.min(pace, room) : 0;
      if (goods) {
        const need = run * k.takes!;
        // What the shelf lacks comes out of the bunker, by the whole pod.
        if (goods === ore && (g.store[goods] ?? 0) < need) {
          const lift = Math.min(pods, Math.ceil(need - (g.store[goods] ?? 0)));
          pods -= lift;
          g = { ...g, store: put(g.store, goods, lift) };
        }
        run = Math.min(run, (g.store[goods] ?? 0) / k.takes!, ...goodsIn(k.also ?? {}).map((more) => (g.store[more] ?? 0) / k.also![more]!));
        let store = put(g.store, goods, -run * k.takes!);
        for (const more of goodsIn(k.also ?? {})) store = put(store, more, -run * k.also![more]!);
        g = { ...g, store: put(store, k.to, run * k.gives!) };
      }
      ran.set(bay, run);
    } else ran.set(bay, k.power < 0 ? light : 1);
  }
  g = { ...g, short: short.length ? short : undefined, bays: g.bays.map((bay) => (ran.has(bay) ? { ...bay, ran: near0(ran.get(bay)!) } : bay)) };
  // A full bunker that gives way digs on from here.
  const o = next.outpost;
  if (o && pods !== o.pods) next = { ...next, outpost: { ...o, pods, at: Math.max(o.at, t - DAY) } };
  return { deed: begin({ ...next, gallery: g }, t), docking: isTown(next, t) ? DOCKING : 0 };
}

// ── What a line reads ──────────────────────────────────────────────────

/** Pods a day that come and go at a base when everything runs, for the page and for the lines. */
export function flows(game: Game, deed: Deed) {
  const at = game.at, out: Partial<Record<GoodsId, { in: number; out: number }>> = {};
  const add = (goods: GoodsId, way: 'in' | 'out', n: number) => { const row = (out[goods] ??= { in: 0, out: 0 }); row[way] += n; };
  const ore = siteOf(deed.site)?.ore, { light, lightWant, people, hands } = balance(deed, at);
  const pace = Math.min(share(light, lightWant), share(people, hands));
  if (ore && deed.outpost && !isDeep(game, deed) && leftIn(game, deed) > 0) add(ore, 'in', paceOf(deed));
  for (const bay of working(deed, at)) {
    const k = bays[bay.id];
    for (const goods of goodsIn(k.uses ?? {})) add(goods, 'out', k.uses![goods]!);
    if (bay.id === 'drill' && ore) add(ore, 'in', DRILL_RATE * shareOf(ore) * pace);
    if (k.from && k.to) { add(k.from.find((f) => f === ore) ?? k.from[0], 'out', k.takes! * pace); add(k.to, 'in', k.gives! * pace); for (const goods of goodsIn(k.also ?? {})) add(goods, 'out', k.also![goods]! * pace); }
  }
  return (Object.keys(out) as GoodsId[]).map((goods) => ({ goods, in: near0(out[goods]!.in), out: near0(out[goods]!.out), store: Math.floor(inStore(deed.gallery, goods)) }));
}
/** What people and reactors use up, next to what a plant takes in. */
export const isEaten = (goods: GoodsId) => goods === 'food' || goods === 'filters' || goods === 'cells';
/** What a base uses up before the next ship but one, in pods: what stays in store when a ship loads. */
export function keeps(game: Game, deed: Deed, stores = STORES): Stock {
  const keep: Stock = {};
  for (const { goods, in: comes, out } of flows(game, deed)) if (out > 0) {
    // Plants of ours make a part of it, and our ships bring the rest.
    const lack = Math.max(0, out - comes), feed = Math.min(lack * stores, Math.max(lack * STOCK, FEED));
    keep[goods] = isEaten(goods) ? out * stores : Math.max(comes > 0 ? out * OWN_STOCK : 0, feed);
  }
  for (const bay of deed.gallery?.bays ?? []) if (bay.ready === undefined) for (const goods of goodsIn(bays[bay.id].kit)) keep[goods] = (keep[goods] ?? 0) + bays[bay.id].kit[goods]!;
  // Parts for the next hull are put by, once there is a slip.
  if (hasBay(deed, 'slip', game.at) && !deed.gallery!.hull) for (const goods of goodsIn(HULL_KIT)) keep[goods] = (keep[goods] ?? 0) + HULL_KIT[goods]!;
  return keep;
}
/** What a base wants brought, in whole pods: parts first, then what people eat, then what the plants use and the rock has not. */
export function needs(game: Game, deed: Deed, coming: Stock = {}, stores = STORES): { goods: GoodsId; pods: number }[] {
  const keep = keeps(game, deed, stores), ins = new Map(flows(game, deed).map((f) => [f.goods, f]));
  const parts = lacking(deed);
  const rows = goodsIn(keep as Kit).flatMap((goods) => {
    const flow = ins.get(goods);
    // What it digs or makes enough of itself is not brought, but for parts.
    const own = !!flow && flow.in >= flow.out;
    const want = own ? (parts[goods] ?? 0) + inStore(deed.gallery, goods) : keep[goods]!;
    const pods = Math.ceil(want - inStore(deed.gallery, goods) - (coming[goods] ?? 0) - 1e-6);
    return pods > 0 ? [{ goods, pods }] : [];
  });
  // Filters and cells are a few pods, and food for a long loop fills a hold.
  const rank = (goods: GoodsId) => (parts[goods] ? 0 : goods === 'filters' || goods === 'cells' ? 1 : goods === 'food' ? 2 : 3);
  return rows.sort((a, b) => rank(a.goods) - rank(b.goods));
}
/** What a base can spare, in whole pods, with what lies in the bunker counted in. */
export function makes(game: Game, deed: Deed): { goods: GoodsId; pods: number }[] {
  const keep = keeps(game, deed), ore = siteOf(deed.site)?.ore, have: Stock = { ...deed.gallery?.store };
  if (ore && deed.outpost) have[ore] = (have[ore] ?? 0) + deed.outpost.pods;
  return goodsIn(have as Kit).flatMap((goods) => {
    const pods = Math.floor(have[goods]! - (keep[goods] ?? 0) + 1e-6);
    return pods > 0 ? [{ goods, pods }] : [];
  });
}
/** What one base of ours has over, and another one wants for its plants. */
export function feeds(game: Game, from: Deed, to: Deed): GoodsId[] {
  const over = new Set(flows(game, from).filter((f) => f.in > f.out).map((f) => f.goods));
  return flows(game, to).filter((f) => f.out > f.in && over.has(f.goods)).map((f) => f.goods);
}
/** What lies in a base, at list prices of the port that stands for the belt. */
export const storeWorth = (deed: Deed) => Math.round((Object.entries(deed.gallery?.store ?? {}) as [GoodsId, number][]).reduce((n, [goods, pods]) => n + pods * storePrice(goods), 0));
export const bayWorth = (deed: Deed) => (deed.gallery?.bays ?? []).filter((b) => b.ready !== undefined).reduce((n, b) => n + 250 * kitPods(bays[b.id].kit), 0);
export const bayList = bayIds.map((id) => bays[id]);
/** What a plant makes, next to what is dug. */
export const isMade = (goods: GoodsId) => bayIds.some((id) => bays[id].to === goods);
export const bayPrice = (id: BayId) => cr(goodsIn(bays[id].kit).reduce((n, goods) => n + bays[id].kit[goods]! * (listPrice('occator', goods) ?? 260), 0));
