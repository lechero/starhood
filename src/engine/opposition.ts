import type { Vec3 } from '../lib/astro/kepler';
import type { StarSystem } from '../lib/astro/types';
import { launchable } from '../lib/flight/controls';
import { slots } from '../lib/flight/formation';
import { stationRadius } from '../lib/flight/navigation';
import { orbitalEstimate } from '../lib/flight/prediction';
import { Patrol } from '../lib/flight/patrol';
import { Propagator, type State, subtract, surfaceCrossing } from '../lib/flight/propagator';
import { type Signal } from '../lib/flight/sensors';
import { Combat } from '../lib/flight/combat';
import { ContactPlot } from '../lib/flight/tracks';

const DECISION_STEP = 1800;

/** Patrols live outside FlightClock.ships. Only friendly orders and active
 * engagements can advance time. Hidden orbits never enter the HUD. */
export class Opposition {
  private readonly gravity: Propagator;
  private readonly earth: number;
  private readonly patrols: { orbit: Patrol; members: { id: number; offset: Vec3 }[] }[];
  private readonly plot = new ContactPlot();
  private readonly enemyPlot = new ContactPlot(false);
  private readonly planner: Propagator;
  private nextHunt = 600;
  private sampleHunt = true;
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
    this.planner = new Propagator(system, epoch);
    this.gravity = new Propagator(system, epoch);
    this.earth = 3 * this.gravity.layout.indexOf('earth');
    this.patrols = this.gravity.layout.nodes
      .filter(({ body }) => launchable(body))
      .map(({ body, index }, i) => {
        const inner = stationRadius(body) * 1.3;
        const outer = body.id === 'moon' ? 45000 : Math.max(125000, inner * 2);
        const phase = 1.8 + i * 2.4;
        const id = -3 * i - 1;
        const orbit = new Patrol(id, index, this.gravity.mu[index], inner, outer, phase, body.id === site);
        const members = slots(3, 'Wedge', phase + Math.PI / 2).map((offset, wing) => ({ id: id - wing, offset }));
        return { orbit, members };
      });
  }

  get tracks() {
    return this.plot.tracks;
  }

  friendlyTrail(id: number) {
    return this.plot.friendlyTrail(id);
  }
  resetFriendly(id: number) {
    this.plot.resetFriendly(id);
    this.enemyPlot.remove(id);
  }
  get observations() {
    return this.tracks.map((track) => ({
      number: track.number,
      trail: this.plot.detectedTrail(track.number)!,
      // Never resolve a stale report or a one-off pulse to a vessel design.
      hull: track.live ? this.combat.unit(this.plot.find(track.number)!.id).fit.design.hull : undefined,
    }));
  }

  get observedGroups() {
    return this.patrols
      .map(({ members }) =>
        members.flatMap(({ id }) => {
          const track = this.plot.trackFor(id);
          return track?.live ? [track.number] : [];
        }),
      )
      .filter((numbers) => numbers.length > 1);
  }

  /** Include hostiles as potential receivers without exposing them as friendly ships. */
  receivers(friends: Signal[]) {
    return friends.concat(this.signals);
  }

  velocity(id: number, t: number) {
    if (id > 0) return this.friendlyVelocity(id, t, this.gravity);
    const ship = this.patrols.find((p) => p.members.some((m) => m.id === id))!.orbit;
    return ship.velocity(t, this.gravity.velocity(3 * ship.body, t));
  }

  trackedVelocity(id: number, time: number) {
    return this.combat.unit(id).defense.velocity(this.velocity(id, time), time);
  }

  /** Estimate range rate and flag direct sight lines through bodies.
   * This is a warning only. Actual impacts use the integrated flight. */
  solution(number: number | null, state: State) {
    const report = number === null ? undefined : this.plot.find(number);
    if (!report?.track.live) return null;
    const relative = subtract(report.track.position, state.position);
    const drift = subtract(this.trackedVelocity(report.id, state.elapsed), state.velocity);
    const distance = Math.max(1, Math.hypot(...relative));
    const closing = -relative.reduce((value, x, i) => value + x * drift[i], 0) / distance;
    const obstacle = this.gravity.layout.nodes.find(({ body, index }) => {
      const from = subtract(state.position, this.gravity.position(3 * index));
      return surfaceCrossing(...from, ...relative, body.radiusKm) <= 1;
    });
    return { closing, obstacle: obstacle?.body.name };
  }

  private hunt(now: number) {
    for (const { orbit, members } of this.patrols) {
      const leader = members[0];
      if (!leader || Number.isFinite(orbit.arrival)) continue;
      const centre = this.gravity.position(3 * orbit.body);
      const base = orbit.signal(now, centre).position;
      let closest = 75000;
      let target;
      for (const report of this.enemyPlot.tracks) {
        if (!report.live) continue;
        const range = Math.hypot(...subtract(report.position, base));
        if (range < closest && range > 4000) {
          closest = range;
          target = report;
        }
      }
      if (!target) continue;
      const motion = orbitalEstimate(this.enemyPlot.detectedTrail(target.number)!, true, this.planner, orbit.body);
      if (!motion || motion.speed > 35) continue;
      if (
        orbit.intercept(
          this.planner,
          target.number,
          motion,
          base,
          members.map((m) => m.offset),
        )
      ) {
        const burn = orbit.signal(now, centre).burn;
        for (const signal of this.signals) if (signal.fleet === orbit.id) signal.burn = burn;
      }
    }
  }

  observe(t: number, friends: Signal[], decide = false) {
    this.gravity.seek(t);
    this.signals = [];
    for (const { orbit, members } of this.patrols) {
      if (!members.length) continue;
      const base = orbit.signal(t, this.gravity.position(3 * orbit.body));
      for (const { id, offset } of members) {
        const position: Vec3 = [...base.position];
        for (let i = 0; i < 3; i++) position[i] += offset[i];
        const lead = id === members[0].id;
        const self = { id, position, fleet: orbit.id, burn: base.burn, pulse: lead ? base.pulse : null };
        if (lead && decide) {
          orbit.decide(t, self, friends);
          base.burn = self.burn;
        }
        this.signals.push(this.combat.unit(id).defense.signal(self, t));
      }
    }
    const earth = this.gravity.position(this.earth);
    // Each side only sees reports acquired by its own receivers.
    this.enemyPlot.observe(t, earth, this.signals, friends);
    if (t === this.nextHunt) {
      this.hunt(t);
      this.nextHunt += DECISION_STEP;
      this.sampleHunt = true;
    }
    this.plot.observe(t, earth, friends, this.signals);
    if (t === this.combat.next) {
      this.combat.step(t, this.gravity, earth, friends, this.signals, (id) => this.velocity(id, t));
      if (this.signals.some((s) => !this.combat.unit(s.id).hull)) {
        this.signals = this.signals.filter((s) => this.combat.unit(s.id).hull);
        for (const patrol of this.patrols) patrol.members = patrol.members.filter((m) => this.combat.unit(m.id).hull);
      }
    }
  }

  /** Resolve decisions and maneuver events even when a frame spans days.
   * Sample short player burns between regular sensor sweeps as well. */
  advance(now: number, burns: number[], at: (t: number, gravity: Propagator) => Signal[]) {
    burns.sort((a, b) => a - b);
    let i = 0;
    for (;;) {
      // The extra sweep gives AI the same measurement baseline at high warp.
      const sweep = this.nextHunt - (this.sampleHunt ? 45 : 0);
      let next = Math.min(sweep, this.nextDecision, burns[i] ?? Infinity, this.combat.next);
      for (const { orbit, members } of this.patrols) if (members.length) next = Math.min(next, orbit.arrival);
      if (next > now) break;
      if (next === sweep) this.sampleHunt = false;
      const decision = next === this.nextDecision || next === burns[i];
      if (next === this.nextDecision) this.nextDecision += DECISION_STEP;
      while (burns[i] === next) i++;
      this.observe(next, at(next, this.gravity), decision);
      if (next === now) return;
    }
    this.observe(now, at(now, this.gravity));
  }
}
