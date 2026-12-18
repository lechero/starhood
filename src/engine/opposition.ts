import type { StarSystem } from '../lib/astro/types';
import { launchable } from '../lib/flight/controls';
import { stationRadius } from '../lib/flight/navigation';
import { Patrol } from '../lib/flight/patrol';
import { Propagator } from '../lib/flight/propagator';
import { type Signal } from '../lib/flight/sensors';
import { ContactPlot } from '../lib/flight/tracks';

const DECISION_STEP = 1800;

/** The opposition lives outside FlightClock.ships. Only player orders set
 * the warp rate and final pause. No patrol or future orbit enters the HUD. */
export class Opposition {
  private readonly gravity: Propagator;
  private readonly earth: number;
  private readonly patrols: Patrol[];
  private readonly plot = new ContactPlot();
  private signals: Signal[] = [];
  private nextDecision = DECISION_STEP;

  constructor(system: StarSystem, epoch: number, site: string) {
    this.gravity = new Propagator(system, epoch);
    this.earth = 3 * this.gravity.layout.indexOf('earth');
    this.patrols = this.gravity.layout.nodes
      .filter(({ body }) => launchable(body))
      .map(({ body, index }, i) => {
        const inner = stationRadius(body) * 1.3;
        const outer = body.id === 'moon' ? 45000 : Math.max(125000, inner * 2);
        return new Patrol(-i - 1, index, this.gravity.mu[index], inner, outer, 1.8 + i * 2.4, body.id === site);
      });
  }

  get tracks() {
    return this.plot.tracks;
  }

  /** Include hostiles as potential receivers without exposing them as friendly ships. */
  receivers(friends: Signal[]) {
    return friends.concat(this.signals);
  }

  observe(t: number, friends: Signal[], decide = false) {
    this.gravity.seek(t);
    this.signals = this.patrols.map((ship) => {
      const self = ship.signal(t, this.gravity.position(3 * ship.body));
      if (decide) ship.decide(t, self, friends);
      return self;
    });
    this.plot.observe(t, this.gravity.position(this.earth), friends, this.signals);
  }

  /** Resolve decisions and maneuver events even when a frame spans days.
   * Sample short player burns between regular sensor sweeps as well. */
  advance(now: number, burns: number[], at: (t: number, gravity: Propagator) => Signal[]) {
    burns.sort((a, b) => a - b);
    let i = 0;
    for (;;) {
      let next = Math.min(this.nextDecision, burns[i] ?? Infinity);
      for (const ship of this.patrols) next = Math.min(next, ship.arrival);
      if (next > now) break;
      const decision = next === this.nextDecision || next === burns[i];
      if (next === this.nextDecision) this.nextDecision += DECISION_STEP;
      while (burns[i] === next) i++;
      this.observe(next, at(next, this.gravity), decision);
      if (next === now) return;
    }
    this.observe(now, at(now, this.gravity));
  }
}
