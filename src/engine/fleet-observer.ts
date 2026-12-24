import { Quaternion } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { TAU } from '../lib/astro/constants';
import { hullPose } from '../lib/flight/steering';
import type { DeckStatus } from './ship-ports';
import { fleetPositions, type Capital } from './capitals';

// Reuse the exact orbital fix drawn by the station map. This snapshot only
// goes to the renderer. The player's orders, clock and stores stay on Aurora.
export function fleetObserver(s: DeckStatus, ship: Capital) {
  if (ship.hull === 'vigil' && s.escortHost && s.escortHost !== ship.id) ship = { ...ship, id: s.escortHost };
  const ring = s.orbitFor(ship.id);
  const contact = fleetPositions(s, ring).find((p) => p.ship.hull === ship.hull);
  if (!contact) return;
  const { offset, tangent, period } = contact;
  const position = ring.position.map((p, i) => p + offset[i]) as Vec3;
  const velocity = ring.velocity.map((v, i) => v + (tangent[i] * TAU) / period) as Vec3;
  const [x, y, z] = tangent;
  const heading = Math.atan2(y, x);
  const pitch = Math.atan2(z, Math.hypot(x, y));
  const pose = hullPose(heading, pitch, new Quaternion());
  const status: DeckStatus = {
    ...s,
    state: { ...s.state, position, velocity },
    motion: { ...s.motion, heading, pitch, pose, dockFit: 0, trackFrame: ship.id },
    heading,
    reference: ship.id,
    orbit: ring,
    local: null,
    berth: undefined,
    planning: false,
    freeFlight: undefined,
    course: null,
    destination: null,
    departure: null,
  };
  return {
    ship,
    status,
    altitude: Math.hypot(...offset) - ring.host.radiusKm,
    speed: (Math.hypot(...tangent) * TAU) / period,
  };
}

export type FleetObserver = NonNullable<ReturnType<typeof fleetObserver>>;
