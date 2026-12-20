export const launchTubes = [
  { x: 94, y: 12.5, z: 10 },
  { x: 88, y: 18.5, z: 9.2 },
];

// All motion is relative to Aurora. Sample the same paths for the meshes,
// tracking camera, deck occupancy and timeline, including while scrubbing.
export type Craft = 'eagles' | 'petrels';
export type Flight = { outbound: boolean; time: number; paused: boolean };
export type Flights = Record<Craft, Flight> & {
  petrelAway?: boolean;
  pods?: number;
  secondAway?: boolean;
  secondPods?: number;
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
  const verb = flight.time < duration[craft] ? 'Watch' : flight.outbound ? 'Recall' : 'Launch';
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
export function localTime(flight: Flight, craft: Craft, second = false) {
  const delay = craft === 'eagles' ? 2 : 2.5;
  return Math.min(1, Math.max(0, (flight.time - (second ? delay : 0)) / (duration[craft] - delay)));
}
export function ramp(t: number, start: number, end: number) {
  const u = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return u * u * (3 - 2 * u);
}
const pulse = (t: number, a: number, b: number, c: number, d: number) => ramp(t, a, b) * (1 - ramp(t, c, d));

// Cubic Hermite segments. Velocities are in model units per normalized
// flight. A shared tangent through each gate avoids stops between stages.
type Gate = [time: number, x: number, y: number, z: number, dx?: number, dy?: number, dz?: number];
function path(t: number, side: number, ...keys: Gate[]) {
  let i = 1;
  while (i < keys.length - 1 && t > keys[i][0]) i++;
  const a = keys[i - 1],
    b = keys[i],
    dt = b[0] - a[0],
    u = (t - a[0]) / dt;
  const h = u * u * (3 - 2 * u);
  const component = (j: 1 | 2 | 3) =>
    a[j] + (b[j] - a[j]) * h + dt * u * (1 - u) * ((1 - u) * (a[j + 3] ?? 0) - u * (b[j + 3] ?? 0));
  return { x: component(1), y: side * component(2), z: component(3) };
}
export const eaglePadZ = 7.6,
  shuttlePadZ = 5.558;
export function eaglePose(side: number, lead: boolean, t: number, outbound: boolean) {
  const berth = lead ? 51.85 : 42,
    tube = launchTubes[lead ? 0 : 1];
  const pad: Gate = [0, berth, 15.4, eaglePadZ];
  const x = lead ? 85 : 46,
    y = lead ? 58 : 80,
    z = (side > 0 ? 32 : 17) + (lead ? 0 : 6);
  if (outbound) {
    const roll = pulse(t, 0.435, 0.58, 0.66, 0.92);
    return {
      ...path(
        t,
        side,
        pad,
        [0.055, berth, 15.4, eaglePadZ],
        [0.135, berth, 15.4, 3.7],
        [0.19, berth, 15.4, 3.7],
        [0.28, tube.x - 5, tube.y, tube.z],
        [0.43, tube.x + 31, tube.y, tube.z + 6, 258, 0, 85],
        [0.6, lead ? 151 : 139, lead ? 32 : 56, lead ? 35 : 53, -22, 188, 42],
        [0.83, x + 17, y + 5, z + 8, -184, -29, -89],
        [1, x, y, z],
      ),
      internal: t >= 0.19 && t < 0.28,
      yaw: side * 2.59 * pulse(t, 0.435, 0.7, 0.74, 0.98),
      bank: side * (roll * 1.03 + 0.12 * ramp(t, 0.88, 1)),
      pitch: 0.235 * pulse(t, 0.33, 0.46, 0.54, 0.69) - 0.16 * pulse(t, 0.62, 0.75, 0.81, 0.97),
      spread: ramp(t, 0.335, 0.47),
      gear: 1 - ramp(t, 0.19, 0.28),
      thrust: pulse(t, 0.275, 0.36, 0.53, 0.73),
      lift: 0,
    };
  }
  const flare = pulse(t, 0.26, 0.56, 0.63, 0.79);
  return {
    ...path(
      t,
      side,
      [0, x, y, z],
      [0.32, lead ? 24 : 9, lead ? 48 : 68, lead ? 39 : 51, -48, -133, 0],
      [0.59, berth - 12, 24, 27, 118, -116, -45],
      [0.755, berth, 15.4, 17, 0, 0, -46],
      [0.935, berth, 15.4, 7.72, 0, 0, -8],
      [0.97, berth, 15.4, 7.57],
      [1, berth, 15.4, eaglePadZ],
    ),
    internal: false,
    // Yaw into the inbound arc before straightening over the assigned well.
    yaw: -side * (2.31 * pulse(t, 0, 0.155, 0.19, 0.435) + 0.81 * pulse(t, 0.235, 0.45, 0.53, 0.74)),
    bank:
      side *
      (0.12 * (1 - ramp(t, 0, 0.2)) -
        0.83 * pulse(t, 0.01, 0.145, 0.23, 0.39) +
        0.56 * pulse(t, 0.28, 0.409, 0.5, 0.715)),
    pitch: 0.21 * pulse(t, 0, 0.16, 0.22, 0.38) - 0.12 * flare + 0.085 * pulse(t, 0.61, 0.7, 0.71, 0.805),
    spread: 1 - ramp(t, 0.55, 0.72),
    gear: ramp(t, 0.64, 0.83) - 0.027 * pulse(t, 0.935, 0.97, 0.97, 1),
    thrust: 0.66 * pulse(t, 0.085, 0.146, 0.219, 0.32) + 0.44 * pulse(t, 0.341, 0.404, 0.46, 0.56),
    lift: 0.81 * pulse(t, 0.616, 0.76, 0.875, 0.961),
  };
}

// The starboard Petrel clears the apron before its sister lifts. Neither
// crosses the gun line until its landing legs are above the turrets.
export function petrelPose(side: number, t: number, outbound: boolean) {
  const x = side < 0 ? -42 : -60,
    y = side < 0 ? 68 : 74,
    z = side < 0 ? 35 : 48;
  const pad: Gate = [0, 21.3, 5.8, shuttlePadZ];
  if (outbound) {
    return {
      ...path(
        t,
        side,
        pad,
        [0.097, 21.3, 5.8, shuttlePadZ],
        [0.246, 21.3, 5.8, 16, 0, 0, 83],
        [0.42, 16, 12, 30, -92, 91, 57],
        [0.71, x + 12, y - 11, z + 6, -119, 113, -24],
        [1, x, y, z],
      ),
      yaw: side * 2.35 * pulse(t, 0.23, 0.49, 0.665, 0.969),
      pitch: 0.12 * pulse(t, 0.29, 0.42, 0.49, 0.72) - 0.11 * pulse(t, 0.68, 0.78, 0.85, 0.96),
      bank: side * 0.41 * pulse(t, 0.31, 0.48, 0.6, 0.81),
      tilt: pulse(t, 0.005, 0.087, 0.33, 0.51) + 0.38 * pulse(t, 0.657, 0.755, 0.807, 0.918),
      gear: 1 - ramp(t, 0.22, 0.37),
      thrust: pulse(t, 0.052, 0.142, 0.54, 0.735) + 0.48 * pulse(t, 0.74, 0.8, 0.86, 0.96),
    };
  }
  return {
    ...path(
      t,
      side,
      [0, x, y, z],
      [0.35, -4, 36, 36, 115, -128, -27],
      [0.57, 19, 7.5, 23, 39, -42, -62],
      [0.68, 21.3, 5.8, 16, 0, 0, -64],
      [0.855, 21.3, 5.8, 6.12, 0, 0, -19],
      [0.903, 21.3, 5.8, shuttlePadZ - 0.085],
      [0.936, 21.3, 5.8, shuttlePadZ],
      [1, 21.3, 5.8, shuttlePadZ],
    ),
    yaw: -side * 0.86 * pulse(t, 0.025, 0.32, 0.376, 0.666),
    pitch: -0.125 * pulse(t, 0.12, 0.34, 0.435, 0.59) + 0.076 * pulse(t, 0.54, 0.616, 0.645, 0.734),
    bank: -side * 0.34 * pulse(t, 0.07, 0.29, 0.38, 0.559),
    // Swing through vertical to brake, then settle onto the lift axis.
    tilt: pulse(t, 0.275, 0.48, 0.929, 1) + 0.46 * pulse(t, 0.35, 0.467, 0.508, 0.665),
    gear: ramp(t, 0.556, 0.747) - 0.095 * pulse(t, 0.87, 0.903, 0.903, 0.936),
    thrust: 0.61 * pulse(t, 0.02, 0.161, 0.231, 0.361) + 0.85 * pulse(t, 0.39, 0.48, 0.838, 0.923),
  };
}

const phases = {
  eagles: {
    launch: [
      [0.055, 'Release clamps'],
      [0.135, 'Lower lift'],
      [0.28, 'Tube transfer'],
      [0.44, 'Catapult launch'],
      [0.77, 'Break away'],
    ],
    landing: [
      [0.32, 'Return to ship'],
      [0.59, 'Line up'],
      [0.755, 'Fold wings'],
      [0.94, 'Vertical descent'],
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
  if (flight.time >= duration[craft]) return flight.outbound ? 'On station' : 'Secured';
  const t = localTime(flight, craft);
  if (t >= 1) return 'Awaiting wingman';
  const stages = phases[craft][flight.outbound ? 'launch' : 'landing'];
  return stages.find(([end]) => t < end)?.[1] ?? (flight.outbound ? 'Form up' : 'Touchdown');
}

export function deckLoad(flights: Flights) {
  const berthed = (craft: Craft, second: boolean) => {
    const f = flights[craft],
      t = localTime(f, craft, second);
    if (f.outbound) return t < (craft === 'eagles' ? 0.19 : 0.097);
    return t >= (craft === 'eagles' ? 0.97 : 0.903);
  };
  const leadEagle = berthed('eagles', false),
    secondEagle = berthed('eagles', true),
    leadPetrel = !flights.petrelAway && berthed('petrels', false);
  return {
    leadEagle,
    secondEagle,
    leadPetrel,
    eagles: 4 + 2 * Number(leadEagle) + 2 * Number(secondEagle),
    petrels: Number(leadPetrel) + Number(!flights.secondAway && berthed('petrels', true)),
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
