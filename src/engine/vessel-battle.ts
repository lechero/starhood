import { priorities } from './fighter-command';
import { AdmiralOrbit } from './admiral-orbit';
import { AdmiralDeck } from './admiral-deck';
import type { DeckCraft } from './aurora/live-sortie';
import { railState, releaseTime } from './aurora/catapult';
import type { BattleField } from './battle-field';
import { BattleTracks, Forecasts } from './battle-tracks';
import { FleetOrders, escortOffset, profile } from './fleet-orders';
import type { Vec3 } from '../lib/astro/kepler';
import type { Wing } from '../lib/flight/aurora/grid';
import { subtract } from '../lib/flight/propagator';
import { lengthM, launchTubes, slot } from './aurora/airframes';
import { craftDrive, drive, physicsStep } from './aurora/flight-physics';
import { lanes, rounds, type Round } from './aurora/ordnance-flight';
import { metresPerUnit } from './aurora/profile';
import { capitals, fighters, modelMetres, wingName, type Capital, type Hull } from './capitals';
import type { InterceptCommand } from './fleet-intercepts';
import { deploymentId, type InterceptOutcome } from '../lib/vessel/orders';

// A short engagement in a common freely falling frame. All positions are
// metres, velocities m/s, times seconds. The bridge consumes completed ticks.
export const battleStep = physicsStep;
export const battleLimit = 150;
export const weaponRange = { Missiles: 16000, Torpedoes: 12000 };
export const fighterRange = 1600;
export const defenseRange = 1350;
const rack = () => ({
  ammo: { Missiles: 12, Torpedoes: 6, Wing: 0, Evade: 4 },
  ready: { Missiles: 0, Torpedoes: 0, Wing: 0, Evade: 0 },
});
export type BattleModel = 'aurora' | 'petrel' | Hull | Round;
export type BattleKind = 'Ship' | 'Fighter' | 'Shuttle' | 'Missile' | 'Torpedo';
export type Order = Round | 'Wing' | 'Evade';
export interface Unit {
  id: number;
  name: string;
  model: BattleModel;
  kind: BattleKind;
  friendly: boolean;
  length: number;
  driveG?: number;
  deployment?: string;
  rack?: ReturnType<typeof rack>;
  defenseReady?: number;
  evadeUntil?: number;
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
// Who is in a fight besides the flagship and her escort, when somebody other
// than the exercise says: the capitals she meets in place of the two
// raiders, ships of her own task force, and picket fighters already on
// station, two to a flight.
export interface BattleScenario {
  // Which fight this is, kept with the battle through a save.
  tag?: string;
  hostiles?: readonly { name: string; hull: string; hp: number }[];
  allies?: readonly { name: string; hull: string; hp: number }[];
  pickets?: number;
  message?: string;
}
export const isRound = (unit: Pick<Unit, 'kind'>) => unit.kind === 'Missile' || unit.kind === 'Torpedo';
// Only living hulls can carry the spectator camera. The flagship is first
// in the roster. After a loss fall back to it, then to the first survivor.
export function battleSubject<T extends Pick<Unit, 'kind' | 'id'>>(units: readonly T[], id: number) {
  return units.find((u) => u.id === id && !isRound(u)) ?? units.find((u) => !isRound(u));
}

const lengths = {
  aurora: 1477,
  ...modelMetres,
  ...lengthM,
  Missiles: rounds.Missiles.length,
  Torpedoes: rounds.Torpedoes.length,
};
const scaled = (v: Vec3, n: number): Vec3 => [v[0] * n, v[1] * n, v[2] * n];
const fraction = (n: number) => n - Math.floor(n);
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const rangeTo = (a: Unit, b: Unit) => Math.hypot(...subtract(a.position, b.position));
// The sustained burn each drive is built for. An evasive burn runs hotter.
export const ratedG = (unit: Unit) =>
  unit.kind === 'Missile' ? rounds.Missiles.g : unit.kind === 'Torpedo' ? rounds.Torpedoes.g : profile(unit).g;

// Closest point of the relative segment against a moving impact envelope.
// A fast round can cross a small fighter in less than one simulation tick.
export function crosses(a: Unit, b: Unit) {
  const offset = subtract(a.previous, b.previous);
  const step = subtract(subtract(a.position, b.position), offset);
  const fraction = Math.min(1, Math.max(0, -dot(offset, step) / Math.max(1e-12, dot(step, step))));
  const radius = (b.kind === 'Ship' ? 0.32 : 0.55) * b.length + a.length / 2;
  return Math.hypot(...add(offset, scaled(step, fraction))) <= radius;
}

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

// The exercise's two raiders, and where a raider, a ship of the task force
// and a picket fighter open: its place and velocity from the flagship's
// frame, and how long a capital waits before her first round.
const exerciseRaiders = [
  { name: 'Rook', hull: 'wayfarer', hp: 80 },
  { name: 'Talon', hull: 'vigil', hp: 70 },
];
const raiderSlots: [Vec3, Vec3, number][] = [
  [[5850, 1480, 420], [-76, -34, 0], 7],
  [[7360, -2370, -520], [-105, 21, 5], 12],
  [[8900, 260, 880], [-92, -6, -7], 17],
];
const allySlots: [Vec3, Vec3, number][] = [
  [[-8900, -2700, 320], [70, 12, 0], 11],
  [[-9700, 1950, -360], [66, -14, 4], 15],
];
const picketSlots: Vec3[] = [
  [-5200, 2500, 260],
  [-5450, 2760, 200],
  [-5300, -3100, -180],
  [-5560, -3350, -240],
];
// The exercise issues one salvo of missiles and six torpedoes. Only
// forward tubes bear on the raiders at the start of this encounter.
const forwardTubes = lanes.Torpedoes.filter((lane) => lane.burn.velocity[0] > 0);
export class VesselBattle {
  units: Unit[] = [];
  effects: BattleEffect[] = [];
  wrecks: Wreck[] = [];
  // Without one the flagship is a plain hundred points, as in the exercise.
  armor?: FlagArmor;
  // What the flagship's circuits allow at this instant: her launchers, her
  // close defense, and the share of her rated thrust the drives still give.
  readonly readiness = { missiles: true, tubes: true, pointDefense: true, thrust: 1 };
  flag: Unit;
  lost: string[] = [];
  // The objective clock starts when the fleets reach weapons range.
  closing = false;
  private approachStart = 0;
  get staged() {
    return !!(this.intercept || this.orbit);
  }
  readonly origin: Vec3;
  lock = 0;
  readonly deck?: AdmiralDeck;
  fighting = false;
  private mustered = false;
  get patrolling() {
    return this.mustered && !this.fighting && !this.result;
  }
  private battleOffset: Vec3 = [0, 0, 0];
  started = 0;
  get battleTime() {
    return (this.finished ?? this.time) - this.started;
  }
  private finished?: number;
  get operating() {
    return !this.orbit?.impact && (this.mustered || this.fighting || !!this.deck?.active.length);
  }
  result = '';
  outcome?: InterceptOutcome;
  // Read once, as the fight is joined.
  scenario?: BattleScenario;
  // The tag of the scenario this fight was joined with.
  cast = '';
  // Vipers that fly with each raider against a carrier deck: a flight of
  // four between them. A Starhood choice. Four a raider downed a whole
  // squadron as it left the tubes a pair at a time.
  escortFlight = 2;
  message = 'Defend Aurora · Disable both raiders';
  readonly laneStart: number[] = [];
  readonly ammo = { Missiles: 12, Torpedoes: 6, Wing: 2, Evade: 4 };
  // Told of every round that leaves a tube, for whoever keeps the magazines.
  onFire?: (round: 'Missiles' | 'Torpedoes') => void;
  readonly ready = { Missiles: 0, Torpedoes: 0, Wing: 0, Evade: 0 };
  private sequence = 0;
  private ticks = 0;
  private carry = 0;

  private serial = { Missiles: 0, Torpedoes: 0 };
  private nextTube = { Missiles: 0, Torpedoes: 0 };
  get time() {
    return this.ticks * battleStep;
  }

  readonly orbit?: AdmiralOrbit;
  readonly commands?: FleetOrders;
  // The sensor picture: heat, track sources and history for every contact.
  readonly tracks = new BattleTracks();
  readonly forecasts: Forecasts;
  constructor(
    readonly wing: Wing = 'eagle',
    readonly field?: BattleField,
    carrier = false,
    public intercept?: InterceptCommand,
  ) {
    const ship = intercept?.observer.ship;
    this.flag = this.create(ship?.name ?? 'Aurora', ship ?? 'aurora', 'Ship', true, [-6800, -500, 0], [86, 18, 0], 100);
    this.origin = [...this.flag.position];
    this.forecasts = new Forecasts(field, this.origin);
    if (field) this.commands = new FleetOrders(this, field);
    if (intercept) {
      this.flag.velocity = [210, 0, 0];
      this.flag.deployment = deploymentId(intercept.order);
      this.flag.driveG = intercept.drive.g;
      this.flag.deltaV = intercept.drive.deltaV * 1000;
      this.ammo.Wing = 0;
      this.fighting = true;
      this.reinforce(intercept);
      // Model the final approach in the interceptor's local orbital frame.
      // Traffic raiders have no catalogued hull, so use a frigate for them.
      const { order, target } = intercept;
      const standOff = 5600 + (target?.span ?? modelMetres.vigil) / 2;
      const enemy = this.create(
        order.name,
        target ?? 'vigil',
        'Ship',
        false,
        [standOff, 950, 240],
        (target?.span ?? 0) > 8000 ? [0, 0, 0] : [-64, -18, 0],
        target ? 112 : 80,
      );
      this.lock = enemy.id;
      enemy.nextFire = 6;
      this.fighter(false, 1, [2400, 3400, -300], [-165, -35, 18]);
      this.fighter(false, 2, [3300, -3200, 350], [-170, 45, -15]);
      this.formApproach();
    } else if (carrier && field) {
      if (field instanceof AdmiralOrbit) {
        this.orbit = field;
        this.flag.deltaV = field.deltaV;
      }
      this.flag.velocity = [0, 0, 0];
      this.deck = new AdmiralDeck(this);
      // On a carrier deck the Wing count is squadrons ready to launch.
      this.ammo.Wing = this.deck.readySquadrons;
    } else this.engage();
    if (this.staged) this.tracks.masked = (a, b) => !!this.field?.occluded(a, b, this.origin);
    this.tracks.observe(this.units, 0, ratedG);
  }
  // A formation can fly indefinitely, including with the entire wing aboard.
  // Joining a fight only adds the opposing force and starts its objective timer.
  assemble() {
    if (!this.deck || this.fighting || this.patrolling || !this.flag.hp) return;
    if (!this.mustered) {
      this.mustered = true;
      this.create('Vigil', 'vigil', 'Ship', true, add(this.flag.position, escortOffset), [...this.flag.velocity], 64);
    }
    this.result = '';
    this.finished = undefined;
    this.lock = 0;
    this.effects = [];
    this.message = 'Formation ready';
  }
  standDown() {
    if (!this.patrolling || this.deck?.active.length) return false;
    this.mustered = false;
    this.units = [this.flag];
    this.commands?.tasks.clear();
    this.commands?.select([this.flag.id]);
    return true;
  }
  engage() {
    if (this.fighting || this.result) return;
    this.fighting = true;
    this.started = this.time;
    const offset = subtract(this.flag.position, this.origin);
    this.battleOffset = offset;
    const vigil = this.mustered
      ? this.units.find((u) => u.friendly && u.model === 'vigil')
      : this.create('Vigil', 'vigil', 'Ship', true, add(offset, [-4750, 1420, 430]), [65, -28, -8], 64);
    const cast = this.scenario;
    this.cast = cast?.tag ?? '';
    // A hull the charts know is drawn as itself. Anything else is a frigate.
    const hullOf = (hull: string) => capitals.find((ship) => ship.hull === hull) ?? 'vigil';
    const foes = (cast?.hostiles?.length ? cast.hostiles : exerciseRaiders)
      .slice(0, raiderSlots.length)
      .map((ship, i) => {
        const [from, velocity, wait] = raiderSlots[i];
        const unit = this.create(
          ship.name,
          hullOf(ship.hull),
          'Ship',
          false,
          add(offset, from),
          [...velocity],
          ship.hp,
        );
        unit.nextFire = this.time + wait;
        return unit;
      });
    const rook = foes[0];
    this.lock = rook.id;
    if (vigil) vigil.nextFire = this.time + 9;
    (cast?.allies ?? []).slice(0, allySlots.length).forEach((ship, i) => {
      const [from, velocity, wait] = allySlots[i];
      const unit = this.create(ship.name, hullOf(ship.hull), 'Ship', true, add(offset, from), [...velocity], ship.hp);
      unit.nextFire = this.time + wait;
    });
    picketSlots.slice(0, 2 * Math.max(0, cast?.pickets ?? 0)).forEach((from, i) => {
      const picket = this.create('Picket ' + (i + 1), this.wing, 'Fighter', true, add(offset, from), [230, i % 2 ? -30 : 30, 0], 24);
      picket.wingNumber = i + 1;
    });
    if (!this.deck) this.fighter(true, 1, [-6570, 170, 155], [240, 60, 8]);
    if (!this.deck) this.fighter(true, 2, [-7350, -1050, 90], [215, -40, 30]);
    // A carrier that flies squadrons meets raiders with a pair of Vipers
    // each. The plain exercise keeps its two fighters a side.
    const escorts: [Vec3, Vec3][] = [
      [
        [3530, 960, 250],
        [-190, 40, -10],
      ],
      [
        [4660, -1680, -220],
        [-200, 70, 0],
      ],
    ];
    const wingmen = (
      [
        [0, 0, 0],
        [-160, 210, 60],
        [-190, -200, -70],
        [-360, 30, 120],
      ] as Vec3[]
    ).slice(0, this.deck ? this.escortFlight : 1);
    escorts.forEach(([from, velocity], group) =>
      wingmen.forEach((slot, i) =>
        this.fighter(false, group * wingmen.length + i + 1, add(offset, add(from, slot)), [...velocity]),
      ),
    );
    if (this.orbit) {
      this.formApproach();
      this.tracks.observe(this.units, 0, ratedG);
      return;
    }
    this.launch(rook, this.flag, 'Missiles');
    if (vigil && !this.commands?.tasks.has(vigil.id) && (!this.orbit || rangeTo(vigil, rook) < 16000))
      this.launch(vigil, rook, 'Torpedoes');
    this.message = cast?.message || 'Defend Aurora · Disable both raiders';
  }

  // Only dynamics and instrument history travel with the save. Recreate
  // controllers, meshes, mission authority and the ephemeris from the live flight.
  checkpoint() {
    const {
      sequence,
      ticks,
      carry,
      serial,
      nextTube,
      battleOffset,
      closing,
      approachStart,
      started,
      lock,
      message,
      lost,
      ammo,
      ready,
      effects,
      mustered,
      cast,
    } = this;
    const commands = this.commands!;
    const primary = !this.orbit && this.field?.primary;
    return {
      version: 1,
      wing: this.wing,
      flag: this.flag.id,
      sequence,
      ticks,
      carry: Math.max(0, carry),
      serial,
      nextTube,
      battleOffset,
      closing,
      approachStart,
      started,
      lock,
      message,
      lost,
      ammo,
      ready,
      effects,
      mustered,
      cast,
      units: this.units.map((unit) => ({ ...unit, deck: undefined })),
      tracks: this.tracks.checkpoint(),
      selected: [...commands.selected],
      tasks: [...commands.tasks],
      formation: commands.formation,
      deck: this.deck?.checkpoint(),
      orbit: this.orbit?.checkpoint(),
      primary: primary && { id: primary.id, position: primary.position, velocity: primary.velocity },
    };
  }

  resume(s: ReturnType<VesselBattle['checkpoint']>) {
    if (
      s.version !== 1 ||
      !this.commands ||
      !!this.deck !== !!s.deck ||
      !!this.orbit !== !!s.orbit ||
      (this.deck && this.wing !== s.wing) ||
      !Array.isArray(s.units) ||
      s.units.length > 256 ||
      !Number.isSafeInteger(s.ticks) ||
      s.ticks < 0 ||
      !Number.isFinite(s.carry) ||
      s.carry < 0 ||
      s.carry > 1
    )
      throw new Error('Invalid engagement');
    const vector = (v: Vec3) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
    const known = new Set<string>([
      'aurora',
      'petrel',
      'Missiles',
      'Torpedoes',
      ...capitals.map((c) => c.hull),
      ...fighters.map((c) => c.hull),
    ]);
    const ids = new Set<number>();
    for (const unit of s.units) {
      if (
        !known.has(unit.model) ||
        !vector(unit.position) ||
        !vector(unit.velocity) ||
        !Number.isFinite(unit.hp) ||
        !Number.isFinite(unit.deltaV) ||
        !Number.isFinite(unit.length) ||
        !Array.isArray(unit.trail) ||
        !Number.isSafeInteger(unit.id) ||
        ids.has(unit.id) ||
        unit.deck
      )
        throw new Error('Invalid battle contact');
      // Existing Story checkpoints predate the picket seat field.
      if (unit.friendly && unit.kind === 'Fighter' && /^Picket [1-4]$/.test(unit.name))
        unit.wingNumber ??= Number(unit.name.at(-1));
      ids.add(unit.id);
    }
    const flag = s.units.find((u) => u.id === s.flag);
    if (
      !flag?.friendly ||
      flag.kind !== 'Ship' ||
      !!this.intercept !== !!flag.deployment ||
      !s.units.some((u) => !u.friendly && u.kind === 'Ship')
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
      !vector(s.battleOffset) ||
      !Number.isFinite(s.started) ||
      !Number.isFinite(s.approachStart) ||
      (s.primary && (!vector(s.primary.position) || !vector(s.primary.velocity)))
    )
      throw new Error('Invalid battle frame');
    this.flag = flag;
    this.units = s.units;
    this.fighting = true;
    this.sequence = s.sequence;
    this.ticks = s.ticks;
    this.carry = s.carry;
    this.serial = s.serial;
    this.nextTube = s.nextTube;
    this.battleOffset = s.battleOffset;
    this.closing = s.closing;
    this.approachStart = s.approachStart;
    this.started = s.started;
    this.lock = s.lock;
    this.message = s.message;
    this.lost = s.lost;
    this.effects = s.effects;
    this.mustered = s.mustered;
    // A battle saved before fights were cast carries no tag.
    this.cast = typeof s.cast === 'string' ? s.cast.slice(0, 40) : '';
    this.tracks.restore(s.tracks);
    this.commands.select(s.selected);
    this.commands.formation = s.formation;
    this.commands.tasks.clear();
    for (const [id, task] of s.tasks) {
      if (
        !this.get(id)?.friendly ||
        (task.kind === 'Move' && (!task.plan || !vector(task.goal))) ||
        (task.kind === 'Move' && task.rally !== undefined && (!Number.isSafeInteger(task.rally) || task.rally < 1)) ||
        (task.kind === 'Attack' && (!vector(task.offset) || this.get(task.target)?.friendly !== false)) ||
        ((task.kind === 'Defend' || task.kind === 'Patrol') &&
          (this.get(id)?.kind !== 'Fighter' || !this.get(task.target)?.friendly || task.target === id ||
            !priorities.includes(task.priority) || !Number.isFinite(task.phase))) ||
        !['Move', 'Attack', 'Patrol', 'Defend', 'Coast'].includes(task.kind)
      )
        throw new Error('Invalid order');
      this.commands.tasks.set(id, task);
    }
    if (s.deck) this.deck!.resume(s.deck);
    if (s.orbit) this.orbit!.resume(s.orbit);
    const body = this.field?.primary;
    if (s.primary && body && s.primary.id === body.id) {
      body.position = s.primary.position;
      body.velocity = s.primary.velocity;
    }
    if (this.intercept) this.reinforce(this.intercept);
  }

  private formApproach() {
    this.closing = true;
    this.approachStart = this.time;
    const range = this.tracks.shipRange;
    // Keep the distant fleet astride the local flight path. A large
    // platform's near edge must clear the initial picket line too.
    const hostiles = this.targets;
    const hull = Math.max(...hostiles.map((u) => u.length));
    const gap = range * 1.12 + hull / 2;
    // A low orbit can put the nominal approach inside the primary.
    // Turn the whole line toward the local horizon with enough outward
    // clearance for both flanks, preserving its shape and closing speed.
    let yaw = 0;
    const body = this.field?.primaryFor(this.flag.position, this.origin);
    if (body) {
      const [x, y, z] = add(body.position, subtract(this.flag.position, this.origin));
      if (Math.hypot(x, y, z) - body.radius < gap * 1.5) {
        const outward = Math.atan2(y, x);
        yaw = outward - Math.sign(outward) * Math.min(Math.abs(outward), Math.PI / 4);
      }
    }
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const ships = hostiles.filter((u) => u.kind === 'Ship');
    const wing = hostiles.filter((u) => u.kind === 'Fighter');
    for (const unit of hostiles) {
      const fighter = unit.kind === 'Fighter';
      const line = fighter ? wing : ships;
      const slot = line.indexOf(unit) - (line.length - 1) / 2;
      const side = slot * (fighter ? (wing.length === 2 ? 68000 : 31000) : 48000);
      const ahead = gap - (fighter ? 6200 + hull / 2 : 0);
      unit.position = add(this.flag.position, [ahead * c - side * s, ahead * s + side * c, side * 0.06]);
      unit.previous = [...unit.position];
      unit.trail = [[...unit.position]];
      unit.velocity = unit.length > 8000 ? [0, 0, 0] : [-260 * c, -260 * s, 0];
    }
    this.message = 'Approach · Awaiting radar contact';
  }

  // A patrol arriving during a suspended fight joins the existing formation.
  // Withdrawn ships and casualties must never respawn on reload.
  reinforce(mission: InterceptCommand) {
    this.intercept = mission;
    const present = new Set(mission.members.map((m) => deploymentId(m.order)));
    this.units = this.units.filter((u) => !u.deployment || present.has(u.deployment));
    let added = false;
    for (const m of mission.members) {
      const id = deploymentId(m.order);
      if (this.lost.includes(id) || this.units.some((u) => u.deployment === id)) continue;
      const side = this.units.some((u) => u.deployment && u.position[1] > this.flag.position[1]) ? -1 : 1;
      const target = this.get(this.lock);
      const spacing = target ? Math.max(4800, Math.min(30000, rangeTo(this.flag, target) * 0.3)) : 30000;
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
      added = true;
    }
    this.promote();
    this.commands?.prune();
    if (added) this.commands?.select(this.units.filter((u) => u.deployment).map((u) => u.id));
    this.tracks.observe(this.units, 0, ratedG);
  }
  private promote() {
    if (this.units.includes(this.flag)) return;
    const next = this.units.find((u) => u.deployment && u.hp);
    if (!next?.rack) return;
    this.flag = next;
    Object.assign(this.ammo, next.rack.ammo);
    Object.assign(this.ready, next.rack.ready);
    next.rack = undefined;
    if (!this.commands?.members.length) this.commands?.select([next.id]);
  }
  get shooters() {
    return this.intercept ? (this.commands?.members.filter((u) => !!u.deployment) ?? []) : [this.flag];
  }
  gunSolution(unit: Unit, target: Unit, distance = rangeTo(unit, target)) {
    return (
      target.hp > 0 &&
      !target.deck?.mechanical &&
      distance < fighterRange &&
      (!this.staged || !this.field?.occluded(unit.position, target.position, this.origin))
    );
  }
  solution(unit: Unit, target: Unit, round: Round) {
    if (!this.staged) return true;
    if (!unit.hp || !target.hp || target.friendly === unit.friendly) return false;
    if (rangeTo(unit, target) - (target.length > 8000 ? target.length / 2 : 0) > weaponRange[round]) return false;
    if (this.field?.occluded(unit.position, target.position, this.origin)) return false;
    return !unit.friendly || this.tracks.of(target)?.source === 'Radar';
  }
  get(id: number) {
    return this.units.find((u) => u.id === id);
  }
  get targets() {
    return this.units.filter((u) => !u.friendly && !isRound(u));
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
    const unit: Unit = {
      id: ++this.sequence,
      name,
      model: typeof model === 'string' ? model : model.hull,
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
      deltaV: kind === 'Ship' ? 1750 : craftDrive.eagles.deltaV,
    };
    if (model === 'vigil' && friendly && this.orbit) {
      this.orbit.restoreEscort(unit, this.origin);
      // A detached escort should not spend its reserve trying to rejoin a
      // flagship that has since made an interplanetary transfer.
      if (rangeTo(unit, this.flag) > 32000) this.commands?.tasks.set(unit.id, { kind: 'Coast' });
    }
    this.units.push(unit);
    return unit;
  }
  private fighter(friendly: boolean, index: number, position: Vec3, velocity: Vec3) {
    const model = friendly ? this.wing : 'takaran';
    const name = (friendly ? wingName[model] : 'Viper') + ' ' + index;
    const unit = this.create(name, model, 'Fighter', friendly, position, velocity, 24);
    if (friendly) unit.wingNumber = index;
    return unit;
  }
  private launch(parent: Unit, target: Unit, model: Round) {
    const missile = model === 'Missiles';
    const n = ++this.serial[model];
    const axis = parent.friendly ? 1 : -1;
    const bank = missile ? lanes.Missiles : forwardTubes;
    // The enemy shares the numbering sequence, not Aurora’s magazines.
    const lane = bank[parent === this.flag ? this.nextTube[model]++ % bank.length : 0];
    // Aurora uses the very same cells and forward tubes as its range.
    const offset: Vec3 =
      parent === this.flag && !this.intercept
        ? lane.burn.position
        : missile
          ? [0, 0, parent.length * 0.15]
          : [axis * parent.length * 0.5, 0, 0];
    const kick = lane.burn.velocity;
    const shot = this.create(
      (missile ? 'M' : 'T') + String(n).padStart(2, '0'),
      model,
      missile ? 'Missile' : 'Torpedo',
      parent.friendly,
      add(parent.position, offset),
      add(parent.velocity, [axis * kick[0], kick[1], kick[2]]),
      1,
    );
    shot.launcher = parent.id;
    shot.target = target.id;
    shot.ignition = lane.burn.ignition;
    shot.deltaV = missile ? 2250 : 1500;
    return shot;
  }

  selectTarget(id: number) {
    if (this.targets.some((u) => u.id === id)) this.lock = id;
  }
  order(action: Order) {
    if (this.deck && action === 'Wing') {
      if (!this.fighting || this.ready.Wing > this.time) return;
      // The next ready squadron, a flight at a time through all four tubes.
      const launched = this.deck.launch('eagles', true);
      if (launched) this.ready.Wing = this.time + 6;
      return launched;
    }
    const held =
      action === 'Missiles' && !this.readiness.missiles
        ? 'Missile cells offline'
        : action === 'Torpedoes' && !this.readiness.tubes
          ? 'Torpedo tubes offline'
          : action === 'Evade' && this.readiness.thrust <= 0
            ? 'Drives offline'
            : '';
    let launched: Unit | undefined;
    for (const unit of this.shooters) {
      const fired = this.fire(action, this.get(this.lock), unit);
      if (fired) launched ??= fired;
    }
    // A launcher the flagship's circuits have lost says so on the bar.
    if (!launched && held && !this.result && this.ammo[action]) this.message = this.flag.name + ' · ' + held;
    return launched;
  }
  // The flagship's integrity as her own damage control reports it, between
  // hits: a fire or an open hull goes on costing her after the round lands.
  setHull(percent: number) {
    if (!this.armor || !this.flag.hp) return;
    this.flag.hp = (this.flag.maxHp * Math.min(100, Math.max(0, percent))) / 100;
  }

  private fire(action: Order, target?: Unit, unit = this.flag) {
    const { ammo, ready } = unit.rack ?? this;
    if (!unit.hp || this.result || !ammo[action] || ready[action] > this.time) return;
    if (!target?.hp || target.friendly) return;
    if (unit === this.flag) {
      if ((action === 'Missiles' && !this.readiness.missiles) || (action === 'Torpedoes' && !this.readiness.tubes))
        return;
      if (action === 'Evade' && this.readiness.thrust <= 0) return;
    }
    if ((action === 'Missiles' || action === 'Torpedoes') && !this.solution(unit, target, action)) return;
    ammo[action]--;
    if (action === 'Missiles' || action === 'Torpedoes') this.onFire?.(action);
    ready[action] = this.time + { Missiles: 2.5, Torpedoes: 5, Wing: 6, Evade: 10 }[action];
    if (action === 'Evade') {
      unit.evadeUntil = this.time + 4;
      this.message = unit.name + ' · Evasive burn';
      return unit;
    }
    if (action === 'Wing') {
      const index = 1 - this.ammo.Wing;
      const tube = launchTubes[index];
      const rail = this.commands ? railState(-1, !!index, 0) : undefined;
      const craft = this.fighter(
        true,
        3 + index,
        add(
          this.flag.position,
          rail?.position ?? [
            slot.fore * metresPerUnit + lengthM[this.wing] / 2 + 14,
            -tube.y * metresPerUnit,
            tube.z * metresPerUnit,
          ],
        ),
        add(this.flag.velocity, rail?.velocity ?? [128, 0, 0]),
      );
      craft.launcher = this.flag.id;
      if (rail) {
        craft.lane = index;
        this.laneStart[index] = this.time;
      }
      craft.ignition = rail ? releaseTime : 1.5;
      this.message = craft.name + ' launched';
      return craft;
    }
    const shot = this.launch(unit, target, action);
    this.message = shot.name + ' launched → ' + target.name;
    return shot;
  }

  private nearest(unit: Unit, kind: BattleKind) {
    let pick: Unit | undefined;
    let best = Infinity;
    for (const other of this.units) {
      // The carrier screens craft in the tubes and on a latched lift.
      if (!other.hp || other.friendly === unit.friendly || other.kind !== kind || other.deck?.mechanical) continue;
      const d = rangeTo(unit, other);
      if (d < best) {
        best = d;
        pick = other;
      }
    }
    return pick;
  }

  private pilot(u: Unit): [Vec3, number] {
    if (u.deck) {
      const guidance = this.deck!.pilot(u);
      if (guidance) {
        // The deck owns steering until the bow is clear. Only an unassigned
        // fighter may choose a free target before its mission takes over.
        if (u.kind === 'Fighter' && this.fighting && !u.deck.mechanical && !this.deck!.returning(u)) {
          const task = this.commands?.tasks.get(u.id);
          if (!task || !('target' in task)) u.target = this.nearest(u, 'Fighter')?.id ?? 0;
        }
        return guidance;
      }
    }
    if (u.age + 1e-8 < u.ignition) return [u.velocity, 0];
    if (this.commands && (u.evadeUntil ?? 0) <= this.time) {
      const commanded = this.commands.pilot(u, battleStep);
      if (commanded) return commanded;
    }
    if (!this.fighting || u.kind === 'Shuttle') return [u.velocity, 0];
    if (u.kind === 'Ship') {
      if (this.intercept && u.length > 8000) return [u.velocity, 0];
      // Hold two moving lines in the local orbital frame. The flag can
      // break formation without teleporting back when the order expires.
      const side = u.friendly ? 1 : -1;
      const dodge = (u.evadeUntil ?? 0) > this.time;
      if (this.staged && !dodge) {
        const enemy = this.nearest(u, 'Ship');
        if (enemy) {
          const offset = subtract(enemy.position, u.position);
          if (u.rack) offset[1] += u.position[1] > this.flag.position[1] ? 4800 : -4800;
          const range = Math.max(1, Math.hypot(...offset));
          const desired = 6600 + enemy.length / 2;
          const speed = Math.max(-100, Math.min(260, (range - desired) * 0.016));
          return [scaled(offset, speed / range), profile(u).g];
        }
      }
      return [
        [
          side * Math.min(90, Math.max(-55, (-side * (u.position[0] - this.battleOffset[0]) - 3250) * 0.04)),
          dodge ? (this.ammo.Evade % 2 ? -210 : 210) : 53 * Math.sin(this.time / 14 + u.id * 2),
          dodge ? 80 : 21 * Math.cos(this.time / 9 + u.id),
        ],
        dodge ? 3.6 : (u.driveG ?? 0.48),
      ];
    }
    const fighter = u.kind === 'Fighter';
    // A flight fights as one: the wingmen take their leader's target while it lives.
    const lead = fighter && u.deck ? this.deck!.leader(u) : u;
    const called = lead !== u ? this.get(lead.target) : undefined;
    const target = fighter
      ? ((called?.hp && !called.friendly ? called : undefined) ?? this.nearest(u, 'Fighter') ?? this.nearest(u, 'Ship'))
      : this.get(u.target);
    if (!target) return [u.velocity, 0];
    if (fighter) u.target = target.id;
    const offset = subtract(target.position, u.position);
    const distance = Math.max(1, Math.hypot(...offset));
    if (fighter) {
      const arc = Math.atan2(offset[1], offset[0]) + (u.id % 2 ? 1 : -1) * Math.max(0, 1.8 - distance / 1100);
      return [
        [260 * Math.cos(arc), 260 * Math.sin(arc), Math.max(-65, Math.min(65, offset[2] * 0.4))],
        craftDrive.eagles.g,
      ];
    }
    const missile = u.kind === 'Missile';
    const cruise = missile ? 1050 : 720;
    const goal = add(target.velocity, scaled(offset, cruise / distance));
    // Coast between corrections. An evasive burn breaks the track for
    // the duration of the manoeuvre, but a crossing can still hit.
    if ((target.evadeUntil ?? 0) > this.time || Math.hypot(...subtract(goal, u.velocity)) < 12) return [u.velocity, 0];
    return [goal, missile ? rounds.Missiles.g : rounds.Torpedoes.g];
  }

  private hit(target: Unit, damage: number, source: Unit) {
    if (!target.hp) return;
    const weapon: Weapon = source.kind === 'Missile' ? 'Missile' : source.kind === 'Torpedo' ? 'Torpedo' : 'Guns';
    const from = subtract(source.position, target.position);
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
        const astern = from[0] * (target.friendly ? 1 : -1) < -0.35 * range;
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
      position: point ?? [...(isRound(source) ? source : target).position],
      time: this.time,
      friendly: source.friendly,
      from: isRound(source) ? undefined : [...source.position],
      size: !target.hp ? target.length : isRound(source) ? 145 : 32,
      weapon,
      struck: target.id,
      kill: !target.hp,
    });
    this.message =
      target === this.flag && this.armor && target.hp
        ? target.name + ' · ' + note + ' · ' + source.name
        : target.name +
          (target.hp ? ' −' + damage + ' HP' : ' destroyed') +
          (note ? ' · ' + note : '') +
          ' · ' +
          source.name;
  }

  private resolve() {
    for (const unit of this.units) {
      if (!unit.hp) continue;
      if (isRound(unit)) {
        const target = this.get(unit.target);
        if (!target?.hp || unit.age > 42) unit.hp = 0;
        else if (unit.age >= unit.ignition && crosses(unit, target)) {
          this.hit(target, unit.kind === 'Missile' ? 18 : 32, unit);
          unit.hp = 0;
        }
      } else if (unit.kind === 'Shuttle' || unit.deck?.mechanical || this.deck?.returning(unit)) continue;
      else if (unit.kind === 'Fighter') {
        const target = this.get(unit.target);
        if (
          target &&
          unit.age >= unit.ignition &&
          this.time >= unit.nextFire &&
          this.gunSolution(unit, target)
        ) {
          this.hit(target, target.kind === 'Ship' ? 2 : 4, unit);
          unit.nextFire = this.time + 2.8;
        }
      } else if (unit === this.flag || unit.deployment) {
        // Directed fire shares the command ship's magazine and cooldowns.
        // On a platform intercept measure range to the near side.
        const task = this.commands?.tasks.get(unit.id);
        const enemy = task?.kind === 'Attack' && this.get(task.target);
        if (
          enemy &&
          enemy.hp &&
          this.time >= unit.nextFire &&
          this.solution(unit, enemy, 'Missiles') &&
          (this.staged || rangeTo(unit, enemy) < 16000)
        ) {
          const fired =
            this.fire('Missiles', enemy, unit) ?? (enemy.kind === 'Ship' && this.fire('Torpedoes', enemy, unit));
          if (fired) unit.nextFire = this.time + 6;
        }
      } else if (this.time >= unit.nextFire) {
        const task = this.commands?.tasks.get(unit.id);
        if (task && task.kind !== 'Attack') continue;
        const target = unit.friendly ? this.get(task?.target ?? this.lock) : this.nearest(unit, 'Ship');
        const round = (this.ticks + unit.id) % 3 ? 'Missiles' : 'Torpedoes';
        if (target?.hp && (this.staged ? this.solution(unit, target, round) : !task || rangeTo(unit, target) < 16000)) {
          this.launch(unit, target, round);
          // A damaged battery takes longer to bring the next round up. The
          // sum keeps its order: a whole battery adds exactly nothing.
          const reload = (unit.friendly ? 17 : 15) + unit.id * 0.6;
          const slowed = unit.battery ? reload / unit.battery - reload : 0;
          unit.nextFire = this.time + (unit.friendly ? 17 : 15) + unit.id * 0.6 + slowed;
        }
      }
    }
    // Automatic point defense can break a single incoming track per cycle.
    for (const ship of this.units) {
      if (!ship.hp || (ship !== this.flag && !ship.rack)) continue;
      // The flagship's own close defense answers to her circuits.
      if (ship === this.flag && !this.readiness.pointDefense) continue;
      if (this.time < (ship.defenseReady ?? 0)) continue;
      const threat = this.units.find((u) => isRound(u) && u.hp && !u.friendly && rangeTo(u, ship) < defenseRange);
      if (threat) {
        this.hit(threat, 1, ship);
        ship.defenseReady = this.time + 21;
      }
    }
    for (const unit of this.units)
      if (!unit.hp && !isRound(unit) && unit !== this.flag) this.wrecks.push({ unit, time: this.time });
    for (const u of this.units) if (!u.hp && u.deployment) this.lost.push(u.deployment);
    this.units = this.units.filter((u) => u.hp);
    if (this.intercept) {
      this.promote();
      if (!this.flag.hp || !this.units.includes(this.flag)) this.outcome = 'disabled';
      else if (!this.targets.some((u) => u.kind === 'Ship')) this.outcome = 'cleared';
      else if (!this.closing && this.battleTime >= battleLimit) this.outcome = 'escaped';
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
    else if (!this.targets.some((u) => u.kind === 'Ship')) this.result = 'Sector clear';
    else if (!this.closing && this.battleTime >= battleLimit) this.result = 'Aurora defended';
    if (!this.get(this.lock)) this.lock = this.targets[0]?.id ?? 0;
    this.effects = this.effects.filter((e) => this.time - e.time < 0.8);
  }

  private gravityKick() {
    if (!this.field) return;
    for (const unit of this.units) this.field.kick(unit, this.origin, battleStep);
    for (const { unit } of this.wrecks) this.field.kick(unit, this.origin, battleStep);
  }

  advance(seconds: number, stopAtRange = false) {
    const before = this.ticks;
    this.carry += seconds;
    while ((this.deck ? this.operating : !this.result) && this.carry + 1e-10 >= battleStep) {
      this.carry -= battleStep;
      this.orbit?.begin(this);
      // Split the tidal kick around the common thrust/coast integrator.
      // Gravity never debits the drive's remaining delta-v.
      this.gravityKick();
      // The deck hands out lifts and apron spots before anyone steers.
      this.deck?.marshal();
      // All decisions see the same start-of-tick positions.
      const commands = this.units.map((u) => this.pilot(u));
      this.units.forEach((unit, i) =>
        fly(unit, commands[i][0], commands[i][1] * (unit === this.flag ? this.readiness.thrust : (unit.drive ?? 1))),
      );
      for (const { unit } of this.wrecks) {
        unit.previous = [...unit.position];
        unit.position = add(unit.position, scaled(unit.velocity, battleStep));
      }
      this.wrecks = this.wrecks.filter((w) => this.time - w.time < wreckLife(w.unit));
      this.field?.advance(battleStep);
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
          this.commands?.updateLaunch(unit);
        }
        if ((this.ticks - 1) % 10 === 0) {
          unit.trail.push([...unit.position]);
          if (unit.trail.length > 49) unit.trail.shift();
        }
      }
      this.tracks.observe(this.units, battleStep, ratedG);
      if (this.fighting && this.closing) {
        const enemies = this.targets.filter((v) => v.kind === 'Ship');
        const first = this.units.find(
          (u) => u.friendly && u.kind === 'Ship' && enemies.some((v) => this.solution(u, v, 'Missiles')),
        );
        if (first || this.time - this.approachStart > 900) {
          this.closing = false;
          this.started = this.time;
          this.message = first ? first.name + ' in range' : 'Contact breaking away';
          // Leave the first salvo to the player when fast-forwarding.
          if (stopAtRange) {
            this.carry = 0;
            break;
          }
        }
      }
      if (this.fighting) this.resolve();
      if (this.result && this.deck && this.fighting) {
        this.fighting = false;
        this.finished = this.time;
        // A disabled carrier still coasts and can receive surviving craft.
        if (!this.flag.hp) this.mustered = false;
        this.units = [
          this.flag,
          ...this.units.filter((u) => u.deck || (this.mustered && u.friendly && u.kind === 'Ship' && u !== this.flag)),
        ];
        // Pruning drops attack orders along with the hostiles. A surviving
        // patrol keeps its ship manoeuvres, even during automatic recovery.
        if (!this.mustered) this.commands?.tasks.clear();
        this.deck.recall(this.units);
      }
      this.deck?.prune();
      this.commands?.prune();
      if (stopAtRange && this.result) {
        this.carry = 0;
        break;
      }
    }
    if (this.ticks !== before) this.orbit?.publish(this);
    if (this.deck && !this.operating) this.carry = 0;
  }
}
