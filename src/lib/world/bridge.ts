// The bridge between the world and the cockpit: the one place Living Sol
// (lib/world, components/living) and /ship (components/ship, engine) meet.
//
// Decided on the deck "One Sol, one ship" (20 Dec 2026), and in Miguel's
// answer after it: /ship always flies one ship, Aurora since #54
// (`lent-identity.ts`). Without a commission she is a sandbox, with her own
// clock and her own save. A commission in the Earth or Mars Navy lends her to
// the captain. Then she is the career's ship:
// she runs on Sol's clock, which never stops, and a course plotted on either
// page is one trip.
//
// Step S0 settles these names and shapes with Codex before any page uses
// them. What later steps need (ships near you, trouble at arrival, settling a
// fight) is declared below as types only, so both sides can agree them now.
import * as v from 'valibot';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { DRIVE_SETTINGS } from '../flight/controls';
import { TANK_CAPACITY } from '../flight/fuel';
import { stationAt } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import type { Class } from '../flight/registry';
import type { ShipSave } from '../flight/ship-save';
import { terminals } from '../economy/traffic';
import type { Career } from './career';
import type { ConvoyStrike } from './desk';
import type { FactionId } from './factions';
import { terminalIndex } from './fleet';
import { PORTS, PORT_IDS, type PortId } from './ports';
import { NAVIES, NAVY, type Navy } from './service';
import { TripSchema, type Trip } from './trading';
import { livingSol } from './system';
import type { Seen } from './watch';

// ── Berths: the ports, as places the planner can reach ───────────────────

export interface Berth {
  port: PortId;
  name: string;
  /** The body the station orbits, by id in the living Sol. */
  body: string;
  /** The station's place around its body: the planner's `stationSlot` and `destinationSlot`. */
  slot: number;
  owner: FactionId | null;
}

/**
 * Every port as /ship's In Reach should list it. The belt ports are reachable
 * only with their slot (`planCourse` refuses a belt body without one), and
 * only in the living Sol, whose bodies include Vesta, Pallas and Psyche.
 */
export const BERTHS: readonly Berth[] = PORT_IDS.map((port) => {
  const { body, slot } = terminals[terminalIndex(port)];
  const { name, owner } = PORTS[port];
  return { port, name, body, slot, owner };
});

export const berthAt = (port: PortId) => BERTHS.find((b) => b.port === port)!;

/** The berth on a body. Each body has one port, so a body names its berth. */
export const berthOn = (body: string) => BERTHS.find((b) => b.body === body) ?? null;

// ── The lent ship ─────────────────────────────────────────────────────────

export { LENT_HULL, LENT_NAME, LENT_REGISTRY } from './lent-identity';
/** Her tank as /ship flies her, in kg. */
export const LENT_TANK_KG = TANK_CAPACITY;

/** The lent ship while a navy lends her to the captain. The career keeps it as `career.loan`. */
export interface ShipLoan {
  navy: Navy;
  /** Sol's date the navy handed her over, Julian days. */
  since: number;
  /** Fuel aboard while berthed; in flight, the fuel she left with. */
  fuelKg: number;
  /** Where she is berthed, or null in flight. */
  dockedAt: PortId | null;
  /** Her course in Living Sol's shape, in seconds after `epoch`. */
  trip: Trip | null;
  /** Sol's date, Julian days, that `trip` counts its seconds from. */
  epoch: number;
  /** In flight, the fuel the planner promised at the far berth; null while berthed. */
  arrivalFuelKg: number | null;
}

const julian = v.pipe(v.number(), v.finite(), v.minValue(2_400_000), v.maxValue(2_600_000));
const fuel = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(LENT_TANK_KG));

/** Her loan as a career save keeps it: berthed with no course, or in flight with one. */
export const ShipLoanSchema = v.pipe(
  v.object({
    navy: v.picklist(NAVIES),
    since: julian,
    fuelKg: fuel,
    dockedAt: v.nullable(v.picklist(PORT_IDS)),
    trip: v.nullable(TripSchema),
    epoch: julian,
    arrivalFuelKg: v.nullable(fuel),
  }),
  v.check(
    (loan) =>
      (loan.trip === null) === (loan.dockedAt !== null) &&
      (loan.trip === null) === (loan.arrivalFuelKg === null) &&
      (loan.arrivalFuelKg ?? 0) <= loan.fuelKg,
    'The lent ship is either berthed or flying a course',
  ),
);

/** What a commission lends: the lent ship, fuelled and berthed at the navy's home port. Null without a commission. */
export function lendShip(career: Career, jd: number): ShipLoan | null {
  const commission = career.commission;
  if (!commission) return null;
  return {
    navy: commission.navy,
    since: jd,
    fuelKg: LENT_TANK_KG,
    dockedAt: NAVY[commission.navy].port,
    trip: null,
    epoch: jd,
    arrivalFuelKg: null,
  };
}

// ── One trip, two shapes ──────────────────────────────────────────────────
//
// Both pages plan with the same `planCourse`, so a course has the same burns
// either way. They differ only in how they name the ends and count the time:
// - Living Sol's `Trip` names ports and counts seconds after the trade epoch.
// - /ship's transfer names bodies and the arrival slot, keeps the track
//   before the burn, and counts seconds after the flight's epoch.

/** A course as /ship saves it. */
export type Transfer = NonNullable<ShipSave['course']>;
export type Waypoint = Transfer['wait'][number];

/** Seconds to add to a time counted after `from` to count it after `to`, both Julian days. */
const shift = (from: number, to: number) => (from - to) * DAY;

/**
 * A Living Sol trip as /ship's transfer, or null when /ship has no setting
 * for its drive (/ship flies at 1, 1.5, 2, 2.5 or 3 g).
 *
 * `gravity` is the living Sol at the trip's epoch; /ship's flight may count
 * from another epoch (`shipEpoch`), and every time moves with it. The track
 * before the burn is the berth's own station, read where the trip was
 * planned and where it departs.
 */
export function tripToTransfer(trip: Trip, gravity: Propagator, shipEpoch: number, fuelKg: number): Transfer | null {
  const drive = DRIVE_SETTINGS.find((d) => d === trip.drive);
  if (drive === undefined) return null;
  const from = berthAt(trip.from);
  const to = berthAt(trip.to);
  const s = shift(gravity.epoch, shipEpoch);
  const at = (elapsed: number): Waypoint => {
    const { position, velocity } = stationAt(gravity, from.body, elapsed, [0, 0, 0], from.slot).state;
    return { elapsed: elapsed + s, position, velocity };
  };
  return {
    origin: from.body,
    target: to.body,
    drive,
    longCoast: trip.longCoast,
    startFuel: fuelKg,
    slot: to.slot,
    wait: trip.at < trip.departure ? [at(trip.at), at(trip.departure)] : [at(trip.departure)],
    departure: trip.departure + s,
    cutoff: trip.cutoff + s,
    brake: trip.brake + s,
    arrival: trip.arrival + s,
    outbound: [...trip.outbound],
    inbound: [...trip.inbound],
  };
}

/**
 * /ship's transfer as a Living Sol trip, or null when it does not end at a
 * berth: the sandbox can fly to Jupiter, and to any slot around a body.
 *
 * A transfer does not record where it left from beyond the body. On loan,
 * The lent ship always departs a berth, so the origin's berth is the departure.
 */
export function transferToTrip(transfer: Transfer, shipEpoch: number, tripEpoch: number): Trip | null {
  const from = berthOn(transfer.origin);
  const to = berthOn(transfer.target);
  if (!from || !to || from === to || to.slot !== transfer.slot) return null;
  const s = shift(shipEpoch, tripEpoch);
  return {
    from: from.port,
    to: to.port,
    at: transfer.wait[0].elapsed + s,
    drive: transfer.drive,
    longCoast: transfer.longCoast,
    departure: transfer.departure + s,
    cutoff: transfer.cutoff + s,
    brake: transfer.brake + s,
    arrival: transfer.arrival + s,
    outbound: [...transfer.outbound],
    inbound: [...transfer.inbound],
  };
}

// ── S2 · Sol around you ───────────────────────────────────────────────────

/**
 * A ship near the lent ship, as the cockpit draws it. `SolPicture.contactsAround`
 * (sol-picture.ts) lists them. A dark ship heard on sensors is an unknown
 * contact: no name, flag, hulls or destination until it is identified, as on
 * the Living Sol map.
 */
export interface NearbyShip {
  /** The squadron's id: the same one the Living Sol map selects. */
  id: string;
  /** The sensor id both pages give it (`signalId` in watch.ts). */
  signal: number;
  /** The squadron's name by its transponder, or 'Unknown contact'. */
  name: string;
  /** Null while unidentified. */
  faction: FactionId | null;
  /** Empty while unidentified. */
  hulls: Class[];
  /** How the lent ship knows of it: a transponder, or what her sensors heard. */
  seen: Seen;
  /** Heliocentric km and km/s, at the date asked. In port, the port's body. */
  position: Vec3;
  velocity: Vec3;
  distanceKm: number;
  /** Drive in G its engines show now. */
  burn: number;
  /** Identified and in port: where. Draw it at that port's station. */
  docked: PortId | null;
  /** Identified and under way: from where, to where, and Sol's date it arrives. */
  bound: { from: PortId; to: PortId; arrive: number } | null;
  /** What it is doing, in a few words, once identified. */
  duty: string | null;
}

/** A port's station at a date, for /ship's station markers: heliocentric km and km/s in the living Sol. */
export interface BerthState extends Berth {
  position: Vec3;
  velocity: Vec3;
}

/** Every port's station at `jd`, where the planner puts a berth (`stationAt` with the berth's slot). */
export function berthStates(jd: number, gravity: Propagator = new Propagator(livingSol, jd)): BerthState[] {
  const elapsed = (jd - gravity.epoch) * DAY;
  return BERTHS.map((berth) => {
    const { position, velocity } = stationAt(gravity, berth.body, elapsed, [0, 0, 0], berth.slot).state;
    return { ...berth, position: [...position] as Vec3, velocity: [...velocity] as Vec3 };
  });
}

// ── S3 · Fights you fly ──────────────────────────────────────────────────
// The desk works these out (`desk.ts`: `encounterAt`, `recordFlown`); /ship
// flies the fight in between.

/** S3 · Trouble at arrival, as a fight /ship can fly. */
export interface Encounter {
  /** The same seed the odds use, so a flown fight and a rolled one are the same event. */
  id: string;
  kind: 'raid' | 'blockade' | 'customs' | 'picket';
  port: PortId;
  /** Sol's date the trouble closes, Julian days. */
  jd: number;
  enemy: { name: string; faction: FactionId; hulls: Class[] };
  /** Who flies with the lent ship: an escort, a navy task group. */
  allies: { name: string; faction: FactionId; hulls: Class[] }[];
  /** How far off the port the enemy waits, km: raiders lie `STANDOFF_KM` out, pickets and customs hail at `HAIL_KM`. */
  standoffKm: number;
  /**
   * What the job pays, which a lost fight loses, and what passing costs: a
   * raiders' toll or a customs bribe. A toll of 0 takes no money: paying means
   * giving way, and the job is lost.
   */
  stakes: { pay: number; toll: number };
}

/** S3 · The trouble waiting for her arrival, if any. Null without a loan, while berthed, or when nothing waits. */
export type EncounterAt = (career: Career, jd: number) => Encounter | null;

/** S3 · How it ended. One path back into the career, flown or rolled. */
export interface Outcome {
  encounter: string;
  /** `repelled`: she won or got through. `taken`: they beat her. `paid`: she paid, or gave way. */
  result: Extract<ConvoyStrike['outcome'], 'repelled' | 'taken' | 'paid'>;
  /** The captain broke away. */
  ran: boolean;
  /** Whether the captain flew it on /ship, rather than the odds settling it. */
  flown: boolean;
  /** The share of her hull lost, from 0 to 1. */
  damage: number;
}

/**
 * S3 · Keep a flown outcome with the career. When she arrives, the desk
 * settles the job with it in place of its roll: pay, standing, repairs and
 * the log, by the one path a rolled fight takes.
 */
export type Settle = (career: Career, outcome: Outcome) => { career: Career; message: string };
