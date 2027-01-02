import { kitWords } from './bases';
import { bayIds, type Bay, type BayId, type Gallery, type Stock, type Want } from './company-types';
import { bedUnder, leftIn, siteOf } from './claims';
import { pay } from './money';
import { bayFits, berthWorth, fullHere, liftCost, MACHINE_DAYS, machinesAt, machinesFor, onMoon, skyDate, warmth } from './moon-works';
import { cradleKit, knows, onOrder, pieces, unbegun } from './fab-pieces';
import { freePods, goodsNames, listPrice, ownPods, plantGoods, storePrice, stow, unstow } from './goods';
import { BORE_EATS, boreDay, boreOre, boreRate, tendDrill, wantsHeads } from './drill-bay';
import { digTo, isDeep, paceOf, weekly } from './outposts';
import { deepShare, sizeWords } from './rocks';
import { goodsIn, hasRoom, kitPods, type Kit } from './rooms';
import { keelKit } from './slip';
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
  /** What comes out beside it, in pods a day. When the shelf is full the rest is let go, and the plant runs on. */
  side?: Stock;
  /** What it uses up by the day, whatever is made. */
  uses?: Stock;
  /** The parts for twice the size, and then for three times. Left out: it stays as it is. */
  grow?: [Kit, Kit];
  /** How many a gallery takes of it. Left out: as many as fit. */
  most?: number;
  does: string;
}
export const bays: Record<BayId, BayKind> = {
  sun: { id: 'sun', name: 'Sun field', kit: { metals: 2, cells: 1 }, days: 2, power: 3, people: 0, grow: [{ metals: 6, cells: 3 }, { metals: 3, sheet: 6 }], does: 'Mirrors on the surface. They feed three units of power into the rock and ask for nothing.' },
  reactor: { id: 'reactor', name: 'Reactor', kit: { machinery: 2, metals: 2, electronics: 1 }, days: 6, power: 8, people: -1, uses: { cells: 0.1 }, grow: [{ machinery: 5, metals: 5, electronics: 2 }, { machinery: 4, electronics: 3, alloy: 8 }], does: 'Eight units of power. It wears out a power cell every ten days.' },
  habitat: { id: 'habitat', name: 'Habitat', kit: { metals: 2, filters: 2, food: 2 }, days: 5, power: -1, people: 6, uses: { food: 1 / 7, filters: 0.03 }, grow: [{ machinery: 2, metals: 6, filters: 5 }, { glass: 9, plastics: 6, medicine: 2 }], does: 'Six people move in. They eat a pod of food a week and go through a pod of filters in a month.' },
  greenhouse: { id: 'greenhouse', name: 'Greenhouse', kit: { machinery: 1, metals: 3, cells: 1, filters: 1 }, days: 5, power: -2, people: -1, from: ['ice', 'hydrate'], takes: 0.5, to: 'food', gives: 0.5, grow: [{ metals: 6, filters: 4, cells: 3 }, { glass: 10, plastics: 5, sheet: 2 }], does: 'Beans under lamps. One feeds twenty people.' },
  drill: { id: 'drill', name: 'Deep drill', kit: { machinery: 2, metals: 3 }, days: 5, power: -3, people: -2, grow: [{ machinery: 5, metals: 6 }, { alloy: 5, bits: 8 }], does: 'Follows the ore down. It digs two pods a day, and the ground there does not run out.' },
  still: { id: 'still', name: 'Still', kit: { machinery: 1, metals: 2 }, days: 4, power: -1, people: -1, from: ['ice', 'hydrate'], takes: 3, to: 'propellant', gives: 2, grow: [{ machinery: 3, metals: 5 }, { machinery: 3, alloy: 5 }], does: 'Water in, propellant out. Ships of ours that call here fill their tanks for nothing.' },
  smelter: { id: 'smelter', name: 'Smelter', kit: { machinery: 2, metals: 3 }, days: 6, power: -3, people: -2, from: ['iron-nickel'], takes: 4, to: 'metals', gives: 4, grow: [{ machinery: 5, metals: 7 }, { alloy: 7, drones: 4 }], does: 'Iron-nickel in, clean metals out.' },
  kiln: { id: 'kiln', name: 'Kiln', kit: { machinery: 1, metals: 1 }, days: 4, power: -2, people: -1, from: ['basalt'], takes: 3, to: 'ceramics', gives: 3, grow: [{ machinery: 3, metals: 4 }, { alloy: 4, drones: 2 }], does: 'Basalt in, heat tiles out.' },
  workshop: { id: 'workshop', name: 'Workshop', kit: { machinery: 3, metals: 2, electronics: 1 }, days: 8, power: -3, people: -2, from: ['metals'], takes: 3, to: 'machinery', gives: 2.2, grow: [{ machinery: 6, metals: 6, electronics: 2 }, { alloy: 5, bits: 5, drones: 4 }], does: 'Metals in, machinery out. Everything in the belt breaks, so it sells everywhere out here.' },
  slip: { id: 'slip', name: 'Slip', kit: { machinery: 6, metals: 8, electronics: 2 }, days: 14, power: -4, people: -3, most: 1, does: 'A hall open to space at one end. A hull can be built in it.' },
  // Plants of the second step. Each wants something another kind of rock has, so they live on what our ships bring from base to base.
  glassworks: { id: 'glassworks', name: 'Glassworks', kit: { machinery: 2, metals: 2 }, days: 5, power: -3, people: -1, from: ['basalt'], takes: 3, to: 'glass', gives: 2, grow: [{ machinery: 5, metals: 6 }, { alloy: 5, drones: 4 }], does: 'Basalt in, glass out. The sheet mill and the vat house live on it.' },
  cracker: { id: 'cracker', name: 'Cracker', kit: { machinery: 3, metals: 2 }, days: 6, power: -2, people: -1, from: ['tar'], takes: 2, to: 'plastics', gives: 2, grow: [{ machinery: 6, metals: 6 }, { glass: 6, alloy: 5, drones: 3 }], does: 'Carbon tar in, plastics out, and a smell nobody gets used to.' },
  furnace: { id: 'furnace', name: 'Alloy furnace', kit: { machinery: 3, metals: 4 }, days: 7, power: -4, people: -2, from: ['metals'], takes: 2, also: { cobalt: 0.4 }, to: 'alloy', gives: 1.6, grow: [{ machinery: 7, metals: 9 }, { alloy: 9, drones: 4 }], does: 'Metals and a little cobalt in, hard alloy out.' },
  sheetmill: { id: 'sheetmill', name: 'Sheet mill', kit: { machinery: 4, metals: 2, electronics: 2 }, days: 10, power: -2, people: -2, from: ['glass'], takes: 1.5, also: { metals: 0.5 }, to: 'sheet', gives: 1.4, grow: [{ machinery: 8, metals: 6, electronics: 3 }, { electronics: 3, alloy: 6, drones: 5 }], does: 'Glass and a little metal in, solar sheet out. The further from the sun, the more they pay.' },
  toolshop: { id: 'toolshop', name: 'Tool shop', kit: { machinery: 5, metals: 3, electronics: 1 }, days: 10, power: -3, people: -3, from: ['alloy'], takes: 1, also: { machinery: 0.5 }, to: 'bits', gives: 1.4, grow: [{ machinery: 9, metals: 6, electronics: 3 }, { electronics: 3, bits: 6, drones: 5 }], does: 'Hard alloy and machinery in, drill heads out. Every rock wears them out.' },
  vats: { id: 'vats', name: 'Vat house', kit: { machinery: 3, filters: 4, electronics: 2 }, days: 12, power: -2, people: -3, from: ['food'], takes: 0.35, also: { glass: 0.15 }, to: 'medicine', gives: 0.42, grow: [{ machinery: 6, filters: 8, electronics: 3 }, { electronics: 3, glass: 14, drones: 4 }], does: 'Grown in glass, on beans. A pod in three days, and a town waits for each.' },
  frameshop: { id: 'frameshop', name: 'Frame shop', kit: { machinery: 5, metals: 6, electronics: 1 }, days: 12, power: -4, people: -3, from: ['metals'], takes: 2.5, also: { plastics: 0.6 }, to: 'sections', gives: 1.3, grow: [{ machinery: 9, metals: 12, electronics: 2 }, { alloy: 7, sections: 7, drones: 5 }], does: 'Metals and plastics in, hull sections out. Only yards buy them.' },
  droneshop: { id: 'droneshop', name: 'Drone shop', kit: { machinery: 3, metals: 2, electronics: 4 }, days: 12, power: -2, people: -3, from: ['machinery'], takes: 1, also: { electronics: 0.2 }, to: 'drones', gives: 1, grow: [{ machinery: 6, metals: 5, electronics: 6 }, { electronics: 5, alloy: 6, drones: 7 }], does: 'Machinery and a few chips in, work drones out. They go where nobody wants to.' },
  // Only on a moon that has weight and no air (`mass-driver.ts`).
  massdriver: { id: 'massdriver', name: 'Mass driver', kit: { metals: 24, machinery: 8, electronics: 6, cells: 4 }, days: 20, power: -6, people: -1, most: 1, grow: [{ metals: 18, machinery: 8, electronics: 4 }, { alloy: 14, sections: 6, electronics: 4 }], does: 'Magnets throw the ore up to the port. No ship, no fuel, and no end to it.' },
  // A digger of another kind: `drill-bay.ts` says what it reaches.
  deepbore: { id: 'deepbore', name: 'Deep bore', kit: { machinery: 6, metals: 5 }, days: 12, power: -5, people: -3, uses: { bits: BORE_EATS }, most: 1, grow: [{ machinery: 7, metals: 8 }, { alloy: 9, bits: 8, drones: 4 }], does: 'Through the bed, to ore a shaft cannot reach. It goes through a pod of drill heads in a month.' },
  // Fuel in earnest, next to the still, which stays the small man’s plant.
  refinery: { id: 'refinery', name: 'Fuel refinery', kit: { machinery: 6, metals: 8, electronics: 2 }, days: 12, power: -5, people: -3, from: ['ice', 'hydrate', 'methane'], takes: 6, to: 'propellant', gives: 4.7, side: { oxygen: 1.3 }, grow: [{ machinery: 10, metals: 14, electronics: 3 }, { alloy: 10, electronics: 4, drones: 5 }], does: 'Ice in, propellant out, and the oxygen an engine leaves over. Or heavy ice and helium-3 in, and fuel pellets out.' },
  tankfarm: { id: 'tankfarm', name: 'Tank farm', kit: { machinery: 2, metals: 8, electronics: 1 }, days: 8, power: -1, people: -1, most: 1, grow: [{ machinery: 4, metals: 14 }, { metals: 10, alloy: 8, drones: 3 }], does: 'Spheres on the surface for four hundred pods more of each fuel, and a hose for whoever comes by.' },
  // Ilmenite is iron, titanium and oxygen, about a third of each by weight, so a plant that splits it makes three things at once.
  separator: { id: 'separator', name: 'Separator', kit: { machinery: 5, metals: 4, cells: 2 }, days: 9, power: -4, people: -2, from: ['ilmenite'], takes: 3, to: 'titanium', gives: 1, side: { oxygen: 1, metals: 1 }, grow: [{ machinery: 9, metals: 8, cells: 3 }, { alloy: 8, titanium: 6, drones: 4 }], does: 'Black sand in. Titanium, iron and something to breathe out, a third of each.' },
  crystals: { id: 'crystals', name: 'Crystal house', kit: { machinery: 4, metals: 2, cells: 2 }, days: 10, power: -4, people: -1, from: ['basalt'], takes: 3, to: 'silicon', gives: 1, grow: [{ machinery: 7, metals: 4, cells: 3 }, { glass: 8, titanium: 5, drones: 3 }], does: 'Basalt in, silicon out, pulled from the melt one slow crystal at a time.' },
  chipworks: { id: 'chipworks', name: 'Chip works', kit: { machinery: 8, filters: 6, glass: 6, electronics: 12 }, days: 20, power: -5, people: -4, from: ['silicon'], takes: 1, also: { plastics: 0.2 }, to: 'electronics', gives: 0.75, grow: [{ machinery: 8, filters: 10, electronics: 10 }, { titanium: 10, electronics: 14, drones: 8 }], does: 'Silicon and a little plastic in, electronics out. The cleanest room in the belt, and the dearest.' },
};
/** What a bay does at each size, and the light and hands it asks for: more work for each of them, and no new place in the rock. */
export const SIZES = [1, 2, 3] as const, ASKS = [1, 1.5, 2] as const;
/** Days to enlarge it, next to the days it took to cut. */
const GROWS = [1.5, 2.5] as const;
export const growDays = (id: BayId, level: 0 | 1) => Math.ceil(bays[id].days * GROWS[level]);
const scaled = (stock: Stock | undefined, by: number) => stock && (Object.fromEntries((Object.entries(stock) as [GoodsId, number][]).map(([goods, pods]) => [goods, pods * by])) as Stock);
const sized = Object.fromEntries(bayIds.map((id) => [id, SIZES.map((by, level): BayKind => {
  const k = bays[id], ask = (n: number) => (n < 0 ? -Math.ceil(-n * ASKS[level]) : n * by);
  return { ...k, power: ask(k.power), people: ask(k.people), takes: k.takes && k.takes * by, gives: k.gives && k.gives * by, side: scaled(k.side, by), also: scaled(k.also, by), uses: scaled(k.uses, by) };
})])) as Record<BayId, BayKind[]>;
/** How often a bay was enlarged by a moment. */
export const levelOf = (bay: Bay, at: number): 0 | 1 | 2 => ((bay.level ?? 0) + (bay.more?.ready !== undefined && bay.more.ready <= at ? 1 : 0)) as 0 | 1 | 2;
/** What a bay is at its size. */
export const kindOf = (bay: Bay, at: number): BayKind => (bay.press ? pressed : sized[bay.id])[levelOf(bay, at)];
/** A refinery that presses pellets, at each size. */
const pressed = SIZES.map((by, level): BayKind => ({ ...sized.refinery[level], from: ['deuterium'], takes: 0.12 * by, also: { helium3: 0.18 * by }, to: 'reactor-fuel', gives: 0.3 * by, side: undefined }));
/** What comes out of a plant for what goes in: methane is fuel as it is, and has no oxygen to leave over. */
const yields = (k: BayKind, from: GoodsId | undefined) => (from === 'methane' ? { gives: k.takes!, side: {} } : { gives: k.gives!, side: k.side ?? {} });
export const kindAt = (id: BayId, level: 0 | 1 | 2): BayKind => sized[id][level];
/** The same on the ground it stands on: a moon gives less light, or takes fewer people. With a date, as it is on that day. */
const kindHere = (deed: Deed, bay: Bay, at: number, jd?: number): BayKind => onMoon(deed.site, kindOf(bay, at), jd);
/** The parts a bay still waits for: those it is cut with, or those for its next size. */
export const waitsFor = (bay: Bay): Kit | undefined => (bay.ready === undefined ? bays[bay.id].kit : bay.more && bay.more.ready === undefined && bay.level !== 2 ? bays[bay.id].grow?.[bay.level ?? 0] : undefined);
/** Pods a day from a deep drill, where the ore is not a rare one. */
export const DRILL_RATE = 2;
/** Pods of one kind a base keeps, and with a vault. A plant stops when its shelf is full. */
export const SHELF = 120;
export const SHELF_VAULT = 240;
/** People it takes for a base to be a town, and what its dock then earns a day from ships that are not ours. */
export const TOWN = 12;
export const DOCKING = 35;
/** Days of food, filters and cells a line brings where they are cheap, and where only an outfitter has them, and days of ore and metal for the plants. */
export const STORES = 150, STORES_DEAR = 30;
const STOCK = 40, OWN_STOCK = 8;
/** Pods of a light input a ship brings at once, when that lasts longer than those days. */
const FEED = 60;

/** How many bays a rock has the size for. */
export const galleryFor = (metres: number) => (metres < 180 ? 3 : metres < 350 ? 5 : metres < 1_000 ? 8 : metres < 5_000 ? 12 : metres < 15_000 ? 16 : 20);
const near0 = (n: number) => Math.round(n * 1000) / 1000;
export const inStore = (g: Gallery | undefined, goods: GoodsId) => g?.store[goods] ?? 0;
/** Whether a store has all of a kit. */
export const covers = (store: Stock, kit: Kit) => goodsIn(kit).every((goods) => (store[goods] ?? 0) >= kit[goods]!);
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
export const peopleIn = (deed: Deed, at: number) => working(deed, at).reduce((n, b) => n + (b.id === 'habitat' ? kindHere(deed, b, at).people : 0), 0);
export const isTown = (deed: Deed, at: number) => peopleIn(deed, at) >= TOWN;
export const baseName = (deed: Deed) => deed.gallery?.name ?? siteOf(deed.site)?.name ?? 'the rock';
export const shelf = (deed: Deed, goods?: GoodsId) => (hasRoom(deed, 'vault') ? SHELF_VAULT : SHELF) + (goods && farmGoods.includes(goods) ? farmRoom(deed) : 0);
/** What the spheres of a tank farm take, and how many pods of each at its first size. */
export const farmGoods: readonly GoodsId[] = ['propellant', 'oxygen', 'methane'];
export const FARM = 400;
export const farmRoom = (deed: Deed) => (deed.gallery?.bays ?? []).reduce((n, b) => n + (b.id === 'tankfarm' && b.ran !== undefined ? FARM * SIZES[b.level ?? 0] : 0), 0);
/** A pod of pellets does for a reactor what so many power cells do: most of a year. */
export const PELLET_CELLS = 36;

// ── Orders ─────────────────────────────────────────────────────────────

/** Why no bay can be ordered for a base, or nothing. */
export function bayHold(game: Game, site: string, id: BayId): string | undefined {
  const deed = deedAt(game, site), rock = deed && bedUnder(deed);
  if (!game.company) return 'The company comes first. The registrar at Occator Exchange enters it.';
  if (!deed || !rock) return 'A gallery is cut in a rock of our own.';
  if (!hasRoom(deed, 'shaft')) return 'The shaft comes first.';
  const begun = deed.gallery?.bays ?? [];
  if (begun.length >= galleryFor(rock.metres)) return fullHere(site) ?? 'A rock of ' + sizeWords(rock.metres) + ' has no room for more bays.';
  const unfit = bayFits(site, id);
  if (unfit) return unfit;
  if (id === 'chipworks' && !knows(game, 'chips')) return 'Nobody here has the masks for a chip. The drawings come first.';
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
  if (bay.ready !== undefined && bay.more && bay.more.ready === undefined)
    return did(swap(game, { ...deed, gallery: { ...deed.gallery!, bays: deed.gallery!.bays.map((b) => (b === bay ? { ...b, more: undefined } : b)) } }), 'The ' + bays[bay.id].name.toLowerCase() + ' stays as it is.');
  if (bay.ready !== undefined) return no('The drill is in the rock already.');
  return did(swap(game, { ...deed, gallery: { ...deed.gallery!, bays: deed.gallery!.bays.filter((b) => b !== bay) } }), bays[bay.id].name + ' is off the list.');
}
/** Why a bay cannot be made larger, or nothing. */
export function growHold(game: Game, site: string, index: number): string | undefined {
  const bay = deedAt(game, site)?.gallery?.bays[index];
  if (!bay || !bays[bay.id].grow) return 'There is nothing to enlarge there.';
  if (!opened(bay, game.at)) return 'It has to be open first.';
  if (bay.more && !(bay.more.ready! <= game.at)) return 'It is being enlarged already.';
  if (levelOf(bay, game.at) > 1) return 'Any larger, and the roof comes down.';
}
/** Order a bay twice or three times the size. It works on at the old one until the new part is open. */
export function growBay(game: Game, site: string, index: number): Did {
  const hold = growHold(game, site, index);
  if (hold) return no(hold);
  const deed = grown(deedAt(game, site)!, game.at), bay = deed.gallery!.bays[index];
  const next = begin({ ...deed, gallery: { ...deed.gallery!, bays: deed.gallery!.bays.map((b) => (b === bay ? { ...b, more: {} } : b)) } }, game.at);
  const { ready } = next.gallery!.bays[index].more!, name = bays[bay.id].name.toLowerCase();
  return did(swap(game, next), 'A larger ' + name + ' for ' + baseName(deed) + '. ' + (ready ? 'The parts are in store. It is open in ' + daysOf(growDays(bay.id, (bay.level ?? 0) as 0 | 1)) + '.' : 'It is cut as soon as its parts are there: ' + kitWords(lacking(next)) + '.'));
}
/** Bays that were enlarged by a moment are so for good. */
export function grown(deed: Deed, t: number): Deed {
  const g = deed.gallery, done = (b: Bay) => b.more?.ready !== undefined && b.more.ready <= t;
  return g?.bays.some(done) ? { ...deed, gallery: { ...g, bays: g.bays.map(({ more, ...b }) => (done({ ...b, more }) ? { ...b, level: levelOf({ ...b, more }, t) as 1 | 2 } : more ? { ...b, more } : b)) } } : deed;
}
/** Let a plant stand still, or go on. Light and people are never turned off. */
export const canRest = (id: BayId) => !!bays[id].to || id === 'drill' || id === 'massdriver' || id === 'deepbore';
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
  const fuel = liftCost(site, take), paid = fuel ? pay(game, 'Fuel', 'Fuel to lift cargo off ' + s.name, fuel) : did(game);
  if ('no' in paid) return paid;
  return did(swap({ ...paid.game, hold: stow(game.hold, goods, take) }, { ...deed, gallery: { ...deed.gallery, store: put(deed.gallery.store, goods, -take) } }), podWords(goods, take) + ' aboard' + (fuel ? ', for ' + cr(fuel) + ' of fuel.' : '.'));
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
  for (const bay of deed.gallery?.bays ?? []) { const kit = waitsFor(bay) ?? {}; for (const goods of goodsIn(kit)) want[goods] = (want[goods] ?? 0) + kit[goods]!; }
  const lacks: Kit = {};
  for (const goods of goodsIn(want)) {
    const pods = Math.ceil(want[goods]! - inStore(deed.gallery, goods));
    if (pods > 0) lacks[goods] = pods;
  }
  return lacks;
}
/** Start on the first bay whose parts are there, new or larger, unless one is being cut. */
export function begin(deed: Deed, t: number): Deed {
  const g = deed.gallery;
  if (!g || g.bays.some((b) => (b.ready !== undefined && b.ready > t) || (b.more?.ready !== undefined && b.more.ready > t))) return deed;
  const bay = g.bays.find((b) => { const kit = waitsFor(b); return kit && goodsIn(kit).every((goods) => inStore(g, goods) >= kit[goods]!); });
  if (!bay) return deed;
  const kit = waitsFor(bay)!;
  let store = g.store;
  for (const goods of goodsIn(kit)) store = put(store, goods, -kit[goods]!);
  const cut: Bay = bay.ready === undefined ? { ...bay, ready: t + bays[bay.id].days * DAY } : { ...bay, more: { ready: t + growDays(bay.id, (bay.level ?? 0) as 0 | 1) * DAY } };
  return { ...deed, gallery: { ...g, store, bays: g.bays.map((b) => (b === bay ? cut : b)) } };
}

// ── A day ──────────────────────────────────────────────────────────────

/** Light and hands on a day, with the store as it is. With a date, a sun field on a moon has the light of that day, and otherwise that of a month. */
export function balance(deed: Deed, at: number, jd?: number) {
  const open = working(deed, at);
  const sum = (pick: (k: BayKind) => number) => open.reduce((n, b) => n + Math.max(0, pick(kindHere(deed, b, at, jd))), 0);
  const cold = open.some((b) => b.id === 'reactor') && inStore(deed.gallery, 'cells') <= 0 && inStore(deed.gallery, 'reactor-fuel') <= 0;
  const light = warmth(deed) + sum((k) => k.power) - (cold ? open.reduce((n, b) => n + (b.id === 'reactor' ? kindOf(b, at).power : 0), 0) : 0);
  const people = sum((k) => k.people), hands = sum((k) => -k.people);
  // In the belts of Jupiter machines stand in for the people who may not be there.
  return { light, lightWant: sum((k) => -k.power), people, hands, cold, machines: machinesAt(deed, hands - people) };
}
/** Pods a day a deep drill follows down at its size. */
const digs = (site: string, bay: Bay, ore: GoodsId, at: number) => DRILL_RATE * deepShare(site, ore) * SIZES[levelOf(bay, at)];
const share = (have: number, want: number) => (want > 0 ? Math.min(1, have / want) : 1);

/** One whole day of a base, up to the moment it ends. `lifted`: pieces of an order that were done that day. */
export function dayAt(game: Game, deed: Deed, t: number): { deed: Deed; docking: number; lifted?: number } {
  let next = digTo(game, deed, t);
  if (next.gallery) next = tendDrill(next, shelf(next));
  if (!next.gallery) return { deed: next, docking: 0 };
  const noon = t - DAY / 2, open = working(next, noon);
  const b = balance(next, noon, skyDate(game, noon));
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
    const want = open.reduce((n, bay) => n + (kindHere(next, bay, noon).uses?.[goods] ?? 0), 0);
    if (!want) return 1;
    if (goods === 'cells' && inStore(g, 'reactor-fuel') > 0) { g = { ...g, store: put(g.store, 'reactor-fuel', -want / PELLET_CELLS) }; return 1; }
    const have = inStore(g, goods);
    g = { ...g, store: put(g.store, goods, -Math.min(have, want)) };
    if (have < want) short.push(goods);
    return have < want ? 0.5 : 1;
  };
  const fit = Math.min(eat('food'), eat('filters'));
  eat('cells');
  const light = share(b.light, b.lightWant), hands = share(b.people * fit + b.machines.hands, b.hands);
  if (b.machines.pods) g = { ...g, store: put(g.store, 'drones', -b.machines.pods / MACHINE_DAYS) };
  if (light < 1) short.push('power');
  if (b.people + b.machines.hands < b.hands) short.push('people');
  const pace = Math.min(light, hands), ran = new Map<Bay, number>();
  // What an order waits for is not fed to a plant.
  const held = cradleKit(game, g), free = (goods: GoodsId) => Math.max(0, (g.store[goods] ?? 0) - (held[goods] ?? 0));
  let lifted = 0;
  for (const bay of open) {
    const k = kindHere(next, bay, noon);
    const on = onOrder(g, bay.id) ? g.cradle!.laid ?? (unbegun(game, g.cradle!.order) > lifted && covers(g.store, pieces[g.cradle!.piece].kit) ? 0 : undefined) : undefined;
    if (on !== undefined) {
      // The parts go onto the cradle whole, and then it is a matter of days. Until they are there it makes its own goods.
      const { laid, ...cradle } = g.cradle!, { kit, days } = pieces[cradle.piece], now = near0(on + (pace * SIZES[levelOf(bay, noon)]) / days);
      const store = laid === undefined ? goodsIn(kit).reduce((left, goods) => put(left, goods, -kit[goods]!), g.store) : g.store;
      if (now >= 1) lifted++;
      ran.set(bay, pace);
      g = { ...g, store, cradle: now >= 1 ? cradle : { ...cradle, laid: now } };
    } else if (bay.id === 'drill' && ore) {
      const rate = digs(deed.site, bay, ore, noon), dug = Math.min(rate * pace, Math.max(0, most - (g.store[ore] ?? 0)));
      g = { ...g, store: put(g.store, ore, dug) };
      ran.set(bay, dug / rate);
    } else if (bay.id === 'deepbore') {
      const day = boreDay(g, deed.site, SIZES[levelOf(bay, noon)], pace, most);
      g = { ...g, store: day.store };
      ran.set(bay, day.ran);
    } else if (k.from && k.to) {
      const goods = k.from.find((f) => free(f) + (f === ore ? pods : 0) >= 0.01);
      const { gives, side } = yields(k, goods), room = Math.max(0, shelf(next, k.to) - (g.store[k.to] ?? 0)) / gives;
      let run = goods ? Math.min(pace, room) : 0;
      if (goods) {
        const need = run * k.takes!;
        // What the shelf lacks comes out of the bunker, by the whole pod.
        if (goods === ore && (g.store[goods] ?? 0) < need) {
          const lift = Math.min(pods, Math.ceil(need - (g.store[goods] ?? 0)));
          pods -= lift;
          g = { ...g, store: put(g.store, goods, lift) };
        }
        run = Math.min(run, free(goods) / k.takes!, ...goodsIn(k.also ?? {}).map((more) => free(more) / k.also![more]!));
        let store = put(g.store, goods, -run * k.takes!);
        for (const more of goodsIn(k.also ?? {})) store = put(store, more, -run * k.also![more]!);
        for (const extra of goodsIn(side)) store = put(store, extra, Math.min(run * side[extra]!, Math.max(0, shelf(next, extra) - (store[extra] ?? 0))));
        g = { ...g, store: put(store, k.to, run * gives) };
      }
      ran.set(bay, run);
    } else ran.set(bay, k.power < 0 ? light : 1);
  }
  g = { ...g, short: short.length ? short : undefined, bays: g.bays.map((bay) => (ran.has(bay) ? { ...bay, ran: near0(ran.get(bay)!) } : bay)) };
  // A full bunker that gives way digs on from here.
  const o = next.outpost;
  if (o && pods !== o.pods) next = { ...next, outpost: { ...o, pods, at: Math.max(o.at, t - DAY) } };
  return { deed: begin(grown({ ...next, gallery: g }, t), t), docking: isTown(next, t) ? DOCKING * berthWorth(deed.site) : 0, ...(lifted ? { lifted } : {}) };
}

// ── What a line reads ──────────────────────────────────────────────────

/** Pods a day that come and go at a base when everything runs, for the page and for the lines. A plant on an order counts as if it made its own goods, so that our ships go on bringing them; `today` leaves it out. */
export function flows(game: Game, deed: Deed, today = false) {
  const at = game.at, out: Partial<Record<GoodsId, { in: number; out: number }>> = {};
  const add = (goods: GoodsId, way: 'in' | 'out', n: number) => { const row = (out[goods] ??= { in: 0, out: 0 }); row[way] += n; };
  const ore = siteOf(deed.site)?.ore, { light, lightWant, people, hands, machines } = balance(deed, at);
  const pace = Math.min(share(light, lightWant), share(people + machines.hands, hands));
  const drones = machinesFor(deed.site, hands - people);
  if (drones) add('drones', 'out', drones / MACHINE_DAYS);
  if (ore && deed.outpost && !isDeep(game, deed) && leftIn(game, deed) > 0) add(ore, 'in', deed.outpost.drill ? weekly(game, deed) / 7 : paceOf(deed));
  for (const bay of working(deed, at)) {
    const k = kindHere(deed, bay, at);
    for (const goods of goodsIn(k.uses ?? {})) add(...(goods === 'cells' && inStore(deed.gallery, 'reactor-fuel') > 0 ? ['reactor-fuel' as const, 'out' as const, k.uses![goods]! / PELLET_CELLS] as const : [goods, 'out' as const, k.uses![goods]!] as const));
    if (bay.id === 'drill' && ore) add(ore, 'in', digs(deed.site, bay, ore, at) * pace);
    if (bay.id === 'deepbore') add(boreOre(deed.site)!, 'in', boreRate(deed.site, SIZES[levelOf(bay, at)]) * pace);
    if (k.from && k.to && !(today && onOrder(deed.gallery, bay.id) && deed.gallery!.cradle!.laid !== undefined)) { const from = k.from.find((f) => f === ore) ?? (bay.id === 'refinery' ? k.from.find((f) => inStore(deed.gallery, f) > 1) : undefined) ?? k.from[0], { gives, side } = yields(k, from); add(from, 'out', k.takes! * pace); add(k.to, 'in', gives * pace); for (const goods of goodsIn(side)) add(goods, 'in', side[goods]! * pace); for (const goods of goodsIn(k.also ?? {})) add(goods, 'out', k.also![goods]! * pace); }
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
  for (const bay of deed.gallery?.bays ?? []) { const kit = waitsFor(bay) ?? {}; for (const goods of goodsIn(kit)) keep[goods] = (keep[goods] ?? 0) + kit[goods]!; }
  // Machines that work are not cargo.
  const { hands, people } = balance(deed, game.at), crew = machinesFor(deed.site, hands - people);
  if (crew) keep.drones = (keep.drones ?? 0) + crew;
  if (wantsHeads(deed)) keep.bits = (keep.bits ?? 0) + 1;
  // And so are those for the next piece of an order.
  const order = cradleKit(game, deed.gallery);
  for (const goods of goodsIn(order)) keep[goods] = (keep[goods] ?? 0) + order[goods]!;
  // Parts for the next hull are put by, once there is a slip.
  if (hasBay(deed, 'slip', game.at)) {
    const kit = keelKit(deed.gallery!);
    for (const goods of goodsIn(kit)) keep[goods] = (keep[goods] ?? 0) + kit[goods]!;
  }
  return keep;
}
/** What a base wants brought, in whole pods: parts first, then what people eat, then what the plants use and the rock has not. */
export function needs(game: Game, deed: Deed, coming: Stock = {}, stores = STORES): { goods: GoodsId; pods: number }[] {
  const keep = keeps(game, deed, stores), ins = new Map(flows(game, deed).map((f) => [f.goods, f]));
  const parts = lacking(deed), order = cradleKit(game, deed.gallery);
  const rows = goodsIn(keep as Kit).flatMap((goods) => {
    const flow = ins.get(goods);
    // What it digs or makes enough of itself is not brought, but for parts.
    const own = !!flow && flow.in >= flow.out;
    const want = own ? (parts[goods] ?? 0) + inStore(deed.gallery, goods) : keep[goods]!;
    const pods = Math.ceil(want - inStore(deed.gallery, goods) - (coming[goods] ?? 0) - 1e-6);
    return pods > 0 ? [{ goods, pods }] : [];
  });
  // Filters and cells are a few pods, and food for a long loop fills a hold.
  const rank = (goods: GoodsId) => (parts[goods] || order[goods] ? 0 : goods === 'filters' || goods === 'cells' ? 1 : goods === 'food' ? 2 : 3);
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
  return [...new Set([...flows(game, to).filter((f) => f.out > f.in).map((f) => f.goods), ...goodsIn(lacking(to))])].filter((goods) => over.has(goods));
}
/** What lies in a base, at list prices of the port that stands for the belt. */
export const storeWorth = (deed: Deed) => Math.round((Object.entries(deed.gallery?.store ?? {}) as [GoodsId, number][]).reduce((n, [goods, pods]) => n + pods * storePrice(goods), 0));
export const bayWorth = (deed: Deed) => (deed.gallery?.bays ?? []).filter((b) => b.ready !== undefined).reduce((n, b) => n + 250 * (kitPods(bays[b.id].kit) + (bays[b.id].grow ?? []).slice(0, (b.level ?? 0) + (b.more?.ready === undefined ? 0 : 1)).reduce((m, kit) => m + kitPods(kit), 0)), 0);
export const bayList = bayIds.map((id) => bays[id]);
/** What a plant makes, next to what is dug. */
export const isMade = (goods: GoodsId) => goods === 'reactor-fuel' || bayIds.some((id) => bays[id].to === goods || !!bays[id].side?.[goods]);
/** What parts cost about, in the belt. */
const kitSum = (kit: Kit) => goodsIn(kit).reduce((n, goods) => n + kit[goods]! * (listPrice('occator', goods) ?? (plantGoods.includes(goods) ? storePrice(goods) : 260)), 0);
const kitCost = (kit: Kit) => cr(kitSum(kit));
/** The same as a number, for who pays for a bay with us. */
export const bayCost = (id: BayId) => kitSum(bays[id].kit);
export const bayPrice = (id: BayId) => kitCost(bays[id].kit);
export const growPrice = (id: BayId, level: 0 | 1) => kitCost(bays[id].grow![level]);
