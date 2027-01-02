import type { RingBook, Stock } from './company-types';
import { ownCost, ownPods, unstow } from './goods';
import { book, note } from './money';
import { goodsIn, type Kit } from './rooms';
import { cr, did, no, type Did, type Game, type GoodsId } from './types';

// The Ring round the Earth is not closed. The Accord buys for it at Highport,
// in four stages, what a company of the belt made itself: a line of ours may
// bring it, or Windfall. A stage that is complete closes its sites in the model.

export interface Stage {
  name: string;
  wants: Kit;
  /** Paid on the day it is complete. */
  prize: number;
  word: string;
}
export const RING_TOWN = 'highport';
export const stages: Stage[] = [
  { name: 'The harbour side', wants: { metals: 60, ceramics: 20 }, prize: 6_000, word: 'The plates beside the berths. Everybody who docks here will see them.' },
  { name: 'The long gap', wants: { metals: 120, ceramics: 40, food: 30 }, prize: 15_000, word: 'Two thousand kilometres with no skin on it, and four hundred people who work there.' },
  { name: 'The frames', wants: { metals: 160, machinery: 60, propellant: 60 }, prize: 28_000, word: 'Cranes, lifts and the rail that runs the whole way round.' },
  { name: 'The last plate', wants: { metals: 240, ceramics: 80, machinery: 80, food: 60 }, prize: 60_000, word: 'After this one you can walk round the world and not step outside.' },
];
/** Credits a pod: more than any exchange near the Earth gives. Nobody gets it for what the Moon sells, see `ownMade`. */
export const ringPays: Stock = { metals: 360, ceramics: 360, machinery: 480, food: 320, propellant: 340 };
/** The Accord has the Moon's own yards for plate. From anybody else it takes what they made, and not what they bought. */
export const ownMade = (game: Pick<Game, 'hold'>, goods: GoodsId) => (ownCost(game, goods) ? 0 : ownPods(game, goods));

export const ringBook = (game: Pick<Game, 'ring'>): RingBook => game.ring ?? { stage: 0, given: {}, pods: 0 };
/** The stage that is open, or nothing once the Ring is closed. */
export const stageNow = (game: Pick<Game, 'ring'>): Stage | undefined => stages[ringBook(game).stage];
export const ringClosed = (game: Pick<Game, 'ring'>) => ringBook(game).stage >= stages.length;
/** The share of the open sites that is closed, for the model: a stage at a time. */
export const ringShare = (game: Pick<Game, 'ring'>) => ringBook(game).stage / stages.length;
export const ringLeft = (game: Pick<Game, 'ring'>, goods: GoodsId) => Math.max(0, (stageNow(game)?.wants[goods] ?? 0) - (ringBook(game).given[goods] ?? 0));
export const ringRows = (game: Pick<Game, 'ring'>) => goodsIn(stageNow(game)?.wants ?? {}).map((goods) => ({ goods, want: stageNow(game)!.wants[goods]!, given: ringBook(game).given[goods] ?? 0, pays: ringPays[goods]! }));

/** Hand pods over to the Ring. Says what was taken and what is paid, the prize of a finished stage included. */
export function supply(game: Game, goods: GoodsId, pods: number): { game: Game; taken: number; cr: number; done?: Stage } {
  const taken = Math.min(pods, ringLeft(game, goods)), stage = stageNow(game);
  if (taken < 1 || !stage) return { game, taken: 0, cr: 0 };
  const old = ringBook(game), given = { ...old.given, [goods]: (old.given[goods] ?? 0) + taken };
  const full = goodsIn(stage.wants).every((g) => (given[g] ?? 0) >= stage.wants[g]!);
  const ring: RingBook = full ? { stage: old.stage + 1, given: {}, pods: old.pods + taken } : { ...old, given, pods: old.pods + taken };
  let next: Game = { ...game, ring };
  if (full) next = note(next, stage.name + ' is closed. ' + (stages[ring.stage] ? 'The Accord wants the next stage of the Ring: ' + stages[ring.stage].name.toLowerCase() + '.' : 'The Ring is whole.'));
  return { game: next, taken, cr: taken * ringPays[goods]! + (full ? stage.prize : 0), done: full ? stage : undefined };
}
/** Hand over what is ours in the captain's hold. */
export function giveRing(game: Game): Did {
  if (game.call?.town !== RING_TOWN) return no('The Accord takes it at Highport.');
  if (!stageNow(game)) return no('The Ring is whole, Captain. There is nothing left to bring.');
  let next = game, pods = 0, paid = 0, done: Stage | undefined;
  for (const { goods } of ringRows(game)) {
    const row = supply(next, goods, ownMade(next, goods));
    if (!row.taken) continue;
    next = { ...row.game, hold: unstow(row.game.hold, goods, row.taken) };
    pods += row.taken; paid += row.cr; done ??= row.done;
    if (row.done) break;
  }
  if (!pods) return no('We have nothing aboard that the Ring wants. It takes what we made ourselves, and nothing we bought.');
  return did(book(next, 'Freight', pods + ' pods for the Ring' + (done ? ', ' + done.name.toLowerCase() + ' complete' : ''), paid), cr(paid) + ' for ' + pods + ' pods.' + (done ? ' ' + done.name + ' is closed.' : ''));
}
