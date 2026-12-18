import type { Vec3 } from '../lib/astro/kepler';
import type { StarSystem } from '../lib/astro/types';
import { launchable } from '../lib/flight/controls';
import { stationRadius } from '../lib/flight/navigation';
import { Patrol } from '../lib/flight/patrol';
import { Propagator } from '../lib/flight/propagator';
import { type Signal } from '../lib/flight/sensors';
import { Combat } from '../lib/flight/combat';
import { ContactPlot } from '../lib/flight/tracks';

const DECISION_STEP = 1800;

/** Patrols live outside FlightClock.ships. Only friendly orders and active
 * engagements can advance time. Hidden orbits never enter the HUD. */
export class Opposition {
  private readonly gravity: Propagator;
  private readonly earth: number;
  private readonly patrols: Patrol[];
  private readonly plot = new ContactPlot();
  readonly combat: Combat;
  private signals: Signal[] = [];
  private nextDecision = DECISION_STEP;

  constructor(
    system: StarSystem,
    epoch: number,
    site: string,
    shipName: (id: number) => string,
    private readonly friendlyVelocity: (id: number, time: number, gravity: Propagator) => Vec3,
  ) {
    this.combat = new Combat(this.plot, shipName);
    this.gravity = new Propagator(system, epoch);
    this.earth = 3 * this.gravity.layout.indexOf('earth');
    this.patrols = this.gravity.layout.nodes
      .filter(({ body }) => launchable(body))
      .flatMap(({ body, index }, i) => {
        const inner = stationRadius(body) * 1.3;
        const outer = body.id === 'moon' ? 45000 : Math.max(125000, inner * 2);
        const phase = 1.8 + i * 2.4;
        return [0, -0.36, 0.36].map(
          (offset, wing) =>
            new Patrol(
              -3 * i - wing - 1,
              index,
              this.gravity.mu[index],
              inner,
              outer,
              phase + offset,
              body.id === site,
            ),
        );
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
      const base = ship.signal(t, this.gravity.position(3 * ship.body));
      const self = this.combat.unit(ship.id).defense.signal(base, t);
      if (decide) ship.decide(t, self, friends);
      return self;
    });
    const earth = this.gravity.position(this.earth);
    this.plot.observe(t, earth, friends, this.signals);
    if (t === this.combat.next) {
      this.combat.step(t, this.gravity, earth, friends, this.signals, (id) => {
        if (id > 0) return this.friendlyVelocity(id, t, this.gravity);
        const ship = this.patrols.find((p) => p.id === id)!;
        return ship.velocity(t, this.gravity.velocity(3 * ship.body, t));
      });
      for (let i = this.patrols.length - 1; i >= 0; i--) {
        if (!this.combat.unit(this.patrols[i].id).hull) {
          this.patrols.splice(i, 1);
          this.signals.splice(i, 1);
        }
      }
    }
  }

  /** Resolve decisions and maneuver events even when a frame spans days.
   * Sample short player burns between regular sensor sweeps as well. */
  advance(now: number, burns: number[], at: (t: number, gravity: Propagator) => Signal[]) {
    burns.sort((a, b) => a - b);
    let i = 0;
    for (;;) {
      let next = Math.min(this.nextDecision, burns[i] ?? Infinity, this.combat.next);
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
