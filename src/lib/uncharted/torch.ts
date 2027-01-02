import { engineIn, lit, shedOf } from './engines';
import { ownPods, unstow } from './goods';
import type { Game } from './types';

// The torch and its heavy ice: what a course takes out of the hold, and why
// it may not be flown. The other engines burn what every harbour sells.

type Fed = Pick<Game, 'engines' | 'hold'>;
/** Pods of heavy ice that go into the burner for so much fuel. The one that is in it already is paid for. */
export function icePods(game: Fed, fuelKg: number) {
  const { ice } = engineIn(game), burnt = shedOf(game).burnt ?? 0;
  if (!ice || !lit(game) || fuelKg <= 0) return 0;
  return Math.ceil((burnt + fuelKg) / ice.kg) - (burnt ? 1 : 0);
}
/** Why the torch cannot fly a course that burns so much. She never runs out half way: it is asked before she goes. */
export function iceHold(game: Fed, fuelKg: number): string | undefined {
  const wants = icePods(game, fuelKg), has = ownPods(game, 'deuterium');
  if (wants <= has) return;
  return 'The torch wants ' + wants + (wants === 1 ? ' pod' : ' pods') + ' of heavy ice for this course, and we have ' + has + '. Run it plain in the engine room, or choose a shorter one.';
}
/** So much fuel went through the engine: the torch takes its heavy ice out of the hold, a pod at a time. */
export function feedTorch(game: Game, fuelKg: number): Game {
  const { ice } = engineIn(game);
  if (!ice || fuelKg <= 0 || !lit(game)) return game;
  const shed = shedOf(game), wants = icePods(game, fuelKg), pods = Math.min(wants, ownPods(game, 'deuterium'));
  // A little more than the course said goes on the last pod, and the next course makes up for it.
  const burnt = pods < wants ? ice.kg - 1 : Math.round(((shed.burnt ?? 0) + fuelKg) % ice.kg);
  return { ...game, hold: pods ? unstow(game.hold, 'deuterium', pods) : game.hold, engines: { ...shed, burnt: burnt || undefined } };
}
/** Feed the torch, or keep the heavy ice. Not while she is under way: the course was laid for one of the two. */
export const torchHold = (game: Game) => (!engineIn(game).ice ? 'Only the torch burns heavy ice.' : game.inPort === false ? 'The course is laid for it as it is.' : undefined);
export const setPlain = (game: Game, plain: boolean): Game => ({ ...game, engines: { ...shedOf(game), plain: plain || undefined } });
