import { partById, type Component } from '../lib/fitting/components';
import type { Ship } from '../lib/fitting/locker';

// What a ship shoots with, in words. Apart from library-hulls.ts, which loads
// three.js, so that a page can say it without any 3D code.
const shooting = new Set<Component['family']>(['mac', 'rail', 'energy', 'gun', 'laser', 'launcher', 'disruptor']);
/** Her guns as she was built, with how many of each. */
export function armament({ standard }: Pick<Ship, 'standard'>): { part: Component; count: number }[] {
  const guns = new Map<string, { part: Component; count: number }>();
  for (const id of Object.values(standard.fit)) {
    const part = partById(id ?? '');
    if (!part || !shooting.has(part.family) || part.effect.kind === 'magazine') continue;
    const found = guns.get(part.id);
    if (found) found.count++;
    else guns.set(part.id, { part, count: 1 });
  }
  return [...guns.values()];
}
export const armamentText = (ship: Pick<Ship, 'standard'>) =>
  armament(ship)
    .map(({ part, count }) => (count > 1 ? count.toLocaleString('en-US') + ' × ' : '') + part.name)
    .join(', ');
