// The lent ship: the one a navy lends a commissioned captain, /ship's ship
// (`lent-identity.ts`). She flies on Sol's clock, which never stops, whichever
// page plots her course: Living Sol and /ship both hand their course to
// `commitCourse`, and it becomes the one trip the career keeps in
// `career.loan`. Sol's date settles her arrival.
//
// Without a commission there is no loan, and /ship's ship is the sandbox.
import * as v from 'valibot';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { DRIVE_SETTINGS } from '../flight/controls';
import {
  NoCourseError,
  planCourse,
  sampleCourse,
  stationAt,
  type Course,
  type Order,
} from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { LENT_HULL, LENT_NAME, LENT_TANK_KG, berthAt, lendShip, type ShipLoan } from './bridge';
import { addLog, type Career } from './career';
import { resumeSaved } from './saved-course';
import { PORTS, PORT_IDS, type PortId } from './ports';
import { NAVY } from './service';
import { livingSol } from './system';
import { TripSchema, type Trip } from './trading';

export type LentCommand =
  | { kind: 'lent'; action: 'fly'; to: PortId; drive: number; longCoast: boolean }
  | { kind: 'lent'; action: 'refuel' };

/** How far a course's departure may already lie behind Sol's date when it is committed: an hour. */
const STALE_DAYS = 1 / 24;

const tonnes = (kg: number) => (kg / 1000).toFixed(1);

/** The planner's order for the lent ship from one berth to another, `at` seconds after `epoch`. */
export function lentOrder(
  from: PortId,
  to: PortId,
  epoch: number,
  at: number,
  drive: number,
  longCoast: boolean,
  fuelKg: number,
  gravity = new Propagator(livingSol, epoch),
): Order {
  const a = berthAt(from);
  const b = berthAt(to);
  return {
    epoch,
    state: stationAt(gravity, a.body, at, [0, 0, 0], a.slot).state,
    origin: a.body,
    target: b.body,
    stationSlot: a.slot,
    destinationSlot: b.slot,
    drive,
    longCoast,
    fuel: fuelKg,
  };
}

/** A solved course as the trip the career keeps. */
export function tripOf(course: Course, from: PortId, to: PortId): Trip {
  const { drive, longCoast, departure, cutoff, brake, arrival, outbound, inbound } = course;
  return {
    from,
    to,
    at: course.samples[0].elapsed,
    drive,
    longCoast,
    departure,
    cutoff,
    brake,
    arrival,
    outbound: [...outbound],
    inbound: [...inbound],
  };
}

/** Why the lent ship cannot set out from her berth for `to` at `drive`, or ''. */
export function cannotLaunch(career: Career, to: PortId, drive: number) {
  const loan = career.loan;
  if (!loan) return `No navy has lent you ${LENT_NAME}.`;
  if (!loan.dockedAt) return `${LENT_NAME} is already under way.`;
  if (!PORT_IDS.includes(to)) return 'No such port.';
  if (to === loan.dockedAt) return `${LENT_NAME} is berthed at ${PORTS[to].name} already.`;
  if (!(DRIVE_SETTINGS as readonly number[]).includes(drive)) return 'Choose 1, 1.5, 2, 2.5 or 3 g.';
  return '';
}

/**
 * Set the lent ship on a course. Living Sol's own plot and /ship's executed course
 * both come here, so either page's course is the career's one trip.
 *
 * `epoch` is the Julian day the trip counts its seconds from, and
 * `arrivalFuelKg` the fuel the planner promised at the far berth. The trip
 * must leave the berth the lent ship is at, not before the last hour of Sol's date.
 */
export function commitCourse(
  career: Career,
  trip: Trip,
  epoch: number,
  arrivalFuelKg: number,
): { career: Career; message: string } {
  const why = cannotLaunch(career, trip.to, trip.drive);
  if (why) return { career, message: why };
  const loan = career.loan!;
  if (trip.from !== loan.dockedAt)
    return { career, message: `That course leaves ${PORTS[trip.from].name}; ${LENT_NAME} is at ${PORTS[loan.dockedAt!].name}.` };
  if (!v.is(TripSchema, trip)) return { career, message: 'That course does not hold together. Plot it again.' };
  if (epoch + trip.departure / DAY < career.clock.jd - STALE_DAYS)
    return { career, message: 'That course departed in the past. Plot it again.' };
  if (!(arrivalFuelKg >= 0 && arrivalFuelKg <= loan.fuelKg))
    return { career, message: `That course needs more fuel than ${LENT_NAME} carries.` };
  const next: ShipLoan = { ...loan, dockedAt: null, trip, epoch, arrivalFuelKg };
  const line = `${LENT_NAME} set out from ${PORTS[trip.from].name} for ${PORTS[trip.to].name}.`;
  return { career: addLog({ ...career, loan: next }, career.clock.jd, line), message: line };
}

/** Plot her course on Living Sol, from her berth now, and set her on it. */
function fly(career: Career, to: PortId, drive: number, longCoast: boolean) {
  const why = cannotLaunch(career, to, drive);
  if (why) return { career, message: why };
  const loan = career.loan!;
  const from = loan.dockedAt!;
  const jd = career.clock.jd;
  let course: Course;
  try {
    course = planCourse(livingSol, lentOrder(from, to, jd, 0, drive, longCoast, loan.fuelKg));
  } catch (error) {
    if (error instanceof NoCourseError)
      return { career, message: 'No safe course on the fuel aboard. Try another thrust, a long coast, or refuel.' };
    throw error;
  }
  return commitCourse(career, tripOf(course, from, to), jd, course.startFuel - course.fuelUsed);
}

/** Fill her tanks at her berth. The navy pays. */
function refuel(career: Career) {
  const loan = career.loan;
  if (!loan) return { career, message: `No navy has lent you ${LENT_NAME}.` };
  if (!loan.dockedAt) return { career, message: `${LENT_NAME} refuels at a berth.` };
  if (loan.fuelKg >= LENT_TANK_KG) return { career, message: `${LENT_NAME}'s tanks are full.` };
  const line = `Refuelled ${LENT_NAME} at ${PORTS[loan.dockedAt].name}; the ${NAVY[loan.navy].force} pays.`;
  return { career: addLog({ ...career, loan: { ...loan, fuelKg: LENT_TANK_KG } }, career.clock.jd, line), message: line };
}

export function lentCommand(career: Career, command: LentCommand): { career: Career; message: string } {
  return command.action === 'fly' ? fly(career, command.to, command.drive, command.longCoast) : refuel(career);
}

/**
 * Bring her loan up to Sol's date: an officer commissioned before she was
 * lent gets her at the navy's home port, and a course whose arrival has
 * passed berths her with the fuel the planner promised.
 */
export function settleLoan(career: Career, jd: number): Career {
  let next = career;
  const commission = career.commission;
  if (commission && !career.loan) {
    const { force, port } = NAVY[commission.navy];
    next = addLog({ ...next, loan: lendShip(career, jd)! }, jd, `The ${force} lends you the ${LENT_HULL.toLowerCase()} ${LENT_NAME} at ${PORTS[port].name}.`);
  }
  const loan = next.loan;
  if (!loan?.trip) return next;
  const arrives = loan.epoch + loan.trip.arrival / DAY;
  if (jd < arrives) return next;
  const fuelKg = loan.arrivalFuelKg ?? 0;
  const berthed: ShipLoan = { ...loan, dockedAt: loan.trip.to, fuelKg, trip: null, epoch: arrives, arrivalFuelKg: null };
  const line = `${LENT_NAME} berthed at ${PORTS[loan.trip.to].name} with ${tonnes(fuelKg)} t of fuel.`;
  return addLog({ ...next, loan: berthed }, arrives, line);
}

/** Sol's date the lent ship reaches her berth, or null while she is berthed. */
export const lentArrives = (loan: ShipLoan) => (loan.trip ? loan.epoch + loan.trip.arrival / DAY : null);

/** The lent ship's course, flown again from her trip; null while berthed. It integrates the whole flight: keep it. */
export function lentCourse(loan: ShipLoan): Course | null {
  const trip = loan.trip;
  if (!trip) return null;
  const gravity = new Propagator(livingSol, loan.epoch);
  const order = lentOrder(trip.from, trip.to, loan.epoch, trip.at, trip.drive, trip.longCoast, loan.fuelKg, gravity);
  return resumeSaved(gravity, order, trip);
}

/** Where her course puts her at `jd`, heliocentric km. Before departure she is at her berth. */
export function lentKm(loan: ShipLoan, course: Course, jd: number): Vec3 {
  // Compare endpoints on Sol's clock. Converting the arrival JD back to
  // elapsed seconds can round it just short of the final sample.
  const start = course.samples[0].elapsed;
  if (jd <= loan.epoch + start / DAY) return sampleCourse(course, start).position;
  if (jd >= loan.epoch + course.arrival / DAY) return sampleCourse(course, course.arrival).position;
  return sampleCourse(course, (jd - loan.epoch) * DAY).position;
}

/**
 * Where the lent ship is at any date: on her course in flight, at her berth's body
 * while berthed. Her course is flown once per trip and kept, so keep one of
 * these per page.
 */
export class LentPlace {
  private key = '';
  private flown: Course | null = null;

  /** Her course for the loan's trip, or null while berthed. */
  course(loan: ShipLoan): Course | null {
    const trip = loan.trip;
    if (!trip) return null;
    const key = `${loan.epoch}:${trip.from}:${trip.to}:${trip.departure}:${trip.arrival}`;
    if (key !== this.key) {
      this.key = key;
      this.flown = lentCourse(loan);
    }
    return this.flown;
  }

  /** Heliocentric km at `jd`. `bodyKm` places a body (Watch.bodyKm). */
  km(loan: ShipLoan, jd: number, bodyKm: (bodyId: string, jd: number) => Vec3): Vec3 | null {
    const course = this.course(loan);
    if (course) return lentKm(loan, course, jd);
    return loan.dockedAt ? bodyKm(PORTS[loan.dockedAt].bodyId, jd) : null;
  }
}
