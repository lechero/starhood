import { admiralRange, type DistanceUnit } from '../lib/astro/admiral-distance';
import { priorities, pursue } from './fighter-command';
import { Recon, type Mission, type ReconKind } from './battle-recon';
import { batteryFor, type Fits } from './battle-loadout';
import { AdmiralOrbit } from './admiral-orbit';
import type { OrbitField } from './orbit-field';
import { AdmiralDeck } from './admiral-deck';
import { AirWeapons, burst, motorOf, type Leash } from './cac/weapons';
import { rearm, restock, type Shot, type Store } from './cac/stores';
import { turretFire } from './cac/turrets';
import type { DeckCraft } from './aurora/live-sortie';
import { railState, releaseTime } from './aurora/catapult';
import { BattleTracks, Forecasts, type GroundWatch } from './battle-tracks';
import {
  arms,
  closest,
  dodged,
  flightSeconds,
  shellOf,
  slugHit,
  slugOdds,
  steer,
  struck,
  type RoundKind,
  type Shell,
} from './battle-weapons';
import { finished, Navigator, nextEdge, thrustAt, type Course } from './battle-course';
import { channelsOf, CloseDefense, leak, spread, type Cover } from './close-defense';
import { climb, dayOf, siteFix, sitesOn, type GroundSite } from './ground-sites';
import { Outlook } from './battle-outlook';
import { command, habits, mindOf, openFire, type Habit, type Mind } from './raid-command';
import { raidState, type RaidStart } from './raid-start';
import { FleetOrders, escortOffset, posts, profile } from './fleet-orders';
import type { Vec3 } from '../lib/astro/kepler';
import type { Wing } from '../lib/flight/aurora/grid';
import { subtract } from '../lib/flight/propagator';
import type { Posture } from '../lib/vessel/signature';
import { lengthM, launchTubes, slot } from './aurora/airframes';
import { craftDrive, drive, gravity, physicsStep } from './aurora/flight-physics';
import { lanes, rounds } from './aurora/ordnance-flight';
import { metresPerUnit } from './aurora/profile';
import { capitals, fighters, modelMetres, wingName, type Capital, type Hull } from './capitals';
import type { InterceptCommand } from './fleet-intercepts';
import { deploymentId, type InterceptOutcome } from '../lib/vessel/orders';
import {
  FIGHTER_RANGE,
  flagshipDrive,
  guestThrust,
  hostileThrust,
  hullDrives,
  PD_RANGE,
  SORTIE_RANGE,
  type Drive,
} from '../lib/flight/ranges';

// An engagement in orbit. Contacts keep metres, m/s and seconds in a freely
// falling frame, under the gravity of the whole system, so that a hull and a
// world's far side are in the same picture. The bridge consumes whole ticks.
export const battleStep = physicsStep;
// How the clock is cut, in seconds. A fight is coasting for most of its
// hours, so it moves in long strides while nothing can touch anything else.
// Rounds in the air are followed closely, and a round inside `tickWithin` of
// what it was fired at has the full sixty steps a second.
const settled = new Set(['On station', 'Under orders']);
export const strides = { coast: 60, rounds: 5, power: 10, contact: 10, close: 1 };
// A battle platform takes a squadron to wear down, a warship does not.
const strength = (metres: number) => Math.round(112 * Math.max(1, metres / 2000) ** 0.7);
export const tickWithin = 500_000;
// Two hulls this close are in the same view, and fly in it.
const together = 50_000;
// Enemies inside this keep a closer watch on each other.
const watchful = 200_000_000;
// Evasive burns: a short push across the line of fire, every so often.
const jinkEvery = 40 / battleStep;
const jinkFor = 10 / battleStep;
// A fight is over when the last raider is this far off and still going.
const away = 120_000_000;
// It is over too when she has given up without the fuel to leave, and nobody
// has fired for this many seconds. She would circle the world for ever.
const calmAfter = 6 * 3600;
// A craft with a torpedo does not stop short of a ship. She aims for a point
// this far beyond, in metres, and so has all her speed when she lets go.
const runIn = -60_000;

export interface Rack {
  ammo: Record<Order, number>;
  ready: Record<Order, number>;
  /** Whether she has fired yet, and so given herself away. */
  fired?: boolean;
  /** Missiles she sends off together, if her cells set it and not her crew. */
  salvo?: number;
  /** Rail batteries that bear, for a ship with more than one. */
  guns?: number;
}
const rack = (Missiles = 12, Torpedoes = 6, Slugs = 30, Drones = 4): Rack => ({
  ammo: { Missiles, Torpedoes, Slugs, Drones, Wing: 0, Evade: 1 },
  ready: { Missiles: 0, Torpedoes: 0, Slugs: 0, Drones: 0, Wing: 0, Evade: 0 },
});
export type BattleModel = 'aurora' | 'petrel' | Hull | Shell;
export type BattleKind = ReconKind | 'Ship' | 'Fighter' | 'Shuttle' | RoundKind;
export type Order = Shell | 'Wing' | 'Evade';
export interface Unit {
  id: number;
  name: string;
  model: BattleModel;
  kind: BattleKind;
  friendly: boolean;
  length: number;
  driveG?: number;
  deployment?: string;
  rack?: Rack;
  recon?: Mission;
  defenseReady?: number;
  posture?: Posture;
  /** The burns she has been given, if any. */
  /** When a round was expected to arrive, as it was fired. */
  due?: number;
  /** The way she points, once she has turned from her first heading. */
  nose?: Vec3;
  course?: Course;
  /** She throws off a railgun's aim with short burns. */
  jink?: boolean;
  /** Who she fights as when nobody gives her orders. */
  mind?: Mind;
  /** Fighters still aboard. */
  docked?: number;
  wingModel?: 'jung-bomber';
  /** Which place in the formation is hers. */
  post?: number;
  /** A place of her own from the flagship, in metres, in a formation somebody chose. */
  place?: Vec3;
  hp: number;
  maxHp: number;
  position: Vec3;
  previous: Vec3;
  velocity: Vec3;
  acceleration?: Vec3;
  trail: Vec3[];
  age: number;
  load: number;
  deltaV: number;
  target: number;
  nextFire: number;
  ignition: number;
  lane?: number;
  wingNumber?: number;
  deck?: DeckCraft;
  launcher: number;
  // The newest hits on this hull, for the view to burn into its plating.
  wounds?: Wound[];
  // What is left of a capital's thrust and of her rate of fire, from 1.
  drive?: number;
  battery?: number;
  /** What is in the bays of a small craft: see cac/stores.ts. */
  stores?: Store[];
  /** How much farther she sees with a sensor pod, as a share. */
  keen?: number;
  /** Release of weapons, where her flight departs from the wing. */
  leash?: Leash;
  /** When the turrets of a gunship can fire again. */
  turrets?: number;
  /** A round that came out of a bay. */
  shot?: Shot;
}
export type Weapon = 'Missile' | 'Torpedo' | 'Guns';
// The bearing a hit came from, as a unit vector in the battle frame.
export interface Wound {
  from: Vec3;
  time: number;
  power: number;
}
// A hull that has just been lost. It coasts on while it comes apart.
export interface Wreck {
  unit: Unit;
  time: number;
}
export const wreckLife = (unit: Pick<Unit, 'kind'>) => (unit.kind === 'Ship' ? 9 : 2.4);
export interface BattleEffect {
  position: Vec3;
  from?: Vec3;
  size: number;
  time: number;
  friendly: boolean;
  // What struck, whom, and whether it finished its target.
  weapon?: Weapon;
  struck?: number;
  kill?: boolean;
}
// One hit on the flagship, for whoever keeps her field, plating and circuits.
// The attacker's offset from her centre is in metres, in her keel frame.
export interface FlagStrike {
  weapon: Weapon;
  damage: number;
  from: Vec3;
  roll: number;
}
export interface FlagArmor {
  // Hull integrity left, from 0 to 100, a few words for the battle bar and
  // where on the hull it landed, in metres from her centre.
  strike(hit: FlagStrike): { hull: number; note: string; point?: Vec3 };
}
type Motion = Pick<Unit, 'position' | 'previous' | 'velocity' | 'deltaV' | 'load' | 'age' | 'acceleration'> & {
  unit: Unit;
};
/** A capital somebody brings to a fight. Without a load of her own she has
 * what any raider or escort has. */
export interface BattleShip {
  name: string;
  hull: string;
  hp: number;
  /** What is left of her as the fight opens, from 0 to 1. */
  health?: number;
  /** Where an ally keeps station from the flagship, in metres. */
  post?: Vec3;
  /** Missiles, torpedoes, slugs and drones aboard. */
  rounds?: readonly [Missiles: number, Torpedoes: number, Slugs: number, Drones: number];
  salvo?: number;
  guns?: number;
  /** Fighters she launches once there is something in reach of them. */
  fighters?: number;
  wingModel?: Unit['wingModel'];
  /** How a hostile crew fights, if not the way of its navy. */
  crew?: Habit;
}
// Who is in a fight besides the flagship and her escort, when somebody other
// than the exercise says: the capitals that come in place of the two
// raiders, ships of her own task force, and picket fighters already on
// station, two to a flight.
export interface BattleScenario {
  // Which fight this is, kept with the battle through a save.
  tag?: string;
  hostiles?: readonly BattleShip[];
  allies?: readonly BattleShip[];
  pickets?: number;
  picketModel?: 'falcon' | 'cobra';
  /** The ally aimed at by the first volley of a scramble. */
  openingTarget?: string;
  message?: string;
  // How the raid comes in, when that has been settled beforehand.
  start?: RaidStart;
}
export type ContactPolicy = 'hulls' | 'guided' | 'all';
export const isRound = (unit: Pick<Unit, 'kind'>) =>
  unit.kind === 'Missile' || unit.kind === 'Torpedo' || unit.kind === 'Drone' || unit.kind === 'Slug';
/** What the plot says happened, newest last. */
export type EventKind =
  | 'contact'
  | 'solution'
  | 'lost'
  | 'launch'
  | 'miss'
  | 'stopped'
  | 'hit'
  | 'order'
  | 'burn'
  | 'arrive'
  | 'pass'
  | 'leave'
  | 'end';
export interface BattleEvent {
  time: number;
  kind: EventKind;
  text: string;
  friendly?: boolean;
  unit?: number;
}
// Events that stop a clock that is running ahead.
const stops = new Set<EventKind>(['contact', 'solution', 'lost', 'hit', 'pass', 'leave', 'end', 'arrive']);
const logLength = 80;
export interface Quote {
  /** Seconds to the target, and the chance that one round tells. */
  seconds: number;
  chance: number;
}
/** Something to come that the captain can wait for. */
export interface Upcoming {
  time: number;
  kind: 'burn' | 'arrive' | 'impact' | 'mask' | 'clear' | 'pass' | 'close';
  text: string;
  danger?: boolean;
}
// Only living hulls can carry the spectator camera. The flagship is first
// in the roster. After a loss fall back to it, then to the first survivor.
/** The way a hull points. Her drive pushes along it, so she turns to burn. */
export const facing = (u: Pick<Unit, 'nose' | 'friendly'>): Vec3 => u.nose ?? [u.friendly ? 1 : -1, 0, 0];
// Radians a second a ship comes about at.
const turnRate = 0.07;
function comeAbout(u: Unit, thrust: Vec3, seconds: number) {
  const from = facing(u);
  const to = along(thrust, 1);
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(from, to))));
  const share = Math.min(1, (turnRate * seconds) / Math.max(1e-6, angle));
  // Two opposite ways have no turn between them, so start it to one side.
  const side: Vec3 = angle > 3.1 ? [from[1], -from[0], 0.1] : [0, 0, 0];
  u.nose = along(add(add(scaled(from, 1 - share), scaled(to, share)), scaled(side, 0.2 * (1 - share))), 1);
}
export function battleSubject<T extends Pick<Unit, 'kind' | 'id'>>(units: readonly T[], id: number) {
  return units.find((u) => u.id === id && !isRound(u)) ?? units.find((u) => !isRound(u));
}

const lengths = {
  aurora: 1477,
  ...modelMetres,
  ...lengthM,
  Missiles: rounds.Missiles.length,
  Torpedoes: rounds.Torpedoes.length,
  Slugs: 6,
  Drones: 24,
};
// A hull the charts know is drawn as itself. Anything else is a frigate.
const hullOf = (hull: string) => capitals.find((ship) => ship.hull === hull) ?? 'vigil';
// The Δv a hull keeps for work around a world. One without a figure of her
// own fights on a frigate's tank.
export const shipDrive = (model: string): Drive =>
  model === 'aurora' ? flagshipDrive : ((hullDrives as Record<string, Drive>)[model] ?? hullDrives.vigil);
// Sustained thrust of a warship's class. A hull nobody has a figure for flies
// like a frigate.
const classThrust: Record<string, number | undefined> = {
  ...hostileThrust,
  ...guestThrust,
  ...Object.fromEntries(Object.entries(hullDrives).map(([hull, { g }]) => [hull, g])),
};
const scaled = (v: Vec3, n: number): Vec3 => [v[0] * n, v[1] * n, v[2] * n];
const fraction = (n: number) => n - Math.floor(n);
// Whether a ship's battery can still feed her point defense.
const armed = (ship: Unit) => ship.rack?.guns !== 0 && (ship.battery ?? 1) > 0.55;
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const rangeTo = (a: Unit, b: Unit) => Math.hypot(...subtract(a.position, b.position));
// The sustained burn each drive is built for. An evasive burn runs hotter.
export const ratedG = (unit: Unit) => (isRound(unit) ? arms[shellOf(unit.kind as RoundKind)].g : profile(unit).g);
const along = (a: Vec3, size: number) => scaled(a, size / Math.max(1e-12, Math.hypot(...a)));

// Every pilot and drive requests a new velocity. Only a finite impulse can
// change it. Integrate a partial last burn and coast for the rest of the tick.
export function fly(unit: Unit, desired: Vec3, limitG: number) {
  unit.previous = [...unit.position];
  // Engines respond only to the drive impulse. Aurora's acceleration and
  // differential gravity also change the carrier-relative velocity.
  const before: Vec3 = [...unit.velocity];
  drive(unit, desired, limitG);
  unit.acceleration = subtract(unit.velocity, before).map((x) => x / battleStep) as Vec3;
  if (unit.deck) unit.deck.acceleration = unit.acceleration;
  unit.age += battleStep;
}

// The exercise's two raiders. A raid flies in company: where each capital
// keeps from the first, in km.
export const exerciseRaiders: readonly BattleShip[] = [
  { name: 'Rook', hull: 'wayfarer', hp: 80 },
  { name: 'Talon', hull: 'vigil', hp: 70 },
];
const raiderSlots: Vec3[] = [
  [0, 0, 0],
  [260, -620, 140],
  [-310, 540, -180],
  [560, 420, 90],
  [-620, -380, -120],
  [120, 1010, 210],
];
const closeSlots: Vec3[] = [
  [0, 0, 0],
  [120, -260, 90],
  [-150, 240, -80],
  [230, 190, 40],
  [-260, -170, -60],
  [50, 430, 100],
];
// What a hostile hull launches: the Jung fly their own, everybody else Vipers.
const jungFighter = fighters.find((craft) => craft.hull === 'jung')!;
const bomber = fighters.find((craft) => craft.hull === 'jung-bomber')!;
const fightersOf = (parent: Unit) =>
  parent.wingModel === 'jung-bomber' ? bomber.name : parent.model.startsWith('jung') ? jungFighter.name : 'Viper';
// Where the pickets fly beside her, in metres.
const picketSlots: Vec3[] = [
  [-5200, 2500, 260],
  [-5450, 2760, 200],
  [-5300, -3100, -180],
  [-5560, -3350, -240],
];
// Only the forward tubes bear on what is ahead.
const forwardTubes = lanes.Torpedoes.filter((lane) => lane.burn.velocity[0] > 0);
export class VesselBattle {
  units: Unit[] = [];
  effects: BattleEffect[] = [];
  wrecks: Wreck[] = [];
  /** What has happened, for the timeline. */
  log: BattleEvent[] = [];
  // Without one the flagship is a plain hundred points, as in the exercise.
  armor?: FlagArmor;
  // What the flagship's circuits allow at this instant: her launchers, her
  // close defense, and the share of her rated thrust the drives still give.
  readonly readiness = { missiles: true, tubes: true, pointDefense: true, thrust: 1 };
  flag: Unit;
  lost: string[] = [];
  readonly origin: Vec3;
  lock = 0;
  readonly deck?: AdmiralDeck;
  fighting = false;
  private mustered = false;
  get patrolling() {
    return this.mustered && !this.fighting && !this.result;
  }
  /** Fought from the Admiral's bridge, with a fleet to give orders to. */
  get fleet() {
    return !!this.deck || !!this.intercept;
  }
  started = 0;
  get battleTime() {
    return (this.finished ?? this.time) - this.started;
  }
  private ahead?: Outlook;
  /** What is due, for the chart and the timeline alike. */
  get outlook() {
    return (this.ahead ??= new Outlook(this));
  }
  private finished?: number;
  get operating() {
    return !this.orbit?.impact && (this.mustered || this.fighting || !!this.deck?.active.length || this.recon.active);
  }
  result = '';
  outcome?: InterceptOutcome;
  /** How the raid comes in, and the throw of the dice behind it. */
  start: RaidStart = 'Inbound';
  seed = 1;
  // Read once, as the fight is joined.
  scenario?: BattleScenario;
  // The tag of the scenario this fight was joined with, and the ships it brought.
  cast = '';
  allied: string[] = [];
  private fates: Record<string, number> = {};
  // Vipers that fly with each raider against a carrier deck: a flight of
  // four between them. A Starhood choice. Four a raider downed a whole
  // squadron as it left the tubes a pair at a time.
  escortFlight = 2;
  message = 'Defend Aurora · Disable both raiders';
  readonly laneStart: number[] = [];
  readonly ammo: Record<Order, number> = { Missiles: 12, Torpedoes: 6, Slugs: 40, Drones: 6, Wing: 2, Evade: 1 };
  // Told of every round that leaves a tube, for whoever keeps the magazines.
  onFire?: (round: 'Missiles' | 'Torpedoes') => void;
  readonly ready: Record<Order, number> = { Missiles: 0, Torpedoes: 0, Slugs: 0, Drones: 0, Wing: 0, Evade: 0 };
  /** Rounds of a salvo that wait their turn, so that they arrive together.
   * `led` ones were fired under an order to attack. */
  queue: { at: number; by: number; target: number; shell: Shell; led?: boolean; hold?: number }[] = [];
  readonly defense = new CloseDefense();
  /** What the small craft do with the modules in their bays. */
  readonly air = new AirWeapons(this);
  /** Missiles left at each battery on the ground. */
  readonly stock: Record<string, number> = {};
  private sitesAt = -Infinity;
  private sequence = 0;
  private ticks = 0;
  private carry = 0;
  // When somebody last fired or was hit.
  private lastShot = 0;
  // Something happened that a clock running ahead should stop for.
  private alarm = false;
  /** New sensor tracks at the stopping instant, independent of subsequent log messages. */
  readonly sightings: number[] = [];
  private watchContacts: ContactPolicy | undefined;

  private serial: Record<Shell, number> = { Missiles: 0, Torpedoes: 0, Slugs: 0, Drones: 0 };
  private nextTube = { Missiles: 0, Torpedoes: 0 };
  get tick() {
    return this.ticks;
  }
  get time() {
    return this.ticks * battleStep;
  }
  /** The clock on the wall: the last whole stride and the look ahead of it. */
  get now() {
    return (this.ticks + this.lead) * battleStep;
  }
  // Ticks the picture stands ahead of the last whole stride, and what every
  // contact was at that stride. Decisions are only ever taken on the stride,
  // so a fight goes the same way at every clock rate.
  private lead = 0;
  private held?: {
    field: ReturnType<OrbitField['hold']>;
    units: Motion[];
    adrift: { body: { position: Vec3; velocity: Vec3 }; position: Vec3; velocity: Vec3 }[];
  };

  readonly orbit?: AdmiralOrbit;
  readonly commands: FleetOrders;
  readonly nav: Navigator;
  // The sensor picture: heat, track sources and history for every contact.
  readonly tracks = new BattleTracks();
  readonly recon = new Recon(this);
  readonly forecasts: Forecasts;
  constructor(
    readonly wing: Wing = 'eagle',
    readonly space: OrbitField,
    carrier = false,
    public intercept?: InterceptCommand,
  ) {
    const ship = intercept?.observer.ship;
    this.flag = this.create(ship?.name ?? 'Aurora', ship ?? 'aurora', 'Ship', true, [-6800, -500, 0], [0, 0, 0], 100);
    this.origin = [...this.flag.position];
    this.flag.posture = 'link';
    this.nav = new Navigator(space, this.origin, () => this);
    this.forecasts = new Forecasts(space, this.origin);
    this.commands = new FleetOrders(this, space);
    this.tracks.hidden = true;
    this.tracks.sight = {
      masked: (a, b) => space.occluded(a, b, this.origin),
      light: (a, b) => space.light(a, b, this.origin),
      place: (at) => space.about(at, this.origin),
    };
    if (intercept) {
      this.flag.deployment = deploymentId(intercept.order);
      this.flag.driveG = intercept.drive.g;
      this.flag.deltaV = intercept.drive.deltaV * 1000;
      this.ammo.Wing = 0;
      this.fighting = true;
      this.reinforce(intercept);
      // The contact is where the watch has her: on her own orbit, and not
      // moved up for the fight. Traffic raiders have no catalogued hull, so
      // use a frigate for them.
      const { order, target, fix } = intercept;
      const enemy = this.create(order.name, target ?? 'vigil', 'Ship', false, [0, 0, 0], [0, 0, 0], target ? strength(target.span) : 80);
      const world = space.world(order.world, space.elapsed);
      space.place(enemy, this.origin, {
        position: add(world.position, fix.offset),
        velocity: add(world.velocity, fix.velocity),
      });
      this.arm(enemy, target?.faction === 'Jung' ? 'jung' : 'pirate');
      enemy.docked = 2;
      this.settleIn(enemy);
      // A patrol has shadowed her for hours before it is told to attack.
      this.tracks.acquire(enemy, ratedG);
      this.lock = enemy.id;
      this.message = 'Intercept ' + enemy.name;
    } else if (carrier) {
      if (space instanceof AdmiralOrbit) {
        this.orbit = space;
        this.flag.deltaV = space.deltaV;
      }
      this.deck = new AdmiralDeck(this);
      // On a carrier deck the Wing count is squadrons ready to launch.
      this.ammo.Wing = this.deck.readySquadrons;
    } else {
      this.start = 'Close pass';
      this.engage();
    }
    this.watch(0);
  }

  // A new contact starts its history where it is.
  private settleIn(unit: Unit) {
    unit.previous = [...unit.position];
    unit.trail = [[...unit.position]];
  }
  // What a scenario says she carries.
  private supply(unit: Unit, { rounds, salvo, guns }: BattleShip) {
    if (rounds) unit.rack = { ...rack(...rounds), salvo, guns };
  }
  // Seconds before a ship has the next round up. More rail batteries take
  // turns, and a damaged one is slower.
  private cycle(shell: Shell, unit: Unit) {
    return arms[shell].reload / ((unit.battery ?? 1) * (shell === 'Slugs' ? (unit.rack?.guns ?? 1) : 1));
  }
  private arm(unit: Unit, habit: Habit) {
    unit.mind = mindOf(habit, this.time + unit.id * 0.7);
    unit.posture = habit === 'fleet' ? 'link' : habit === 'pirate' ? 'silent' : 'link';
    unit.rack ??= unit.length > 8000 ? rack(40, 20, 200, 12) : habit === 'fleet' ? rack() : rack(8, 2, 20, 0);
  }

  /** Put something on the timeline and on the battle bar. */
  note(kind: EventKind, unit: Unit | undefined, text: string, stop = stops.has(kind)) {
    // Nobody is told what a raider does that they cannot see.
    if (unit && !unit.friendly && !this.tracks.holds(unit)) return;
    this.message = text;
    this.log.push({ time: this.time, kind, text, friendly: unit?.friendly, unit: unit?.id });
    if (this.log.length > logLength) this.log.shift();
    if (stop) this.alarm = true;
  }

  // A formation can fly indefinitely, including with the entire wing aboard.
  // Joining a fight only adds the opposing force and starts its objective timer.
  assemble() {
    this.commit();
    if (!this.deck || this.fighting || this.patrolling || !this.flag.hp) return;
    if (!this.mustered) {
      this.mustered = true;
      this.escort(add(this.flag.position, escortOffset));
    }
    this.muster();
    this.result = '';
    this.finished = undefined;
    this.lock = 0;
    this.effects = [];
    this.message = 'Formation ready';
  }
  private escort(position: Vec3) {
    const vigil = this.create('Vigil', 'vigil', 'Ship', true, position, [...this.flag.velocity], 64);
    this.arm(vigil, 'fleet');
    return vigil;
  }
  // Bring in the ships that sail with her as they are now, and let go of any
  // that have been sent elsewhere since. One already here is not moved. A
  // scenario can bring another ship of the same name, and she takes over.
  private muster() {
    const allies = (this.scenario?.allies ?? []).slice(0, posts.length - 1);
    const here = (name: string) => this.units.find((u) => u.friendly && u.kind === 'Ship' && u.name === name);
    const gone = this.allied
      .map(here)
      .filter((unit) => !allies.some((ship) => ship.name === unit?.name && ship.hp === unit.maxHp));
    this.units = this.units.filter((u) => !gone.includes(u));
    for (const unit of gone) if (unit) this.commands.tasks.delete(unit.id);
    allies.forEach((ship, i) => {
      const place = ship.post ?? posts[i + 1];
      const ally =
        here(ship.name) ??
        this.create(
          ship.name,
          hullOf(ship.hull),
          'Ship',
          true,
          add(this.flag.position, place),
          [...this.flag.velocity],
          ship.hp,
        );
      ally.place = ship.post && [...ship.post];
      ally.post = i + 1;
      ally.hp = ship.hp * (ship.health ?? 1);
      this.supply(ally, ship);
      // A scout has no battery. She sees for the others.
      if (ship.hull === 'scout') ally.rack ??= rack(0, 0, 0, 4);
      this.arm(ally, 'fleet');
    });
    this.allied = allies.map((ship) => ship.name);
    this.fates = {};
  }
  /** What is left of a ship the scenario brought, from 0 to 1. Lost, it is nothing. */
  standing(name: string) {
    if (!this.allied.includes(name)) return;
    if (this.result && name in this.fates) return this.fates[name];
    const unit = this.units.find((u) => u.friendly && u.kind === 'Ship' && u.name === name);
    return unit ? Math.max(0, unit.hp / unit.maxHp) : 0;
  }
  standDown() {
    if (!this.patrolling || this.deck?.active.length || this.recon.active) return false;
    this.mustered = false;
    this.allied = [];
    this.units = [this.flag];
    this.commands.tasks.clear();
    this.commands.select([this.flag.id]);
    return true;
  }
  /** The raid opens. Nobody already here is moved to make room for it. */
  engage(start = this.start, seed = this.seed) {
    if (this.fighting || this.result) return;
    this.commit();
    this.fighting = true;
    this.started = this.time;
    this.lastShot = this.time;
    this.start = start;
    this.seed = seed;
    const cast = this.scenario;
    this.cast = cast?.tag ?? '';
    if (!this.mustered) this.escort(add(this.flag.position, escortOffset));
    this.muster();
    picketSlots.slice(0, 2 * Math.max(0, cast?.pickets ?? 0)).forEach((slot, i) => {
      const picket = this.fighter(true, i + 1, add(this.flag.position, slot));
      picket.name = (cast?.picketModel ? cast.picketModel[0].toUpperCase() + cast.picketModel.slice(1) : 'Picket') + ' ' + (i + 1);
    });
    for (const unit of this.units) if (unit.friendly && unit.mind) unit.mind.think = this.time;
    const { space, origin } = this;
    const ship = space.state(this.flag, origin);
    const habitOf = (hull: string): Habit =>
      !this.deck ? 'exercise' : hull.startsWith('jung') ? 'jung' : 'pirate';
    const raiders: readonly BattleShip[] = (cast?.hostiles?.length ? cast.hostiles : exerciseRaiders).slice(
      0,
      raiderSlots.length,
    );
    const entry = (i: number) => raidState(space, ship, start, seed, raiders[i].crew ?? habitOf(raiders[i].hull), i);
    const lead = entry(0);
    const near = start === 'Close pass' || start === 'Scramble';
    raiders.forEach((ship, i) => {
      const { name, hull, hp, health = 1 } = ship;
      const raider = this.create(name, hullOf(hull), 'Ship', false, [0, 0, 0], [0, 0, 0], hp);
      raider.hp = hp * health;
      const slot = (near ? closeSlots : raiderSlots)[i];
      const motion = start === 'Pursuit' && i ? entry(i) : { position: add(lead.position, slot), velocity: lead.velocity };
      space.place(raider, origin, motion);
      this.settleIn(raider);
      this.supply(raider, ship);
      this.arm(raider, ship.crew ?? habitOf(hull));
      raider.docked = ship.fighters ?? (this.deck ? this.escortFlight : 1);
      raider.wingModel = ship.wingModel;
    });
    if (!this.deck) {
      this.fighter(true, 1, add(this.flag.position, [230, 670, 155]));
      this.fighter(true, 2, add(this.flag.position, [-550, -550, 90]));
    }
    this.message =
      cast?.message ||
      (near ? 'Raiders on a close pass · Hold them off' : 'Raid warning · Nothing on the sensors yet');
    this.log.push({ time: this.time, kind: 'order', text: this.message });
    this.watch(0);
    if (start === 'Scramble') {
      // Start on the first volley. Use the actual magazines and sensor
      // fixes, so the first paused frame is already a playable intercept.
      const target = this.units.find((u) => u.friendly && u.name === cast?.openingTarget) ?? this.flag;
      for (const ship of this.hostiles) {
        if (ship.docked) this.release(ship, true);
        this.fire('Missiles', target, ship);
      }
      this.watch(0);
    }
  }

  // Only dynamics and instrument history travel with the save. Recreate
  // controllers, meshes, mission authority and the ephemeris from the live flight.
  // The save holds the last whole stride and the time run since.
  checkpoint() {
    const { lead } = this;
    this.rewind();
    const saved = { ...structuredClone(this.record()), lead };
    this.look(lead);
    return saved;
  }

  private record() {
    const { sequence, ticks, carry, serial, nextTube, started, lock, message, lost, ammo, ready, effects, mustered } = this;
    const { commands, cast, allied } = this;
    return {
      version: 2,
      epoch: this.space.epoch,
      recon: { stock: this.recon.available, serial: this.recon.serial, patrol: this.patrolling },
      recovery: this.result && (this.deck?.active.length || this.recon.active) ? {
        result: this.result, finished: this.finished, fates: this.fates,
      } : undefined,
      wing: this.wing,
      flag: this.flag.id,
      sequence,
      ticks,
      carry: Math.max(0, carry),
      serial,
      nextTube,
      start: this.start,
      seed: this.seed,
      started,
      lock,
      message,
      lost,
      ammo,
      ready,
      effects,
      mustered,
      cast,
      allied,
      log: this.log,
      queue: this.queue,
      stock: this.stock,
      defense: this.defense.checkpoint(),
      air: this.air.checkpoint(),
      units: this.units.map((unit) => ({ ...unit, deck: undefined })),
      tracks: this.tracks.checkpoint(),
      selected: [...commands.selected],
      tasks: [...commands.tasks],
      formation: commands.formation,
      deck: this.deck?.checkpoint(),
      orbit: this.orbit?.checkpoint(),
      space: this.orbit ? undefined : this.space.save(),
    };
  }

  resume(s: ReturnType<VesselBattle['checkpoint']>) {
    // A fight saved before battles moved to orbit scale has no place here.
    if (s.version !== 2) throw new Error('Saved by an older battle');
    if (
      (s.epoch !== undefined && (!Number.isFinite(s.epoch) || Math.abs(this.space.epoch - s.epoch) > 1 / 86400)) ||
      !!this.deck !== !!s.deck ||
      !!this.orbit !== !!s.orbit ||
      (this.deck && this.wing !== s.wing) ||
      !Array.isArray(s.units) ||
      s.units.length > 256 ||
      !Number.isSafeInteger(s.ticks) ||
      s.ticks < 0 ||
      !Number.isFinite(s.carry) ||
      s.carry < 0 ||
      s.carry > strides.coast
    )
      throw new Error('Invalid engagement');
    const vector = (v: Vec3) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
    const known = new Set<string>([
      'aurora',
      'petrel',
      ...Object.keys(arms),
      ...capitals.map((c) => c.hull),
      ...fighters.map((c) => c.hull),
    ]);
    const ids = new Set<number>();
    for (const unit of s.units) {
      if (
        !known.has(unit.model) ||
        ((unit.kind === 'Scout' || unit.kind === 'Sensor') !== !!unit.recon) ||
        (unit.recon && (!unit.friendly || !Number.isFinite(unit.recon.check) ||
          !['Move', 'Patrol', 'Hold', 'Shadow', 'Recall'].includes(unit.recon.order))) ||
        !vector(unit.position) ||
        !vector(unit.velocity) ||
        !Number.isFinite(unit.hp) ||
        !Number.isFinite(unit.deltaV) ||
        !Number.isFinite(unit.length) ||
        !Array.isArray(unit.trail) ||
        !Number.isSafeInteger(unit.id) ||
        ids.has(unit.id) ||
        unit.deck ||
        (unit.place && !vector(unit.place)) ||
        (unit.course && !unit.course.burns.every((b) => vector(b.thrust) && b.to >= b.from))
      )
        throw new Error('Invalid battle contact');
      // Existing Story checkpoints predate the picket seat field.
      if (unit.friendly && unit.kind === 'Fighter' && /^Picket [1-4]$/.test(unit.name))
        unit.wingNumber ??= Number(unit.name.at(-1));
      if (unit.kind === 'Fighter') restock(unit, unit.friendly ? this.fits : undefined);
      ids.add(unit.id);
    }
    const recovery = s.recovery;
    const patrol = s.recon?.patrol === true;
    if (patrol && (!s.mustered || !s.deck || recovery || s.units.some(u => !u.friendly)))
      throw new Error('Invalid patrol');
    if (recovery && (!s.deck || !['Aurora defended','Sector clear','Aurora disabled'].includes(recovery.result)
      || !Number.isFinite(recovery.finished) || !recovery.fates || (!s.deck.slots.some(slot => slot.flight) && !s.units.some(u => u.recon))
      || s.units.some(u => !u.friendly))) throw new Error('Invalid recovery');
    const flag = s.units.find((u) => u.id === s.flag);
    if (
      !flag?.friendly ||
      flag.kind !== 'Ship' ||
      !!this.intercept !== !!flag.deployment ||
      (!this.intercept && flag.model !== 'aurora') ||
      (this.intercept && !s.units.some(u => u.friendly && this.intercept!.members.some(
        m => u.deployment === deploymentId(m.order) && u.model === m.ship.hull,
      ))) ||
      (!recovery && !patrol && !s.units.some((u) => !u.friendly && u.kind === 'Ship'))
    )
      throw new Error('Incomplete engagement');
    for (const action of Object.keys(this.ammo) as Order[]) {
      if (!Number.isFinite(s.ammo[action]) || !Number.isFinite(s.ready[action])) throw new Error('Invalid magazine');
      this.ammo[action] = s.ammo[action];
      this.ready[action] = s.ready[action];
    }
    if (
      !Number.isSafeInteger(s.sequence) ||
      !Array.isArray(s.lost) ||
      !Array.isArray(s.effects) ||
      !Array.isArray(s.log) ||
      !Array.isArray(s.queue) ||
      !Number.isFinite(s.started)
    )
      throw new Error('Invalid battle frame');
    this.flag = flag;
    this.units = s.units;
    this.fighting = !recovery && !patrol;
    if (recovery) {
      this.result = recovery.result;
      this.finished = recovery.finished;
      this.fates = recovery.fates;
    }
    if (s.recon) {
      const { stock, serial } = s.recon;
      if (![stock, serial.Scout, serial.Sensor].every(n => Number.isSafeInteger(n) && n >= 0))
        throw new Error('Invalid drone rack');
      this.recon.stock = stock;
      this.recon.serial = { ...serial };
    }
    this.sequence = s.sequence;
    this.ticks = s.ticks;
    this.lastShot = this.time;
    this.carry = s.carry;
    this.serial = s.serial;
    this.nextTube = s.nextTube;
    this.start = s.start;
    this.seed = s.seed;
    this.started = s.started;
    this.lock = s.lock;
    this.message = s.message;
    this.lost = s.lost;
    this.effects = s.effects;
    this.mustered = s.mustered;
    this.cast = typeof s.cast === 'string' ? s.cast.slice(0, 40) : '';
    // A fight saved before the ships kept their damage says nothing of them.
    this.allied = Array.isArray(s.allied) ? s.allied.filter((name) => typeof name === 'string').slice(0, posts.length - 1) : [];
    this.log = s.log;
    this.queue = s.queue;
    Object.assign(this.stock, s.stock);
    this.defense.restore(s.defense);
    this.air.restore(s.air);
    this.tracks.restore(s.tracks);
    this.commands.select(s.selected);
    this.commands.formation = s.formation;
    this.commands.tasks.clear();
    for (const [id, task] of s.tasks) {
      if (
        !this.get(id)?.friendly ||
        (task.kind === 'Move' &&
          (!vector(task.goal) || (task.rally !== undefined && !(Number.isSafeInteger(task.rally) && task.rally > 0)))) ||
        (task.kind === 'Attack' && (!vector(task.offset) || this.get(task.target)?.friendly !== false)) ||
        ((task.kind === 'Defend' || task.kind === 'Patrol') &&
          (this.get(id)?.kind !== 'Fighter' ||
            !this.get(task.target)?.friendly ||
            task.target === id ||
            !priorities.includes(task.priority) ||
            !Number.isFinite(task.phase))) ||
        !['Move', 'Attack', 'Patrol', 'Defend', 'Coast', 'Hold', 'Break off', 'Form up'].includes(task.kind)
      )
        throw new Error('Invalid order');
      this.commands.tasks.set(id, task);
    }
    if (s.deck) this.deck!.resume(s.deck);
    if (s.orbit) this.orbit!.resume(s.orbit, (s.lead ?? 0) * battleStep);
    else if (s.space) this.space.load(s.space);
    this.tracks.refreshLinks(this.units);
    this.look(s.lead ?? 0);
    if (this.intercept) this.reinforce(this.intercept);
  }

  // A patrol arriving during a suspended fight joins the existing formation.
  // Withdrawn ships and casualties must never respawn on reload.
  reinforce(mission: InterceptCommand) {
    this.commit();
    this.intercept = mission;
    const present = new Set(mission.members.map((m) => deploymentId(m.order)));
    this.units = this.units.filter((u) => !u.deployment || present.has(u.deployment));
    let added = false;
    for (const m of mission.members) {
      const id = deploymentId(m.order);
      if (this.lost.includes(id) || this.units.some((u) => u.deployment === id)) continue;
      const side = this.units.some((u) => u.deployment && u.position[1] > this.flag.position[1]) ? -1 : 1;
      const spacing = 30_000;
      const unit = this.create(
        m.ship.name,
        m.ship,
        'Ship',
        true,
        add(this.flag.position, [-spacing / 3, side * spacing, 0]),
        [...this.flag.velocity],
        100,
      );
      unit.deployment = id;
      unit.driveG = m.drive.g;
      unit.deltaV = m.drive.deltaV * 1000;
      unit.rack = rack();
      unit.posture = 'link';
      added = true;
    }
    this.promote();
    this.commands?.prune();
    if (added) this.commands?.select(this.units.filter((u) => u.deployment).map((u) => u.id));
    if (this.nav) this.watch(0);
  }
  private promote() {
    if (this.units.includes(this.flag)) return;
    const next = this.units.find((u) => u.deployment && u.hp);
    if (!next?.rack) return;
    this.flag = next;
    Object.assign(this.ammo, next.rack.ammo);
    Object.assign(this.ready, next.rack.ready);
    next.rack = undefined;
    if (!this.commands.members.length) this.commands.select([next.id]);
  }
  /** Whether a fighter's guns bear on a contact. */
  gunSolution(unit: Unit, target: Unit, distance = rangeTo(unit, target)) {
    return (
      target.hp > 0 &&
      !target.deck?.mechanical &&
      distance < 1000 * FIGHTER_RANGE &&
      !this.space.occluded(unit.position, target.position, this.origin)
    );
  }

  // ── Who is where, and who knows it ────────────────────────────────────

  get(id: number) {
    return this.units.find((u) => u.id === id);
  }
  /** Every hostile hull, seen or not. For the rules, never for the screen. */
  get hostiles() {
    return this.units.filter((u) => !u.friendly && !isRound(u));
  }
  /** The hostile hulls that have been on the fleet's plot. */
  get targets() {
    return this.hostiles.filter((u) => this.tracks.known(u));
  }
  /** What the player may be shown: ours, and what has been detected. */
  get contacts() {
    return this.units.filter((u) => this.tracks.known(u));
  }
  /** What one ship's side has of the other side, as far as it knows. */
  picture(unit: Unit) {
    const list: { unit: Unit; position: Vec3; velocity: Vec3; spread: number; lost: boolean; course?: Course }[] = [];
    for (const foe of this.units) {
      if (foe.friendly === unit.friendly || isRound(foe) || !foe.hp) continue;
      if (unit.friendly && !this.tracks.known(foe)) continue;
      const fix = unit.friendly ? this.tracks.estimate(foe) : this.tracks.theirEstimate(foe, ratedG(foe));
      if (fix) list.push({ unit: foe, position: fix.position, velocity: fix.velocity, spread: fix.spread, lost: fix.lost });
    }
    return list;
  }
  /** Where the side of a unit has a contact. */
  fixOn(unit: Unit, target: Unit) {
    return unit.friendly ? this.tracks.estimate(target) : this.tracks.theirEstimate(target, ratedG(target));
  }
  /** Sustained thrust in g that is left to a ship. */
  thrustOf(unit: Unit) {
    return ratedG(unit) * (unit === this.flag ? this.readiness.thrust : (unit.drive ?? 1));
  }
  // Radars on the ground go round with their world, and see what stands
  // above their horizon. They look a few times a second at most.
  private placeSites() {
    if (Math.abs(this.time - this.sitesAt) < 0.5) return;
    this.sitesAt = this.time;
    const { host } = this.space.about(this.flag.position, this.origin);
    this.tracks.ground = sitesOn(host).map((site) => this.siteAt(site));
  }
  private siteAt(site: GroundSite): GroundWatch & { velocity: Vec3; site: GroundSite } {
    const { space } = this;
    const { body } = space.world(site.world, space.elapsed);
    const earth = site.world === 'moon' ? space.between('moon', 'earth') : undefined;
    const fix = siteFix(site, body, dayOf(space.epoch, space.elapsed), earth);
    const up = along(space.thrustIn(fix.at), 1);
    return { id: site.name, friendly: true, position: space.from(site.world, fix.at, this.origin), up, velocity: fix.velocity, site };
  }
  private watch(seconds: number) {
    this.placeSites();
    // The pause policy only gates notifications. Even a silent ballistic
    // round must still be observed, rendered and resolved by the simulation.
    const watched = this.watchContacts && this.watchContacts !== 'hulls'
      ? this.units.filter(u => !u.friendly && (this.watchContacts === 'all' || u.kind !== 'Slug'))
      : this.hostiles;
    const before = new Map(watched.map((u) => [u, this.tracks.of(u)?.source ?? 'Unseen']));
    // What she is placed well enough for: nothing, missiles, or a slug.
    const grade = (unit: Unit) => (this.tracks.solves(unit, 'rail') ? 2 : this.tracks.solves(unit, 'missile') ? 1 : 0);
    const graded = new Map(this.hostiles.map((u) => [u, grade(u)]));
    this.tracks.observe(this.units, seconds, ratedG);
    for (const [unit, was] of before) {
      const track = this.tracks.of(unit)!;
      const held = track.source !== 'Unseen' && track.source !== 'Lost';
      if (this.watchContacts && held && (was === 'Unseen' || was === 'Lost')) {
        // A brief sensor dropout does not end a salvo. Count previously
        // seen rounds still in flight, even if a fresh round appears on
        // the sweep that reacquires them. A new target still gets a warning.
        const incoming = isRound(unit) && watched.some(other =>
          other.kind === unit.kind && other.target === unit.target && before.get(other) !== 'Unseen');
        if (!incoming) this.sightings.push(unit.id);
      }
      if (unit.kind !== 'Ship') continue;
      const by = typeof track.by === 'string' ? track.by : this.get(track.by ?? 0)?.name;
      if (held && was === 'Unseen') {
        this.note('contact', unit, unit.name + ' found by ' + (by ?? 'the fleet') + ' · ' + track.source.toLowerCase());
        if (!this.get(this.lock) || !this.tracks.known(this.get(this.lock)!)) this.lock = unit.id;
      } else if (held && was === 'Lost') this.note('contact', unit, unit.name + ' found again');
      else if (!held && was !== 'Lost' && was !== 'Unseen') {
        const masked = this.units.some(
          (u) => u.friendly && u.kind === 'Ship' && this.space.occluded(u.position, unit.position, this.origin),
        );
        this.message = unit.name + (masked ? ' lost behind ' + this.worldName() : ' lost');
        this.log.push({ time: this.time, kind: 'lost', text: this.message, unit: unit.id });
        this.alarm = true;
      }
      const now = grade(unit);
      if (this.tracks.hidden && held && now > graded.get(unit)!)
        this.note('solution', unit, unit.name + (now > 1 ? ' placed for railguns' : ' placed for missiles'));
    }
  }
  private worldName() {
    return this.space.primaryFor(this.flag.position, this.origin)?.name ?? 'cover';
  }

  // ── Weapons ───────────────────────────────────────────────────────────

  get shooters() {
    const ships = this.commands.members.filter(u => u.kind === 'Ship' && (u === this.flag || u.rack));
    if (this.intercept) return ships.filter(u => !!u.deployment);
    return ships.length ? ships : [this.flag];
  }
  fits: Fits = {};
  private batteriesByHull = new Map<string, ReturnType<typeof batteryFor>>();
  battery(unit: Unit) {
    const key = (unit.friendly ? '+' : '-') + unit.model;
    let battery = this.batteriesByHull.get(key);
    if (!battery) {
      battery = batteryFor(unit.model, unit.friendly ? this.fits : undefined);
      this.batteriesByHull.set(key, battery);
    }
    return battery;
  }
  /** Effective reach from this ship, in metres. */
  reach(unit: Unit, shell: Shell) {
    if (shell === 'Slugs') return unit.rack?.guns === 0 ? 0 : this.battery(unit).gun.km * 1000;
    if (shell === 'Torpedoes' && !this.battery(unit).tubes) return 0;
    return arms[shell].reach;
  }

  /** Why a ship cannot fire on a contact, or nothing if she can. */
  blocked(unit: Unit, target: Unit | undefined, shell: Shell, wait = true): string {
    const arm = arms[shell];
    if (!unit.hp) return 'Ship disabled';
    const { ammo, ready } = unit.rack ?? this;
    const reach = this.reach(unit, shell);
    if (!reach) return shell === 'Torpedoes' ? 'No torpedo tubes' : 'No gun mounted';
    if (!ammo[shell]) return 'Magazine empty';
    if (unit === this.flag) {
      if ((shell === 'Missiles' || shell === 'Drones') && !this.readiness.missiles) return 'Cells offline';
      if (shell === 'Torpedoes' && !this.readiness.tubes) return 'Tubes offline';
    }
    if (!target?.hp || target.friendly === unit.friendly) return 'No target';
    const track = target.friendly ? this.tracks.heldBy(target) : this.tracks.of(target);
    if (!track || track.source === 'Unseen') return 'No track';
    if (track.source === 'Lost') return 'Track lost';
    const engine = arm.engine;
    if (!this.tracks.solves(target, engine))
      return 'Fix ±' + km(track.error) + ' · needs ' + km(arm.error);
    const fix = this.fixOn(unit, target)!;
    const line = subtract(fix.position, unit.position);
    const range = Math.hypot(...line) - (target.length > 8000 ? target.length / 2 : 0);
    if (range > reach) return 'Past ' + km(reach);
    if (this.space.occluded(unit.position, fix.position, this.origin)) return 'Behind ' + this.worldName();
    const seconds = this.flight(unit, fix, shell);
    if (seconds === undefined) return 'Cannot catch her';
    // Where she will be when it gets there has to be in the open as well.
    if (seconds > 60 && seconds < 7200) {
      const { path } = this.space.coast(fix.position, fix.velocity, this.origin, seconds, seconds / 12);
      const end = path.at(-1);
      if (end && this.space.occluded(unit.position, end, this.origin)) return 'Behind ' + this.worldName() + ' · by the time it gets there';
    }
    if (wait && ready[shell] > this.time + 1e-6) return 'Ready in ' + Math.ceil(ready[shell] - this.time) + ' s';
    return '';
  }
  pull(unit: { position: Vec3 }, at: Vec3): Vec3 {
    return subtract(this.space.tide(at, this.origin), this.space.tide(unit.position, this.origin));
  }
  private flight(unit: Unit, fix: { position: Vec3; velocity: Vec3 }, shell: Shell) {
    return flightSeconds(
      shell,
      subtract(fix.position, unit.position),
      subtract(fix.velocity, unit.velocity),
      this.pull(unit, fix.position),
      shell === 'Slugs' ? this.battery(unit).gun.speed * 1000 : undefined,
    );
  }
  // Every ship near the target shoots at what is coming in. The log says when
  // a raider's battery is hit, so what she has lost does not count.
  private cover(target: Unit, from: Vec3): Cover[] {
    const size = Math.max(1, Math.hypot(...from));
    return this.units
      .filter(
        (u) =>
          u.friendly === target.friendly &&
          u.kind === 'Ship' &&
          (u.friendly ? u.rack?.guns !== 0 : this.tracks.known(u) && armed(u)) &&
          (u === target || rangeTo(u, target) < 1000 * PD_RANGE),
      )
      .map((u) => {
        const off = subtract(u.position, target.position);
        const along = dot(off, from) / size;
        return { channels: channelsOf(u.length), along, side: Math.sqrt(Math.max(0, dot(off, off) - along * along)) };
      });
  }
  private timeTo(unit: Unit, target: Unit, shell: Shell) {
    const fix = this.fixOn(unit, target);
    return fix ? (this.flight(unit, fix, shell) ?? Infinity) : 0;
  }
  /** Flight time and the chance that each of `count` rounds tells, before
   * they are fired. They may come from several ships at once. */
  quote(unit: Unit, target: Unit, shell: Shell, count = 1, ships = 1): Quote {
    const fix = this.fixOn(unit, target);
    if (!fix) return { seconds: 0, chance: 0 };
    const seconds = this.timeTo(unit, target, shell);
    if (!Number.isFinite(seconds)) return { seconds, chance: 0 };
    if (shell === 'Slugs') {
      const track = target.friendly ? this.tracks.heldBy(target) : this.tracks.of(target);
      // How far the track is out, and how far she can step aside. A ship
      // seen burning is taken to go on with it.
      const lively = (track?.source === 'Lost' ? 0 : target.load > 0.01) || !!target.jink;
      const off = 0.5 * (track?.error ?? fix.spread) + (lively ? dodged(ratedG(target), seconds, 0.25) : 0);
      return { seconds, chance: slugOdds(target.length, off) };
    }
    const { kind, reload, waits } = arms[shell];
    // Rounds already on their way help only if they get there with these.
    const arrive = this.time + seconds;
    const flying = this.units.filter(
      (u) => u.kind === kind && u.target === target.id && u.friendly === unit.friendly && Math.abs((u.due ?? 0) - arrive) < 10,
    ).length;
    const away = subtract(fix.position, unit.position);
    const closing = -dot(away, subtract(fix.velocity, unit.velocity)) / Math.max(1, Math.hypot(...away));
    const spacing = waits ? 0 : reload / ships;
    return { seconds, chance: 0.95 * leak(kind, flying + count, this.cover(target, subtract(unit.position, fix.position)), { seconds, spacing, closing }) };
  }
  solution(unit: Unit, target: Unit, shell: Shell) {
    return !this.blocked(unit, target, shell, false);
  }

  create(
    name: string,
    model: keyof typeof lengths | Capital,
    kind: BattleKind,
    friendly: boolean,
    position: Vec3,
    velocity: Vec3,
    hp: number,
  ) {
    const hull = typeof model === 'string' ? model : model.hull;
    const unit: Unit = {
      id: ++this.sequence,
      name,
      model: hull,
      kind,
      friendly,
      position,
      previous: [...position],
      velocity,
      hp,
      maxHp: hp,
      length: typeof model === 'string' ? lengths[model] : model.span,
      age: 0,
      load: 0,
      trail: [[...position]],
      target: 0,
      launcher: 0,
      ignition: 0,
      nextFire: 0,
      deltaV: kind === 'Ship' ? shipDrive(hull).deltaV * 1000 : craftDrive.eagles.deltaV,
    };
    const thrust = kind === 'Ship' && hull !== 'aurora' ? classThrust[hull] : undefined;
    if (thrust !== undefined) unit.driveG = thrust;
    if (thrust === 0) unit.deltaV = 0;
    if (kind === 'Fighter') rearm(unit, friendly ? this.fits : undefined);
    if (model === 'vigil' && friendly && this.orbit) {
      this.orbit.restoreEscort(unit, this.origin);
      // A detached escort should not spend its reserve trying to rejoin a
      // flagship that has since made an interplanetary transfer.
      if (rangeTo(unit, this.flag) > 100_000_000) this.commands.tasks.set(unit.id, { kind: 'Coast' });
    }
    this.units.push(unit);
    return unit;
  }
  private fighter(friendly: boolean, index: number, position: Vec3, parent = this.flag) {
    const jung = !friendly && parent.model.startsWith('jung');
    const picket = this.scenario?.picketModel;
    const ours = picket ? fighters.find((craft) => craft.hull === picket)! : this.wing;
    const model = friendly ? ours : parent.wingModel ? bomber : jung ? jungFighter : 'takaran';
    const name = (friendly ? wingName[this.wing] : fightersOf(parent)) + ' ' + index;
    // A gunship is a small warship, and takes more than a fighter does.
    const hp = friendly && picket === 'cobra' ? 72 : 24;
    const unit = this.create(name, model, 'Fighter', friendly, position, [...parent.velocity], hp);
    if (friendly) unit.wingNumber = index;
    return unit;
  }
  launch(parent: Unit, target: Unit, model: Shell) {
    const arm = arms[model];
    const n = ++this.serial[model];
    const axis = parent.friendly ? 1 : -1;
    const slug = model === 'Slugs';
    const cell = model === 'Missiles' || model === 'Drones';
    const bank = cell ? lanes.Missiles : forwardTubes;
    // The enemy shares the numbering sequence, not Aurora’s magazines.
    const key = cell ? 'Missiles' : 'Torpedoes';
    const lane = bank[parent === this.flag && !slug ? this.nextTube[key]++ % bank.length : 0];
    // Aurora uses the very same cells and forward tubes as its range.
    const offset: Vec3 = slug
      ? along(subtract(target.position, parent.position), parent.length * 0.5)
      : parent === this.flag && !this.intercept
        ? lane.burn.position
        : cell
          ? [0, 0, parent.length * 0.15]
          : [axis * parent.length * 0.5, 0, 0];
    const kick: Vec3 = slug ? [0, 0, 0] : lane.burn.velocity;
    const shot = this.create(
      arm.prefix + String(n).padStart(2, '0'),
      model,
      arm.kind,
      parent.friendly,
      add(parent.position, offset),
      add(parent.velocity, [axis * kick[0], kick[1], kick[2]]),
      1,
    );
    shot.launcher = parent.id;
    shot.target = target.id;
    shot.ignition = slug ? 0 : lane.burn.ignition;
    shot.deltaV = slug ? 0 : arm.speed;
    if (slug) this.lay(shot, parent, target);
    const fix = this.fixOn(parent, target) ?? target;
    const way = this.flight(shot, fix, model);
    if (way !== undefined) shot.due = this.time + shot.ignition + way;
    const magazine = parent.rack;
    if (magazine) magazine.fired = true;
    return shot;
  }
  // A slug cannot steer, so it is aimed by flying it first.
  private lay(shot: Unit, parent: Unit, target: Unit) {
    const { space, origin } = this;
    const fix = this.fixOn(parent, target) ?? target;
    const { life } = arms.Slugs;
    const speed = this.battery(parent).gun.speed * 1000;
    const from = space.state(shot, origin);
    const way = space.planner.aim(from, space.state(fix, origin), speed / 1000, life);
    if (way) space.place(shot, origin, { position: from.position, velocity: way.velocity });
    else shot.velocity = add(parent.velocity, along(subtract(fix.position, parent.position), speed));
    this.settleIn(shot);
  }

  // Orders and new contacts act on the picture the player sees.
  selectTarget(id: number) {
    if (this.targets.some((u) => u.id === id)) this.lock = id;
  }
  /** `count` rounds from every ship that can fire, timed to arrive together. */
  order(action: Order, count = 1) {
    this.commit();
    if (this.deck && action === 'Wing') {
      if (!this.fighting || this.ready.Wing > this.time) return;
      // The next ready squadron, a flight at a time through all four tubes.
      const launched = this.deck.launch('eagles', true);
      if (launched) this.ready.Wing = this.time + 6;
      return launched;
    }
    if (this.result) return;
    if (action === 'Evade') return this.evade();
    if (action === 'Wing') return this.catapult();
    const target = this.get(this.lock);
    const able: { unit: Unit; seconds: number }[] = [];
    let reason = '';
    for (const unit of this.shooters) {
      const why = this.blocked(unit, target, action);
      if (why) reason ||= unit.name + ' · ' + why;
      else able.push({ unit, seconds: this.timeTo(unit, target!, action) });
    }
    if (!able.length) {
      if (reason) this.message = reason;
      return;
    }
    // The ship with the longest way to go fires first.
    const longest = Math.max(...able.map((a) => a.seconds));
    let launched: Unit | undefined;
    for (const { unit, seconds } of able)
      for (let i = 0; i < count; i++) {
        const at = this.time + (longest - seconds) + i * arms[action].reload;
        const hold = this.hold(action, count - 1 - i, unit);
        if (at <= this.time + battleStep) {
          const shot = this.fire(action, target, unit, hold);
          launched ??= shot;
        } else this.queue.push({ at, by: unit.id, target: target!.id, shell: action, hold });
      }
    return launched ?? able[0].unit;
  }
  private evade() {
    const crew = this.shooters.filter((u) => u.hp && this.thrustOf(u) > 0);
    if (!crew.length) {
      this.message = this.flag.name + ' · Drives offline';
      return;
    }
    const on = !crew.every((u) => u.jink);
    for (const unit of crew) unit.jink = on;
    this.note('order', crew[0], (crew.length > 1 ? 'Formation' : crew[0].name) + (on ? ' · Evading' : ' · Steady'));
    return crew[0];
  }
  /** m/s an hour of evasive burns costs a ship. */
  evadeCost = (unit: Unit) => (3600 * this.thrustOf(unit) * gravity * jinkFor) / jinkEvery;
  private catapult() {
    if (!this.ammo.Wing || this.ready.Wing > this.time || !this.flag.hp) return;
    this.ammo.Wing--;
    this.ready.Wing = this.time + 6;
    const index = 1 - this.ammo.Wing;
    const tube = launchTubes[index];
    const rail = railState(-1, !!index, 0);
    const craft = this.fighter(
      true,
      3 + index,
      add(
        this.flag.position,
        rail.position ?? [
          slot.fore * metresPerUnit + lengthM[this.wing] / 2 + 14,
          -tube.y * metresPerUnit,
          tube.z * metresPerUnit,
        ],
      ),
    );
    craft.velocity = add(this.flag.velocity, rail.velocity);
    craft.launcher = this.flag.id;
    craft.lane = index;
    this.laneStart[index] = this.time;
    craft.ignition = releaseTime;
    this.note('launch', craft, craft.name + ' launched');
    return craft;
  }
  // The flagship's integrity as her own damage control reports it, between
  // hits: a fire or an open hull goes on costing her after the round lands.
  setHull(percent: number) {
    if (!this.armor || !this.flag.hp) return;
    this.flag.hp = (this.flag.maxHp * Math.min(100, Math.max(0, percent))) / 100;
  }

  // Seconds a round drifts until the last of its salvo is out.
  private hold(shell: Shell, after: number, unit: Unit) {
    return arms[shell].waits ? after * this.cycle(shell, unit) : 0;
  }
  private fire(shell: Shell, target: Unit | undefined, unit: Unit, hold = 0) {
    if (this.result || !target || this.blocked(unit, target, shell)) return;
    const { ammo, ready } = unit.rack ?? this;
    ammo[shell]--;
    ready[shell] = this.time + this.cycle(shell, unit);
    if (unit === this.flag && (shell === 'Missiles' || shell === 'Torpedoes')) this.onFire?.(shell);
    const shot = this.launch(unit, target, shell);
    this.lastShot = this.time;
    shot.ignition += hold;
    if (shot.due) shot.due += hold;
    this.note('launch', unit, unit.name + ' fires ' + shot.name + ' → ' + target.name);
    return shot;
  }

  // Salvos in hand, raiders free to act, and the batteries on the ground.
  private gunnery() {
    for (let i = 0; i < this.queue.length; i++) {
      const shot = this.queue[i];
      if (shot.at > this.time + battleStep / 2) continue;
      const unit = this.get(shot.by);
      // What an order to attack still had in hand ends with the order.
      const off = !unit || (shot.led && this.commands.tasks.get(unit.id)?.kind !== 'Attack');
      const ready = off ? 0 : (unit.rack ?? this).ready[shot.shell];
      if (ready > this.time + 1e-6) {
        // The rack is still loading. The shot waits for it.
        shot.at = ready;
        continue;
      }
      this.queue.splice(i--, 1);
      if (!off) this.fire(shot.shell, this.get(shot.target), unit, shot.hold);
    }
    for (const unit of this.units) {
      if (!unit.hp || unit.kind !== 'Ship') continue;
      const task = this.commands.tasks.get(unit.id);
      // An order to attack settles whom she shoots at. She still dodges.
      if (task?.kind === 'Attack' || !task || task.kind === 'Form up') command(this, unit, task?.kind === 'Attack');
      if (task?.kind === 'Attack' && this.time >= unit.nextFire) {
        // Directed fire: she shoots when it is worth a round.
        const enemy = this.get(task.target);
        const wait = enemy?.hp && openFire(this, unit, habits.fleet, [{ unit: enemy, range: rangeTo(unit, enemy) }]);
        unit.nextFire = this.time + (wait || 5);
      }
      if (unit.docked) this.release(unit);
    }
    this.batteries();
  }
  /** Fire now, and the rest as fast as the cells let them go. */
  salvo(unit: Unit, target: Unit, shell: Shell, count: number) {
    const cycle = this.cycle(shell, unit);
    const led = this.commands.tasks.get(unit.id)?.kind === 'Attack';
    for (let i = 1; i < count; i++)
      this.queue.push({
        at: this.time + i * cycle,
        by: unit.id,
        target: target.id,
        shell,
        led,
        hold: this.hold(shell, count - 1 - i, unit),
      });
    return this.fire(shell, target, unit, this.hold(shell, count - 1, unit));
  }
  // Vipers stay aboard until there is something in reach of them.
  private release(unit: Unit, deployed = false) {
    const prey = this.picture(unit).find((c) => !c.lost && Math.hypot(...subtract(c.position, unit.position)) < 1000 * SORTIE_RANGE);
    if (!prey) return;
    const names = this.units.filter((u) => !u.friendly && u.kind === 'Fighter').length;
    for (let i = 0; i < unit.docked!; i++) {
      const angle = (i * Math.PI * 2) / unit.docked!;
      const offset: Vec3 = deployed
        ? [45_000 * Math.cos(angle), 45_000 * Math.sin(angle), 2000 * (i % 2 ? 1 : -1)]
        : [-900 - 200 * i, 700 * (i % 2 ? 1 : -1), 180];
      this.fighter(false, names + i + 1, add(unit.position, offset), unit);
    }
    this.note('launch', unit, unit.name + ' launches ' + unit.docked + ' ' + fightersOf(unit) + 's');
    unit.docked = 0;
  }
  private batteries() {
    for (const watch of this.tracks.ground) {
      const { site } = watch as ReturnType<VesselBattle['siteAt']>;
      if (!site?.battery) continue;
      const left = (this.stock[site.id] ??= site.battery);
      const target =
        left &&
        this.hostiles.find((u) => u.kind === 'Ship' && u.hp && this.tracks.of(u)?.sites?.includes(site.name) && this.tracks.solves(u, 'missile'));
      if (!target) continue;
      // One at a time they would be stopped one at a time.
      for (let i = 0; i < left; i++) this.lift(watch as ReturnType<VesselBattle['siteAt']>, target, i * arms.Missiles.reload);
      this.stock[site.id] = 0;
      this.note('launch', undefined, site.name + ' fires ' + left + (left > 1 ? ' missiles → ' : ' missile → ') + target.name);
    }
  }
  // Off the ground with the speed the ground has. The climb through the air
  // costs time and Δv, and the round is only a contact above it.
  private lift({ site, position, up, velocity }: ReturnType<VesselBattle['siteAt']>, target: Unit, wait: number) {
    const { space, origin } = this;
    const world = space.world(site.world, space.elapsed);
    const n = ++this.serial.Missiles;
    const shot = this.create('G' + String(n).padStart(2, '0'), 'Missiles', 'Missile', true, position, [0, 0, 0], 1);
    const here = space.state({ position, velocity: [0, 0, 0] }, origin).position;
    const radial = space.thrustOut(up);
    const climbed = radial.map((x) => x * 1000) as Vec3;
    space.place(shot, origin, {
      position: add(here, scaled(climbed, climb.altitude)),
      velocity: add(add(world.velocity, velocity), scaled(climbed, climb.speed)),
    });
    this.settleIn(shot);
    shot.target = target.id;
    shot.ignition = climb.seconds + wait;
    shot.deltaV = arms.Missiles.speed - 1000 * climb.cost;
  }

  // ── Pilots ────────────────────────────────────────────────────────────

  private nearest(unit: Unit, kind: BattleKind, reach = Infinity) {
    let pick: Unit | undefined;
    let best = reach;
    for (const other of this.units) {
      // The carrier screens craft in the tubes and on a latched lift.
      if (!other.hp || other.friendly === unit.friendly || other.kind !== kind || other.deck?.mechanical) continue;
      const d = rangeTo(unit, other);
      if (d < best && this.tracks.held(other)) {
        best = d;
        pick = other;
      }
    }
    return pick;
  }

  private pilot(u: Unit, seconds = battleStep): [Vec3, number] {
    if (u.deck) {
      const guidance = this.deck!.pilot(u, seconds);
      if (guidance) {
        // The deck owns steering until the bow is clear. Only an unassigned
        // fighter may choose a free target before its mission takes over.
        if (u.kind === 'Fighter' && this.fighting && !u.deck.mechanical && !this.deck!.returning(u)) {
          const task = this.commands.tasks.get(u.id);
          if (!task || !('target' in task)) u.target = this.nearest(u, 'Fighter', 1000 * FIGHTER_RANGE)?.id ?? 0;
        }
        return guidance;
      }
    }
    if (u.age + 1e-8 < u.ignition) return [u.velocity, 0];
    const push = (a: Vec3): [Vec3, number] => [add(u.velocity, scaled(a, seconds)), Math.hypot(...a) / gravity];
    if (isRound(u)) return push(this.guide(u, seconds));
    const away = this.air.evade(u);
    if (away) return push(away);
    const burn = thrustAt(u.course, this.ticks);
    if (burn) return push(burn);
    if (u.jink) {
      const dodge = this.jink(u);
      if (dodge) return push(dodge);
    }
    const commanded = this.commands.pilot(u, seconds);
    if (commanded) return commanded;
    if (!this.fighting || u.kind !== 'Fighter') return [u.velocity, 0];
    return this.dogfight(u);
  }

  // A round steers on its fleet's track of the target, and on its own seeker
  // at the end. With no track it coasts on.
  private guide(u: Unit, seconds: number): Vec3 {
    const target = this.get(u.target);
    if (!target || u.kind === 'Slug' || u.shot?.lured) return [0, 0, 0];
    const aim = this.tracks.aim(target, rangeTo(u, target));
    if (!aim) return [0, 0, 0];
    return steer(u, u.shot ? motorOf(u) : arms[shellOf(u.kind as RoundKind)], aim, this.pull(u, aim.position), seconds);
  }

  // Ten seconds of thrust in every forty, across the line to whoever is
  // nearest, never twice the same way.
  private jink(u: Unit): Vec3 | undefined {
    if (this.ticks % jinkEvery >= jinkFor) return;
    let line: Vec3 = [1, 0, 0];
    let best = Infinity;
    for (const c of this.picture(u)) {
      const d = Math.hypot(...subtract(c.position, u.position));
      if (d < best && c.unit.kind === 'Ship') {
        best = d;
        line = along(subtract(c.position, u.position), 1);
      }
    }
    const turn = 2 * Math.PI * fraction(Math.floor(this.ticks / jinkEvery) * 0.6180339887 + u.id * 0.37);
    const side = along(cross(line, Math.abs(line[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]), 1);
    const up = cross(line, side);
    return scaled(add(scaled(side, Math.cos(turn)), scaled(up, Math.sin(turn))), this.thrustOf(u) * gravity);
  }

  // Fighters go for fighters, then for ships.
  private dogfight(u: Unit): [Vec3, number] {
    const lead = u.deck ? this.deck!.leader(u) : u;
    // A flight fights as one: the wingmen take their leader's target while it lives.
    const called = lead !== u ? this.get(lead.target) : undefined;
    const reach = 1000 * SORTIE_RANGE;
    const target =
      (called?.hp && !called.friendly ? called : undefined) ??
      // Whoever still has a torpedo takes it to a ship.
      (this.air.bombs(u) ? this.nearest(u, 'Ship', reach) : undefined) ??
      this.nearest(u, 'Fighter', reach) ??
      this.nearest(u, 'Scout', reach) ??
      this.nearest(u, 'Sensor', reach) ??
      this.nearest(u, 'Ship', reach);
    if (!target) return [u.velocity, 0];
    u.target = target.id;
    return pursue(u, target, this.air.bombs(u) ? runIn : undefined);
  }

  // ── What a hit does ───────────────────────────────────────────────────

  hit(target: Unit, damage: number, source: Unit, miss = 0) {
    if (!target.hp) return;
    this.lastShot = this.time;
    const weapon: Weapon =
      source.kind === 'Missile' || source.kind === 'Drone' ? 'Missile' : source.kind === 'Torpedo' ? 'Torpedo' : 'Guns';
    // A round has flown on through by the end of the tick it hits in. It
    // came from where it was heading away from.
    const from = isRound(source)
      ? along(subtract(target.velocity, source.velocity), Math.max(1, 0.4 * target.length))
      : subtract(source.position, target.position);
    const range = Math.hypot(...from) || 1;
    // The same hit always lands the same way: the battle keeps no dice.
    const roll = fraction(this.ticks * 0.6180339887 + source.id * 0.3719);
    let note = '',
      point: Vec3 | undefined;
    if (target === this.flag && this.armor) {
      const struck = this.armor.strike({ weapon, damage, from, roll });
      target.hp = (target.maxHp * Math.min(100, Math.max(0, struck.hull))) / 100;
      note = struck.note;
      point = struck.point && add(target.position, struck.point);
    } else {
      target.hp = Math.max(0, target.hp - damage);
      if (target.kind === 'Ship' && target !== this.flag && target.hp && isRound(source)) {
        // A warhead from astern finds the drives. One in three of the rest
        // finds a battery. Cannon fire only wears the plating down.
        const share = damage / target.maxHp;
        const astern = dot(from, facing(target)) < -0.35 * range;
        if (astern || roll < 0.3) {
          target.drive = Math.max(0.4, (target.drive ?? 1) - 0.8 * share);
          note = 'drive hit';
        } else if (roll > 0.67) {
          target.battery = Math.max(0.5, (target.battery ?? 1) - 0.5 * share);
          note = 'battery hit';
        }
      }
    }
    if (!isRound(target)) {
      const wounds = (target.wounds ??= []);
      wounds.push({ from: scaled(from, 1 / range), time: this.time, power: damage });
      if (wounds.length > 8) wounds.shift();
    }
    this.effects.push({
      position: point ?? (isRound(source) ? add(target.position, scaled(from, 0.8)) : [...target.position]),
      time: this.time,
      friendly: source.friendly,
      from: isRound(source) ? undefined : [...source.position],
      size: !target.hp ? target.length : isRound(source) ? 145 : 32,
      weapon,
      struck: target.id,
      kill: !target.hp,
    });
    const tale =
      target === this.flag && this.armor && target.hp
        ? target.name + ' · ' + note + ' · ' + source.name
        : target.name +
          (target.hp ? ' −' + damage + ' HP' : ' destroyed') +
          (note ? ' · ' + note : '') +
          (source.kind !== 'Slug' && miss > 0.32 * target.length ? ' · near miss' : '') +
          ' · ' +
          source.name;
    // Cannon fire is too steady to stop the clock for.
    if (isRound(source) || !target.hp) {
      // A salvo lands over many seconds. Its first hit stops the clock, and a
      // hull that is lost does.
      const more = this.log.some((e) => e.kind === 'hit' && this.time - e.time < 30);
      this.note('hit', target.friendly ? target : source, tale, !target.hp || !more);
    }
    else this.message = tale;
  }

  private resolve() {
    const { time } = this;
    for (const unit of this.units) {
      if (!unit.hp) continue;
      if (isRound(unit)) this.arrive(unit);
      else if (unit.kind === 'Fighter' && !unit.deck?.mechanical && !this.deck?.returning(unit)) {
        // On a torpedo run her guns keep the fighters off.
        const target =
          (this.air.bombs(unit) ? this.nearest(unit, 'Fighter', 1000 * FIGHTER_RANGE) : undefined) ?? this.get(unit.target);
        if (
          target &&
          unit.age >= unit.ignition &&
          // Her guns take rounds as part of the point defense.
          !isRound(target) &&
          time >= unit.nextFire &&
          this.gunSolution(unit, target) &&
          !this.air.breaking(unit)
        ) {
          unit.nextFire = time + 2.8;
          this.air.shotAt(unit, target);
          if (this.roll(unit.id * 5 + target.id) < burst(unit, target)) this.hit(target, target.kind === 'Ship' ? 2 : 4, unit);
        }
      }
    }
    this.air.step();
    this.gunnery();
    // Point defense answers to the flagship's circuits and to the damage a
    // ship has taken.
    const shots = this.defense.step(
      this.units,
      time,
      (salt) => this.roll(salt),
      (ship) => {
        if (ship.kind === 'Fighter') return this.commands.screens(ship);
        return ship === this.flag ? this.readiness.pointDefense : armed(ship);
      },
      (ship, round) => this.tracks.held(round) && !this.space.occluded(ship.position, round.position, this.origin),
    );
    shots.push(...turretFire(this.units, time, (salt) => this.roll(salt), (round) => this.tracks.held(round)));
    for (const { by, round, layer, hit } of shots) {
      if (layer !== 'belt' || hit)
        this.effects.push({
          position: [...round.position],
          from: [...by.position],
          size: hit ? 60 : 20,
          time,
          friendly: by.friendly,
          weapon: 'Guns',
          struck: round.id,
          kill: hit,
        });
      if (hit) this.note('stopped', by, by.name + ' stops ' + round.name);
    }
    for (const unit of this.units)
      if (!unit.hp && !isRound(unit) && unit !== this.flag) this.wrecks.push({ unit, time });
    for (const u of this.units) if (!u.hp && u.deployment) this.lost.push(u.deployment);
    this.units = this.units.filter((u) => u.hp);
    this.finish();
    const lock = this.get(this.lock);
    if (!lock || !this.tracks.known(lock)) this.lock = this.targets.find((u) => u.kind === 'Ship')?.id ?? this.targets[0]?.id ?? 0;
    this.effects = this.effects.filter((e) => time - e.time < 0.8);
  }
  // The same throw always comes out the same way: the battle keeps no dice.
  roll(salt: number) {
    return spread(this.ticks, salt);
  }

  // A round against its target: a direct hit, a near miss or gone past.
  private arrive(round: Unit) {
    if (round.shot) return this.air.arrive(round);
    const target = this.get(round.target);
    const { life } = arms[shellOf(round.kind as RoundKind)];
    if (!target?.hp || round.age > round.ignition + life) {
      round.hp = 0;
      return;
    }
    if (round.age < round.ignition) return;
    if (rangeTo(round, target) > 1e6 && this.space.occluded(round.previous, round.position, this.origin)) {
      round.hp = 0;
      this.note('miss', round, round.name + ' burned up over ' + this.worldName());
      return;
    }
    const pass = closest(round, target);
    if (!pass) return;
    const { miss } = pass;
    const slug = round.kind === 'Slug';
    const how = slug
      ? this.roll(round.id) < slugHit(miss, target.length)
        ? 'direct'
        : 'past'
      : struck(miss, target.length, round.length);
    const { damage } = arms[shellOf(round.kind as RoundKind)];
    if (how === 'past') {
      const far = miss > 1000 ? (miss / 1000).toFixed(miss > 1e4 ? 0 : 1) + ' km' : Math.round(miss) + ' m';
      this.note('miss', round, round.name + ' passes ' + target.name + ' by ' + far);
    } else this.hit(target, how === 'near' ? Math.round(damage * 0.4) : damage, round, miss);
    round.hp = 0;
  }

  private finish() {
    const ships = this.hostiles.filter((u) => u.kind === 'Ship');
    if (this.intercept) {
      this.promote();
      if (!this.flag.hp || !this.units.includes(this.flag)) this.outcome = 'disabled';
      else if (!ships.length) this.outcome = 'cleared';
      else if (this.over(ships)) this.outcome = 'escaped';
      if (this.outcome) {
        this.fighting = false;
        this.result =
          this.outcome === 'cleared'
            ? 'Threat neutralized'
            : this.outcome === 'disabled'
              ? this.flag.name + ' disabled'
              : 'Contact escaped';
      }
    } else if (!this.flag.hp) this.result = 'Aurora disabled';
    else if (!ships.length) this.result = 'Sector clear';
    else if (this.over(ships)) this.result = 'Aurora defended';
    if (this.result) {
      this.queue = [];
      // The ships leave the plot once it is decided, so how each came out of it
      // is kept.
      this.fates = Object.fromEntries(this.allied.map((name) => [name, this.standing(name) ?? 0]));
      this.log.push({ time: this.time, kind: 'end', text: this.result });
      this.message = this.result;
      this.alarm = true;
    }
  }
  // Nobody is left who could still reach the other side. A raider who has
  // broken off and gets away ends her part in it.
  private over(ships: Unit[]) {
    if (this.units.some((u) => isRound(u))) return false;
    const ours = this.units.filter((u) => u.friendly && u.kind === 'Ship');
    const quit = this.battleTime > 86_400;
    // A captain who is on the way to finish her still has a fight to win.
    const calm =
      this.time - this.lastShot > calmAfter &&
      !ours.some((u) => u.course || this.commands.tasks.get(u.id)?.kind === 'Attack');
    // Two coasting forces can stay just outside each other's fitted guns
    // forever. After a day, six quiet hours also settle a stand-off.
    if (quit && calm && !ships.some(foe => foe.course)) return true;
    return ships.every((foe) => {
      if (calm && foe.mind?.stance === 'Break off') return true;
      let range = Infinity;
      let opening = true;
      for (const ship of ours) {
        const r = subtract(foe.position, ship.position);
        const d = Math.hypot(...r);
        if (d >= range) continue;
        range = d;
        opening = dot(r, subtract(foe.velocity, ship.velocity)) > 0;
      }
      const far = opening && range > (foe.mind?.stance === 'Break off' ? away : 2 * away);
      return far || (quit && range > away / 4);
    });
  }

  // ── The clock ─────────────────────────────────────────────────────────

  /** Ticks until something has to be looked at again. */
  private stride() {
    const { units } = this;
    if (units.some((u) => u.lane !== undefined && u.age <= releaseTime)) return 1;
    // Craft on the rails, the lifts or the way home need every step.
    const craft = units.filter((u) => u.deck && (!settled.has(u.deck.stage) || this.deck?.returning(u)));
    if (craft.some((u) => !this.deck?.far(u))) return 1;
    // So does close formation work, which is flown in metres.
    if (this.commands.close) return 1;
    const inFlight = units.some(isRound);
    const powered = units.some((u) => u.load > 0 || u.kind === 'Fighter');
    let seconds = craft.length ? strides.close : inFlight ? strides.rounds : powered ? strides.power : strides.coast;
    let ticks = Infinity;
    const until = (tick: number) => {
      if (tick > this.ticks) ticks = Math.min(ticks, tick - this.ticks);
    };
    for (const { at } of this.queue) until(Math.ceil(at / battleStep - 1e-6));
    if (Number.isFinite(this.defense.next)) until(Math.ceil(this.defense.next / battleStep));
    if (Number.isFinite(this.air.due)) until(Math.ceil(this.air.due / battleStep - 1e-6));
    for (const unit of units) {
      until(nextEdge(unit.course, this.ticks));
      if (unit.jink) {
        const phase = this.ticks % jinkEvery;
        until(this.ticks - phase + (phase < jinkFor ? jinkFor : jinkEvery));
      }
      // Launch comes first: the motor lights when the tail is clear.
      if (unit.age < unit.ignition) until(this.ticks + Math.ceil((unit.ignition - unit.age) / battleStep));
      if (isRound(unit)) continue;
      // Come down to the surface in fine steps, so that a hull stops on it.
      const body = this.space.primaryFor(unit.position, this.origin);
      if (!body) continue;
      const r = body.position.map((x, i) => x + unit.position[i] - this.origin[i]) as Vec3;
      const v = add(body.velocity, unit.velocity);
      const radius = Math.hypot(...r);
      const height = radius - body.radius - 50_000;
      if (height <= 0) return 1;
      const sink = -dot(r, v) / radius;
      if (sink > 0) seconds = Math.min(seconds, Math.max(1, height / sink));
    }
    for (const a of units) {
      if (!a.hp) continue;
      const round = isRound(a);
      if (!round && !a.friendly) continue;
      for (const b of units) {
        if (b.friendly === a.friendly || !b.hp) continue;
        // A round counts as a target only for the missile that was sent to meet it.
        if (isRound(b) && !(round && b.id === a.target)) continue;
        const r = subtract(b.position, a.position);
        const range = Math.hypot(...r);
        const closing = -dot(r, subtract(b.velocity, a.velocity)) / Math.max(1, range);
        if (round) {
          // Only the hull she was fired at can be hit by her, and a fighter
          // sent to meet her needs the same fine steps.
          if (b.id !== a.target && b.target !== a.id) continue;
          if (range <= tickWithin) return 1;
          if (closing > 0) seconds = Math.min(seconds, (range - tickWithin) / closing);
          continue;
        }
        if (range <= together) return 1;
        if (range < watchful) seconds = Math.min(seconds, strides.contact);
        if (range <= tickWithin) seconds = Math.min(seconds, strides.close);
        else if (closing > 0) seconds = Math.min(seconds, Math.max(strides.close, (range - tickWithin) / closing));
        if (a.kind === 'Fighter' || b.kind === 'Fighter')
          if (range < 1000 * SORTIE_RANGE) seconds = Math.min(seconds, strides.close);
      }
    }
    return Math.max(1, Math.min(ticks, Math.floor(seconds / battleStep + 1e-6)));
  }

  // What each pilot asks of the drive, as a steady thrust over the stride.
  private burns(seconds: number) {
    return this.units.map((unit) => {
      const [desired, limit] = this.pilot(unit, seconds);
      const change = subtract(desired, unit.velocity);
      const demand = Math.hypot(...change);
      const dv = Math.min(demand, unit.deltaV, limit * this.share(unit) * gravity * seconds);
      return dv > 1e-9 ? scaled(change, dv / (demand * seconds)) : undefined;
    });
  }
  // What damage leaves of a drive. A course is already cut to it.
  private share(unit: Unit) {
    if (unit.course && thrustAt(unit.course, this.ticks)) return 1;
    return unit === this.flag ? this.readiness.thrust : (unit.drive ?? 1);
  }
  // Wrecks and lost contacts fall with everything else.
  private get adrift() {
    return [...this.wrecks.map((w) => w.unit as { position: Vec3; velocity: Vec3 }), ...this.tracks.ghosts, ...this.commands.frames];
  }

  private move(ticks: number) {
    const seconds = ticks * battleStep;
    const burns = this.burns(seconds);
    const { units } = this;
    for (const unit of units) unit.previous = [...unit.position];
    const impacts = this.space.stride([...units, ...this.adrift], burns, ticks, this.origin);
    units.forEach((unit, i) => {
      const burn = burns[i];
      const a = burn ? Math.hypot(...burn) : 0;
      unit.acceleration = burn ?? [0, 0, 0];
      unit.load = a / gravity;
      unit.deltaV = Math.max(0, unit.deltaV - a * seconds);
      unit.age += seconds;
      if (burn && unit.kind === 'Ship' && unit !== this.flag) comeAbout(unit, burn, seconds);
    });
    return impacts;
  }

  /** One long stride: decide, fly, then look at what came of it. */
  private leap(ticks: number) {
    this.orbit?.begin(this);
    const impacts = this.move(ticks);
    this.ticks += ticks;
    this.units.forEach((unit, i) => {
      if (impacts[i] && unit !== this.flag && unit.hp) {
        unit.hp = 0;
        this.note('miss', unit, unit.name + (isRound(unit) ? ' burned up over ' : ' lost over ') + this.worldName());
      }
      unit.trail.push([...unit.position]);
      if (unit.trail.length > 49) unit.trail.shift();
    });
    this.wrecks = this.wrecks.filter((w) => this.time - w.time < wreckLife(w.unit));
    this.deck?.track();
    this.orbit?.guide(this);
  }

  // Between strides the picture runs on. It is the same flight, cut short,
  // and it is taken back before the next stride is flown.
  private look(ticks: number) {
    if (ticks < 1) return;
    this.held = {
      field: this.space.hold(),
      units: this.units.map((unit) => {
        const { position, previous, velocity, deltaV, load, age, acceleration } = unit;
        return { unit, position, previous, velocity, deltaV, load, age, acceleration };
      }),
      adrift: this.adrift.map((body) => ({ body, position: body.position, velocity: body.velocity })),
    };
    this.move(ticks);
    this.lead = ticks;
    this.deck?.track();
    this.orbit?.guide(this);
  }
  private rewind() {
    if (!this.held) return;
    this.space.release(this.held.field);
    for (const { unit, ...state } of this.held.units) Object.assign(unit, state);
    for (const { body, ...state } of this.held.adrift) Object.assign(body, state);
    this.held = undefined;
    this.lead = 0;
    this.deck?.track();
  }
  /** An order takes effect where the picture stands, so a stride starts here. */
  commit() {
    if (!this.held) return;
    this.ticks += this.lead;
    this.carry -= this.lead * battleStep;
    this.held = undefined;
    this.lead = 0;
  }

  private gravityKick() {
    for (const unit of this.units) this.space.kick(unit, this.origin, battleStep);
    for (const body of this.adrift) this.space.kick(body, this.origin, battleStep);
  }

  /** Run the clock on. With `stop` it halts as soon as something happens
   * that the captain should see, and the rest of the time is given back. */
  advance(seconds: number, stop: boolean | 'contact' = false, policy: ContactPolicy = 'guided', until?: () => boolean) {
    this.sightings.length = 0;
    this.watchContacts = stop ? policy : undefined;
    const before = this.now;
    this.rewind();
    this.carry += seconds;
    this.alarm = false;
    while ((this.deck ? this.operating : !this.result) && this.carry + 1e-10 >= battleStep) {
      const ticks = this.stride();
      if (ticks > 1) {
        if (this.carry + 1e-10 < ticks * battleStep) {
          this.look(Math.floor((this.carry + 1e-10) / battleStep));
          break;
        }
        this.carry -= ticks * battleStep;
        this.leap(ticks);
        this.settle(ticks * battleStep);
      } else {
        this.carry -= battleStep;
        this.step();
        this.settle(battleStep);
      }
      // Inspect only settled states. A fast frame can span the whole
      // interval between a usable firing solution and losing sight again.
      if (until?.() || this.sightings.length || (stop === true && this.alarm)) {
        this.alarm = true;
        this.carry = 0;
        break;
      }
    }
    this.watchContacts = undefined;
    if (this.now !== before) {
      this.space.refresh();
      this.orbit?.publish(this);
    }
    if (this.deck && !this.operating) this.carry = 0;
    return this.alarm;
  }

  // One sixtieth of a second, for everything flown in metres.
  private step() {
    this.orbit?.begin(this);
    // Split the tidal kick around the common thrust/coast integrator.
    // Gravity never debits the drive's remaining delta-v.
    this.gravityKick();
    // The deck hands out lifts and apron spots before anyone steers.
    this.deck?.marshal();
    // All decisions see the same start-of-tick positions.
    const commands = this.units.map((u) => this.pilot(u));
    this.units.forEach((unit, i) => fly(unit, commands[i][0], commands[i][1] * this.share(unit)));
    for (const unit of this.units)
      if (unit.load > 0.01 && unit.kind === 'Ship' && unit !== this.flag && unit.acceleration)
        comeAbout(unit, unit.acceleration, battleStep);
    for (const body of this.adrift) body.position = add(body.position, scaled(body.velocity, battleStep));
    this.wrecks = this.wrecks.filter((w) => this.time - w.time < wreckLife(w.unit));
    this.space.advance(battleStep);
    this.gravityKick();
    this.ticks++;
    this.orbit?.guide(this);
    this.deck?.finishStep();
    // A latched craft shares the carrier's acceleration even during an evasive burn.
    for (const unit of this.units) {
      if (unit.lane !== undefined && unit.age <= releaseTime + 1e-8) {
        const rail = railState(-1, !!unit.lane, unit.age);
        unit.position = add(this.flag.position, rail.position);
        unit.velocity = add(this.flag.velocity, rail.velocity);
        unit.load = rail.load;
        this.commands.updateLaunch(unit);
      }
      if ((this.ticks - 1) % 10 === 0) {
        unit.trail.push([...unit.position]);
        if (unit.trail.length > 49) unit.trail.shift();
      }
    }
  }

  // What follows a step of any length: the sensor picture, the weapons and
  // the end of the fight.
  private settle(seconds: number) {
    for (const unit of this.units) {
      const { course } = unit;
      if (!course) continue;
      if (unit.friendly && course.burns.some((b) => b.from === this.ticks && b.from > 0 && b !== course.burns[0]))
        this.note('burn', unit, unit.name + ' lights her drive');
      if (finished(course, this.ticks) && this.time + battleStep / 2 >= course.arrive) {
        unit.course = undefined;
        if (unit.friendly && course.burns.length)
          this.note('arrive', unit, unit.name + (course.kind === 'Attack' ? ' is in position' : course.kind === 'Break off' ? ' is clear' : ' has arrived'));
        this.commands.arrived(unit, course);
      }
    }
    this.watch(seconds);
    this.commands.tend();
    if (this.fighting) this.resolve();
    if (this.result && this.deck && this.fighting) {
      this.fighting = false;
      this.finished = this.time;
      // A disabled carrier still coasts and can receive surviving craft.
      if (!this.flag.hp) this.mustered = false;
      this.units = [
        this.flag,
        ...this.units.filter((u) => u.recon || u.deck || (this.mustered && u.friendly && u.kind === 'Ship' && u !== this.flag)),
      ];
      // Pruning drops attack orders along with the hostiles. A surviving
      // patrol keeps its ship manoeuvres, even during automatic recovery.
      if (!this.mustered) this.commands.tasks.clear();
      for (const unit of this.units) unit.jink = false;
      this.deck.recall(this.units);
    }
    if (this.recon.active) this.recon.tend();
    this.deck?.prune();
    this.commands.prune();
  }
}
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** Hours, minutes and seconds, as every clock in a fight reads. */
export const clock = (time: number) => {
  // Ticks add up to a hair under the second.
  const t = Math.max(0, Math.floor(time + 0.01));
  const parts = t >= 3600 ? [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60] : [Math.floor(t / 60), t % 60];
  return parts.map((n, i) => (i ? String(n).padStart(2, '0') : String(n))).join(':');
};
export const plotDistance = (metres: number, units: DistanceUnit = 'auto') =>
  units === 'auto' ? (metres >= 1000 ? km(metres) : Math.round(metres) + ' m') : admiralRange(metres / 1000, units);
export const km = (metres: number) => {
  const d = metres / 1000;
  return (d >= 10_000 ? Math.round(d / 100) * 100 : d >= 100 ? Math.round(d) : Number(d.toFixed(1))).toLocaleString('en') + ' km';
};
export const metresPerSecond = (value: number) =>
  value >= 10_000 ? (value / 1000).toFixed(1) + ' km/s' : Math.round(value).toLocaleString('en') + ' m/s';
