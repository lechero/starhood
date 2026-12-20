import { livingSol } from '../lib/world/system';
import { jdFromUnixMs } from '../lib/astro/time';
import { FlightSimulation } from '../lib/flight/simulation';
import { elapsedAt, playback } from '../lib/flight/playback';
import { shipStep } from '../lib/flight/ship-playback';
import { catchUpShip, restoreShip, type ShipSave } from '../lib/flight/ship-save';
import { beltSite } from '../lib/flight/ship-belt';
import { operate, survey, type Mining, type MiningAction } from '../lib/flight/ship-mining';
import { OrbitalPorts } from './ship-ports';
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
  systems: Grid;
  readonly nav: Navigation;
  private readonly ports: OrbitalPorts;

  constructor(wake: () => void, start: number | ShipSave = jdFromUnixMs(Date.now()), nowMs = Date.now()) {
    this.ship = typeof start === 'number' ? new FlightSimulation(livingSol, 'earth', start) : restoreShip(start, nowMs);
    this.mining = typeof start === 'number' ? {} : structuredClone(start.mining ?? {});
    this.systems = typeof start === 'number' || !start.systems ? initialGrid() : structuredClone(start.systems);
    this.ports = new OrbitalPorts(this.ship.epoch);
    const draft = typeof start === 'number' ? null : start.draft;
    this.cinematic = typeof start !== 'number' && !!start.cinematic;
    this.nav = new Navigation(this.ship, wake, false, draft ?? undefined, true);
    if (!this.ship.course && (typeof start === 'number' || !start.orbit)) {
      this.nav.plan(draft?.target ?? 'moon', draft?.drive ?? 1, draft?.longCoast);
    }
  }

  private dockedMine() {
    if (this.nav.planning || this.ship.phase !== 'arrived') return;
    const site = beltSite(this.ship.reference.id);
    return site && this.ship.course?.slot === site.slot ? site : undefined;
  }

  mine(action: MiningAction) {
    const site = this.dockedMine();
    if (!site || !operate(this.mining, site, this.ship.clock.elapsed, action)) return false;
    if (action === 'start') this.ship.clock.paused = false;
    return true;
  }

  snapshot() {
    const site = this.dockedMine();
    return {
      mine: site && survey(this.mining, site, this.ship.clock.elapsed),
      ...this.ports.snapshot(this.nav.snapshot()),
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
      catchUpShip(ship, seconds, cinematic);
      this.effectiveRate = (ship.clock.elapsed - before) / seconds;
    }
  }
}
