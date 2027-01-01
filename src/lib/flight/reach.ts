import type { Body } from '../astro/types';
import type { Course, Result } from './navigation';
import type { PassageOffer, PassagePlan } from './passage';
import { reserve } from './route';

/** An unsolved transfer has no rank. Never infer range from geometric distance. */
export function destinations(sites: readonly { body: Body }[], origin: string, options: Record<string, Result>) {
  const reachable: { body: Body; course: Course }[] = [];
  const blocked: { body: Body; reason: string; needed?: number }[] = [];
  const pending: Body[] = [];
  for (const { body } of sites) {
    if (body.id === origin) continue;
    const result = options[body.id];
    if (!result) pending.push(body);
    else if ('error' in result) blocked.push({ body, reason: result.error, needed: result.needed });
    else reachable.push({ body, course: result.course });
  }
  // All solutions in a planning pass start at the same frozen instant.
  reachable.sort((a, b) => a.course.arrival - b.course.arrival);
  return { reachable, blocked, pending };
}

/** The ships and stations round the world she circles, ranked like the
 * transfers: flown soonest first, with what each flight takes in all. */
export function passagesInReach(offers: readonly PassageOffer[], flights: Record<string, PassagePlan>) {
  const reachable: { offer: PassageOffer; legs: Course[]; arrival: number; deltaV: number; fuelUsed: number }[] = [];
  const blocked: { offer: PassageOffer; reason: string }[] = [];
  const pending: PassageOffer[] = [];
  for (const offer of offers) {
    const plan = flights[offer.to];
    if (!plan) pending.push(offer);
    else if ('error' in plan) blocked.push({ offer, reason: plan.error });
    else {
      const { legs } = plan;
      reachable.push({
        offer,
        legs,
        arrival: legs.at(-1)!.arrival,
        deltaV: legs.reduce((sum, leg) => sum + leg.deltaV, 0),
        fuelUsed: legs[0].startFuel - reserve(legs.at(-1)!),
      });
    }
  }
  reachable.sort((a, b) => a.arrival - b.arrival);
  return { reachable, blocked, pending };
}
