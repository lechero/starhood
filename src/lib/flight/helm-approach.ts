import { approachLimits, type Approach } from './approach';
import { orbitOf } from './hand-helm';
import type { Order } from './navigation';
import { subtract } from './propagator';
import { beltSite } from './ship-belt';
import type { FlightSimulation } from './simulation';

/** Start the controls on the ship's existing osculating orbit when possible.
 * The editor targets the equator, so a tilted orbit can still cost fuel. */
function localOrbit(ship: FlightSimulation): Approach {
  const { reference, state, gravity } = ship;
  const { low, high, max } = approachLimits(reference, 'orbit');
  const standard: Approach = { kind: 'orbit', speed: 1, retrograde: false,
    altitude: Math.max(low, Math.round(reference.radiusKm * .25)) };
  if (!ship.freeFlight) return standard;
  const i = gravity.layout.indexOf(reference.id);
  const v = subtract(state.velocity, gravity.velocity(3 * i, state.elapsed));
  const r = ship.relativePosition();
  const orbit = orbitOf(r, v, gravity.mu[i], reference.radiusKm);
  if (orbit.kind !== 'orbit') return standard;
  const axis = gravity.layout.nodes[i].axis;
  const spin = axis.reduce((sum, component, j) => sum + component *
    (r[(j + 1) % 3] * v[(j + 2) % 3] - r[(j + 2) % 3] * v[(j + 1) % 3]), 0);
  return { kind: 'orbit', altitude: Math.min(high, Math.max(low, Math.round(orbit.periapsis))),
    speed: Math.min(max, Math.round(100 * Math.sqrt(1 + orbit.eccentricity)) / 100), retrograde: spin < 0 };
}

export function helmApproachOrder(ship: FlightSimulation): Order {
  const leg = ship.phase !== 'arrived' ? ship.course : undefined;
  const target = leg?.target ?? ship.reference.id;
  const local = target === ship.reference.id;
  const slot = beltSite(target)?.slot ?? (leg && leg.slot >= 0 ? leg.slot : 0);
  return {
    ...ship.order(target, leg?.drive ?? 1), constantDrive: true, localApproach: local, destinationSlot: slot,
    approach: leg?.approach ?? (local && !leg ? localOrbit(ship) : undefined),
  };
}
