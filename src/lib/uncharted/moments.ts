import type { Phase } from '../flight/simulation';
import { forHere, inShort, settlement } from './jobs';
import { orders, chapterOf } from './story';
import { towns } from './towns';
import type { Game, TownId } from './types';

// The moments of the first voyages that are worth a pause: what a delivery
// paid, where she has come in for the first time, and how far the chapter is.

/** Up to here Pip leads, and her voyages are filmed: the chapter of the first base. */
export const LED = 7;
export const led = (game: Game) => !!game.story && game.story.chapter <= LED;

export interface PaySlip {
  town: TownId;
  rows: { title: string; base: number; tip: number; late: number }[];
  /** What went into the purse, advances and bonds reckoned with. */
  total: number;
  /** Pods that leave the hold with it, for the arm to lift out. */
  pods: number;
  line: string;
}
const lines = [
  'Paid in full. I counted it twice, because I enjoy it.',
  'Delivered, signed and paid. In that order, for once.',
  'The purse is heavier and the hold is empty. We should fix one of those.',
];
/** What a hand-over paid, from the game before it and the one after. Nothing for any other move. */
export function paySlip(before: Game, after: Game): PaySlip | undefined {
  const due = forHere(before).filter((job) => !after.jobs.some(({ id }) => id === job.id));
  const total = after.purse - before.purse;
  if (!due.length || total <= 0) return;
  const paid = before.ledger.filter((row) => (row.kind === 'Freight' || row.kind === 'Fare') && row.amount > 0).length;
  const late = due.some((job) => settlement(before, job).late > 0);
  return {
    town: before.call!.town,
    rows: due.map((job) => {
      const { base, tip, late } = settlement(before, job);
      return { title: inShort(job.title), base, tip, late };
    }),
    total,
    pods: due.reduce((n, job) => n + job.pods, 0),
    line: !paid ? 'Our first pay, Captain. I’m keeping a copy of this one. For the museum.'
      : late ? 'We were late and they noticed. It still spends.' : lines[paid % lines.length],
  };
}

const counts = [
  ' has the arm, and I count the pods. It’s the best part of the job.',
  ' is stacking. Heavy ones low, Captain, and nothing that rattles near my shelf.',
  ' is loading. I read the manifest out loud, twice. Nobody thanked me.',
];
/** What Pip says while the arm brings cargo aboard. Whoever has the hold is at the arm. */
export function loadingLine(game: Game) {
  const hand = game.crew.find((mate) => mate.station === 'operations')?.name.split(' ')[0];
  return hand ? hand + counts[game.tally.crossings % counts.length] : 'The arm knows the way. I count the pods.';
}

/** A page of the story waits while there is something to see: she leaves her berth, burns, turns or comes in. */
export const quiet = (game: Game, phase: Phase) => !led(game) || (phase !== 'waiting' && phase !== 'accelerating' && phase !== 'flipping' && phase !== 'braking');

/** How far the chapter is: the orders done of those that count. A chapter that has only begun says nothing of itself yet. */
export function progress(game: Game) {
  const chapter = chapterOf(game);
  if (!chapter || !led(game)) return;
  const rows = orders(game).filter((order) => !order.skipped);
  return { title: chapter.title, n: chapter.n, done: rows.filter((order) => order.done).length, of: rows.length };
}

/** The port she has come in at, when it is the first time. */
export function landfall(before: Game | undefined, game: Game) {
  const town = game.call?.town;
  if (!town || !before || before.call?.since === game.call!.since || before.tally.visited.includes(town)) return;
  return { name: towns[town].name, world: towns[town].worldName };
}
