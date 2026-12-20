// The powers' ships as one captain sees them: where every squadron is at a
// date, which legs the planner flies, and what the captain's ships can see.
// Living Sol draws it on its map; /ship reads the same picture for the
// contacts around the lent ship, so both pages agree on who is where (S2).
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { type Course, sampleCourse } from '../flight/navigation';
import type { Signal } from '../flight/sensors';
import type { NearbyShip } from './bridge';
import type { Career } from './career';
import { type Deed, WarLog } from './claims-war';
import { raidEffects } from './contracts';
import { ForceSchedule, type LegRun, type Squadron } from './forces';
import { IncidentLog } from './incidents';
import { RaidLog, type RaidEffects } from './raids';
import { NEAR_KM, PLAYER_SIGNAL, type Seen, type Track, Watch, legOrder, plottable, signalId } from './watch';

export type Plot = 'plotted' | 'plotting' | 'failed' | 'estimated';

const COURSE_LIMIT = 40;
/** Half the span a contact's velocity is measured over, in days: half a minute. */
const VELOCITY_DAYS = 30 / DAY;

/** Solves legs with the planner in a worker, one at a time, in the order asked. Without workers, every leg keeps its estimate. */
export class Plotter {
  private worker: Worker | null = null;
  private failed = false;
  private readonly courses = new Map<string, Course | null>();
  private readonly waiting: LegRun[] = [];
  private busy: string | null = null;
  onChange: () => void = () => {};

  course(leg: LegRun) {
    return this.courses.get(leg.key) ?? undefined;
  }

  state(leg: LegRun): Plot {
    if (!plottable(leg)) return 'estimated';
    const known = this.courses.get(leg.key);
    if (known) return 'plotted';
    if (known === null) return 'failed';
    return this.busy === leg.key || this.waiting.some((l) => l.key === leg.key) ? 'plotting' : 'estimated';
  }

  /** Asks for these legs, most wanted first. Legs already solved or failed are not asked again. */
  want(legs: LegRun[]) {
    if (this.failed) return;
    for (const leg of legs) {
      if (!plottable(leg) || this.courses.has(leg.key) || this.busy === leg.key) continue;
      if (!this.waiting.some((l) => l.key === leg.key)) this.waiting.push(leg);
    }
    this.next();
  }

  private next() {
    if (this.busy || !this.waiting.length) return;
    if (!this.worker) {
      try {
        this.worker = new Worker(new URL('./plot.worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = ({ data }: MessageEvent<{ key: string; course?: Course; error?: string }>) => {
          if (this.courses.size >= COURSE_LIMIT) this.courses.delete(this.courses.keys().next().value!);
          this.courses.set(data.key, data.course ?? null);
          this.busy = null;
          this.onChange();
          this.next();
        };
        this.worker.onerror = () => {
          this.failed = true;
          this.busy = null;
          this.waiting.length = 0;
          this.onChange();
        };
      } catch {
        this.failed = true;
        return;
      }
    }
    const leg = this.waiting.shift()!;
    this.busy = leg.key;
    this.worker.postMessage({ key: leg.key, order: legOrder(leg) });
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
  }
}

export interface Picture {
  jd: number;
  tracks: Track[];
  /** What the captain's ships see of each squadron, by id: lawful ones always, dark ones while heard. */
  seen: Map<string, Seen>;
  /** The captain's first ship, in heliocentric km, when it is anywhere. */
  observer: Vec3 | null;
  /** Every ship of the captain's whose sensors count, first ship first. */
  observers: Vec3[];
}

/**
 * One per page. `observers` places the captain's ships whose sensors count,
 * docked or in flight, in heliocentric km at any date near now: on Living Sol
 * the ship in hand and the lent ship; on /ship, the lent ship.
 */
export class SolPicture {
  readonly schedule = new ForceSchedule();
  readonly watch = new Watch(this.schedule);
  /** Raids, and the sorties they send flying: kept on the same schedule, so the map shows the answers. */
  readonly raids = new RaidLog(this.schedule);
  /** The powers' incidents: they read the timetables only, so the same for every captain. */
  readonly incidents = new IncidentLog();
  /** Halden against Occator: the fronts move with what the captain did in the war. */
  readonly war = new WarLog([], this.schedule);
  readonly plotter = new Plotter();
  private last: Picture | null = null;

  constructor(
    private readonly observers: (jd: number) => Vec3[],
    onChange: () => void = () => {},
  ) {
    this.plotter.onChange = () => {
      this.last = null;
      onChange();
    };
  }

  /** Bring the war in line with the captain's part in it. */
  syncWar(deeds: Deed[] | undefined) {
    if (this.war.sameDeeds(deeds)) return;
    this.war.reset(deeds);
    this.last = null;
  }

  /** Bring the raids in line with what the captain has done. Returns whether anything changed. */
  sync(effects: RaidEffects) {
    if (this.raids.sameEffects(effects)) return false;
    this.raids.reset(effects);
    this.last = null;
    return true;
  }

  /** Bring the raids and the war in line with a career: call it whenever a new career arrives. */
  syncCareer(career: Career) {
    this.syncWar(career.contracts?.war?.deeds);
    return this.sync(raidEffects(career.contracts, career.relations));
  }

  /** Everyone at `jd`, and what the captain sees. Repeated calls at one date cost nothing. */
  picture(jd: number): Picture {
    if (this.last?.jd === jd) return this.last;
    // Raids first: an answer to one changes where a task group is.
    this.raids.through(jd);
    const tracks = this.watch.tracks(jd, (leg) => this.plotter.course(leg));
    const observers = this.observers(jd);
    const signals: Signal[] = observers.map((position, i) => ({ id: PLAYER_SIGNAL + i, position, burn: 0, pulse: null }));
    this.last = { jd, tracks, seen: this.watch.sightings(tracks, signals, jd), observer: observers[0] ?? null, observers };
    return this.last;
  }

  /** Hands the planner the legs that matter now: `first`, then those near any of the captain's ships. */
  promote(jd: number, first: LegRun[] = []) {
    const legs = [...first];
    const now = this.observers(jd);
    now.forEach((here, i) => legs.push(...this.watch.nearLegs(jd, (t) => this.observers(t)[i] ?? here)));
    this.plotter.want(legs);
  }

  /** Whether the captain may pick a squadron: lawful ones always, dark ones only while heard. */
  visible(s: Squadron, jd: number) {
    return this.picture(jd).seen.has(s.id);
  }

  /**
   * The squadrons within `rangeKm` of the lent ship at `jd`, as /ship's Tactical and
   * Inner Solar draw them. Lawful ones are on transponder, by name. Dark ones
   * show only while her own sensors hear them, by the same `readSensors`
   * rules as the Living Sol map, and then only as an unknown contact.
   *
   * `own.pulse`, when /ship has sent one, counts in Sol seconds: `jd * DAY`.
   * Nearest first.
   */
  contactsAround(jd: number, own: Signal, rangeKm = NEAR_KM): NearbyShip[] {
    const { tracks } = this.picture(jd);
    const near = tracks.filter((t) => distance(t.position, own.position) <= rangeKm);
    const seen = this.watch.sightings(near, [own], jd);
    const contacts: NearbyShip[] = [];
    for (const t of near) {
      const how = seen.get(t.squadron.id);
      if (!how) continue;
      const known = how === 'Transponder';
      const { status, squadron } = t;
      contacts.push({
        id: squadron.id,
        signal: signalId(squadron),
        name: known ? squadron.name : 'Unknown contact',
        faction: known ? squadron.faction : null,
        hulls: known ? squadron.ships.map((s) => s.hull) : [],
        seen: how,
        position: t.position,
        velocity: this.velocity(t, jd),
        distanceKm: distance(t.position, own.position),
        burn: t.burn,
        docked: known && status.kind === 'port' ? status.port : null,
        bound:
          known && status.kind === 'transit'
            ? { from: status.leg.from, to: status.leg.to, arrive: status.leg.arrive }
            : null,
        duty: known ? squadron.duty : null,
      });
    }
    return contacts.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  /** A squadron's velocity at `jd`, km/s: from its solved course when it has one, otherwise across a minute of its track. */
  private velocity(t: Track, jd: number): Vec3 {
    if (t.status.kind === 'transit' && t.plotted) {
      const course = this.plotter.course(t.status.leg)!;
      return [...sampleCourse(course, (jd - t.status.leg.depart) * DAY).velocity] as Vec3;
    }
    const course = (leg: LegRun) => this.plotter.course(leg);
    const a = this.watch.track(t.squadron, jd - VELOCITY_DAYS, course).position;
    const b = this.watch.track(t.squadron, jd + VELOCITY_DAYS, course).position;
    const span = 2 * VELOCITY_DAYS * DAY;
    return [(b[0] - a[0]) / span, (b[1] - a[1]) / span, (b[2] - a[2]) / span];
  }

  dispose() {
    this.plotter.dispose();
  }
}

const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
