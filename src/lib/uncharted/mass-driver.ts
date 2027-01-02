import { baseName, makes, put, swap } from './bays';
import { siteOf } from './claims';
import { enter } from './company-books';
import type { GoodsId, TownId } from './types';
import { digTo } from './outposts';
import { glut, marketPrice, push, wantsHere } from './goods';
import { bulkGoods, laneSale, made } from './lines';
import { moonOf } from './moon-sites';
import { openBay } from './moon-works';
import { fed } from './powers-standing';
import { townOn } from './towns';
import { did, no, type Deed, type Did, type Game } from './types';

// A mass driver: three kilometres of rail on the ground of a moon, and a coil
// every few metres. It throws a pod at the speed the moon lets go at, and a
// tender of the port catches it. It is for a moon with weight and without air.
// Where nothing weighs anything there is nothing to save, and in the air of
// Titan a pod would burn.
//
// It costs more than any other bay and six units of power a day. For that no
// ship, no crew and no fuel stands between the drill and the port. What it
// does not have is a second buyer: everything it throws lands at the one port
// over it, and the price there gives way. A ship goes where the price is good.

/** Pods a day it throws at its first size, and what the port keeps for catching them. */
export const THROW = 6, CATCHER = 0.12;
const SIZE = [1, 2, 3] as const;
/** Pods a day one can throw, with the power it had yesterday. */
export const throwsOf = (deed: Deed, at: number) => {
  const bay = openBay(deed, 'massdriver', at);
  return bay ? THROW * SIZE[bay.level ?? 0] * (bay.ran ?? 1) : 0;
};
/** The port it throws to. */
export const catcherOf = (deed: Deed) => { const near = moonOf(deed.site)?.near; return near && townOn(near); };
/** What the port pays for so many pods out of its net. */
export const caughtFor = (game: Game, town: TownId, goods: GoodsId, pods: number) => Math.round(laneSale(game, town, goods, pods) * (1 - CATCHER));

/** One day of throwing: what the base can spare, the dearest first, as far as the rails go. */
function throwFrom(game: Game, old: Deed, t: number): Game {
  const bay = openBay(old, 'massdriver', t), town = catcherOf(old)?.id;
  if (!bay || !town || bay.aim === 'ships') return game;
  let deed = digTo(game, old, t), next: Game = { ...game, at: t }, left = Math.floor(throwsOf(old, t) + 1e-6), pods = 0, cr = 0;
  const spare = makes(next, deed).filter((row) => bulkGoods.includes(row.goods) && wantsHere(town, row.goods));
  const worth = (goods: GoodsId) => caughtFor(next, town, goods, 1);
  for (const row of spare.sort((a, b) => worth(b.goods) - worth(a.goods))) {
    const n = Math.min(left, row.pods);
    if (n < 1) break;
    const got = caughtFor(next, town, row.goods, n), shelf = Math.min(n, Math.floor((deed.gallery!.store[row.goods] ?? 0) + 1e-6)), o = deed.outpost;
    deed = { ...deed, gallery: { ...deed.gallery!, store: put(deed.gallery!.store, row.goods, -shelf) }, ...(n > shelf && o ? { outpost: { ...o, pods: o.pods - (n - shelf), at: Math.max(o.at, t) } } : {}) };
    next = fed(made(enter({ ...next, glut: push(next, town, row.goods, n / 4) }, 'sold', got, t), row.goods, n), town, row.goods, n);
    left -= n;
    pods += n;
    cr += got;
  }
  deed = { ...deed, gallery: { ...deed.gallery!, bays: deed.gallery!.bays.map((b) => (b.id === 'massdriver' ? { ...b, threw: { pods, cr } } : b)) } };
  return { ...swap(next, deed), at: game.at };
}
/** Every mass driver of ours throws what its day’s power is good for. */
export const thrown = (game: Game, t: number): Game => game.deeds.reduce((next, deed) => (deed.gallery?.bays.some((b) => b.id === 'massdriver') ? throwFrom(next, deed, t) : next), game);

/** Aim it at the port, which buys what comes in, or put the ore into orbit for ships of ours. */
export function aimDriver(game: Game, site: string, aim: 'port' | 'ships'): Did {
  const deed = game.deeds.find((d) => d.site === site), bay = deed && openBay(deed, 'massdriver', game.at), town = deed && catcherOf(deed);
  if (!deed || !bay || !town) return no('No mass driver stands there yet.');
  const bays = deed.gallery!.bays.map((b) => { if (b !== bay) return b; const { aim: _, ...rest } = b; return aim === 'ships' ? { ...rest, aim } : rest; });
  return did(swap(game, { ...deed, gallery: { ...deed.gallery!, bays } }), aim === 'ships'
    ? baseName(deed) + ' throws for our own ships now. They load in orbit, in half the time, and no ore is lifted on fuel.'
    : baseName(deed) + ' throws to ' + town.name + ' now, and ' + town.name + ' buys what it catches.');
}
/** What a mass driver does on a day like this one, for the page. */
export function driverWords(game: Game, deed: Deed) {
  const bay = openBay(deed, 'massdriver', game.at), town = catcherOf(deed);
  if (!bay || !town) return;
  const ore = siteOf(deed.site)!.ore, list = marketPrice(game, town.id, ore) ?? 0, now = list ? caughtFor(game, town.id, ore, 1) : 0;
  return { town: town.name, ships: bay.aim === 'ships', most: throwsOf(deed, game.at), threw: bay.threw, ore, now, low: glut(game, town.id, ore) > 6 };
}
