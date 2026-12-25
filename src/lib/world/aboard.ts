// The ship the captain is aboard. Most of the time it is their own, the first
// of the fleet. A navy commission puts them aboard the lent ship instead
// (`career.loan`, /ship's ship): the jobs they take ride in her, she meets the
// trouble at their arrivals, and her hull and drive count in a fight. Their own
// ship waits where they enlisted, and they hand the lent ship back alongside
// her when they resign.
import type { Class } from '../flight/registry';
import type { Career } from './career';
import { LENT_DRIVE, LENT_HULL, LENT_NAME } from './lent-identity';
import { PORTS, type PortId } from './ports';

export interface Aboard {
  name: string;
  hull: Class;
  /** Top acceleration, g. */
  drive: number;
  /** Where she is berthed, or null in flight. */
  docked: PortId | null;
  /** The ship's id in the captain's locker, or null: a lent ship takes no parts. */
  fittedId: string | null;
}

export function aboard(career: Career): Aboard {
  const loan = career.loan;
  if (loan)
    return { name: LENT_NAME, hull: LENT_HULL, drive: LENT_DRIVE, docked: loan.dockedAt, fittedId: null };
  const own = career.ships[0];
  return { name: own.name, hull: own.class, drive: own.drive, docked: own.dockedAt, fittedId: own.id };
}

/** Why the captain's own ship takes no orders, or '': she waits while they sail the lent ship. */
export function ownShipWaits(career: Career): string {
  if (!career.loan) return '';
  const own = career.ships[0];
  const where = own.dockedAt ? ` at ${PORTS[own.dockedAt].name}` : '';
  return `${own.name} waits${where} while you sail ${LENT_NAME}.`;
}
