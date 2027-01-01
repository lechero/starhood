import { lagrangePoint } from '../../lib/flight/lagrange';
import { stationRadius } from '../../lib/flight/navigation';
import { orbitalPort } from '../../lib/flight/ship-stations';
import { axial, stationScale } from '../docking';
import { BEAM } from '../lagrange-works';
import type { DeckStatus } from '../ship-ports';

// Where the great ring of the collider lies: round the balance point on the far
// side of Earth, through the middle of all eight halls. The ring itself is drawn
// by collider-loop.ts, which only a page that flies there loads.

export const COLLIDER = 'earth-moon-l3';
/** From the berth inwards to where the beams cross, in metres, and from there to the middle of the ring. */
export const BEAM_DEPTH = axial(BEAM, stationScale(orbitalPort(COLLIDER, 0)));
export const LOOP_RADIUS = stationRadius(lagrangePoint(COLLIDER)!.body) * 1000 - BEAM_DEPTH;
/** From further off than this it is only its halls, in metres. */
const SEEN = 900_000;

/** Where the ring lies, from the ship, in metres: its middle, and the way from there to one of the halls. */
export function loopPlace(s: Pick<DeckStatus, 'bodies' | 'state' | 'orbitFor'>) {
  const site = s.bodies.find(({ body }) => body.id === COLLIDER);
  if (!site) return;
  const middle = site.position.map((v, i) => (v - s.state.position[i]) * 1000) as [number, number, number];
  return Math.hypot(...middle) < SEEN ? { middle, hall: s.orbitFor(COLLIDER).slots[0] } : undefined;
}
