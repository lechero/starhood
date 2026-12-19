import type { Body } from '../astro/types';
import type { Course, Result } from './navigation';

/** An unsolved transfer has no rank. Never infer range from geometric distance. */
export function destinations(sites: readonly { body: Body }[], origin: string, options: Record<string, Result>) {
  const reachable: { body: Body; course: Course }[] = [];
  const blocked: { body: Body; reason: string }[] = [];
  const pending: Body[] = [];
  for (const { body } of sites) {
    if (body.id === origin) continue;
    const result = options[body.id];
    if (!result) pending.push(body);
    else if ('error' in result) blocked.push({ body, reason: result.error });
    else reachable.push({ body, course: result.course });
  }
  // All solutions in a planning pass start at the same frozen instant.
  reachable.sort((a, b) => a.course.arrival - b.course.arrival);
  return { reachable, blocked, pending };
}
