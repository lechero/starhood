import { subtract } from '../lib/flight/propagator';
import { relativeOrbit } from './orbit-track';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { DeckStatus } from './ship-ports';
import { orderedPosition } from './vessel-orders';
import { capitals, fleetFor } from './capital-table';
import { forceAt, forceFix, taskShip } from './task-force';

export * from './capital-table';

// The picker, the chart and Sol's fleet count share one census. Vigil
// can leave her home orbit permanently after an Admiral manoeuvre, and the
// ships of a story's task force go wherever they are sent.
type Census = Pick<DeckStatus, 'escortFix' | 'escortHost' | 'patrols' | 'force' | 'merchantFleet'>;
export function orbitalFleet(id: string, s: Census) {
  const ships = fleetFor(id, s.merchantFleet).filter((ship) =>
    ship.unit ? !taskShip(s.force, ship) : !s.patrols?.some((p) => p.ship.hull === ship.hull),
  );
  if (s.force) ships.push(...forceAt(s.force, id));
  for (const patrol of s.patrols ?? []) {
    if (patrol.station && patrol.order.world === id) ships.push({ ...patrol.ship, id });
  }
  if (!s.escortFix) return ships;
  const host = s.escortHost ?? 'earth';
  if (s.escortFix.impact || host !== id) return ships.filter((ship) => ship.hull !== 'vigil');
  if (id !== 'earth') ships.push({ ...capitals.find((ship) => ship.hull === 'vigil')!, id });
  return ships;
}

// The equatorial basis in the station ring already turns once per inner
// period. Subtract that phase to propagate each ship at its own angular rate.
// A ship with orders flies the track in the order book instead. Every Earth
// view reads this one function, so all of them show the same transfer.
export function fleetPositions(
  s: Census & Pick<DeckStatus, 'state'> & { jd?: number },
  ring: ReturnType<DeckStatus['orbitFor']>,
) {
  const elapsed = s.state.elapsed;
  const angle = (period: number) => (TAU * (elapsed % period)) / period;
  return orbitalFleet(ring.host.id, s).map((ship) => {
    const station = !ship.unit && s.patrols?.find((p) => p.ship.hull === ship.hull)?.station;
    if (station) return { ship, ...station, live: true, orbit: undefined };
    const sailing = forceFix(s.force, ship, ring, elapsed);
    if (sailing) return { ship, ...sailing };
    if (ship.hull === 'vigil' && s.escortFix) {
      const offset = subtract(s.escortFix.position, ring.position);
      const velocity = subtract(s.escortFix.velocity, ring.velocity);
      const orbit = relativeOrbit(ring, offset, velocity);
      const period = orbit?.period ?? ring.period;
      const tangent = velocity.map((v) => (v * period) / TAU) as Vec3;
      return { ship, period, offset, tangent, live: true, orbit };
    }
    const period = ring.period * ship.orbit ** 1.5;
    const theta = ship.phase + angle(period) - angle(ring.period);
    const at = (t: number) =>
      ring.slots[0].map((x, i) => ship.orbit * (x * Math.cos(t) + ring.slots[2][i] * Math.sin(t))) as Vec3;
    const charted = { ship, period, offset: at(theta), tangent: at(theta + Math.PI / 2) };
    // The order book is kept by class, for the ships of the command roster. A sister has no page in it.
    return { ...charted, ...(ship.unit ? undefined : orderedPosition(ship.hull, s, ring)) };
  });
}
