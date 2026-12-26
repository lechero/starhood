import { assignment, jobTitle, posting, type Jobs, type Offer } from '../lib/flight/ship-jobs';
import { podKg } from '../lib/flight/ship-freight';
import type { Port } from './ship-ports';

const place = (id: string) => id[0].toUpperCase() + id.slice(1);

/** A courier carries sealed orders. Only freight steps need pods. */
export function jobBrief(offer: Offer, step = 0) {
  const next = offer.steps[step];
  const destination = next?.world ?? offer.steps.at(-1)!.world;
  const pods = Math.max(0, ...offer.steps.map((s) => 'pods' in s ? s.pods : 0));
  return {
    name: jobTitle(offer),
    destination,
    where: place(destination),
    load: pods ? (pods * podKg).toLocaleString('en-US') + ' kg' : offer.kind === 'courier' ? 'Dispatches' : 'No pods',
    ready: !next,
    pay: offer.reward.toLocaleString('en-US') + ' cr',
  };
}

export function voyageJob(jobs: Jobs, berth?: Port, target?: string) {
  const active = assignment(jobs);
  if (active) return { ...jobBrief(active, active.step), active: true };
  if (!berth || !target) return;
  const offer = posting(jobs, berth, 'courier');
  const brief = jobBrief(offer);
  if (brief.destination === target) return { ...brief, active: false };
}
