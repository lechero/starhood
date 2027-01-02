import type { Wing } from '../../lib/flight/aurora/grid';
import {
  apronDeck,
  apronX,
  apronY,
  breech,
  fighterPadZ,
  parking,
  fighterY,
  launchTubes,
  lift,
  liftPadZ,
  shuttlePadZ,
} from './airframes';
import { Maneuver, ramp, vectorPods } from './flight-physics';
import { metresPerUnit } from './profile';

export { ramp } from './flight-physics';
export { launchTubes, shuttlePadZ } from './airframes';

// All motion is relative to Aurora. Sample the same paths for the meshes,
// tracking camera, deck occupancy and timeline, including while scrubbing.
export type Craft = 'eagles' | 'petrels';
// The whole wing as a carrier deck flies it: every stand, each squadron and
// the state of the two ways home. Set only where squadrons are the unit.
export interface WingState {
  /** By stand: whether her fighter is on it. */
  aboard: boolean[];
  squadrons: {
    index: number;
    name: string;
    call: string;
    total: number;
    ready: number;
    out: number;
    returning: number;
    lost: number;
    stage: 'Ready' | 'Turn-round' | 'Refuel' | 'Lost' | 'Launching' | 'On station' | 'In action' | 'Recovering';
    leader?: string;
    fuel?: number;
  }[];
  lifts: boolean;
  locks: boolean;
  apronOpen: boolean;
  /** A combat recovery: the lock doors are down and fighters run straight through. */
  combat: boolean;
  /** Returning fighters still in the air. */
  pattern: number;
  /** The Petrel stands, port and starboard, that are empty because the deck was cleared. */
  below?: readonly boolean[];
  spots: { lane: number; row: 'fore' | 'aft'; state: 'open' | 'standing' | 'inbound' | 'held'; craft?: string }[];
}
export type Flight = {
  outbound: boolean;
  time: number;
  paused: boolean;
  shared?: boolean;
  ready?: number;
  lost?: string[];
  wing?: WingState;
  live?: Pick<import('./live-sortie').Sortie, 'members' | 'member' | 'elapsed' | 'field'>;
};
export type Flights = Record<Craft, Flight> & {
  petrelAway?: boolean;
  pods?: number;
  secondAway?: boolean;
  secondPods?: number;
  /** By stand, whether she has a fighter for it. Read where no deck keeps count
   * of the wing. A full wing when left out. */
  stands?: readonly boolean[];
};
export const duration = { eagles: 11, petrels: 13 };
export const initialFlights = (): Flights => ({
  eagles: { outbound: true, time: duration.eagles, paused: false },
  petrels: { outbound: false, time: duration.petrels, paused: false },
});
export function flightLabel(flights: Flights, craft: Craft) {
  if (craft === 'petrels' && (flights.petrelAway || flights.pods)) return 'Track Petrel 01';
  if (craft === 'petrels' && (flights.secondAway || flights.secondPods)) return 'Track Petrel 02';
  const flight = flights[craft];
  if (flight.shared && flight.live)
    return (flight.outbound ? 'Recall ' : 'Recovering ') + (craft === 'eagles' ? 'fighters' : 'shuttles');
  const verb =
    flight.time < duration[craft] ? (flight.live ? 'Track' : 'Watch') : flight.outbound ? 'Recall' : 'Launch';
  return verb + (craft === 'eagles' ? ' fighters' : ' shuttles');
}
// A repeated order rejoins an active flight. Only an endpoint can
// begin the reverse maneuver, so the two paths never splice in midair.
export function dispatchFlight(flight: Flight, craft: Craft, reduced: boolean): Flight {
  return flight.time < duration[craft]
    ? flight
    : { time: reduced ? duration[craft] : 0, outbound: !flight.outbound, paused: false };
}
export function advanceFlight(flight: Flight, craft: Craft, dt: number) {
  if (flight.paused || flight.time >= duration[craft]) return flight;
  return { ...flight, time: Math.min(duration[craft], flight.time + dt) };
}
const stagger = { eagles: 2, petrels: 2.5 };
export function localTime(flight: Flight, craft: Craft, second = false) {
  if (flight.live) return flight.live.members.find((u) => u.second === second)?.phase ?? 1;
  const delay = stagger[craft];
  return Math.min(1, Math.max(0, (flight.time - (second ? delay : 0)) / (duration[craft] - delay)));
}
// Allow time to face the direction of travel and settle back on Aurora's
// heading. A velocity threshold alone causes a snap at either end of a turn.
const alignment = (t: number) => ramp(t, 0, 0.2) * (1 - ramp(t, 0.76, 1));

// The recovery lift and the airframe on it share the same descent to B
// deck. The lift is back at the top before the wingman touches down.
const descent = [0.74, 0.82];
export function liftDrop(t: number, outbound: boolean) {
  if (outbound) return 0;
  const down = new Maneuver(t, duration.eagles - stagger.eagles, metresPerUnit).burn(descent[0], descent[1], 0, 0, 1).z;
  return down * (1 - ramp(t, 0.88, 0.94));
}
// The catapult stroke starts at the breech, inside the hull astern of the
// launch slot, and both lanes share it until the aircraft are clear.
const stroke = 73;

// A squadron seat names its own stand. The four duty fighters of the
// replay keep theirs on the inner row.
export function eaglePose(
  side: number,
  lead: boolean,
  t: number,
  outbound: boolean,
  wing: Wing = 'eagle',
  stand?: { x: number; y: number },
) {
  const berth = stand?.x ?? parking(wing).fighterX(lead),
    row = stand ? Math.abs(stand.y) : fighterY,
    pad = fighterPadZ(wing),
    tube = launchTubes[lead ? 0 : 1];
  const x = lead ? 85 : 46,
    y = side * (lead ? 58 : 80),
    z = (side > 0 ? 32 : 17) + (lead ? 0 : 6);
  const seconds = duration.eagles - stagger.eagles;
  const still = { yaw: 0, pitch: 0, bank: 0, thrust: 0, lift: 0, brake: 0, down: 0, lateral: 0 };
  if (outbound) {
    const apex = breech + stroke;
    const motion = new Maneuver(t, seconds, metresPerUnit, berth, side * row, pad)
      // The transfer rail runs forward through the closed bay to the breech.
      .burn(0.19, 0.3, breech - berth, side * (tube.y - row), tube.z - pad)
      .burn(0.29, 0.62, stroke, 0, 0)
      .burn(0.377, 0.68, 0, 0, z + 15 - tube.z)
      .burn(0.418, 1, 0, y - side * tube.y, 0)
      .burn(0.539, 0.956, x - apex, 0, 0)
      .burn(0.669, 1, 0, 0, -15);
    const p = motion.pose(alignment(t));
    return {
      ...p,
      // The rail carries the folded aircraft unpowered.
      ...(t <= 0.3 && still),
      // The mesh returns inside the tube before the nose reaches the slot.
      internal: t >= 0.19 && t < 0.3,
      spread: ramp(t, 0.4, 0.49),
      gear: 1 - ramp(t, 0.19, 0.29),
    };
  }
  const approach = lift.x - 14,
    deck = liftPadZ(wing);
  const p = new Maneuver(t, seconds, metresPerUnit, x, y, z)
    .burn(0, 0.39, approach - x, 0, 0)
    .burn(0, 0.62, 0, side * lift.y - y, 0)
    .burn(0, 0.36, 0, 0, deck + 35 - z)
    .burn(0.305, 0.64, lift.x - approach, 0, 0)
    .burn(0.345, 0.66, 0, 0, -25)
    .burn(0.58, 0.72, 0, 0, -10)
    // Down the shaft on the lift, then along the rail to the stand.
    .burn(descent[0], descent[1], 0, 0, pad - deck)
    .burn(0.82, 0.97, berth - lift.x, side * (row - lift.y), 0)
    .pose(alignment(t));
  return {
    ...p,
    ...(t >= 0.72 && still),
    internal: t >= 0.835 && t < 0.96,
    spread: 1 - ramp(t, 0.5, 0.64),
    gear: ramp(t, 0.52, 0.68),
  };
}

// Both squadrons fly the same burn law. The Petrels keep a dedicated
// vertical corridor above the apron until the gear clears the gun line.
export function petrelPose(side: number, t: number, outbound: boolean) {
  const x = side < 0 ? -42 : -60,
    y = side * (side < 0 ? 68 : 74),
    z = side < 0 ? 35 : 48;
  const seconds = duration.petrels - stagger.petrels;
  const depth = z + 6 - shuttlePadZ,
    // The height at which an arrival stops over its stand before the descent.
    hold = apronDeck + 16.3;
  if (outbound) {
    const p = new Maneuver(t, seconds, metresPerUnit, apronX, side * apronY, shuttlePadZ)
      .burn(0.097, 0.55, 0, 0, depth)
      .burn(0.258, 1, 0, y - side * apronY, 0)
      .burn(0.283, 0.937, x - apronX, 0, 0)
      .burn(0.58, 1, 0, 0, -6)
      .pose(alignment(t));
    const tilt = ramp(t, 0.005, 0.087) * (1 - ramp(t, 0.258, 0.388));
    return { ...vectorPods(p, tilt), gear: 1 - ramp(t, 0.247, 0.381) };
  }
  const p = new Maneuver(t, seconds, metresPerUnit, x, y, z)
    .burn(0, 0.668, apronX - x, 0, 0)
    .burn(0, 0.625, 0, side * apronY - y, 0)
    .burn(0.13, 0.667, 0, 0, hold - z)
    .burn(0.557, 0.903, 0, 0, shuttlePadZ - hold)
    .pose(alignment(t));
  const tilt = ramp(t, 0.45, 0.639) * (1 - ramp(t, 0.903, 1));
  return { ...vectorPods(p, tilt), gear: ramp(t, 0.54, 0.695) };
}

export function leadPose(craft: Craft, flight: Flight, wing: Wing) {
  const t = localTime(flight, craft);
  return craft === 'eagles' ? eaglePose(-1, true, t, flight.outbound, wing) : petrelPose(-1, t, flight.outbound);
}

const phases = {
  eagles: {
    launch: [
      [0.055, 'Release clamps'],
      [0.19, 'Arm rail'],
      [0.3, 'Tube transfer'],
      [0.44, 'Catapult launch'],
      [0.77, 'Break away'],
    ],
    landing: [
      [0.32, 'Return to ship'],
      [0.5, 'Line up'],
      [0.64, 'Fold wings'],
      [0.72, 'Vertical descent'],
      [0.82, 'Lift down'],
      [1, 'Strike below'],
    ],
  },
  petrels: {
    launch: [
      [0.097, 'Vector engines'],
      [0.27, 'Lift off'],
      [0.42, 'Clear turrets'],
      [0.72, 'Departure burn'],
    ],
    landing: [
      [0.345, 'Return to ship'],
      [0.56, 'Brake and align'],
      [0.704, 'Lower gear'],
      [0.901, 'Vertical descent'],
    ],
  },
} as const;

export function flightStage(craft: Craft, flight: Flight) {
  if (flight.live)
    return flight.live.members.find((u) => !u.done)?.stage ?? (flight.outbound ? 'On station' : 'Secured');
  if (flight.time >= duration[craft]) return flight.outbound ? 'On station' : 'Secured';
  const t = localTime(flight, craft);
  if (t >= 1) return 'Awaiting wingman';
  const stages = phases[craft][flight.outbound ? 'launch' : 'landing'];
  return stages.find(([end]) => t < end)?.[1] ?? (flight.outbound ? 'Form up' : 'Touchdown');
}

export function deckLoad(flights: Flights) {
  const berthed = (craft: Craft, side: number, second: boolean) => {
    const f = flights[craft];
    if (f.live) {
      const unit = f.live.member(side, second);
      return !unit.lost && (unit.stage === 'Secured' || (unit.outbound && unit.stage === 'Standby'));
    }
    const t = localTime(f, craft, second);
    if (f.outbound) return t < (craft === 'eagles' ? 0.19 : 0.097);
    return t >= (craft === 'eagles' ? 0.97 : 0.903);
  };
  // The two lifts can finish on different ticks during a live recovery.
  const pair = (second: boolean) => Number(berthed('eagles', -1, second)) + Number(berthed('eagles', 1, second));
  const leadPetrel = !flights.petrelAway && berthed('petrels', -1, false);
  // A squadron deck counts every stand. Keep the figure relative to the
  // eight duty stands, which is what the bay boards add their reserve to.
  const wing = flights.eagles.wing;
  const lead = wing ? 2 : pair(false),
    second = wing ? 2 : pair(true);
  const empty = flights.stands?.filter((manned) => !manned).length ?? 0;
  return {
    leadEagle: lead === 2,
    secondEagle: second === 2,
    leadPetrel,
    eagles: wing
      ? wing.aboard.filter(Boolean).length - (wing.aboard.length - 8)
      : 4 + lead + second - empty - (flights.eagles.live ? 0 : (flights.eagles.lost?.length ?? 0)),
    /** Fighters in the air. Those she has lost are not among them. */
    out: wing ? wing.squadrons.reduce((sum, squadron) => sum + squadron.out, 0) : 4 - lead - second,
    petrels: Number(leadPetrel) + Number(!flights.secondAway && berthed('petrels', 1, true)),
  };
}
export type DeckLoad = ReturnType<typeof deckLoad>;

// A preview uses a stowed copy. It must never recall live craft or let
// an arrival preview launch them at a berth the ship hasn't reached.
export const securedFlights: Flights = {
  eagles: { outbound: false, time: duration.eagles, paused: false },
  petrels: { outbound: false, time: duration.petrels, paused: false },
};

export function atBerth(phase: import('../../lib/flight/simulation').Phase) {
  return phase === 'parked' || phase === 'arrived';
}

export function secured(flights: Flights, craft: Craft) {
  if (craft === 'petrels' && (flights.petrelAway || flights.secondAway)) return false;
  return !flights[craft].outbound && flights[craft].time >= duration[craft];
}
export function readyToDepart(flights: Flights) {
  return secured(flights, 'eagles') && secured(flights, 'petrels');
}

// Finish any launch already in the tube before entering the recovery
// approach. Pausing a replay must never deadlock a departure request.
export function recoverFlight(flight: Flight, craft: Craft, dt: number): Flight {
  if (flight.outbound && flight.time === 0) return securedFlights[craft];
  const next = advanceFlight(flight.paused ? { ...flight, paused: false } : flight, craft, dt);
  if (next.outbound && next.time >= duration[craft]) return dispatchFlight(next, craft, false);
  return next;
}
