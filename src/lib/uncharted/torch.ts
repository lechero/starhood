import { engineIn, feedOf, lit, shedOf } from './engines';
import { goodsNames, ownPods, prices, unstow } from './goods';
import { townIds, type Game, type GoodsId } from './types';

// The two engines that are fed, the torch with its heavy ice and the bonfire
// with its helium-3: what a course takes out of the hold, and why it may not
// be flown. The other engines burn what every harbour sells.

type Fed = Pick<Game, 'engines' | 'hold'>;
/** What the engine on her mounts is fed, as it is said in the middle of a sentence. Nothing: it is fed nothing. */
export const feedName = (game: Pick<Game, 'engines'> & { hold?: Game['hold'] }) => {
  const feed = feedOf(game);
  return feed && goodsNames[feed.goods].toLowerCase();
};
/** What a pod of it is worth on a quiet day where it is worth least. Nothing: no port deals in it. */
export const worthOf = (goods: GoodsId) => {
  const asked = townIds.flatMap((id) => prices[id][goods]?.[0] ?? []);
  return asked.length ? Math.min(...asked) : undefined;
};
/** Pods of it that go into the burner for so much fuel. The one that is in it already is paid for. */
export function icePods(game: Fed, fuelKg: number) {
  const feed = feedOf(game), burnt = shedOf(game).burnt ?? 0;
  if (!feed || !lit(game) || fuelKg <= 0) return 0;
  return Math.ceil((burnt + fuelKg) / feed.kg) - (burnt ? 1 : 0);
}
/** Why it cannot fly a course that burns so much. She never runs out half way: it is asked before she goes. */
export function iceHold(game: Fed, fuelKg: number): string | undefined {
  const feed = feedOf(game), { name } = engineIn(game);
  if (!feed) return;
  const wants = icePods(game, fuelKg), has = ownPods(game, feed.goods);
  if (wants <= has) return;
  return 'The ' + name + ' wants ' + wants + (wants === 1 ? ' pod' : ' pods') + ' of ' + feedName(game) + ' for this course, and we have ' + has + '. Run it plain in the engine room, or choose a shorter one.';
}
/** So much fuel went through the engine: it takes what it is fed out of the hold, a pod at a time. */
export function feedTorch(game: Game, fuelKg: number): Game {
  const feed = feedOf(game);
  if (!feed || fuelKg <= 0 || !lit(game)) return game;
  const shed = shedOf(game), wants = icePods(game, fuelKg), pods = Math.min(wants, ownPods(game, feed.goods));
  // A little more than the course said goes on the last pod, and the next course makes up for it.
  const burnt = pods < wants ? feed.kg - 1 : Math.round(((shed.burnt ?? 0) + fuelKg) % feed.kg);
  return { ...game, hold: pods ? unstow(game.hold, feed.goods, pods) : game.hold, engines: { ...shed, burnt: burnt || undefined } };
}
/** Feed it, or keep the pods. Not while she is under way: the course was laid for one of the two. */
export const torchHold = (game: Game) => (!engineIn(game).feed ? 'This engine burns what every harbour sells.' : game.inPort === false ? 'The course is laid for it as it is.' : undefined);
export const setPlain = (game: Game, plain: boolean): Game => ({ ...game, engines: { ...shedOf(game), plain: plain || undefined } });
