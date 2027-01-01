import { livingSol } from '../lib/world/system';
import { jdFromUnixMs } from '../lib/astro/time';
import { FlightSimulation } from '../lib/flight/simulation';
import { routeElapsedAt } from '../lib/flight/playback';
import { autoRate, shipStep, type CourseStep } from '../lib/flight/ship-playback';
import { catchUpShip, restoreShip, type ShipSave } from '../lib/flight/ship-save';
import { account, recordEntry, rollMarkets } from '../lib/flight/ship-economy';
import { beltSite } from '../lib/flight/ship-belt';
import { isSource, isTransfer, claimFor, away, podKg, type Source, type TradeRoute } from '../lib/flight/ship-freight';
import {
  cancel,
  craftSpecs,
  expend,
  droneLimit,
  expendDrone,
  fits,
  gather,
  holdOre,
  launch,
  loseFighter,
  magazineSize,
  maxTier,
  openIndustry,
  order,
  refits,
  shift,
  setGatherRepeat,
  setRepeat,
  settle,
  standDown,
  stock,
  validIndustry,
  type GatherOrder,
  type Industry,
  type LaunchOrder,
  scrap,
  settleFit,
  stopFit,
  withLocker,
  type RecipeId,
  type Round,
} from '../lib/flight/ship-industry';
import { forget, keep, mend, type Changes } from '../lib/fitting/locker';
import { atLeast, type Place } from '../lib/fitting/recipes';
import type { Loadout } from '../lib/fitting/hardpoints';
import { buyLesson, buyPart, orderFit } from '../lib/flight/ship-fitting';
import { awayIssue, placeAt, placeOf, refitShip, type Lying } from './fitting/voyage';
import {
  advanceMission,
  dispatch,
  startRoute,
  emptyFleet,
  reserved,
  type Fleet,
  type Petrel,
  type Request,
} from '../lib/flight/ship-dispatch';
import { buildPart, buyShare, loadStock, sellShare, type Books } from '../lib/flight/ship-estate';
import { settleFinds } from '../lib/flight/ship-finds';
import { alignHauls, dropHaul, sendHaul, settleHauls, worldOf, type HaulOrder } from '../lib/flight/ship-hauls';
import { beginSweep, dropHunt, leaveHunts, loseFix, signHunt, subdue } from '../lib/flight/ship-hunts';
import type { StationPart } from '../lib/flight/ship-holdings';
import { operate, survey, type Mining, type MiningAction } from '../lib/flight/ship-mining';
import { siteOf } from '../lib/flight/ship-sites';
import { portWorlds, stationOf } from '../lib/flight/ship-stations';
import {
  acceptJob,
  assignment,
  emptyJobs,
  recordWork,
  settleJob,
  type Jobs,
  type Offer,
} from '../lib/flight/ship-jobs';
import { OrbitalPorts, orbitalPort, type Passage, type Port } from './ship-ports';
import { openFleetBook } from '../lib/vessel/fleet-book';
import { patrolPicture } from './fleet-intercepts';
import { compassDegrees, relativeMotion } from './ship-speed';
import { receiver, probeOffset, type Instruments, type OrbitWatch, type Relay } from '../lib/flight/orbit-sensors';
import { sightRadius } from '../lib/flight/sight';
import { sensorPicture } from './vessel-signature';
import { authorityFor } from './vessel-roster';
import { harbour, quietRaiders } from './harbour';
import type { RaidReport } from '../lib/vessel/raid-report';
import { fleetKey, fleetPositions, fleetRuns, plies, shipOf, type Capital } from './capitals';
import { sailsWith, taskForce } from './task-force';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { norm, stationAt, type Course } from '../lib/flight/navigation';
import { planDocking, planPassage, type PassageOffer, type PassageOrder } from '../lib/flight/passage';
import {
  HELM_BURN_RATE,
  HELM_IMPACT_WARNING,
  burnDirection,
  dockingWindow,
  orbitOf,
  type DockWindow,
  type HandBurn,
  type HelmOrbit,
  type Prediction,
} from '../lib/flight/hand-helm';
import { burnAheadSteps, predictCourseSteps, type BurnAhead, type Course as WayAhead } from '../lib/flight/course-ahead';
import { swingWorlds } from '../lib/flight/slingshot';
import { atOnce, FrameShare, type Steps } from '../lib/flight/steps';
import { helmDistance, spoken, type HelmInk, type NavInk } from './helm-chart';
import { burnOutcome, courseInk, type CourseInk } from './helm-course';
import { HelmSwing, type SwingAsk } from './helm-swing';
import {
  HELM_HORIZON_KM,
  circleAt,
  circleOf,
  circlePoints,
  closestApproach,
  elevationOf,
  footOn,
  heightAbove,
  planeGap,
  planeOf,
  type Circle,
} from '../lib/flight/nav-plot';
import type { State } from '../lib/flight/propagator';
import { Propagator, subtract } from '../lib/flight/propagator';
import { reserve } from '../lib/flight/route';
import { designFor, designs, facilitiesFor, facilityKey, supportContact, yardOffset } from './facilities';
import { assignedDock, canReserve, dockingOptions } from './docking';
import type { Berth, DockAssignments } from '../lib/flight/ship-docking';
import { distribute, initialGrid, type Grid } from '../lib/flight/aurora/grid';
import { Navigation } from './guidance';
import type { MassProfile } from '../lib/flight/fuel';
import { AU_KM } from '../lib/astro/constants';
import { signalsOf } from '../lib/story/operations';
import { ALARM_RATE, forceIds, zones, type ZoneId } from '../lib/story/script';
import {
  act,
  battleOf,
  begin,
  issue,
  picture,
  step,
  type Story,
  type StoryAction,
  type StoryChart,
  type StoryEffect,
  type StoryFacts,
} from '../lib/story/story';

export type ShipStatus = ReturnType<Navigation['snapshot']>;

/** A flight of another ship than Aurora. Every field left out is hers. */
export interface FlightOptions {
  /** The hull the flight is for. A save made for another hull is refused. */
  hull?: string;
  /** Her name, in what the session says of her. */
  name?: string;
  /** Opens what a game keeps in her save, or begins it from nothing. */
  open?: (saved: unknown) => unknown;
  /** The worlds she can sail to. Unsaid, the living Sol. */
  system?: import('../lib/astro/types').StarSystem;
  /** What she weighs now, with all she carries, read from what the game keeps. */
  mass?: (extra: unknown) => MassProfile;
  /** Fuel in the tank when a flight begins, in kg. Unsaid, she begins full. */
  fuel?: number;
  /** False for a ship with no fleet: nobody sails with her or reports to her. */
  navy?: boolean;
  instruments?: (extra: unknown, now: number) => Instruments;
  /** Seconds of flight a second, while her game needs a hand on something. Nothing: the clock runs as it was set. */
  pace?: (extra: unknown) => number | undefined;
  /** Where a clock left running at the berth since `from` stops by itself. Nothing: it runs on. */
  rest?: (extra: unknown, from: number) => number | undefined;
  /** How Auto divides a crossing, in place of the deck's own half minute. */
  step?: CourseStep;
  /** Whether she stops before the turn of this crossing, until the captain gives the word. */
  turn?: (extra: unknown, course: Course) => boolean;
  /** False if only the flight picked is solved, until a chart or a list asks for the others. */
  compare?: boolean;
  /** True if a transfer her tank cannot fly is solved again at 1 G. */
  eases?: boolean;
}
export const OTHER_HULL = 'This flight was saved for another ship.';

// How far astern of a ship Aurora arrives to keep company with her, in km,
// and in the ship's own lengths where she is a big one.
const COMPANY_KM = 5;
const COMPANY_LENGTHS = 3;
// A named station is stood off at this range, astern of it on its circle.
const STATION_KM = 3;
// Past this she has lost the ship she was keeping company with.
const COMPANY_LOST_KM = 60;
// A colour of the tables as a chart inks it.
const ink = (color: number) => '#' + color.toString(16).padStart(6, '0');
// The yard is a berth she goes back to. She keeps company with nobody there.
export const atYard = (to: string) => to.endsWith('/yard');

// What a flight to a ship or a station would take, or why she cannot fly it:
// the wait on her orbit for a clear run, the time to get there from now, what
// it burns, and whether she goes round the world in two legs.
export type PassageQuote =
  | {
      ok: true;
      to: string;
      name: string;
      legs: Course[];
      wait: number;
      seconds: number;
      deltaV: number;
      fuel: number;
    }
  | { ok: false; to: string; name?: string; reason: string };

// A station of the world she flies round, as the helm in hand sees it: how
// far off, how fast she passes it, and whether it can be taken from here.
export interface HelmStation {
  to: string;
  name: string;
  /** A berth she docks at, or a station she only stands off. */
  docks: boolean;
  range: number;
  speed: number;
  window: DockWindow;
}
// A ship or a station picked for the helm: where it lies, how she moves past
// it, and whether the helm can take her there.
export interface HelmTarget {
  to: string;
  name: string;
  /** The world it circles, and where it lies about that world, in km. */
  host: string;
  hostName: string;
  at: Vec3;
  /** That is another world than hers: the helm cannot fly her there, a course can. */
  far: boolean;
  /** Where it is and how it moves, as she is placed. */
  position: Vec3;
  velocity: Vec3;
  /** The circle it keeps about its world. Nothing for a ship between burns. */
  circle?: Circle;
  /** Ecliptic azimuth from Aurora, independent of camera tilt and zoom. */
  bearing?: number;
  /** Range now to the planned point astern, distinct from the tracked hull. */
  rendezvous?: number;
  /** A scheduled run is a track, never a fixed destination. */
  traffic?: string;
  range: number;
  /** How fast she passes it, and how fast the range closes. Opening is negative. */
  speed: number;
  closing: number;
  docks: boolean;
  window: DockWindow;
  /** Why the helm cannot fly her there just now. */
  hold?: string;
}
// A ship or a station within the helm's horizon, whichever world it circles.
export interface NavContact {
  to: string;
  name: string;
  kind: 'ship' | 'station';
  note: string;
  color: string;
  /** The world it circles, and whether that is hers. */
  world: string;
  worldName: string;
  near: boolean;
  /** Where it lies from the world she circles, in km. */
  at: Vec3;
  range: number;
  /** How fast the range closes. Opening is negative. */
  closing: number;
}
// How what the helm is aimed at lies to her: the angle between the two
// orbits, how far it stands off her plane, and the nearest she comes to it
// if nothing is done. The places are about the world the helm's ink is about.
export interface NavLines {
  to: string;
  /** Degrees between her orbit and its own. Nothing for one of another world. */
  inclination?: number;
  /** How far it stands off her plane, in km, and how high she sees it, in degrees. */
  height?: number;
  elevation?: number;
  approach?: { range: number; seconds: number };
  ink: NonNullable<NavInk['lines']>;
}
// Her orbit and the way ahead with the drive dark, about the world that holds her.
export interface HelmPicture {
  host: { id: string; name: string; radiusKm: number };
  orbit: HelmOrbit;
  path: Prediction;
  /** The same way past that world: the path is the first of its legs, and
   * the ink is the rest of them as a chart draws them. */
  course: WayAhead;
  ahead: CourseInk;
}
// A burn chosen or lit, and where it leaves her if it is held a while more.
export interface HelmWhatIf {
  ahead: BurnAhead;
  /** How it comes out, in a few words, and the burn it takes. */
  text: string;
  note: string;
}
/** How much longer a burn is taken to be held when its outcome is looked at, in seconds under thrust. */
export const HELM_WHAT_IF = 60;
// It is taken again no more often than this while she moves, in ms.
const WHAT_IF_EVERY_MS = 260;
// The way ahead is taken again no more often than this while the drive changes it, in ms.
const PATH_EVERY_MS = 110;

/** A single ship and a single clock. Guidance owns the worker, the frozen
 * departure and the separate preview ephemeris, just as on the fleet deck. */
export class ShipSession {
  cinematic = false;
  previewRate = 0;
  effectiveRate = 0;
  readonly ship: FlightSimulation;
  readonly mining: Mining;
  fleet: Fleet;
  jobs: Jobs;
  industry: Industry;
  systems: Grid;
  docks: DockAssignments;
  // The story she is in, if any. It rides with the flight and its save.
  story: Story | null;
  // A battle is being fought. The deck says so, and no story deadline falls in one.
  fighting = false;
  readonly nav: Navigation;
  private readonly ports: OrbitalPorts;
  /** Her name, as the session and the charts speak of her. A game that lets her be renamed says so here. */
  name: string;
  readonly hull?: string;
  private readonly navy: boolean;
  private readonly instruments?: FlightOptions['instruments'];
  private readonly pace?: FlightOptions['pace'];
  private readonly rest?: FlightOptions['rest'];
  private readonly step?: FlightOptions['step'];
  private readonly turn?: FlightOptions['turn'];
  /** Since when the clock has run at this berth, and whether it stopped there by itself. */
  private idleFrom?: number;
  rested = false;
  /** What a game that rides on this flight keeps in her save. The session
   * carries it and never reads it. */
  extra: unknown;

  constructor(
    wake: () => void,
    start: number | ShipSave = jdFromUnixMs(Date.now()),
    nowMs = Date.now(),
    options: FlightOptions = {},
  ) {
    this.name = options.name ?? 'Aurora';
    this.hull = options.hull;
    this.navy = options.navy ?? true;
    this.instruments = options.instruments;
    this.pace = options.pace;
    this.rest = options.rest;
    this.step = options.step;
    this.turn = options.turn;
    if (typeof start !== 'number' && start.hull !== options.hull) throw new Error(OTHER_HULL);
    const saved = typeof start === 'number' ? undefined : start.extra;
    this.extra = options.open ? options.open(saved) : saved;
    const weighs = options.mass && (() => options.mass!(this.extra));
    const system = options.system ?? livingSol;
    this.ship =
      typeof start === 'number'
        ? new FlightSimulation(system, 'earth', start)
        : restoreShip(start, nowMs, weighs, (from) => this.rest?.(this.extra, from), this.step, system);
    if (typeof start === 'number' && weighs) this.ship.weigh(weighs, true);
    if (typeof start === 'number' && options.fuel !== undefined) this.ship.restoreParkedFuel(options.fuel);
    this.mining = typeof start === 'number' ? {} : structuredClone(start.mining ?? {});
    this.fleet =
      typeof start === 'number' ? emptyFleet() : alignHauls(structuredClone(start.fleet ?? emptyFleet(start.freight)));
    this.jobs = typeof start === 'number' || !start.jobs ? emptyJobs() : structuredClone(start.jobs);
    this.docks = typeof start === 'number' ? {} : { ...start.docks };
    // A flight saved before she had bays and bunkers opens them now.
    this.industry =
      typeof start !== 'number' && start.industry && validIndustry(start.industry, start.epoch)
        ? structuredClone(start.industry)
        : openIndustry(this.ship.clock.elapsed);
    // Parts and mounts may have changed since she was saved.
    const { locker, notes } = mend(this.industry.locker, refitShip);
    const log = [...notes.map((text) => ({ at: this.industry.at, text })), ...this.industry.log].slice(0, 16);
    this.industry = { ...this.industry, locker, log };
    this.checkArrival();
    this.syncMarkets(nowMs);
    this.systems = typeof start === 'number' || !start.systems ? initialGrid() : structuredClone(start.systems);
    this.story = typeof start === 'number' || !start.story ? null : structuredClone(start.story);
    this.ports = new OrbitalPorts(this.ship.epoch);
    const draft = typeof start === 'number' ? null : start.draft;
    this.cinematic = typeof start !== 'number' && !!start.cinematic;
    this.nav = new Navigation(this.ship, wake, false, draft ?? undefined, true, () => !this.fleet.shuttles.some(away));
    if (options.compare === false) this.nav.compareAll(false);
    this.nav.eases = !!options.eases;
    this.nav.offers = () => this.passageOffers();
    this.nav.nameOf = (to) => stationOf(to)?.name ?? shipOf(to)?.name;
    this.nav.onward = (typeof start !== 'number' && start.onward) || undefined;
    if (!this.ship.course && (typeof start === 'number' || !start.orbit)) {
      this.nav.plan(draft?.target ?? 'moon', draft?.drive ?? 1, draft?.longCoast, draft?.call);
    }
  }

  // A separate cursor for looking ahead. The flight's own stays on the clock.
  private lookahead?: Propagator;

  // The ship Aurora flew to and now holds station on, by chart key and name.
  get company() {
    const met = !this.ship.course && this.ship.route.at(-1)?.course.passage;
    return met && !atYard(met.to) ? met : undefined;
  }

  private get sky() {
    const { state, jd, escort, gravity, references } = this.ship;
    const escortFix = escort?.state;
    const index = escortFix && gravity.orbitalHost(escortFix.position, references);
    const escortHost = index === undefined ? undefined : gravity.layout.nodes[index].body.id;
    return { state, jd, force: this.force, escortFix, escortHost, merchantFleet: !this.navy };
  }

  // A known orbit is not a sensor fix. In particular a silent hostile behind
  // a planet cannot be located from the navigation picker or the pinned line.
  private tracked(hull: Capital, ring: ReturnType<OrbitalPorts['ringAt']>) {
    if (this.instruments || authorityFor(hull) !== 'hostile') return true;
    return !!sensorPicture(this.sky, ring).held.get(hull.hull);
  }

  // A ship or a station of this world that is no numbered berth, as a point
  // on a circle: where it is from the world, the same a quarter turn on, and
  // how long it takes round. The yard and the named stations are met as a
  // ship is, on the circle they keep.
  private contact(to: string, ring: ReturnType<OrbitalPorts['ringAt']>, state: State) {
    const [kind, world] = to.split('/');
    if (world !== undefined && kind === 'station') {
      if (world !== ring.host.id) return;
      const port = facilitiesFor(world).find((item) => facilityKey(item) === to);
      if (!port) return;
      if (port.slot === null) {
        const offset = yardOffset({ state, departure: null }, ring);
        const tangent: Vec3 = [-offset[1], offset[0], 0];
        return { name: port.name, note: designs[designFor(port)].name, span: 0, offset, tangent, period: ring.period };
      }
      const site = port.slot < 8
        ? { offset: ring.slots[port.slot], tangent: ring.slots[(port.slot + 2) % 8], period: ring.period }
        : supportContact(ring, port.slot, state.elapsed);
      return site && { name: port.name, note: designs[designFor(port)].name, span: 0, ...site };
    }
    const hull = fleetPositions(this.sky, ring).find(
      (p) => fleetKey(p.ship) === to,
    );
    if (!hull || (!hull.ship.unit && openFleetBook().intercept(hull.ship.hull, state.elapsed))) return;
    const { name, span, kind: type, faction } = hull.ship;
    return { ...hull, name, span, note: faction + ' ' + type };
  }

  // Where a contact on the chart will be, and the order to fly there, or
  // why Aurora cannot. A station of the ring is docked at. A ship, the yard
  // and a named station are met on their own circle: the ship and the
  // station from astern, the yard where it is.
  private passageTo(to: string, collarKm?: number): { order: PassageOrder; target: State; gravity: Propagator } | string {
    const { ship } = this;
    const host = ship.reference.id;
    if (!this.visibleShip(to)) return 'Ship contact lost';
    if (this.company?.hardDock && this.passage()?.hardDock) return 'Undock before setting a course';
    if (ship.course && ship.phase !== 'arrived') return this.name + ' is under way. Wait for her to arrive';
    if (this.fleet.shuttles.some(away)) return 'Recover the cargo shuttles first';
    const gravity = (this.lookahead ??= new Propagator(ship.gravity.layout.system, ship.epoch));
    const body = gravity.layout.indexOf(host);
    const start = ship.state;
    const order = { to, body, start, drive: Math.max(1, this.nav.drive), fuel: ship.fuel, ...(ship.mass ? { mass: ship.mass } : {}) };
    const [kind, world, slot] = to.split('/');
    if (kind === 'station' && world === host && /^[0-7]$/.test(slot ?? '')) {
      const berth = Number(slot);
      const name = orbitalPort(host, berth).name;
      if (ship.phase === 'arrived' && ship.course?.slot === berth) return this.name + ' is docked at ' + name;
      return {
        gravity,
        order: { ...order, name, slot: berth },
        target: stationAt(gravity, host, start.elapsed, start.position, berth).state,
      };
    }
    const ring = this.ports.ringAt(host, start.elapsed, start.position);
    const contact = this.contact(to, ring, start);
    if (!contact) return this.name + ' can fly to a ship or a station of ' + ship.reference.name;
    const { name, span } = contact;
    const yard = atYard(to);
    if (yard && ship.phase === 'parked' && !this.company) return this.name + ' is at ' + name;
    if ('live' in contact && contact.live) return name + ' is between burns. Fly to her once she has settled';
    if (collarKm === undefined && this.company?.to === to && this.passage())
      return this.name + ' already ' + (kind === 'station' ? 'stands off ' : 'keeps company with ') + name;
    // The place astern of her on her own circle, as it is now.
    const { offset, tangent, period } = contact;
    const rate = TAU / period;
    const separation = yard
      ? 0
      : kind === 'station'
        ? STATION_KM
        : collarKm ?? Math.max(COMPANY_KM, (COMPANY_LENGTHS * span) / 1000);
    const lag = separation / norm(offset),
      c = Math.cos(lag),
      s = -Math.sin(lag);
    return {
      gravity,
      order: { ...order, name, separation },
      target: {
        elapsed: start.elapsed,
        impact: null,
        position: ring.position.map((x, i) => x + offset[i] * c + tangent[i] * s) as Vec3,
        velocity: ring.velocity.map((v, i) => v + rate * (tangent[i] * c - offset[i] * s)) as Vec3,
      },
    };
  }

  // How far a ship or a station on the chart is from Aurora now, in km.
  private rangeTo(to: string) {
    const { state, reference } = this.ship;
    const ring = this.ports.ringAt(reference.id, state.elapsed, state.position);
    const contact = this.contact(to, ring, state);
    if (!contact) return Infinity;
    return norm(subtract(contact.offset.map((x, i) => x + ring.position[i]) as Vec3, state.position));
  }

  /** Every ship and station Aurora could fly to from where she is: the list
   * the helm plots from. Each comes with its order, or with why not. */
  passageOffers(): PassageOffer[] {
    const { ship } = this;
    const host = ship.reference.id;
    if (ship.course && ship.phase !== 'arrived') return [];
    const ring = this.ports.ringAt(host, ship.state.elapsed, ship.state.position);
    const offer = (item: Pick<PassageOffer, 'to' | 'name' | 'kind' | 'note' | 'color'>): PassageOffer => {
      const plan = this.passageTo(item.to);
      return typeof plan === 'string' ? { ...item, error: plan } : { ...item, order: plan.order, target: plan.target };
    };
    // Where she is now is no destination.
    const here = this.berth ? facilityKey(this.berth) : this.company?.to;
    return [
      ...facilitiesFor(host).map((port) =>
        offer({
          to: facilityKey(port),
          name: port.name,
          kind: 'station',
          note: designs[designFor(port)].name,
          color: port.color,
        }),
      ),
      ...fleetPositions(this.sky, ring)
        // The ships in formation go where Aurora goes. There is no flying to them.
        .filter(({ ship: hull }) => !sailsWith(this.force, hull) && this.tracked(hull, ring) && this.visibleShip(fleetKey(hull)))
        .filter(({ ship: hull }) => hull.unit || !openFleetBook().intercept(hull.hull, ship.state.elapsed))
        .map(({ ship: hull }) =>
          offer({
            to: fleetKey(hull),
            name: hull.name,
            kind: 'ship',
            note: hull.faction + ' ' + hull.kind,
            color: hull.color,
          }),
        ),
    ].filter((item) => item.to !== here);
  }

  /** The last leg of the course she has just finished, told once: where she
   * goes on to from her berth, and why she cannot if she cannot. */
  takeOnward() {
    const { onward } = this.nav;
    if (!onward || this.ship.phase !== 'arrived' || this.ship.reference.id !== onward.world) return;
    this.nav.onward = undefined;
    const plan = this.passageTo(onward.to);
    return { ...onward, hold: typeof plan === 'string' ? plan : undefined };
  }

  /** Plot a flight to one of them, beside the transfers to other worlds. */
  plotPassage(to: string, drive = this.nav.drive) {
    return this.nav.plot(to, Math.max(1, drive));
  }

  quotePassage(to: string, drive?: number): PassageQuote {
    const plan = this.passageTo(to);
    if (typeof plan === 'string') return { ok: false, to, reason: plan };
    if (drive) plan.order.drive = Math.max(1, drive);
    const { name } = plan.order;
    const result = planPassage(plan.gravity, plan.order, plan.target);
    if ('error' in result) return { ok: false, to, name, reason: result.error.replace(/\.$/, '') };
    const { legs } = result;
    const now = legs[0].samples[0].elapsed;
    return {
      ok: true,
      to,
      name,
      legs,
      wait: legs[0].departure - now,
      seconds: legs.at(-1)!.arrival - now,
      deltaV: legs.reduce((sum, leg) => sum + leg.deltaV, 0),
      fuel: legs[0].startFuel - reserve(legs.at(-1)!),
    };
  }

  // Fly there now. The course is solved from this instant, so the clock
  // need not be held, and a course plotted elsewhere is dropped.
  flyTo(to: string): PassageQuote {
    const quote = this.quotePassage(to);
    if (!quote.ok) return quote;
    if (this.nav.planning) this.nav.discard();
    this.nav.onward = undefined;
    if (this.ship.embark(quote.legs)) return quote;
    return { ok: false, to, name: quote.name, reason: 'The helm did not take the course. Try again' };
  }

  // ── The helm in hand ──────────────────────────────────────────────────
  /** Why she cannot cast off just now, or nothing. */
  castOffHold() {
    const { ship, nav } = this;
    if (this.company?.hardDock && this.passage()?.hardDock) return 'Undock before taking the helm';
    if (ship.state.impact) return this.name + ' is down on ' + ship.state.impact;
    if (ship.freeFlight) return this.name + ' is already under way';
    if (nav.forecasting) return 'Leave the course preview first';
    if (ship.course && ship.phase !== 'arrived') return this.name + ' is under way. Wait for her to arrive';
    if (this.fleet.shuttles.some(away)) return 'Recover the cargo shuttles first';
  }

  /** Let go of her berth, or of the ship she keeps company with, and fly on
   * in the captain's own hand. The clock runs: she is under way. */
  castOff() {
    const hold = this.castOffHold();
    if (hold) return hold;
    const berth = this.berth;
    if (this.nav.planning) this.nav.discard();
    this.nav.onward = undefined;
    if (!this.ship.castOff(berth ? berth.slot : undefined)) return 'The helm did not answer. Try again';
    this.ship.clock.paused = false;
    this.path = undefined;
    this.plots.clear();
  }

  /** Why the drive cannot be lit by hand just now, or nothing. */
  burnHold() {
    const { ship, nav } = this;
    if (ship.state.impact) return this.name + ' is down on ' + ship.state.impact;
    if (!ship.freeFlight) return 'Cast off first';
    if (ship.freeFlight.waypoint) return 'She is flying a local order';
    if (nav.forecasting) return 'Leave the course preview first';
    if (!(ship.fuel > 0)) return 'The tank is dry';
  }

  /** Light the drive along a direction of her orbit, or let it go dark. It
   * burns on the voyage clock, and not at all while that is held. */
  burn(burn?: HandBurn) {
    const { ship, nav } = this;
    if (!burn) {
      ship.setBurn();
      return;
    }
    const hold = this.burnHold();
    if (hold) return hold;
    // A course plotted from here is plotted from an orbit she is about to leave.
    if (nav.planning) nav.discard();
    if (!ship.setBurn(burn)) return 'The helm did not answer. Try again';
  }

  /** The stations of the world she flies round, nearest first. */
  helmStations(): HelmStation[] {
    const { ship } = this;
    if (!ship.freeFlight || ship.freeFlight.waypoint || ship.state.impact) return [];
    const { position, velocity } = ship.state;
    const stations: HelmStation[] = [];
    for (const port of facilitiesFor(ship.reference.id)) {
      const to = facilityKey(port);
      const plan = this.passageTo(to);
      if (typeof plan === 'string') continue;
      const range = norm(subtract(plan.target.position, position));
      const speed = norm(subtract(plan.target.velocity, velocity));
      const docks = plan.order.slot !== undefined || atYard(to);
      stations.push({ to, name: port.name, docks, range, speed, window: dockingWindow(range, speed) });
    }
    return stations.sort((a, b) => a.range - b.range);
  }

  // The worlds near enough to have ships within the helm's horizon, hers first.
  private worldsInSight(state: State) {
    const live = this.ship.gravity;
    live.seek(state.elapsed);
    const here = this.ship.reference.id;
    const worlds = [here];
    live.layout.nodes.forEach(({ body }, index) => {
      if (body.id === here || !portWorlds.includes(body.id) || !(live.mu[index] > 0)) return;
      if (norm(subtract(live.position(3 * index), state.position)) < HELM_HORIZON_KM * 1.2) worlds.push(body.id);
    });
    return worlds;
  }

  // A ship or a station as a place on its circle, whichever world in sight it circles.
  private navPlace(to: string, state: State) {
    const hull = shipOf(to);
    if (hull && plies(hull)) {
      const fix = this.runTracks().fix(hull);
      const ring = this.ports.ringAt(fix.host, state.elapsed, state.position);
      return { ring, contact: { name: hull.name, ...fix }, traffic: fix.seen.label };
    }
    // Visibility belongs to the observer. The passage solver and a ship
    // already keeping station still need the physical orbit during occlusion.
    for (const world of this.worldsInSight(state)) {
      const ring = this.ports.ringAt(world, state.elapsed, state.position);
      if (hull && !this.tracked(hull, ring)) continue;
      const contact = this.contact(to, ring, state);
      if (contact) return { ring, contact };
    }
  }

  // Use the very same scheduled fleet tracks as the chart and observer.
  // Never extrapolate a circular orbit for a ship making a crossing.
  private runTracks() {
    const clock = this.ports.snapshot(this.nav.snapshot());
    return harbour(clock);
  }

  // The chart, picker and approach geometry must all sample the same point.
  private navFix(
    ring: ReturnType<OrbitalPorts['ringAt']>,
    contact: { offset: Vec3 } & ({ tangent: Vec3; period: number } | { velocity: Vec3 }),
  ) {
    const position = contact.offset.map((x, i) => x + ring.position[i]) as Vec3;
    const velocity = ring.velocity.map((v, i) => v + ('velocity' in contact
      ? contact.velocity[i] : contact.tangent[i] * (TAU / contact.period))) as Vec3;
    const { range, speed, radial } = relativeMotion(this.ship.state, position, velocity);
    if (!(range <= HELM_HORIZON_KM)) return;
    return { position, velocity, range, speed, closing: -radial };
  }

  // Every ship and station in the helm's horizon, as it was last looked for.
  private sighted?: { state: State; escort?: State; extra: unknown; contacts: NavContact[]; watch?: OrbitWatch };

  private visibleShip(to: string) {
    if (!this.instruments || !to.startsWith('fleet/') || this.company?.to === to) return true;
    return this.watch()!.tracks.has(to);
  }

  private watch() {
    if (!this.instruments) return;
    this.navContacts();
    return this.sighted?.watch;
  }

  /** Every ship and station within the helm's horizon of her, nearest first,
   * whichever world it circles. The ships that sail with her are not listed,
   * nor is where she lies. */
  navContacts(): NavContact[] {
    const { state, reference } = this.ship;
    const kept = this.sighted;
    const escort = this.ship.escort?.state;
    if (kept && kept.state === state && kept.escort === escort && kept.extra === this.extra) return kept.contacts;
    const here = this.berth ? facilityKey(this.berth) : this.company?.to;
    const contacts: NavContact[] = [];
    const hulls = new Map<string, Capital>();
    const relays: Relay[] = [];
    const home = this.ports.ringAt(reference.id, state.elapsed, state.position).position;
    const add = (
      ring: ReturnType<OrbitalPorts['ringAt']>,
      item: Pick<NavContact, 'to' | 'name' | 'kind' | 'note' | 'color'>,
      fix: ReturnType<ShipSession['navFix']>,
      hull?: Capital,
    ) => {
      if (!fix || item.to === here) return;
      if (hull && this.instruments) hulls.set(item.to, hull);
      contacts.push({
        ...item,
        world: ring.host.id,
        worldName: ring.host.name,
        near: ring.host.id === reference.id,
        at: subtract(fix.position, home),
        range: fix.range,
        closing: fix.closing,
      });
    };
    for (const world of this.worldsInSight(state)) {
      const ring = this.ports.ringAt(world, state.elapsed, state.position);
      if (!(ring.period > 0) || !Number.isFinite(ring.period)) continue;
      for (const port of facilitiesFor(world)) {
        const to = facilityKey(port);
        const place = this.contact(to, ring, state);
        if (!place) continue;
        const fix = this.navFix(ring, place);
        if (fix && this.instruments) relays.push({
          name: port.name, network: ring.family, at: subtract(fix.position, state.position),
        });
        add(ring, { to, name: port.name, kind: 'station', note: place.note, color: ink(port.color) }, fix);
      }
      for (const place of fleetPositions(this.sky, ring)) {
        const hull = place.ship;
        if (sailsWith(this.force, hull) || !this.tracked(hull, ring)) continue;
        if (!hull.unit && openFleetBook().intercept(hull.hull, state.elapsed)) continue;
        add(
          ring,
          {
            to: fleetKey(hull),
            name: hull.name,
            kind: 'ship',
            note: hull.faction + ' ' + hull.kind,
            color: ink(hull.color),
          },
          this.navFix(ring, place), hull,
        );
      }
    }
    const runs = this.runTracks();
    for (const hull of fleetRuns) {
      const run = runs.fix(hull);
      const ring = this.ports.ringAt(run.host, state.elapsed, state.position);
      add(ring, {
        to: fleetKey(hull), name: hull.name, kind: 'ship', note: run.seen.label, color: ink(hull.color),
      }, this.navFix(ring, run), hull);
    }
    contacts.sort((a, b) => a.range - b.range);
    let watch: OrbitWatch | undefined;
    if (this.instruments) {
      const fit = this.instruments(this.extra, state.elapsed);
      const live = this.ship.gravity;
      live.seek(state.elapsed);
      const masks = live.layout.nodes.flatMap(({ body }, i) => {
        const at = subtract(live.position(3 * i), state.position);
        const radius = sightRadius(body);
        return radius > 0 && norm(at) <= HELM_HORIZON_KM + radius ? [{ name: body.name, radius, at }] : [];
      });
      const probe = fit.probe;
      const offset = probe && probeOffset(probe, state.elapsed);
      const i = probe ? live.layout.indexOf(probe.world) : -1;
      const drone = offset && i >= 0 ? subtract(offset, subtract(state.position, live.position(3 * i))) : undefined;
      const radio = receiver(fit, masks, relays, drone);
      const tracks: OrbitWatch['tracks'] = new Map();
      const own = subtract(state.position, home);
      for (const contact of contacts) {
        const { to, name, range, kind } = contact;
        const hull = hulls.get(to);
        const report = radio.read(subtract(contact.at, own), hull?.span ?? 0, !!hull && authorityFor(hull) === 'hostile');
        // A station remains a charted destination even in radio silence.
        if (report || kind === 'station') tracks.set(to, { key: to, name, kind, range, ...(report ?? { source: 'Chart' }) });
      }
      watch = { ...radio, tracks, origin: state.position };
    }
    const seen = watch ? contacts.filter(c => watch.tracks.has(c.to)) : contacts;
    this.sighted = { state, contacts: seen, escort, watch, extra: this.extra };
    return seen;
  }

  /** A ship or a station within the helm's horizon, as the helm sees it from
   * here. Nothing if it is no such thing. One of another world is far: the
   * helm cannot fly her there, and a course can. */
  helmTarget(to: string): HelmTarget | undefined {
    const { ship } = this;
    const { state, reference } = ship;
    if (!this.visibleShip(to)) return;
    const found = this.navPlace(to, state);
    if (!found) return;
    const { ring: world, contact, traffic } = found;
    const place = this.navFix(world, contact);
    if (!place) return;
    const { range, speed, closing } = place;
    const apart = subtract(place.position, state.position);
    const steady = !traffic && !('live' in contact && contact.live);
    // Keep the safe approach point independent of the tracked hull.
    const plan = this.passageTo(to);
    const far = world.host.id !== reference.id;
    const docks = !far && typeof plan !== 'string' && (plan.order.slot !== undefined || atYard(to));
    const at = subtract(place.position, world.position);
    return {
      to,
      name: contact.name,
      host: world.host.id,
      hostName: world.host.name,
      at,
      far,
      position: place.position,
      velocity: place.velocity,
      circle: steady ? circleOf(at, subtract(place.velocity, world.velocity)) : undefined,
      range,
      speed,
      closing,
      docks,
      window: dockingWindow(range, speed),
      bearing: Math.hypot(apart[0], apart[1]) > 1e-6
        ? compassDegrees(Math.atan2(apart[1], apart[0])) : undefined,
      rendezvous: typeof plan !== 'string' && plan.order.separation
        ? norm(subtract(plan.target.position, state.position)) : undefined,
      traffic,
      hold: traffic ? traffic + ' · Scheduled traffic cannot take a rendezvous order' : far
        ? contact.name + ' circles ' + spoken(world.host.name) + '. Plot a course there to reach her'
        : typeof plan === 'string'
          ? plan
          : undefined,
    };
  }

  // The lines to what the helm is aimed at, as they were last taken.
  private lined?: { to: string; state: State; escort?: State; maneuvers: number; lines: NavLines };

  /** How what the helm is aimed at lies to her: the angle between the two
   * orbits, how far it stands off her plane and the nearest she comes to it. */
  navLines(to: string, nowMs = performance.now()): NavLines | undefined {
    const { ship } = this;
    const { state } = ship;
    const kept = this.lined;
    const escort = ship.escort?.state;
    if (kept && kept.to === to && kept.state === state && kept.escort === escort && kept.maneuvers === ship.maneuvers)
      return kept.lines;
    const aim = this.helmTarget(to);
    if (!aim || state.impact) return;
    const picture = this.helmPicture(nowMs);
    const live = ship.gravity;
    live.seek(state.elapsed);
    const host = picture ? picture.path.host : live.layout.indexOf(ship.reference.id);
    const centre = subtract(live.position(3 * host), [0, 0, 0]);
    const moves = subtract(live.velocity(3 * host, state.elapsed), [0, 0, 0]);
    const r = subtract(state.position, centre);
    const v = subtract(state.velocity, moves);
    const there = subtract(aim.position, centre);
    const plane = planeOf(r, v);
    const lines: NavLines = { to, ink: {} };
    if (plane) {
      lines.height = heightAbove(there, plane);
      lines.elevation = elevationOf(subtract(there, r), plane);
      if (Math.abs(lines.height) >= 1)
        lines.ink.drop = { from: there, foot: footOn(there, plane), height: lines.height };
    }
    const circle = !aim.far && aim.circle && live.layout.nodes[host].body.id === aim.host ? aim.circle : undefined;
    if (circle) {
      lines.ink.circle = circlePoints(circle);
      const other = planeOf(circle.offset, circle.tangent);
      if (plane && other) {
        const gap = planeGap(plane, other);
        lines.inclination = gap.inclination;
        if (gap.node) {
          const reach = Math.max(norm(r), norm(circle.offset)) * 1.12;
          lines.ink.nodes = {
            up: gap.node.map((x) => x * reach) as Vec3,
            down: gap.node.map((x) => -x * reach) as Vec3,
            inclination: gap.inclination,
          };
        }
      }
      // The way ahead of her: the path the helm drew, or the circle she keeps at a berth.
      let fixes: number[] | undefined, own: Vec3[] | undefined;
      if (picture) {
        const first = picture.path.times.findIndex((t) => t > state.elapsed);
        if (first >= 0) {
          fixes = [state.elapsed, ...picture.path.times.slice(first)];
          own = [r, ...picture.path.points.slice(first)];
        }
      } else {
        const mine = circleOf(r, v);
        if (mine) {
          fixes = Array.from({ length: 121 }, (_, i) => state.elapsed + (mine.period * i) / 120);
          own = fixes.map((t) => circleAt(mine, t - state.elapsed));
        }
      }
      const pass = fixes && own && closestApproach(fixes, own, (t) => circleAt(circle, t - state.elapsed));
      // A pass is worth a mark where it is ahead of her and nearer than she is now.
      if (pass && pass.elapsed - state.elapsed > 30 && pass.range < aim.range * 0.97) {
        lines.approach = { range: pass.range, seconds: pass.elapsed - state.elapsed };
        lines.ink.approach = { at: pass.at, other: pass.other, ...lines.approach };
      }
    }
    this.lined = { to, state, escort, maneuvers: ship.maneuvers, lines };
    return lines;
  }

  /** What the helm in hand inks on the chart: the way ahead of her, the push
   * of the drive, everything in reach, and the ship or station she is flown
   * at with the course there and how it lies to her. `quote` is the flight
   * the helm would fly to it, where one was asked for, and `considered` a
   * burn looked at and not lit. */
  helmInk(
    to?: string,
    nowMs = performance.now(),
    quote?: PassageQuote,
    showContacts = true,
    considered?: HandBurn,
  ): HelmInk | undefined {
    const { ship } = this;
    const { state } = ship;
    const picture = this.helmPicture(nowMs);
    const aim = to ? this.helmTarget(to) : undefined;
    const live = ship.gravity;
    live.seek(state.elapsed);
    const home = live.layout.indexOf(ship.reference.id);
    const host = picture ? picture.path.host : home;
    const centre = subtract(live.position(3 * host), [0, 0, 0]);
    // From the world the ink is about to the world she circles.
    const shift = subtract(live.position(3 * home), centre);
    const moved = (v: Vec3): Vec3 => [v[0] + shift[0], v[1] + shift[1], v[2] + shift[2]];
    const target = aim && {
      to: aim.to,
      name: aim.name,
      at: subtract(aim.position, centre),
      ready: ship.freeFlight ? aim.docks && aim.window === 'ready' : !aim.hold,
      note:
        helmDistance(aim.range) +
        (aim.speed < 0.0005
          ? ''
          : ' · ' + (aim.closing >= 0 ? 'closing ' : 'opening ') + Math.abs(aim.closing).toFixed(2) + ' km/s'),
    };
    let course: NavInk['course'];
    if (aim && !aim.far && quote?.ok && quote.to === aim.to) {
      // Each leg is flown about the world she circles.
      const points: Vec3[] = [];
      let burn: Vec3 | undefined;
      for (const leg of quote.legs)
        leg.samples.forEach((fix, i) => {
          const p = moved(subtract(fix.position, leg.originPath[i]));
          if (!burn && leg === quote.legs[0] && fix.elapsed >= leg.departure) burn = p;
          points.push(p);
        });
      if (points.length > 1) course = { points, burn: quote.wait > 60 ? burn : undefined, seconds: quote.seconds };
    }
    const nav: NavInk = {
      horizon: HELM_HORIZON_KM,
      watch: this.watch(),
      contacts: (showContacts ? this.navContacts() : []).map(({ to: key, name, kind, color, worldName, near, at }) => ({
        to: key,
        name,
        kind,
        color,
        world: worldName,
        near,
        at: moved(at),
      })),
      course,
      lines: aim ? this.navLines(aim.to, nowMs)?.ink : undefined,
    };
    if (!picture) return { host: ship.reference.id, elapsed: state.elapsed, kind: 'orbit', target, nav };
    const burn = ship.freeFlight?.burn;
    let thrust: HelmInk['thrust'];
    if (burn && !state.impact) {
      const index = picture.path.host;
      const r = subtract(state.position, live.position(3 * index));
      const v = subtract(state.velocity, live.velocity(3 * index, state.elapsed));
      thrust = {
        direction: burnDirection(burn.axis, r, v),
        lit: !ship.clock.paused && !ship.freeFlight?.turning && ship.fuel > 0,
      };
    }
    const leaves = picture.path.marks.find((mark) => mark.kind === 'escape');
    const whatIf = this.helmWhatIf(considered, nowMs) && this.whatIf?.ink;
    const swing = this.swing(nowMs);
    return {
      host: picture.host.id,
      path: picture.path,
      elapsed: state.elapsed,
      kind: picture.path.end === 'impact' ? 'impact' : picture.path.end === 'escape' ? 'escape' : picture.orbit.kind,
      round: picture.orbit.eccentricity < 0.01,
      thrust,
      target,
      nav,
      onward: leaves?.into !== undefined ? live.layout.nodes[leaves.into].body.name : undefined,
      meets: leaves?.into !== undefined && live.layout.nodes[leaves.into].parent === picture.path.host,
      ahead: picture.ahead,
      whatIf,
      plan: swing && this.swinging.ink(swing),
    };
  }

  /** A rendezvous leaves room to manoeuvre. Only an explicit second order
   * closes the gap to the stern collar. The final burn uses the ship's fuel
   * and the same moving target and arrival clock as any other passage. */
  hardDock(to: string, lengthM: number): string | undefined {
    const hull = shipOf(to);
    const company = this.company;
    const held = this.passage();
    if (!hull || plies(hull) || authorityFor(hull) === 'hostile' || !(lengthM > 0))
      return 'That ship is not accepting visitors';
    if (!company || this.ship.freeFlight || held?.state !== 'keeping' || held.to !== to || held.hardDock)
      return 'Rendezvous with ' + hull.name + ' first';
    const collarKm = (hull.span + lengthM) / 2000;
    const plan = this.passageTo(to, collarKm);
    if (typeof plan === 'string') return plan;
    // A ship that just released the clamps can take them again without a burn.
    if (norm(subtract(plan.target.position, this.ship.state.position)) < 0.001) {
      if (this.nav.planning) this.nav.discard();
      this.nav.onward = undefined;
      company.hardDock = true;
      return;
    }
    const result = planDocking(plan.gravity, { ...plan.order, hardDock: true }, plan.target);
    if ('error' in result) return result.error;
    if (this.nav.planning) this.nav.discard();
    this.nav.onward = undefined;
    if (!this.ship.embark(result.legs)) return 'The helm could not take the approach';
  }

  /** Release in place. No free flight to a different orbit and no fuel
   * required to let go, even with empty tanks. */
  undock(to: string): boolean {
    const held = this.company;
    if (!held?.hardDock || held.to !== to) return false;
    delete held.hardDock;
    return true;
  }

  /** Bring her in by hand: the last of the way to a station she has been
   * flown close to. Farther off the helm flies her there with `flyTo`. */
  quoteDocking(to: string): PassageQuote {
    const plan = this.passageTo(to);
    if (typeof plan === 'string') return { ok: false, to, reason: plan };
    const { name } = plan.order;
    const { position, velocity } = this.ship.state;
    const window = dockingWindow(
      norm(subtract(plan.target.position, position)),
      norm(subtract(plan.target.velocity, velocity)),
    );
    if (window !== 'ready')
      return {
        ok: false,
        to,
        name,
        reason: window === 'far' ? name + ' is too far off to take by hand' : 'Too fast past ' + name + '. Slow down',
      };
    const result = planDocking(plan.gravity, plan.order, plan.target);
    if ('error' in result) return { ok: false, to, name, reason: result.error.replace(/\.$/, '') };
    const [leg] = result.legs;
    const now = leg.samples[0].elapsed;
    return {
      ok: true,
      to,
      name,
      legs: result.legs,
      wait: 0,
      seconds: leg.arrival - now,
      deltaV: leg.deltaV,
      fuel: leg.startFuel - reserve(leg),
    };
  }

  dock(to: string): PassageQuote {
    const quote = this.quoteDocking(to);
    if (!quote.ok) return quote;
    if (this.nav.planning) this.nav.discard();
    this.nav.onward = undefined;
    this.ship.setBurn();
    if (this.ship.embark(quote.legs)) return quote;
    return { ok: false, to, name: quote.name, reason: 'The helm did not take the approach. Try again' };
  }

  /** The fastest the clock may run while she is flown by hand. With the
   * drive lit it runs no faster than a burn can be let go of, and falling to
   * a world it leaves the time to do something about it. */
  private helmRate() {
    const { ship } = this;
    const flight = ship.freeFlight;
    if (!flight || flight.waypoint || ship.state.impact || ship.clock.paused) return Infinity;
    let cap = flight.burn ? HELM_BURN_RATE : Infinity;
    // Also where she comes down on a world past this one.
    const falls = this.helmPicture()?.course.legs.at(-1)!.marks.find((mark) => mark.kind === 'impact');
    if (falls)
      cap = Math.min(cap, Math.max(HELM_BURN_RATE, (falls.elapsed - ship.state.elapsed) / HELM_IMPACT_WARNING));
    // A planned burn is lit and let go of by hand, so the clock comes down to it.
    return Math.min(cap, this.swinging.rate());
  }

  // Plotting the way ahead takes longer than a frame has, and so do the outcome
  // of a burn and the search for a slingshot. While the deck moves they are
  // worked out with a share of each frame.
  private readonly plots = new FrameShare();
  // The slingshot she plans or flies.
  private readonly swinging = new HelmSwing({
    ship: () => this.ship,
    look: () => this.looking(),
    course: () => this.path?.course,
    plots: this.plots,
  });
  /** Ask for a pass of a world, or change what was asked. `most` is the hardest she can burn just now, in g. */
  planSwing(ask: Partial<SwingAsk> & { best?: boolean }, most = Infinity) {
    this.swinging.most = most;
    this.swinging.set(ask);
  }
  /** The world a slingshot could be planned of from here, as it is spoken of. */
  swingable() {
    const picture = this.helmPicture();
    if (!picture) return;
    const { gravity, references } = this.ship;
    const [world] = swingWorlds(gravity, picture.path.host, references, picture.course);
    return world === undefined ? undefined : spoken(gravity.layout.nodes[world].body.name);
  }
  /** Take the plan up and count down to it, or go back to the planning. */
  flySwing(on: boolean) {
    if (on) this.swinging.fly();
    else this.swinging.adjust();
  }
  dropSwing() {
    this.swinging.drop();
  }
  /** Where the slingshot stands, or nothing where none is planned. */
  swing(nowMs = performance.now()) {
    if (!this.swinging.open) return;
    // It waits while a course is looked ahead on.
    if (this.nav.forecasting) return;
    const picture = this.helmPicture(nowMs);
    // Docked, or flown by the helm, she is out of the captain's hand and so is the plan.
    if (!picture) return void this.swinging.drop();
    const burn = this.ship.freeFlight?.burn;
    const held = burn && this.whatIf?.cut ? this.whatIf.result?.ahead.course : undefined;
    return this.swinging.read(picture.course, held);
  }

  // The way ahead, as it was last taken, and the real time it was taken at.
  private path?: { course: WayAhead; ahead: CourseInk; atMs: number; state: State; maneuvers: number };

  /** Her orbit about the world that holds her and the way ahead of her with
   * the drive dark, while she is flown by hand. The path is costly, so it is
   * kept until a burn changes it or she has flown a good part of it. Under
   * thrust it is the last one plotted, a fifth of a second old or so. */
  helmPicture(nowMs = performance.now()): HelmPicture | undefined {
    const { ship } = this;
    if (!ship.freeFlight || ship.freeFlight.waypoint || this.nav.forecasting) return void this.plots.clear();
    const { state } = ship;
    const live = ship.gravity;
    live.seek(state.elapsed);
    const index = live.orbitalHost(state.position, ship.references) ?? 0;
    const { body } = live.layout.nodes[index];
    const r = subtract(state.position, live.position(3 * index));
    const v = subtract(state.velocity, live.velocity(3 * index, state.elapsed));
    const orbit = orbitOf(r, v, live.mu[index], body.radiusKm);
    const host = { id: body.id, name: body.name, radiusKm: body.radiusKm };
    const stands = this.pathStands(index, nowMs);
    if (stands) {
      if (stands === 'awhile') this.plots.add('path', () => this.plotPath(nowMs));
      this.plots.work(nowMs);
    } else {
      this.plots.drop('path');
      atOnce(this.plotPath(nowMs));
    }
    const { course, ahead } = this.path!;
    return { host, orbit, path: course.legs[0], course, ahead };
  }
  // Whether the path that is kept is still hers, does while the next one is
  // plotted, or is to be plotted before anything is drawn.
  private pathStands(host: number, nowMs: number): 'well' | 'awhile' | undefined {
    const { path: kept, ship } = this;
    const { state, clock } = ship;
    if (kept?.course.legs[0].host !== host) return;
    if (kept.state === state) return 'well';
    const { from, times } = kept.course.legs[0];
    const flown = (state.elapsed - from) / (times.at(-1)! - from);
    // Held, or with the drive dark, what is drawn stays, and near escape a
    // tenth of a second of thrust is days. The clock may also be let go at
    // once, and is held back only by a fall that is known.
    if (kept.maneuvers !== ship.maneuvers) {
      if (!ship.freeFlight?.burn || clock.paused || !(flown >= 0)) return;
      return nowMs - kept.atMs < PATH_EVERY_MS ? 'well' : 'awhile';
    }
    // The same coast still, with most of it ahead of her.
    if (flown >= 0 && flown <= 0.3) return 'well';
    return flown > 0.3 && flown <= 0.6 && !clock.paused ? 'awhile' : undefined;
  }
  private *plotPath(atMs: number): Steps<void> {
    const { ship } = this;
    const { state, maneuvers } = ship;
    const look = this.looking();
    look.seek(state.elapsed);
    const host = look.orbitalHost(state.position, ship.references) ?? 0;
    const course = yield* predictCourseSteps(look, state, host, ship.references);
    this.path = { course, ahead: courseInk(look.layout, course), atMs, state, maneuvers };
  }
  /** How far out a chart about her world has to reach to hold a leg of the
   * way ahead, in km from her. A pass is framed with the world she meets. */
  helmReach(leg: number): number | undefined {
    const item = this.helmPicture()?.ahead.legs.find((it) => it.leg === leg);
    return item && this.reachOf(item.carried ?? item.own);
  }
  /** The same for a planned slingshot: out to the pass and all the way there. */
  swingReach(): number | undefined {
    const swing = this.swing();
    const ink = swing && this.swinging.ink(swing);
    if (!ink) return;
    const pass = ink.ahead.legs[0];
    const track = pass?.carried ?? pass?.own;
    return Math.max(this.reachOf(ink), track ? this.reachOf(track) : 0);
  }
  private reachOf(track: { host: string; points: readonly Vec3[] }) {
    const live = this.ship.gravity;
    const { state } = this.ship;
    live.seek(state.elapsed);
    const from = subtract(live.position(3 * live.layout.indexOf(track.host)), state.position);
    return 1.08 * Math.max(...track.points.map((p) => norm([p[0] + from[0], p[1] + from[1], p[2] + from[2]])));
  }
  private looking() {
    return (this.lookahead ??= new Propagator(this.ship.gravity.layout.system, this.ship.epoch));
  }

  // The last burn looked at, how it comes out, and the real time it was taken at.
  // Until it is worked out there is no state it was taken from.
  private whatIf?: {
    burn: HandBurn;
    state?: State;
    maneuvers?: number;
    atMs: number;
    /** It is held to the end of the burn that is planned, and not for a minute. */
    cut?: boolean;
    result?: HelmWhatIf;
    ink?: HelmInk['whatIf'];
  };

  /** Where a burn leaves her if it is held a minute more from here: the one
   * in hand, or while the drive is dark the one `considered`. While the clock
   * runs the first look at a burn comes a few frames after it is asked for. */
  helmWhatIf(considered?: HandBurn, nowMs = performance.now()): HelmWhatIf | undefined {
    const { ship } = this;
    const flight = ship.freeFlight;
    const burn = flight?.burn ?? considered;
    if (!burn || !flight || flight.waypoint || ship.state.impact || this.nav.forecasting) {
      this.plots.drop('whatIf');
      return void (this.whatIf = undefined);
    }
    if (this.whatIf?.burn.axis !== burn.axis || this.whatIf.burn.g !== burn.g) {
      // Another burn. What is known of the last one says nothing of it.
      this.plots.drop('whatIf');
      this.whatIf = { burn, atMs: -Infinity };
    }
    const kept = this.whatIf;
    if (kept.state?.elapsed === ship.state.elapsed && kept.maneuvers === ship.maneuvers) return kept.result;
    if (ship.clock.paused) {
      this.plots.drop('whatIf');
      atOnce(this.plotWhatIf(burn, nowMs));
    } else {
      if (nowMs - kept.atMs >= WHAT_IF_EVERY_MS) this.plots.add('whatIf', () => this.plotWhatIf(burn, nowMs));
      this.plots.work(nowMs);
    }
    return this.whatIf.result;
  }
  private *plotWhatIf(burn: HandBurn, atMs: number): Steps<void> {
    const { ship } = this;
    const { state, maneuvers, fuel, references, mass } = ship;
    const bow = ship.attitude.forward.toArray() as Vec3;
    const cut = ship.freeFlight?.burn && this.swinging.toCut(burn);
    const seconds = cut ?? HELM_WHAT_IF;
    const ahead = yield* burnAheadSteps(this.looking(), state, fuel, burn, seconds, references, bow, undefined, mass);
    this.whatIf = { burn, state, maneuvers, atMs, cut: cut !== undefined };
    if (!ahead) return;
    const { layout } = ship.gravity;
    const [path] = ahead.course.legs;
    const outcome = burnOutcome(ahead, layout);
    const change = ahead.deltaV * 1000;
    const note = (cut === undefined ? 'held 1 min · ' : 'held to the cut · ') + (change < 10 ? change.toFixed(1) : change.toFixed(0)) + ' m/s';
    this.whatIf.result = { ahead, text: outcome.text, note };
    this.whatIf.ink = {
      host: layout.nodes[path.host].body.id,
      points: path.points,
      end: path.end,
      ahead: courseInk(layout, ahead.course),
      mark: outcome.mark?.at,
      text: outcome.text,
      note,
    };
  }

  // Her flight to a ship or a station, or the ship she keeps company with.
  private passage(): Passage | undefined {
    const { course, phase } = this.ship;
    const last = this.ship.route.at(-1)?.course;
    if (course?.passage && last && (phase !== 'arrived' || course !== last))
      return { ...course.passage, state: 'underway', departure: course.departure, arrival: last.arrival };
    const company = this.company;
    if (!company) return;
    const range = this.rangeTo(company.to);
    // A ship that has gone on under orders leaves her holding the orbit alone.
    const astern = last?.intercept?.separation ?? 0;
    // A large hull can put the normal rendezvous beyond the usual cutoff.
    if (range >= Math.max(COMPANY_LOST_KM, astern + 1)) return;
    if (company.hardDock && Math.abs(range - astern) > 0.01)
      return { to: company.to, name: company.name, state: 'keeping', range };
    return { ...company, state: 'keeping', range };
  }

  get berth() {
    if (this.ship.phase === 'parked') return this.company ? undefined : orbitalPort('earth', null);
    if (this.ship.phase === 'arrived' && this.ship.course)
      return orbitalPort(this.ship.reference.id, this.ship.course.slot);
  }

  /** The world whose sites and stations her craft can work: the one she
   * circles, at a berth or not. Under way to another there is none. */
  get here() {
    const { course, phase, reference } = this.ship;
    if (phase === 'parked' || phase === 'arrived') return reference.id;
    return course?.passage ? course.target : undefined;
  }

  reserveDock(port: Port, berth: Berth) {
    if (!canReserve(port) || !dockingOptions(port, !this.navy).includes(berth)) return false;
    const key = facilityKey(port);
    if (this.berth && key === facilityKey(this.berth) && this.fleet.shuttles.some(away)) return false;
    this.docks = { ...this.docks, [key]: berth };
    return true;
  }

  /** The berth she ties up at there: the one reserved, or the one a port gives by itself. */
  dockAt(port: Port) {
    return assignedDock(port, this.docks, !this.navy);
  }

  private checkArrival() {
    if (this.jobs.active && this.ship.phase === 'arrived')
      this.jobs = recordWork(this.jobs, { kind: 'dock', world: this.ship.reference.id, fleet: this.fleet });
  }

  accept(offer: Offer) {
    const berth = this.berth;
    if (!berth || this.nav.forecasting || !facilitiesFor(berth.id).some((p) => p.slot === offer.issuer.slot))
      return false;
    const next = acceptJob(this.jobs, offer, berth.id, this.fleet.exchange);
    if (next === this.jobs) return false;
    this.jobs = next;
    return true;
  }

  claim() {
    const next = settleJob(this.jobs, this.fleet);
    if (!next) return false;
    this.jobs = next.jobs;
    this.fleet = next.fleet;
    return true;
  }

  abandon() {
    if (assignment(this.jobs)?.next) this.jobs = { ...this.jobs, active: undefined };
  }

  syncMarkets(now: number) {
    // Jobs first: what they pay was earned on the shift they ended in.
    const before = this.fleet;
    const settled = settleHauls(before, now);
    const exchange = rollMarkets(settled.exchange, now);
    this.fleet = exchange === settled.exchange ? settled : { ...settled, exchange };
    this.industry = settleFinds(before, settled, this.industry);
    return this.fleet !== before;
  }

  private dockedMine() {
    if (this.nav.planning || this.ship.phase !== 'arrived') return;
    const site = beltSite(this.ship.reference.id);
    return site && this.ship.course?.slot === site.slot ? site : undefined;
  }

  dispatchFreight(order: Request | TradeRoute, id: Petrel = 0) {
    if (this.ship.phase !== 'parked' && this.ship.phase !== 'arrived') return false;
    // In company with a ship she is at no berth for a shuttle to fly from.
    if (this.company) return false;
    const next =
      'mode' in order
        ? startRoute(this.fleet, id, order, this.mining, this.ship.clock.elapsed)
        : dispatch(this.fleet, id, order, this.mining, this.ship.clock.elapsed);
    if (next === this.fleet) return false;
    this.fleet = next;
    return true;
  }

  advanceShuttle(dt: number, id: Petrel = 0) {
    const before = this.fleet.shuttles[id];
    this.fleet = advanceMission(this.fleet, id, dt, this.mining, this.ship.clock.elapsed);
    const after = this.fleet.shuttles[id];
    if (this.jobs.active && before.job && before.job.order !== after.job?.order && this.berth)
      this.jobs = recordWork(this.jobs, { kind: 'shuttle', world: this.berth.id, before, after, fleet: this.fleet });
  }

  private reservedRig(site: string) {
    return this.fleet.shuttles.some((f) => isSource(f.at) && claimFor(f.at)?.id === site && reserved(f, f.at) > 0);
  }

  mine(action: MiningAction) {
    const site = this.dockedMine();
    if (site && action === 'sell' && this.reservedRig(site.id)) return false;
    const sold = site ? (this.mining[site.id]?.sold ?? 0) : 0;
    if (!site || !operate(this.mining, site, this.ship.clock.elapsed, action)) return false;
    if (action === 'sell') {
      const kg = this.mining[site.id]!.sold - sold;
      this.jobs = recordWork(this.jobs, { kind: 'mine', world: site.id, kg });
      this.fleet = {
        ...this.fleet,
        exchange: recordEntry(this.fleet.exchange, {
          kind: 'Mining',
          text: site.name + ' · ' + kg + ' kg ' + site.ore.toLowerCase() + ' · local sale',
          change: kg * site.bid,
        }),
      };
    }
    if (action === 'start') this.ship.clock.paused = false;
    return true;
  }

  // The bays work only while the fabrication circuit is live. The grid is
  // replaced whenever it changes, so one reading serves until it does.
  private metered?: Grid;
  private live = true;
  // A deck that meters its own loads says so here.
  baysLive?: boolean;
  get fabricating() {
    if (this.baysLive !== undefined) return this.baysLive;
    if (this.metered !== this.systems) {
      this.metered = this.systems;
      this.live = distribute(this.systems).rows.fab.online;
    }
    return this.live;
  }

  /** Bring her craft and bays up to the voyage clock. */
  settleIndustry() {
    // Craft at a world she has left finish their run and come home for good.
    const industry = standDown(this.industry, this.here);
    const next = settle(industry, this.ship.epoch, this.ship.clock.elapsed, this.fabricating);
    // A yard keeps its gang. Leave it with work in hand, and the work stops.
    const { yard } = next;
    const left = yard?.berth && yard.done > next.at && !atLeast(this.placeFor(yard.ship), 'yard');
    this.industry = settleFit(left ? stopFit(next) : next, refitShip);
  }

  private work(change: (industry: Industry) => Industry) {
    this.settleIndustry();
    const next = change(this.industry);
    if (next === this.industry) return false;
    this.industry = next;
    return true;
  }

  /** Send a scout or a harvester to the belt, from wherever she lies. */
  prospect(order: LaunchOrder) {
    const { epoch, clock, state } = this.ship;
    return this.work((industry) => launch(industry, order, epoch, clock.elapsed, state.position));
  }

  /** Send a craft to a site of the world she circles. */
  collect(order: GatherOrder) {
    if (siteOf(order.site)?.world !== this.here) return false;
    return this.work((industry) => gather(industry, order, this.ship.clock.elapsed));
  }

  keepCollecting(run: number, repeat: boolean) {
    return this.work((industry) => setGatherRepeat(industry, run, repeat));
  }

  // An order that may touch the account, the shuttles and the bunkers at once.
  private trade(change: (books: Books) => Books | undefined) {
    this.settleIndustry();
    const next = change({ fleet: this.fleet, industry: this.industry });
    if (!next || (next.fleet === this.fleet && next.industry === this.industry)) return false;
    this.fleet = next.fleet;
    this.industry = next.industry;
    return true;
  }

  /** Give a local cargo job to the craft named for it. */
  sendCargo(order: HaulOrder, now: number) {
    if (worldOf(order.offer.id) !== this.here) return false;
    // In company with a ship she is at no berth for a shuttle to fly from.
    if (this.company && order.crew.some((id) => id.startsWith('petrel/'))) return false;
    return this.trade((books) => sendHaul(books, order, now));
  }

  dropCargo(id: string) {
    return this.trade((books) => dropHaul(books, id));
  }

  /** Buy into a station of the world she circles, or sell out of one. */
  tradeShare(key: string, points: number) {
    if (stationOf(key)?.id !== this.here) return false;
    return this.trade(({ fleet, industry }) => ({
      industry,
      fleet: points > 0 ? buyShare(fleet, this.mining, key, points) : sellShare(fleet, key, -points),
    }));
  }

  buildStation(key: string, part: StationPart) {
    if (stationOf(key)?.id !== this.here) return false;
    return this.trade((books) => buildPart(books, this.mining, key, part));
  }

  loadStation(key: string) {
    if (stationOf(key)?.id !== this.here) return false;
    return this.trade((books) => loadStock(books, key));
  }

  /** The world a hunt is worked at: the one she circles, or the one she
   * manoeuvres round under her own helm, as in a fight. */
  get huntGround() {
    return this.here ?? (this.ship.freeFlight ? this.ship.reference.id : undefined);
  }

  /** Bring the contracts up to where she lies. A sweep is given up with the
   * world it was made at, and the charts strike the crews that lie low. */
  settleHunts() {
    this.fleet = leaveHunts(this.fleet, this.huntGround);
    quietRaiders(this.fleet.hunts.quiet);
  }

  private hunt(change: (fleet: Fleet, now: number) => Fleet) {
    this.settleHunts();
    const next = change(this.fleet, this.ship.clock.elapsed);
    if (next === this.fleet) return false;
    this.industry = settleFinds(this.fleet, next, this.industry);
    this.fleet = next;
    quietRaiders(next.hunts.quiet);
    return true;
  }

  /** Sign the bounty a local force posts on the raiders it reports. */
  signHunt(report: RaidReport) {
    return this.hunt((fleet, now) => signHunt(fleet, report, now));
  }

  dropHunt(world: string) {
    return this.hunt((fleet) => dropHunt(fleet, world));
  }

  /** Sweep the orbits of the world she circles for the crews of a contract.
   * A cutter on the beat shares its plot, and the sweep is the shorter for it. */
  sweep(world: string, cutters = 0) {
    return this.hunt((fleet, now) => beginSweep(fleet, world, this.huntGround, now, cutters));
  }

  /** Raiders brought in at a world, by the flagship or a ship of the fleet. */
  subdueRaiders(world: string, ids: readonly string[] | 'all', by: string) {
    if (!this.hunt((fleet, now) => subdue(fleet, world, ids, now, by))) return false;
    this.recallHunters(world);
    return true;
  }

  /**
   * Ships of the fleet still out after a raider who has since been brought
   * in have nothing left to find at her world. They turn for home.
   */
  private recallHunters(world: string) {
    const book = openFleetBook();
    const now = this.ship.clock.elapsed;
    const quiet = this.fleet.hunts.quiet;
    for (const order of book.intercepts(now)) {
      if (order.world !== world || order.returnLeg || !(quiet[order.target] > now)) continue;
      book.recall(order.hull, now);
    }
  }

  /** The crews broke off: the sweep has to be made again. */
  loseFix(world: string) {
    return this.hunt((fleet) => loseFix(fleet, world));
  }

  fabricate(recipe: RecipeId, times = 1) {
    return this.work((industry) => order(industry, recipe, placeAt(this.berth), times));
  }

  private get lying(): Lying {
    const away = openFleetBook()
      .intercepts(this.ship.clock.elapsed)
      .map((order) => order.hull);
    return { berth: this.berth, here: this.here, away };
  }
  /** What lies alongside a ship that could work on her. */
  placeFor(ship: string): Place {
    return placeOf(ship, this.lying);
  }
  /** Why nothing can be fitted to a ship now, or ''. */
  fittingHold(ship: string) {
    return awayIssue(ship, this.lying);
  }

  /** Give a ship new parts from the store. A yard may be needed, and takes its fee. */
  fit(id: string, to: Loadout) {
    const ship = refitShip(id);
    if (!ship || this.fittingHold(id)) return false;
    return this.trade((books) => orderFit(books, this.mining, ship, to, this.placeFor(id)));
  }
  stopFitting() {
    return this.work(stopFit);
  }
  buyPart(id: string) {
    return this.trade((books) => buyPart(books, this.mining, id, placeAt(this.berth)));
  }
  buyLesson(id: string) {
    return this.trade((books) => buyLesson(books, this.mining, id, placeAt(this.berth)));
  }
  scrapPart(id: string) {
    return this.work((industry) => scrap(industry, id));
  }
  /** Keep a fit under a name, or strike one that was kept. */
  keepFit(name: string, hull: string, changes?: Changes) {
    if (!name.trim()) return false;
    return this.work((industry) =>
      withLocker(industry, changes ? keep(industry.locker, name, hull, changes) : forget(industry.locker, name)),
    );
  }

  strike(queued: number) {
    return this.work((industry) => cancel(industry, queued));
  }

  standing(sortie: number, repeat: boolean) {
    return this.work((industry) => setRepeat(industry, sortie, repeat));
  }

  reconDrone(recover: boolean) {
    return this.work(s => !recover ? expendDrone(s) :
      s.drones < droneLimit(s) ? { ...s, drones: s.drones + 1 } : s);
  }

  expendRound(round: Round) {
    return this.work((industry) => expend(industry, round));
  }

  /** One of the wing Aurora carries does not come home. */
  loseFighter() {
    return this.work((industry) => loseFighter(industry, this.systems.wing));
  }

  /** Strike her own rigs' ore down from the cargo hold into the bunkers. */
  bunker(source: Source, pods: number) {
    const material = holdOre[source];
    if (!material || pods < 1) return false;
    const booked = this.fleet.shuttles.flatMap((f) => (isTransfer(f.job?.order) ? f.job.order.slots : []));
    const slots = this.fleet.hold
      .map((item, slot) => (item?.own && item.source === source && !booked.includes(slot) ? slot : -1))
      .filter((slot) => slot >= 0)
      .slice(0, pods);
    if (slots.length < pods || !this.work((industry) => stock(industry, material, pods * podKg))) return false;
    this.fleet = { ...this.fleet, hold: this.fleet.hold.map((item, slot) => (slots.includes(slot) ? null : item)) };
    return true;
  }

  // ── The story ─────────────────────────────────────────────────────────
  private zoneFix?: { at: number; ranges: Record<ZoneId, number>; chart: StoryChart };
  // How far each search zone lies from her, and where it all is round the
  // Sun. A zone keeps step with a planet, so it is found from where that
  // planet is now.
  private zonePlot() {
    const { ship } = this;
    const at = Math.floor(ship.clock.elapsed / 600);
    if (this.zoneFix?.at === at) return this.zoneFix;
    const gravity = (this.lookahead ??= new Propagator(ship.gravity.layout.system, ship.epoch));
    gravity.seek(ship.clock.elapsed);
    const from = ship.state.position;
    const fixOf = ([x, y]: Vec3) => ({ au: Math.hypot(x, y) / AU_KM, bearing: Math.atan2(y, x) });
    const world = (id: string) => gravity.position(3 * gravity.layout.indexOf(id));
    const ranges = {} as Record<ZoneId, number>;
    const placed = {} as StoryChart['zones'];
    for (const zone of zones) {
      const bearing = fixOf(world(zone.anchor)).bearing + (zone.lead * Math.PI) / 180;
      const r = zone.au * AU_KM;
      ranges[zone.id] = Math.hypot(r * Math.cos(bearing) - from[0], r * Math.sin(bearing) - from[1], from[2]);
      placed[zone.id] = { au: zone.au, bearing };
    }
    const worlds = (['earth', 'ceres', 'jupiter', 'saturn'] as const).map((id) => ({
      id,
      name: id[0].toUpperCase() + id.slice(1),
      ...fixOf(world(id)),
    }));
    this.zoneFix = { at, ranges, chart: { aurora: fixOf(from), worlds, zones: placed } };
    return this.zoneFix;
  }

  /** The ships of the story that sail with her, as the charts place them. */
  private get force() {
    return taskForce(this.story, this.ship.reference.id, this.ship.state, this.ship.course);
  }

  // How far each ship of the lunar squadron is from her, while she is there to
  // signal them. The story reads its facts several times in one picture.
  private lunarFix?: { at: number; ranges: StoryFacts['lunar'] };
  private lunarRanges() {
    const { state, reference } = this.ship;
    if (reference.id !== 'moon') return;
    if (this.lunarFix?.at === state.elapsed) return this.lunarFix.ranges;
    const ring = this.ports.ringAt('moon', state.elapsed, state.position);
    const own = subtract(state.position, ring.position);
    const ranges: NonNullable<StoryFacts['lunar']> = {};
    for (const { ship, offset } of fleetPositions({ state, jd: this.ship.jd }, ring)) {
      const id = forceIds.find((unit) => unit === ship.unit);
      if (id) ranges[id] = norm(subtract(offset, own));
    }
    this.lunarFix = { at: state.elapsed, ranges };
    return ranges;
  }

  /** What the story reads of the flight. */
  storyFacts(): StoryFacts {
    const { industry, mining, ship } = this;
    const rig = beltSite('ceres');
    const dug = rig ? survey(mining, rig, ship.clock.elapsed).total : 0;
    return {
      epoch: ship.epoch,
      now: ship.clock.elapsed,
      // In a fight she leaves her berth and manoeuvres round the same world.
      world: this.huntGround,
      berthed: !!this.berth,
      gathering:
        (mining.ceres?.started ?? null) !== null || industry.local.runs.some((run) => run.site.startsWith('ceres/')),
      landed: Math.round(industry.landed + dug),
      built: industry.built,
      capped: {
        weapons:
          industry.magazine.missiles >= magazineSize.missiles && industry.magazine.torpedoes >= magazineSize.torpedoes,
        refit: refits.every((id) => industry.tiers[id] >= maxTier),
        craft: industry.craft.scout >= craftSpecs.scout.limit && industry.craft.harvester >= craftSpecs.harvester.limit,
      },
      pickets: industry.pickets,
      drones: industry.drones,
      ranges: this.zonePlot().ranges,
      lunar: this.lunarRanges(),
      chart: this.zonePlot().chart,
      fighting: this.fighting,
    };
  }

  private apply(effects: StoryEffect[]) {
    for (const effect of effects) {
      if (effect.kind === 'credits') {
        const exchange = { ...this.fleet.exchange, rewards: this.fleet.exchange.rewards + effect.amount };
        this.fleet = {
          ...this.fleet,
          exchange: recordEntry(exchange, { kind: 'Retainer', text: effect.text, change: effect.amount }),
        };
      } else if (effect.kind === 'stock') {
        // What the bunkers have no room for stays on the quay.
        this.industry = shift(this.industry, effect.material, fits(this.industry, effect.kg));
      } else if (effect.kind === 'drone') this.industry = expendDrone(this.industry);
      // A warning that arrives at a week a second would be over before it was read.
      // Auto has no rate of its own: under way it shows any flight in half a minute.
      else {
        const { clock, course } = this.ship;
        const under = course && clock.elapsed < course.arrival;
        const fast = (clock.rate || (under ? autoRate(course) : 1)) > ALARM_RATE;
        if (clock.rate !== ALARM_RATE) this.hurried = fast ? clock.rate : undefined;
        if (fast) clock.rate = ALARM_RATE;
      }
    }
  }

  /** Bring the story up to the voyage clock. True when it moved. */
  private settleStory() {
    if (!this.story || this.nav.forecasting) return false;
    const { story, effects } = step(this.story, this.storyFacts());
    if (story === this.story && !effects.length) return false;
    this.story = story;
    this.apply(effects);
    return true;
  }

  beginStory() {
    if (this.story) return false;
    this.settleIndustry();
    this.story = begin(this.storyFacts());
    return true;
  }

  /** Leave the story. The flight, the fleet's books and the bunkers stay as they are. */
  abandonStory() {
    if (!this.story) return false;
    this.story = null;
    return true;
  }

  /** Why an order would be refused now. */
  storyIssue(action: StoryAction) {
    return this.story ? issue(this.story, this.storyFacts(), action) : 'No story is being told';
  }

  storyOrder(action: StoryAction) {
    if (!this.story) return false;
    this.settleIndustry();
    this.settleStory();
    const { story, effects } = act(this.story, this.storyFacts(), action);
    if (story === this.story) return false;
    this.story = story;
    this.apply(effects);
    if (action.kind === 'answer') this.runOn();
    // A fight has a clock of its own, and what it was before is long past.
    else if (action.kind === 'engage') this.hurried = undefined;
    return true;
  }

  // The rate a signal slowed the clock from, where 0 is Auto. Answered, it runs
  // on as it did, unless something else is waiting or somebody has set the clock since.
  private hurried: number | undefined;
  private runOn() {
    const { clock } = this.ship;
    const waiting = !!this.story && signalsOf(this.story, this.storyFacts()).length > 0;
    if (waiting || this.story?.raid) return;
    if (this.hurried !== undefined && clock.rate === ALARM_RATE) clock.rate = this.hurried;
    this.hurried = undefined;
  }

  /** The rate a signal took the clock down from (0 is Auto), while it still runs at the slower one. */
  get slowedFrom() {
    return this.ship.clock.rate === ALARM_RATE ? this.hurried : undefined;
  }

  /** Who fights beside her here, and whom a raid brings. */
  get storyBattle() {
    return this.story ? battleOf(this.story, this.storyFacts()) : undefined;
  }

  private awayHulls = '';
  snapshot(admiral = false) {
    const book = openFleetBook();
    book.sight(this.ship.epoch);
    const intercepts = book.intercepts(this.ship.clock.elapsed);
    const away = intercepts.map((order) => order.hull).join('/');
    if (away !== this.awayHulls && !this.nav.forecasting) {
      this.awayHulls = away;
      this.nav.refreshPassages();
    }
    const site = this.dockedMine();
    this.settleHunts();
    const balance = account(this.fleet, this.mining).balance;
    this.settleIndustry();
    // The story is told on the Admiral deck. Elsewhere it waits for her.
    const moved = admiral && this.settleStory();
    const escortFix = admiral && !this.nav.forecasting ? this.ship.escort?.state : undefined;
    const host = escortFix && this.ship.gravity.orbitalHost(escortFix.position, this.ship.references);
    const status = {
      // What the charts write beside her.
      shipName: this.name,
      watch: this.nav.forecasting ? undefined : this.watch(),
      merchantFleet: !this.navy,
      mass: this.ship.mass,
      jobs: this.jobs,
      industry: this.industry,
      // The live clock and where she is on it, whatever a preview shows.
      voyage: { epoch: this.ship.epoch, elapsed: this.ship.clock.elapsed, position: this.ship.state.position },
      berth: this.berth,
      deckReserves: admiral ? this.ship.deckReserves : undefined,
      escortFix,
      escortDeltaV: escortFix && this.ship.escort?.deltaV,
      escortHost: host === undefined ? undefined : this.ship.gravity.layout.nodes[host].body.id,
      here: this.here,
      docks: this.docks,
      credits: balance,
      mine: site && {
        ...survey(this.mining, site, this.ship.clock.elapsed),
        credits: balance,
        reserved: this.reservedRig(site.id),
      },
      ...this.ports.snapshot(this.nav.snapshot(), (port) => this.dockAt(port)),
      passage: this.passage(),
      effectiveRate: this.effectiveRate,
      slowedFrom: this.slowedFrom,
      previewRate: this.previewRate,
      story: this.story ? picture(this.story, this.storyFacts()) : undefined,
      // The story changed in this reading, so the deck should save it.
      storyMoved: moved,
    };
    // A look ahead takes the force along: it is placed from the state on the chart.
    const force = admiral ? taskForce(this.story, status.reference, status.state, status.course) : undefined;
    return { ...status, force, patrols: patrolPicture({ ...status, force }, intercepts) };
  }

  plot() {
    const { nav, ship } = this;
    // Docked, and on a passage round a world, the helm's last target is that
    // world itself. Offer the nearest other one.
    const here = ship.phase === 'arrived' || !!ship.course?.passage || nav.target === ship.reference.id;
    const target = here ? (ship.reference.id === 'earth' ? 'moon' : 'earth') : nav.target;
    nav.plan(target, nav.drive, nav.longCoast);
  }

  // A transfer is solved from a frozen position and velocity. Discard its
  // draft before moving the berth. Plotting again requests a fresh solution.
  toggleOrbit() {
    const { ship, nav } = this;
    if (
      (!ship.freeFlight && ship.phase !== 'parked' && ship.phase !== 'arrived') ||
      ship.state.impact ||
      nav.forecasting
    )
      return;
    if (nav.planning) nav.discard();
    ship.clock.paused = !ship.clock.paused;
    this.idleFrom = undefined;
  }

  /** One render-only instant. Don't seek either clock, settle shore activity
   * or switch the editor into playback while the pilot drags the profile. */
  inspectCourse(elapsed: number) {
    return this.ports.snapshot(this.nav.snapshot(undefined, undefined, elapsed),
      port => this.dockAt(port));
  }

  seek(fraction: number) {
    const legs = this.nav.flown;
    if (!legs || !this.nav.planning) return;
    const start = legs[0].samples[0].elapsed;
    this.nav.scrub((routeElapsedAt(legs, fraction) - start) / (legs.at(-1)!.arrival - start));
  }

  advance(seconds: number) {
    if (seconds <= 0) return;
    const { nav, ship, cinematic, previewRate } = this;
    if (nav.previewPlaying && nav.course) {
      const c = nav.course;
      const step = previewRate ? seconds : shipStep(c, nav.previewElapsed, seconds, cinematic);
      this.effectiveRate = nav.advancePreview(step, previewRate) / seconds;
    } else {
      const before = ship.clock.elapsed;
      const departed = ship.phase !== 'arrived';
      const rate = ship.clock.rate || 1;
      const cap = this.helmRate();
      const pace = this.pace?.(this.extra);
      const running = !ship.clock.paused;
      const moored = running && !ship.freeFlight && (ship.phase === 'parked' || ship.phase === 'arrived');
      this.idleFrom = moored ? (this.idleFrom ?? before) : undefined;
      const rest = this.idleFrom === undefined ? undefined : this.rest?.(this.extra, this.idleFrom);
      const { course } = ship;
      const play = this.step && !course?.passage ? this.step : cinematic;
      const turn = running && course && !course.passage && before < course.flip && this.turn?.(this.extra, course) ? course.flip : undefined;
      if (pace) {
        // The rate the captain chose is only lent, and is back when the game lets go.
        const chosen = ship.clock.rate;
        ship.clock.rate = Math.min(pace, cap);
        catchUpShip(ship, seconds, play);
        ship.clock.rate = chosen;
      } else catchUpShip(ship, rate > cap ? (seconds * cap) / rate : seconds, play, rest);
      if (turn !== undefined && ship.clock.elapsed >= turn) {
        ship.clock.elapsed = turn;
        ship.clock.paused = true;
        ship.sync();
      }
      this.rested = running && ship.clock.paused && rest !== undefined && ship.clock.elapsed >= rest;
      if (ship.clock.paused) this.idleFrom = undefined;
      if (departed) this.checkArrival();
      this.effectiveRate = (ship.clock.elapsed - before) / seconds;
    }
  }
}
