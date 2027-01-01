import type { WayStation } from './anchorages';
import { haggle } from './crew';
import { deliverPods, freePods, goodsNames, ownPods, purchasePods } from './goods';
import { daysOf, cr, DAY, did, no, type Did, type Game, type GoodsId } from './types';
import { keepSay, leaving } from './way-station';

// The counter of a way station that has one. It is no exchange: a few goods at
// one price, and so many pods in ten days. What is sold out is sold out.

export const RESTOCK = 10 * DAY;
const period = (game: Pick<Game, 'at'>) => Math.floor(game.at / RESTOCK);
const keyOf = (stop: WayStation, goods: GoodsId) => stop.id + '/' + goods;
const moved = (game: Game, stop: WayStation, goods: GoodsId) =>
  game.counters?.period === period(game) ? (game.counters.moved[keyOf(stop, goods)] ?? 0) : 0;
function count(game: Game, stop: WayStation, goods: GoodsId, pods: number): Game['counters'] {
  const now = game.counters?.period === period(game) ? game.counters.moved : {};
  return { period: period(game), moved: { ...now, [keyOf(stop, goods)]: moved(game, stop, goods) + pods } };
}
/** Days until the counter has everything again. */
export const restockDays = (game: Pick<Game, 'at'>) => Math.ceil(((period(game) + 1) * RESTOCK - game.at) / DAY);

export interface Line {
  goods: GoodsId;
  name: string;
  why: string;
  /** Credits a pod, with what our officer talks off or on. */
  price: number;
  /** Pods they still have, or still want. */
  left: number;
  /** Pods she can take or hand over now. */
  most: number;
  own: number;
}
/** What they have for us. */
export const forSale = (game: Game, stop: WayStation, fuelKg: number): Line[] =>
  Object.entries(stop.sells ?? {}).map(([id, [list, pods, why]]) => {
    const goods = id as GoodsId;
    const price = Math.round(list * (1 - haggle(game)));
    const left = Math.max(0, pods - moved(game, stop, goods));
    const most = Math.min(left, freePods(game), Math.floor(leaving(game, stop, fuelKg).spare / price));
    return { goods, name: goodsNames[goods], why, price, left, most, own: ownPods(game, goods) };
  });
/** What they want from us. */
export const wanted = (game: Game, stop: WayStation): Line[] =>
  Object.entries(stop.buys ?? {}).map(([id, [list, pods, why]]) => {
    const goods = id as GoodsId;
    const left = Math.max(0, pods - moved(game, stop, goods));
    const own = ownPods(game, goods);
    return {
      goods,
      name: goodsNames[goods],
      why,
      price: Math.round(list * (1 + haggle(game))),
      left,
      most: Math.min(left, own),
      own,
    };
  });

const podsOf = (pods: number) => (pods === 1 ? '1 pod' : pods + ' pods');
export function takeFrom(game: Game, stop: WayStation, fuelKg: number, goods: GoodsId, pods: number): Did {
  const line = forSale(game, stop, fuelKg).find((l) => l.goods === goods);
  if (!line) return no(stop.name + ' does not sell ' + goodsNames[goods].toLowerCase() + '.');
  if (pods < 1 || pods > line.left)
    return no(
      line.left
        ? 'They have ' + podsOf(line.left) + ' left.'
        : 'Sold out. There is more in ' + daysOf(restockDays(game)) + '.',
    );
  if (pods > freePods(game)) return no('The hold has room for ' + podsOf(freePods(game)) + '.');
  if (pods > line.most) return no(keepSay(game, stop, fuelKg));
  const cost = pods * line.price;
  const next = purchasePods(game, stop.name, goods, pods, cost);
  return did(
    { ...next, counters: count(game, stop, goods, pods) },
    podsOf(pods) + ' of ' + line.name.toLowerCase() + ' aboard for ' + cr(cost) + '.',
  );
}
export function handTo(game: Game, stop: WayStation, goods: GoodsId, pods: number): Did {
  const line = wanted(game, stop).find((l) => l.goods === goods);
  if (!line) return no('Nobody at ' + stop.name + ' wants ' + goodsNames[goods].toLowerCase() + '.');
  if (pods < 1 || pods > line.left)
    return no(
      line.left ? 'They take ' + podsOf(line.left) + ' more.' : 'They have enough for ' + daysOf(restockDays(game)) + '.',
    );
  if (pods > line.own) return no('You have ' + podsOf(line.own) + ' of your own.');
  const gain = pods * line.price;
  const { next, cost } = deliverPods(game, stop.name, goods, pods, gain);
  return did(
    { ...next, counters: count(game, stop, goods, pods) },
    'Sold for ' +
      cr(gain) +
      (cost ? ', ' + cr(Math.abs(gain - cost)) + (gain >= cost ? ' over' : ' under') + ' what they cost.' : '.'),
  );
}
