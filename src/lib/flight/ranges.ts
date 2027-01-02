// The one table of how far things see, shoot and fly, in km, km/s and g.
// Every ring, reading, board and pilot takes its figures from here, so a
// sensor or a weapon reaches as far on one page as on the next. All of it is
// Starhood's own: nothing published gives these ships a range or a drive.
// Battles take theirs from here too. `ranges.test.ts` finds a range written
// anywhere else.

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

// A hunter with her drive cold and her array out reads heat this many times
// farther than a ship under way. Behind her own lit drive she reads almost none.
export const huntingEars = { cold: 6, lit: 0.35 };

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

// ── How well a contact is held ──────────────────────────────────────────

// A world hides what is behind it, and so does its air, up to this height in
// km. Rounds that dip into it burn up. Only Earth's is thick and tall enough
// to count.
export const airKm: Record<string, number> = { earth: 100 };
// Heat gives a direction, to this many radians. Range has to be worked out
// from how the direction changes, or from a second ship. Radar gives it at
// once, to this many km.
export const BEARING_ERROR = 2e-5;
export const RADAR_ERROR = 1;
// How well a contact must be placed, in km, before a weapon is worth firing.
// A slug cannot steer, so it needs the best track of all.
export const solutionError = { missile: 1500, torpedo: 800, drone: 1500, rail: 5 };
// Inside this a round's own seeker takes over from the fleet's track.
export const SEEKER_RANGE = 15_000;
// How far small craft and rounds show, in km: with the drive cold and lit.
// A plume of a few tonnes of thrust is a small thing beside a ship's.
export const craftHeat = {
  Scout: { cold: 1400, lit: 38_000 },
  Sensor: { cold: 2000, lit: 32_000 },
  Fighter: { cold: 6000, lit: 90_000 },
  Shuttle: { cold: 7000, lit: 70_000 },
  Missile: { cold: 4000, lit: 60_000 },
  Torpedo: { cold: 5000, lit: 50_000 },
  Drone: { cold: 4500, lit: 60_000 },
  // A slug is hot from the rails and has nothing to cool it.
  Slug: { cold: 2500, lit: 2500 },
};
// A search radar on the ground has a dish no ship could carry. It sees what
// stands at least this many degrees above its horizon.
export const GROUND_RADAR = 45_000;
export const GROUND_ELEVATION = 10;

// ── What a ship can hit ─────────────────────────────────────────────────

// Nominal ranges used by the abstract flight simulation. Tactical shots
// use the fitted weapon and its effective flight time below.
export const weaponReach = { missile: 450_000, mac: 48_000, rail: 36_000, torpedo: 190_000, drone: 120_000 };
export const MISSILE_RANGE = weaponReach.missile;
export const PD_RANGE = 3500;
// Guns and lasers of the point defense, and what a fighter shoots with.
export const GUN_RANGE = 500;
export const FIGHTER_RANGE = 300;
// Against another fighter those guns only tell fully inside this. Farther out
// she has time to step aside, and the chance falls with the square of range.
export const KNIFE_RANGE = 60;
// How well a fighter must hold a small craft or a round, in km, before she lets
// a missile go at it.
export const CRAFT_TRACK = 25;
// The guns of a warship cover her own craft against missiles this close to her.
// Farther out the small rounds of a dogfight fly among friends, and she holds.
export const UMBRELLA_RANGE = 40;
// The turrets of a gunship, which shoot at rounds near her.
export const TURRET_RANGE = 60;
// Inner chart radii in km, shared by the tactical ruler and fighter scope.
export const FORMATION_RADIUS = 4;
export const FLIGHT_RADIUS = 32;
// A squadron flies out to meet what comes inside this.
export const SORTIE_RANGE = 3500;
// Inside this a ship starts to evade an incoming round.
export const EVADE_RANGE = 12_000;
// Thrust in g, speed gained in km/s, life in seconds and propellant in kg.
export const ENGINES = {
  missile: { g: 32, speed: 78, life: 7200, fuel: 200 },
  mac: { g: 0, speed: 420, life: 130, fuel: 0 },
  rail: { g: 0, speed: 360, life: 115, fuel: 0 },
  torpedo: { g: 15, speed: 54, life: 4600, fuel: 160 },
  drone: { g: 46, speed: 92, life: 1800, fuel: 240 },
  // Out of the swarm pod of a small craft. Quick off the rail and soon spent.
  dart: { g: 60, speed: 12, life: 200, fuel: 12 },
};

// Parts that go on a hardpoint, in km: guns, point defense, and how far a
// mine wakes or a disruptor holds. `lib/fitting/components` names a row here
// for each. A MAC, a rail gun and a torpedo tube reach as far as the
// batteries above.
export const partReach = {
  ...weaponReach,
  autocannon: 300,
  chainGun: 1000,
  laser: PD_RANGE,
  macMini: 24_000,
  macHeavy: 72_000,
  macMega: 96_000,
  plasma: 18_000,
  pulse: 6000,
  mine: 500,
  disruptor: 60_000,
  disruptorBuoy: 15_000,
  // Modules for the bays of small craft: a dart burns out early, a torpedo that
  // is let go cold has to be let go near, and a plasma lance spreads until it
  // only warms what it meets.
  dart: 2000,
  coldDrop: 4000,
  lance: 10_000,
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
// How near to a ship a small craft goes before she lets each round go, in km. A
// missile needs this much room to be at full speed when it meets point defense.
export const strikeReach = { missile: 12_000, torpedo: partReach.coldDrop, dart: partReach.dart };
// How fast a shot crosses it, in km/s. A beam arrives as it is fired.
export const partSpeed: Partial<Record<Reach, number>> = {
  autocannon: 12,
  chainGun: 40,
  macMini: 300,
  mac: ENGINES.mac.speed,
  macHeavy: 480,
  macMega: 520,
  rail: ENGINES.rail.speed,
  plasma: 240,
  pulse: 180,
  massDriver: 90,
};

// The useful time of flight is shorter than the life of a round. A quarter
// power models a shot whose damaging area grows with the square root of
// energy, while the target's displacement grows with time squared.
export const REACH_TUNING = 1;
const effective = (km: number) => Math.min(QUIET_RANGE, Number((REACH_TUNING * km).toPrecision(2)));
export function gunReach({ reach, damage }: { reach: Reach; damage: number }) {
  const speed = partSpeed[reach];
  if (!speed || reach === 'massDriver') return partReach[reach];
  const seconds = reach === 'rail' || reach === 'chainGun' || reach === 'plasma' ? 10.72 : 10.6;
  return effective(speed * seconds * damage ** 0.25);
}

// Burn to cruise then coast until the seeker can no longer be expected to
// acquire. The reserve for terminal corrections stays in the flight model.
function guidedReach(key: 'missile' | 'torpedo' | 'drone', seekerSeconds: number) {
  const { g, speed, life } = ENGINES[key];
  const burn = speed / (g * 0.00980665);
  return effective(speed * (Math.min(life, seekerSeconds) - burn / 2));
}
export const tacticalReach = {
  missile: guidedReach('missile', 1125),
  torpedo: guidedReach('torpedo', 1125),
  drone: guidedReach('drone', 550),
  rail: gunReach({ reach: 'rail', damage: 14 }),
};

// Reconnaissance craft carry no warhead. Radar is against a frigate, in km.
export const reconCraft = {
  Scout: { g: 8, deltaV: 90, radar: 16_000, passive: 0.45 },
  Sensor: { g: 4, deltaV: 64, radar: 24_000, passive: 0.8 },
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
  simurgh: { g: 0.55, deltaV: 20 },
  // The captain's own trader on the uncharted run: one g all day, this in a hurry.
  magpie: { g: 1.5, deltaV: 28 },
} satisfies Record<string, Drive>;
// Aurora on her main drives in a fight, the least her course board sets. Her
// Δv is what is in the tank. The figure here is for an exercise.
export const flagshipDrive: Drive = { g: 1, deltaV: 60 };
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
// The Takaran warships and Karuzara have no published thrust. Battle
// exercises use these estimates in g, by the size of the ship.
export const guestThrust = { cruiser: 0.6, battleship: 0.45, avendahl: 0.35, karuzara: 0.02 };
