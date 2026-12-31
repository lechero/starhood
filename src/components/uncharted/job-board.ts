import { fares } from '~/lib/uncharted/fares';
import { MAX_JOBS, estimate, jobHold, payOf, settlement } from '~/lib/uncharted/jobs';
import type { Game, Job, Offer, TownId } from '~/lib/uncharted/types';

export type JobTab = 'postings' | 'hand';

export function counterAction(job: Job, town: TownId) {
  if (!job.loaded && job.from === town) return 'load';
  if (job.loaded && !job.recipient && job.to === town) return 'deliver';
}

/** Follow the guided pair through signing, loading and handover. Elsewhere
 * open on work the agent can handle here, or on new postings. */
export function jobTab(jobs: Job[], town: TownId, pick?: string): JobTab {
  if (pick) return jobs.some(job => job.id === pick) ? 'hand' : 'postings';
  return jobs.length >= MAX_JOBS || jobs.some(job => counterAction(job, town)) ? 'hand' : 'postings';
}

/** The card and its dialog must quote the same figure. At handover this
 * includes tips, late deductions and any advance already paid. */
export function contractInfo(game: Game, town: TownId, row: Job | Offer) {
  const job = 'taken' in row ? row : undefined;
  const action = job ? counterAction(job, town) : 'accept';
  const due = job && action === 'deliver' ? settlement(game, job) : undefined;
  const quote = job ? undefined : estimate(game, row);
  const blocked = job ? undefined : jobHold(game, row);
  const fare = row.party ? fares[row.party] : undefined;
  const pay = due?.total ?? quote?.pay ?? payOf(game, row);
  return { row, job, action, due, quote, blocked, fare, pay };
}
