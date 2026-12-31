import type { Phase } from '../flight/simulation';
import type { ShoreAdvice } from './highport';
import { settlement } from './jobs';
import { moonDelivery } from './story-script';
import { cr, type Game, type PlaceId } from './types';

/** Ship and shore share the live manifest. A captain's consignment stays aboard. */
export function moonArrival(game: Game) {
  if (!game.story || game.call?.town !== 'shackleton' || game.busy) return;
  const jobs = game.jobs.filter(moonDelivery);
  if (!jobs.length) return;
  const pay = jobs.reduce((sum, j) => sum + settlement(game, j).total, 0);
  return { jobs, pay };
}

export function moonFlight(game: Game, phase: Phase, station?: string) {
  if (game.story?.chapter !== 2 || game.inPort || !game.jobs.some(moonDelivery)) return;
  const berth = station ?? 'Shackleton Port';
  if (phase === 'braking') return `Braking for ${berth}. Junia will dock us automatically. I’ll have the manifest ready.`;
  if (phase === 'flipping') return 'We’re turning the engines toward the Moon, ready to slow down.';
  if (phase === 'accelerating' || phase === 'coasting') return `We’re bound for ${berth}. Watch the approach or let Junia fly us in.`;
}

export function shackletonAdvice(game: Game, place?: PlaceId): ShoreAdvice | undefined {
  if (place && place !== 'jobs' && place !== 'harbour') return;
  const due = moonArrival(game);
  if (!due) return;
  if (place !== 'jobs') {
    const cargo = due.jobs.length === 2 ? 'The machinery and survey team are here.' : 'We have a delivery here.';
    return { text: `${cargo} Let’s collect ${cr(due.pay)} at the Job board.`, door: 'jobs' };
  }
  const job = due.jobs[0];
  const { total, tip } = settlement(game, job);
  const bonus = tip ? `, including a ${cr(tip)} tip` : '';
  return { text: `Choose “Hand over” for “${job.title}” to collect ${cr(total)}${bonus}.`, pick: job.id };
}
