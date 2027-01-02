import { heads } from './crew';
import { ownPods, unstow } from './goods';
import type { Game } from './types';

// Food that travels in the hold. The stores behind the galley last some months
// and no crew goes past Jupiter on them, so on a long way out they begin on
// the crates: a pod of beans keeps one person for so many days.

export const CRATE_DAYS = 60;
type Fed = Pick<Game, 'hold' | 'crew' | 'cabins' | 'jobs'>;
/** Days the crates in the hold would last, once the stores are empty. */
export const crateDays = (game: Fed) => (ownPods(game, 'food') * CRATE_DAYS) / heads(game as Game);
/** What the crew lacks by now comes out of the hold, by the whole crate. */
export function openCrates(game: Game, provisions: number): { game: Game; provisions: number } {
  const pods = Math.min(ownPods(game, 'food'), Math.ceil(-provisions / CRATE_DAYS));
  return pods > 0 ? { game: { ...game, hold: unstow(game.hold, 'food', pods) }, provisions: provisions + pods * CRATE_DAYS } : { game, provisions };
}
