import type { Body } from '../lib/astro/types';
import type { Vec3 } from '../lib/astro/kepler';
import { farWorld } from '../lib/flight/far-worlds';
import { voyageSol } from '../lib/flight/lagrange';
import type { DeckStatus } from './ship-ports';

// At the ports beyond the belt the other moons hang in the window too: Ganymede
// and Io beside Jupiter, Charon over Pluto. Nowhere else, so the sky of every
// other port is as it was.

type Site = { body: Body; position: Vec3 };
const families = new Map<string, string>();
function familyOf(id: string) {
  let host = families.get(id);
  if (!host) {
    const body = voyageSol.bodies.find((b) => b.id === id);
    families.set(id, (host = body?.parentId && body.parentId !== 'sun' ? body.parentId : id));
  }
  return host;
}

/** The moons to be seen from where she is, for a ship at one of the far worlds. */
export function farCompanions(s: Pick<DeckStatus, 'reference' | 'bodies' | 'orbitFor'>): Site[] {
  if (!farWorld(s.reference)) return [];
  const host = familyOf(s.reference);
  if (!s.bodies.some((p) => p.body.id === host)) return [];
  const ring = s.orbitFor(host);
  return ring.moons
    .filter((moon) => !s.bodies.some((p) => p.body.id === moon.body.id))
    .map((moon) => ({ body: moon.body, position: moon.relative.map((v, i) => v + ring.position[i]) as Vec3 }));
}
