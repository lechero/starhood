// Trouble on the way in. When the captain's ship is less than a day out and
// something waits at the port it is braking into (raiders for the convoy it
// guards, a picket at a blockade, customs with hot cargo aboard), the page
// raises a sensor contact so the captain can choose to fight, run or pay
// before the desk rolls the odds on arrival.
import { type Career } from '~/lib/world/career';
import { legOf } from '~/lib/world/contracts';
import { INSPECT_ODDS, whereIs } from '~/lib/world/desk';
import { opening } from '~/lib/world/forces';
import { PORTS, type PortId } from '~/lib/world/ports';
import { PATROL_EYES, guardStrength, squadronStrength, strengthOf } from '~/lib/world/raids';
import { captainStrength } from '~/lib/world/refits';
import type { SecurityLevel } from '~/lib/world/security';
import type { LivingForces } from './living-forces';

/** How far out, in days, the sensors pick trouble up. */
export const CONTACT_DAYS = 1;

export interface Contact {
  kind: 'raiders' | 'picket' | 'customs';
  port: PortId;
  /** The trip it is for: the departure date, so the alert slows the clock once a trip. */
  trip: number;
  text: string;
}

export function contactAhead(
  career: Career,
  jd: number,
  forces: LivingForces,
  security: (port: PortId) => SecurityLevel | undefined,
): Contact | null {
  const { trip } = whereIs(career);
  if (!trip || trip.arrival < jd || trip.arrival - jd > CONTACT_DAYS) return null;
  const port = trip.to;
  const into = PORTS[port].name;
  const at = (kind: Contact['kind'], text: string): Contact => ({ kind, port, trip: trip.left, text });
  for (const job of career.contracts?.jobs ?? []) {
    const { offer } = job;
    const convoy =
      job.started !== null && offer.kind === 'escort' && offer.to === port
        ? (offer.leadHull ?? 'Hauler')
        : job.started !== null && offer.kind === 'charter' && legOf(job).to === port
          ? legOf(job).leadHull
          : null;
    if (convoy) {
      const crews = forces.raids.lurkers(port, trip.arrival);
      if (!crews.length) continue;
      const crew = crews.reduce((a, b) => (squadronStrength(b) > squadronStrength(a) ? b : a));
      const defence =
        guardStrength(forces.raids.guardsAt(port, trip.arrival)) * PATROL_EYES + captainStrength(career) + strengthOf(convoy);
      if (squadronStrength(crew) < defence) continue;
      return at('raiders', `Unknown contacts off ${into}, running dark. ${opening(crew.name)} is waiting for your convoy.`);
    }
    if (offer.kind === 'runner' && offer.to === port) {
      const b = forces.incidents.holding(offer.incident, trip.arrival);
      if (b) return at('picket', `${opening(b.squadron?.name ?? 'The picket')} holds the approach to ${into}.`);
    }
    if (offer.kind === 'smuggle' && offer.to === port && INSPECT_ODDS[security(port) ?? 'medium'] > 0)
      return at('customs', `Customs cutters are checking holds at ${into}, with your hot cargo aboard.`);
  }
  return null;
}
