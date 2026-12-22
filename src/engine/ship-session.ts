import { livingSol } from '../lib/world/system';
import { jdFromUnixMs } from '../lib/astro/time';
import { FlightSimulation } from '../lib/flight/simulation';
import { elapsedAt, playback } from '../lib/flight/playback';
import { shipStep } from '../lib/flight/ship-playback';
import { catchUpShip, restoreShip, type ShipSave } from '../lib/flight/ship-save';
import { account, recordEntry, rollMarkets } from '../lib/flight/ship-economy';
import { beltSite } from '../lib/flight/ship-belt';
import { isSource, claimFor, away, type TradeRoute } from '../lib/flight/ship-freight';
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
import { operate, survey, type Mining, type MiningAction } from '../lib/flight/ship-mining';
import {
  acceptJob,
  assignment,
  emptyJobs,
  recordWork,
  settleJob,
  type Jobs,
  type Offer,
} from '../lib/flight/ship-jobs';
import { OrbitalPorts, orbitalPort, type Port } from './ship-ports';
import { facilitiesFor, facilityKey } from './facilities';
import { assignedDock, canReserve, dockingOptions } from './docking';
import type { Berth, DockAssignments } from '../lib/flight/ship-docking';
import { initialGrid, type Grid } from '../lib/flight/aurora/grid';
import { Navigation } from './guidance';

export type ShipStatus = ReturnType<Navigation['snapshot']>;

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
  systems: Grid;
  docks: DockAssignments;
  readonly nav: Navigation;
  private readonly ports: OrbitalPorts;

  constructor(wake: () => void, start: number | ShipSave = jdFromUnixMs(Date.now()), nowMs = Date.now()) {
    this.ship = typeof start === 'number' ? new FlightSimulation(livingSol, 'earth', start) : restoreShip(start, nowMs);
    this.mining = typeof start === 'number' ? {} : structuredClone(start.mining ?? {});
    this.fleet = typeof start === 'number' ? emptyFleet() : structuredClone(start.fleet ?? emptyFleet(start.freight));
    this.jobs = typeof start === 'number' || !start.jobs ? emptyJobs() : structuredClone(start.jobs);
    this.docks = typeof start === 'number' ? {} : { ...start.docks };
    this.checkArrival();
    this.syncMarkets(nowMs);
    this.systems = typeof start === 'number' || !start.systems ? initialGrid() : structuredClone(start.systems);
    this.ports = new OrbitalPorts(this.ship.epoch);
    const draft = typeof start === 'number' ? null : start.draft;
    this.cinematic = typeof start !== 'number' && !!start.cinematic;
    this.nav = new Navigation(this.ship, wake, false, draft ?? undefined, true, () => !this.fleet.shuttles.some(away));
    if (!this.ship.course && (typeof start === 'number' || !start.orbit)) {
      this.nav.plan(draft?.target ?? 'moon', draft?.drive ?? 1, draft?.longCoast);
    }
  }

  get berth() {
    if (this.ship.phase === 'parked') return orbitalPort('earth', null);
    if (this.ship.phase === 'arrived' && this.ship.course)
      return orbitalPort(this.ship.reference.id, this.ship.course.slot);
  }

  reserveDock(port: Port, berth: Berth) {
    if (!canReserve(port) || !dockingOptions(port).includes(berth)) return false;
    const key = facilityKey(port);
    if (this.berth && key === facilityKey(this.berth) && this.fleet.shuttles.some(away)) return false;
    this.docks = { ...this.docks, [key]: berth };
    return true;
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
    const exchange = rollMarkets(this.fleet.exchange, now);
    if (exchange === this.fleet.exchange) return false;
    this.fleet = { ...this.fleet, exchange };
    return true;
  }

  private dockedMine() {
    if (this.nav.planning || this.ship.phase !== 'arrived') return;
    const site = beltSite(this.ship.reference.id);
    return site && this.ship.course?.slot === site.slot ? site : undefined;
  }

  dispatchFreight(order: Request | TradeRoute, id: Petrel = 0) {
    if (this.ship.phase !== 'parked' && this.ship.phase !== 'arrived') return false;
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

  snapshot() {
    const site = this.dockedMine();
    const balance = account(this.fleet, this.mining).balance;
    return {
      jobs: this.jobs,
      berth: this.berth,
      docks: this.docks,
      credits: balance,
      mine: site && {
        ...survey(this.mining, site, this.ship.clock.elapsed),
        credits: balance,
        reserved: this.reservedRig(site.id),
      },
      ...this.ports.snapshot(this.nav.snapshot(), (port) => assignedDock(port, this.docks)),
      effectiveRate: this.effectiveRate,
      previewRate: this.previewRate,
    };
  }

  plot() {
    const { nav, ship } = this;
    const target = ship.phase === 'arrived' ? (ship.reference.id === 'earth' ? 'moon' : 'earth') : nav.target;
    nav.plan(target, nav.drive, nav.longCoast);
  }

  // A transfer is solved from a frozen position and velocity. Discard its
  // draft before moving the berth. Plotting again requests a fresh solution.
  toggleOrbit() {
    const { ship, nav } = this;
    if ((ship.phase !== 'parked' && ship.phase !== 'arrived') || nav.forecasting) return;
    if (nav.planning) nav.discard();
    ship.clock.paused = !ship.clock.paused;
  }

  seek(fraction: number) {
    const course = this.nav.course;
    if (!course || !this.nav.planning) return;
    const start = course.samples[0].elapsed;
    const elapsed = elapsedAt(course, playback(course).total * fraction);
    this.nav.scrub((elapsed - start) / (course.arrival - start));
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
      catchUpShip(ship, seconds, cinematic);
      if (departed) this.checkArrival();
      this.effectiveRate = (ship.clock.elapsed - before) / seconds;
    }
  }
}
