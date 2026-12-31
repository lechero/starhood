import { freePods, ownCost, ownPods, quoteBuy, quoteSell } from '~/lib/uncharted/goods';
import { short } from '~/lib/uncharted/money';
import { cr, type Game, type GoodsId, type TownId } from '~/lib/uncharted/types';

/** Prices move with every pod, including the ones within the same deal. */
export function dealQuote(game: Game, town: TownId, goods: GoodsId, amount: number, selling: boolean) {
  const owned = ownPods(game, goods);
  const pods = Math.max(0, Math.min(amount, selling ? owned : freePods(game)));
  const quote = selling ? quoteSell : quoteBuy;
  const unit = quote(game, town, goods, 1)!;
  const total = quote(game, town, goods, pods)!;
  const missing = selling ? 0 : short(game, total);
  const off = !pods ? selling ? 'None to sell' : 'Hold full' : missing ? cr(missing) + ' short' : undefined;
  const cost = selling && pods ? Math.round(ownCost(game, goods) * pods / owned) : 0;
  return { owned, pods, unit, total, off, margin: cost ? total - cost : undefined };
}
