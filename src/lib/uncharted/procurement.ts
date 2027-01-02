import { returnPort } from './captains';
import { commonWants, deliverToPort, goodsNames, ownPods, quoteBuy, quoteSell, sellsHere } from './goods';
import { ownerAt, type OwnerId, type StationOwner } from './owners';
import { towns, typicalDays } from './towns';
import { cr, DAY, did, no, roll, townIds, type Did, type Game, type GoodsId, type TownId } from './types';
import { talkedOf } from './far-ports';
import { keepFood } from './larder';

export const PRIORITY_TRUST = 3;
const WEEK = 7 * DAY;

export function ownerTrust(game: Game, id: OwnerId) {
  return game.ownerTrust?.[id] ?? 0;
}

function earnTrust(game: Game, id: OwnerId, points: number): Game {
  return { ...game, ownerTrust: { ...game.ownerTrust, [id]: ownerTrust(game, id) + points } };
}

export const creditOwnerJob = (game: Game, id: OwnerId) => earnTrust(game, id, 1);

export interface SupplyOrder {
  id: string;
  goods: GoodsId;
  priority: boolean;
  bonus: number;
  target: number;
  filled: number;
  aboard: number;
  pods: number;
  /** First pod and entire consignment, including the premium and local price movement. */
  price: number;
  total: number;
  hold?: string;
}

// Only imports a captain can source elsewhere. Leave the first week's public
// order within reach of a new ship making the Highport–Shackleton crossing.
function imports(town: TownId, period: number, offset: number): [GoodsId, GoodsId] {
  if (!period && town === 'highport') return ['metals', 'filters'];
  if (!period && town === 'shackleton') return ['food', 'machinery'];
  const goods = commonWants(town).filter(g => !sellsHere(town, g) && townIds.some(from => sellsHere(from, g)));
  const start = Math.floor(offset * goods.length) + period;
  return [goods[start % goods.length], goods[(start + 1) % goods.length]];
}

const priceFor = (game: Game, town: TownId, goods: GoodsId, pods: number, bonus: number) =>
  Math.round(quoteSell(game, town, goods, pods)! * (1 + bonus / 100));

/** Operators share a week's quota across their stations at the same port. */
export function procurement(game: Game, town: TownId, owner: StationOwner) {
  const period = Math.floor(game.at / WEEK);
  const trust = ownerTrust(game, owner.id);
  const civic = owner.kind === 'government';
  const needs = imports(town, period, roll(game.seed, town, owner.id, 'imports'));
  const orders = needs.map((goods, index): SupplyOrder => {
    const priority = index === 1;
    const id = [period, town, owner.id, goods].join('/');
    const bonus = civic ? (priority ? 30 : 18) : (priority ? 40 : 12);
    const target = (civic ? 6 : 4) + Math.floor(roll(game.seed, id, 'pods') * (civic ? 4 : 3));
    const filled = game.procurement?.period === period ? game.procurement.filled[id] ?? 0 : 0;
    const aboard = ownPods(game, goods);
    // Nobody sells the food she needs to get away from a far port. The exchange still takes it.
    const keep = goods === 'food' ? keepFood(game, town) : 0;
    const pods = Math.max(0, Math.min(aboard - keep, target - filled));
    const hold = game.call?.town !== town ? 'Call at ' + towns[town].name + '.'
      : priority && trust < PRIORITY_TRUST ? 'Requires ' + PRIORITY_TRUST + ' trust.'
      : filled >= target ? 'Order filled.'
      : game.busy && game.busy.until > game.at ? 'Finish work at the berth first.'
      : aboard && aboard <= keep ? 'We need our food for the way back.'
      : !aboard ? 'Bring your own ' + goodsNames[goods].toLowerCase() + '.'
      : undefined;
    return {
      id, goods, priority, bonus, target, filled, aboard, pods, hold,
      price: priceFor(game, town, goods, 1, bonus), total: priceFor(game, town, goods, pods, bonus),
    };
  });
  return { trust, until: (period + 1) * WEEK, orders };
}

/** A lead compares one extra pod at today's prices, with time to deliver it
 * to the main berth. The buyer's weekly order stays open to other captains. */
export function tradeLeads(game: Game, town: TownId) {
  if (game.call?.town !== town) return [];
  return talkedOf(game).flatMap(to => {
    if (to === town) return [];
    const berth = returnPort(towns[to].world);
    const owner = ownerAt(to, berth);
    const { trust, orders, until } = procurement(game, to, owner);
    const days = typicalDays(town, to, game, game.at);
    if (game.at + days * DAY >= until) return [];
    return orders.flatMap(order => {
      if (order.priority && trust < PRIORITY_TRUST) return [];
      if (order.filled >= order.target) return [];
      const covered = order.aboard + order.filled >= order.target;
      const cost = quoteBuy(game, town, order.goods, 1);
      if (cost === undefined || (!covered && cost >= order.price)) return [];
      return [{ to, berth: berth.name, owner, order, cost, days, covered }];
    });
  }).sort((a, b) => a.days - b.days);
}

/** Settle the displayed quote once. Re-read cargo, demand and authority inside the move. */
export function supply(game: Game, town: TownId, owner: StationOwner, order: SupplyOrder, pods = order.pods): Did {
  const current = procurement(game, town, owner).orders.find(o => o.id === order.id);
  if (!current || current.filled !== order.filled || current.pods !== order.pods || current.total !== order.total)
    return no('The order changed. Check the current offer.');
  if (current.hold) return no(current.hold);
  if (!Number.isInteger(pods) || pods < 1 || pods > current.pods) return no('Check the number of pods.');
  const period = Math.floor(game.at / WEEK);
  const filled = game.procurement?.period === period ? game.procurement.filled : {};
  const gain = priceFor(game, town, current.goods, pods, current.bonus);
  const { next } = deliverToPort(game, town, owner.name, current.goods, pods, gain);
  return did({
    ...earnTrust(next, owner.id, pods),
    procurement: { period, filled: { ...filled, [current.id]: current.filled + pods } },
  }, owner.name + ' paid ' + cr(gain) + ' for ' + pods + (pods === 1 ? ' pod' : ' pods') + ' of ' +
    goodsNames[current.goods].toLowerCase() + '. +' + pods + ' trust.');
}
