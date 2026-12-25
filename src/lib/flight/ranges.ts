// The one table of how far things see, shoot and fly, in km, km/s and g.
// Every ring, reading, board and pilot takes its figures from here, so a
// sensor or a weapon reaches as far on one page as on the next. All of it is
// Starhood's own: nothing published gives these ships a range or a drive.
// A battle still keeps its own metres, in `engine/vessel-battle.ts` and
// `engine/battle-tracks.ts`. `ranges.test.ts` lists what is still outside.

// ── What gives a ship away ──────────────────────────────────────────────

// Heat. A ship under way with a cold drive shows her radiators this far.
export const QUIET_RANGE = 80_000;
// A lit drive shows this far at 1 g. Power grows with thrust and thins with
// the square of range, so the reach grows with the root of the thrust.
const PLUME_RANGE = 1_000_000;
export const passiveRange = (burn: number) => Math.hypot(QUIET_RANGE, PLUME_RANGE * Math.sqrt(Math.max(0, burn)));

// Silent running: radiators shut and nothing sent. By class where a design
// names one, and by length for a hull that is known by her own. A hull shows
// with her area, so the reach grows with her length.
export const silentRanges = { Frigate: 9000, Destroyer: 16_000, Cruiser: 26_000, Carrier: 34_000, Cutter: 20_000 };
// The length the figures for a frigate are given for, in metres.
export const frigateMetres = 700;
export const silentRange = (metres: number) => (silentRanges.Frigate * metres) / frigateMetres;

// Signals. How far the fleet link and a search radar are heard, and how far
// that radar finds a frigate. A radar return falls with the fourth power of
// range, so a hull four times the length is found twice as far.
export const LINK_RANGE = 9000;
export const RADAR_HEARD = 90_000;
const RADAR_RANGE = 30_000;
export const radarReach = (metres: number) => RADAR_RANGE * Math.sqrt(metres / frigateMetres);

// A sensor pulse: one shout that finds anything inside the first range and
// is heard inside the second.
export const PULSE_RANGE = 3_000_000;
export const BROADCAST_RANGE = 2 * PULSE_RANGE;

// ── What a ship can hit ─────────────────────────────────────────────────

export const weaponReach = { missile: 450_000, mac: 48_000, torpedo: 190_000, drone: 120_000 };
export const MISSILE_RANGE = weaponReach.missile;
export const PD_RANGE = 3500;
// Inside this a ship starts to evade an incoming round.
export const EVADE_RANGE = 12_000;
// Thrust in g, speed gained in km/s, life in seconds and propellant in kg.
export const ENGINES = {
  missile: { g: 32, speed: 78, life: 7200, fuel: 200 },
  mac: { g: 0, speed: 420, life: 130, fuel: 0 },
  torpedo: { g: 15, speed: 54, life: 4600, fuel: 160 },
  drone: { g: 46, speed: 92, life: 1800, fuel: 240 },
};

// Parts that go on a hardpoint, in km: guns, point defense, and how far a
// mine wakes or a disruptor holds. `lib/fitting/components` names a row here
// for each. A MAC and a torpedo tube reach as far as the batteries above.
export const partReach = {
  ...weaponReach,
  autocannon: 300,
  chainGun: 1000,
  laser: PD_RANGE,
  macMini: 24_000,
  macHeavy: 72_000,
  macMega: 96_000,
  rail: 36_000,
  plasma: 18_000,
  pulse: 6000,
  mine: 500,
  disruptor: 60_000,
  disruptorBuoy: 15_000,
  // The Black Ship. Kinetic point defense stays close, a counter missile goes
  // out to meet a volley, and light arrives as it is fired.
  flak: 1500,
  counterMissile: 12_000,
  massDriver: 12_000,
  laserLight: 10_000,
  laserHeavy: 24_000,
  particle: 28_000,
  pulseBeam: 32_000,
  scrambler: 10_000,
  scanner: 60_000,
};
export type Reach = keyof typeof partReach;
// How fast a shot crosses it, in km/s. A beam arrives as it is fired.
export const partSpeed: Partial<Record<Reach, number>> = {
  autocannon: 12,
  chainGun: 40,
  macMini: 300,
  mac: ENGINES.mac.speed,
  macHeavy: 480,
  macMega: 520,
  rail: 360,
  plasma: 240,
  pulse: 180,
  massDriver: 90,
};

// ── How a ship flies ────────────────────────────────────────────────────

// Exhaust speed of a main drive in km/s.
export const EXHAUST_SPEED = 250;
// Sustained thrust in g, and the Δv in km/s a hull keeps for work around a
// world. Only the hulls under the flagship's flag report theirs.
export type Drive = { g: number; deltaV: number };
export const hullDrives = {
  vigil: { g: 0.95, deltaV: 24 },
  wayfarer: { g: 0.95, deltaV: 36 },
  scout: { g: 1.5, deltaV: 30 },
  'ev-01': { g: 1.1, deltaV: 32 },
  defender: { g: 0.48, deltaV: 18 },
  intrepid: { g: 0.4, deltaV: 16 },
} satisfies Record<string, Drive>;
// What a recogniser gives a hostile hull, in g. A heavier hull is slower.
export const hostileThrust = {
  'jung-battleship': 0.45,
  'jung-carrier': 0.5,
  'jung-cruiser': 0.7,
  'jung-destroyer': 0.9,
  'jung-striker': 1.1,
  'jung-launcher': 0.8,
  'jung-frigate': 0.95,
  'jung-picket': 1,
  'jung-corvette': 1.4,
  'jung-gunboat': 1.6,
  'jung-troopship': 0.5,
  'jung-station': 0,
  'jung-engineer': 0.4,
  'jung-miner': 0.3,
  'jung-tanker': 0.35,
  'jung-tug': 0.6,
  // The battle platform is towed into place. She fights where she lies.
  'ton-emora': 0.05,
  // A raider is a courier's hull with guns on it, and flies like one.
  raider: 1.2,
};
