// What the player can see of the powers' ships, and how closely each one is flown.
//
// Two rules from the plan (§5, §7.4):
// - Lawful ships broadcast a transponder, so they are on the map by name.
//   Ships running dark show only when the player's own sensors hear them,
//   by the same passive and engine ranges as every other ship.
// - Far from the player a leg is a straight line at constant speed between
//   its ports (the far level). Within NEAR_KM of a player's ship, or when the
//   player picks it, the leg is flown by the flight planner (the near level),
//   with the same endpoints and times.
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import type { Vec3 } from '../astro/kepler';
import type { StarSystem } from '../astro/types';
import { TANK_CAPACITY } from '../flight/fuel';
import { type Course, type Order, sampleCourse, stationAt } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { type Contact, type Signal, readSensors } from '../flight/sensors';
import { ForceSchedule, SQUADRONS, type LegRun, type Squadron, type Status, squadronQuiet } from './forces';
import { PORTS } from './ports';
import { livingSol } from './system';

/** Within this range of a player's ship, a leg is flown by the planner. */
export const NEAR_KM = 15_000_000;
/** A leg is looked at this many days ahead, so its course is ready before it matters. */
export const LOOKAHEAD_DAYS = 1;
/** The player's own ship in sensor reports. Squadrons are numbered from SIGNAL_BASE. */
export const PLAYER_SIGNAL = 1;
const SIGNAL_BASE = 1000;
const LOOK_STEPS = 12;

export type Seen = 'Transponder' | Contact['source'];

export interface Track {
  squadron: Squadron;
  status: Status;
  /** Heliocentric km. In port, the port's body. */
  position: Vec3;
  /** Drive in G that its engines show now. */
  burn: number;
  /** Whether a solved course places it, rather than the straight-line estimate. */
  plotted: boolean;
}

export const signalId = (s: Squadron) => SIGNAL_BASE + SQUADRONS.indexOf(s);

/** The order the planner flies for a leg: from its station at departure to a berth at the far port. */
export function legOrder(leg: LegRun): Order {
  const gravity = new Propagator(livingSol, leg.depart);
  const origin = PORTS[leg.from].bodyId;
  const slot = SQUADRONS.indexOf(leg.squadron) % 8;
  const { state } = stationAt(gravity, origin, 0, [0, 0, 0], slot);
  return {
    epoch: leg.depart,
    state,
    origin,
    target: PORTS[leg.to].bodyId,
    drive: leg.drive,
    longCoast: false,
    fuel: TANK_CAPACITY,
    destinationSlot: slot,
  };
}

/** Raiders lie off a port rather than at a berth, so the planner has no course for them: they keep the estimate. */
export const plottable = (leg: LegRun) => !leg.squadron.dark;

/** Where a solved leg puts the squadron, or null outside the course's own times. */
export function plottedKm(course: Course, leg: LegRun, jd: number): Vec3 | null {
  const elapsed = (jd - leg.depart) * DAY;
  if (elapsed < course.departure || elapsed > course.arrival) return null;
  return sampleCourse(course, elapsed).position;
}

/** Everyone's place at one moment, for the map and for sensors. Keep one: it reuses its ephemeris. */
export class Watch {
  private readonly layout: SystemLayout;

  constructor(
    readonly schedule = new ForceSchedule(),
    system: StarSystem = livingSol,
  ) {
    this.layout = new SystemLayout(system);
  }

  bodyKm(bodyId: string, jd: number): Vec3 {
    if (this.layout.jd !== jd) this.layout.updatePositions(jd);
    const i = this.layout.indexOf(bodyId) * 3;
    const abs = this.layout.abs;
    return [abs[i] * AU_KM, abs[i + 1] * AU_KM, abs[i + 2] * AU_KM];
  }

  /** Every squadron at `jd`. `course` gives a solved course for a leg when there is one. */
  tracks(jd: number, course: (leg: LegRun) => Course | undefined = () => undefined): Track[] {
    return SQUADRONS.map((squadron) => this.track(squadron, jd, course));
  }

  /** One squadron at `jd`, as `tracks` places it. */
  track(squadron: Squadron, jd: number, course: (leg: LegRun) => Course | undefined = () => undefined): Track {
    const status = this.schedule.status(squadron, jd);
    if (status.kind === 'port')
      return { squadron, status, position: this.bodyKm(PORTS[status.port].bodyId, jd), burn: 0, plotted: false };
    const solved = course(status.leg);
    const placed = solved && plottedKm(solved, status.leg, jd);
    return {
      squadron,
      status,
      position: placed ?? ForceSchedule.proxyKm(status.leg, jd),
      burn: ForceSchedule.burnAt(status.leg, jd),
      plotted: !!placed,
    };
  }

  /**
   * What each squadron looks like to the player's ships. Lawful squadrons are
   * on transponder; dark ones are seen only on a sensor contact, or not at all.
   */
  sightings(tracks: Track[], observers: Signal[], jd: number) {
    const seen = new Map<string, Seen>();
    const dark: Signal[] = [];
    for (const t of tracks) {
      if (!t.squadron.dark) seen.set(t.squadron.id, 'Transponder');
      else
        dark.push({ id: signalId(t.squadron), position: t.position, burn: t.burn, pulse: null, quiet: squadronQuiet(t.squadron) });
    }
    if (dark.length)
      for (const observer of observers)
        for (const contact of readSensors(observer, dark, jd * DAY).contacts) {
          const s = SQUADRONS[contact.id - SIGNAL_BASE];
          if (!seen.has(s.id)) seen.set(s.id, contact.source);
        }
    return seen;
  }

  /**
   * Legs to fly with the planner: those under way, or leaving within
   * LOOKAHEAD_DAYS, whose estimated track comes within NEAR_KM of a player's
   * ship. `observerKm` gives that ship's place at any time in the window.
   */
  nearLegs(jd: number, observerKm: (jd: number) => Vec3): LegRun[] {
    const until = jd + LOOKAHEAD_DAYS;
    const legs: LegRun[] = [];
    for (const s of SQUADRONS) {
      const now = this.schedule.legOrNext(s, jd);
      if (!now) continue;
      const next = this.schedule.after(now);
      for (const leg of next ? [now, next] : [now]) {
        if (!plottable(leg) || leg.arrive <= jd || leg.depart > until) continue;
        const from = Math.max(jd, leg.depart);
        const to = Math.min(until, leg.arrive);
        for (let k = 0; k <= LOOK_STEPS; k++) {
          const t = from + ((to - from) * k) / LOOK_STEPS;
          const p = ForceSchedule.proxyKm(leg, t);
          const o = observerKm(t);
          if (Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) < NEAR_KM) {
            legs.push(leg);
            break;
          }
        }
      }
    }
    return legs;
  }
}
