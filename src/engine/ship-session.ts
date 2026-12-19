import { sol } from '../data/sol';
import { jdFromUnixMs } from '../lib/astro/time';
import { FlightSimulation } from '../lib/flight/simulation';
import { elapsedAt, playback } from '../lib/flight/playback';
import { Navigation } from './guidance';

export type ShipStatus = ReturnType<Navigation['snapshot']>;

/** A single ship and a single clock. Guidance owns the worker, the frozen
 * departure and the separate preview ephemeris, just as on the fleet deck. */
export class ShipSession {
  readonly ship: FlightSimulation;
  readonly nav: Navigation;

  constructor(wake: () => void, epoch = jdFromUnixMs(Date.now())) {
    this.ship = new FlightSimulation(sol, 'earth', epoch);
    this.nav = new Navigation(this.ship, wake);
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
    else this.ship.clock.advance(seconds);
  }
}
