import { Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { TAU } from '../lib/astro/constants';
import { hullPose } from '../lib/flight/steering';
import type { DeckStatus } from './ship-ports';
import { fleetKey, fleetPositions, orbitalFleet, plies, type Capital, type FleetRun } from './capitals';
import { harbour } from './harbour';
import { worldFor } from './task-force';

/** Whether her sensors hold a ship now. A deck without a sensor watch is told where every ship is. */
export const tracked = (s: Pick<DeckStatus, 'watch'>, ship: Capital) => !s.watch || s.watch.tracks.has(fleetKey(ship));

/** The ship to follow to a world from afar: one of those lying there that her
 * sensors hold, the Vigil last. With none on her sensors there is nobody to follow. */
export function leadAt(s: DeckStatus, world: string) {
  const seen = orbitalFleet(world, s).filter((ship) => tracked(s, ship));
  return seen.find((ship) => ship.hull !== 'vigil') ?? seen[0];
}

// Reuse the exact orbital fix drawn by the station map. This snapshot only
// goes to the renderer. The player's orders, clock and stores stay on Aurora.
export function fleetObserver(s: DeckStatus, ship: Capital) {
  if (plies(ship)) return runObserver(s, ship);
  const patrol = !ship.unit && s.patrols?.find((p) => p.ship.hull === ship.hull);
  if (patrol && patrol.station) ship = { ...ship, id: patrol.order.world };
  if (ship.hull === 'vigil' && s.escortHost && s.escortHost !== ship.id) ship = { ...ship, id: s.escortHost };
  const world = worldFor(s.force, ship);
  if (!world) return;
  if (world !== ship.id) ship = { ...ship, id: world };
  const ring = s.orbitFor(ship.id);
  const contact = fleetPositions(s, ring).find((p) => fleetKey(p.ship) === fleetKey(ship));
  if (!contact) return;
  const { offset, tangent, period } = contact;
  const view = observed(s, ship, offset, tangent.map((v) => (v * TAU) / period) as Vec3);
  if ('attitude' in contact && contact.attitude) {
    const { x, y, z } = new Vector3(1, 0, 0).applyQuaternion(contact.attitude);
    const heading = Math.atan2(y, x);
    view.status.heading = heading;
    view.status.motion = { ...view.status.motion, heading, pitch: Math.atan2(z, Math.hypot(x, y)), pose: contact.attitude };
  }
  return view;
}

// A ship on a run of her own is where the traffic's timetable has her. She is
// seen from the world she is at, or the nearer of her two while under way, and
// `doing` says what she is about, as her name on the chart does.
function runObserver(s: DeckStatus, ship: FleetRun) {
  const { seen, host, offset, velocity } = harbour(s).fix(ship);
  return { ...observed(s, { ...ship, id: host }, offset, velocity), doing: seen.label, underWay: seen.moving };
}

// The deck of a ship `offset` km from the world she is at, making `way` km/s past it.
export function observed(s: DeckStatus, ship: Capital, offset: Vec3, way: Vec3): Observed {
  const ring = s.orbitFor(ship.id);
  const position = ring.position.map((p, i) => p + offset[i]) as Vec3;
  const velocity = ring.velocity.map((v, i) => v + way[i]) as Vec3;
  const [x, y, z] = way;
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
    speed: Math.hypot(...way),
  };
}

type Observed = {
  ship: Capital;
  status: DeckStatus;
  altitude: number;
  speed: number;
  // What a ship on a run is doing: "En route · Moon", and whether she is under way.
  doing?: string;
  underWay?: boolean;
};
export type FleetObserver = Observed;
