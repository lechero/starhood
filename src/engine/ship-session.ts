import { sol } from '../data/sol';
import { jdFromUnixMs } from '../lib/astro/time';
import { FlightSimulation } from '../lib/flight/simulation';
import { elapsedAt, playback } from '../lib/flight/playback';
import { catchUpShip, restoreShip, type ShipSave } from '../lib/flight/ship-save';
import { OrbitalPorts } from './ship-ports';
import { Navigation } from './guidance';

export type ShipStatus = ReturnType<Navigation['snapshot']>;

/** A single ship and a single clock. Guidance owns the worker, the frozen
 * departure and the separate preview ephemeris, just as on the fleet deck. */
export class ShipSession {
  readonly ship: FlightSimulation;
  readonly nav: Navigation;
  private readonly ports: OrbitalPorts;

  constructor(wake: () => void, start: number | ShipSave = jdFromUnixMs(Date.now()), nowMs = Date.now()) {
    this.ship = typeof start === 'number' ? new FlightSimulation(sol, 'earth', start) : restoreShip(start, nowMs);
    this.ports = new OrbitalPorts(this.ship.epoch);
    this.nav = new Navigation(this.ship, wake, false);
    if (!this.ship.course) {
      const draft = typeof start === 'number' ? null : start.draft;
      this.nav.plan(draft?.target ?? 'moon', draft?.drive ?? 1, draft?.longCoast);
    }
  }

  snapshot() {
    return this.ports.snapshot(this.nav.snapshot());
  }

  plot() {
    const { nav, ship } = this;
    const target = ship.phase === 'arrived' ? (ship.reference.id === 'earth' ? 'moon' : 'earth') : nav.target;
    nav.plan(target, nav.drive, nav.longCoast);
  }

  seek(fraction: number) {
    const course = this.nav.course;
    if (!course || !this.nav.planning) return;
    const start = course.samples[0].elapsed;
    const elapsed = elapsedAt(course, playback(course).total * fraction);
    this.nav.scrub((elapsed - start) / (course.arrival - start));
  }

  advance(seconds: number) {
    if (this.nav.previewPlaying) this.nav.advancePreview(seconds);
    else catchUpShip(this.ship, seconds);
  }
}
