import { glut, goodsNames, quoteBuy, quoteSell, sellsHere } from './goods';
import { daysAboard } from './harbour';
import { sparePods } from './larder';
import { detailOf, dressOf, fillerOf, freightOf, openLots, propOf, type Framing, type KitFile } from './port-kit';
import { sheet } from './upgrades';
import { towns } from './towns';
import { cr, pick, roll, type Game, type TownId } from './types';

export interface Decoration {
  asset: KitFile;
  /** Centre of the baseline and width in percent of the ground. */
  x: number;
  y: number;
  width: number;
}

/** Show a delivery first, then goods recently sold, wanted cargo or local produce.
 * A charge, a visit to a counter or a reload must never reshuffle the port. */
export function marketCargo(id: TownId, game: Game, berth: string) {
  const town = towns[id];
  const trade = [...town.sells, ...town.wants].sort((a, b) => glut(game, id, b) - glut(game, id, a));
  const delivery = game.jobs.find((job) => job.loaded ? job.to === id : job.from === id);
  if (delivery) return delivery.goods ?? 'luggage';
  if (glut(game, id, trade[0]) > 0) return trade[0];
  const aboard = town.wants.find((goods) => sparePods(game, id, goods));
  if (aboard) return aboard;
  const stock = town.sells.filter((goods) => glut(game, id, goods) >= 0);
  return pick(stock.length ? stock : town.sells, id, berth, game.seed, game.call?.since ?? 0);
}

/** The lift quotes one pod at the counter's current price. Offer to sell
 * uncommitted cargo first, then show a local good from the quay. */
export function exchangeNotice(id: TownId, game: Game, berth: string) {
  const sale = towns[id].wants.find((goods) => sparePods(game, id, goods));
  if (sale) return 'Sell ' + goodsNames[sale].toLowerCase() + ' · ' + cr(quoteSell(game, id, sale, 1)!) + '/pod';
  const cargo = marketCargo(id, game, berth);
  const stock = cargo !== 'luggage' && sellsHere(id, cargo) ? cargo : towns[id].sells[0];
  return 'Buy ' + goodsNames[stock].toLowerCase() + ' · ' + cr(quoteBuy(game, id, stock, 1)!) + '/pod';
}

/** A local object at each port, plus a visible cue to urgent work. */
export function serviceDetail(game: Game, id: TownId) {
  if (daysAboard(game) < 1) return 'rations';
  if (towns[id].places.includes('yard') && game.hull < sheet(game).hullPoints * 0.6) return 'repairs';
  if (game.signal || game.jobs.some((j) => j.loaded ? j.to === id : j.from === id)) return 'mail';
}

const shifts = [
  ['walkers-a', 'lamp', 'bench', 'cart'],
  ['walkers-b', 'lamp-string', 'notice-stand', 'pods'],
  ['railing', 'planter', 'drum', 'crates'],
] as const;

export function decorations(id: TownId, framing: Framing, game: Game, berth: string): Decoration[] {
  const cargo = freightOf(marketCargo(id, game, berth));
  const shift = Math.floor(roll('street', id, berth, game.seed, game.call?.since ?? 0) * shifts.length);
  const [traffic, light, rest, load] = shifts[shift];
  const urgent = serviceDetail(game, id);
  const local = detailOf(id);
  const equipment = urgent ? detailOf(urgent) : propOf(rest);
  const tall = framing === 'tall';
  const empty = openLots(id, framing);
  const details: Decoration[] = [];
  if (empty.length) {
    const lot = empty[empty.length - 1];
    details.push({ asset: fillerOf(dressOf[id]), x: lot.x, y: lot.y, width: (tall ? 38 : 20) * lot.size });
  }
  if (empty.length === 2) {
    const lot = empty[0];
    details.push({ asset: propOf(load), x: lot.x, y: lot.y, width: tall ? 20 : 10 });
  }
  // Keep the walkways and the gap between posts clear of the buttons.
  return details.concat(tall ? [
    { asset: propOf(traffic), x: 50, y: 38, width: 12 },
    { asset: local, x: 50, y: 59, width: 11 },
    { asset: cargo, x: 50, y: 83, width: 11 },
    { asset: equipment, x: 17, y: 92, width: 12 },
    { asset: propOf(light), x: 83, y: 92, width: 11 },
  ] : [
    { asset: propOf(traffic), x: 37, y: 42, width: 8 },
    { asset: propOf(light), x: 63, y: 42, width: 7 },
    { asset: cargo, x: 37, y: 80, width: 8 },
    { asset: local, x: 63, y: 80, width: 7 },
    { asset: equipment, x: 90, y: 81, width: 7 },
    { asset: propOf(load), x: 10, y: 81, width: 8 },
  ]);
}
