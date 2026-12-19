// The powers' ships on /living: where they are this frame, what the player
// can see of them, which legs the planner flies, and how they are drawn.
import type { MapOverlay } from '~/engine';
import { paintHull } from '~/engine/hull-view';
import type { Vec3 } from '~/lib/astro/kepler';
import type { Course } from '~/lib/flight/navigation';
import { type Class, displayDesign } from '~/lib/flight/registry';
import type { Signal } from '~/lib/flight/sensors';
import { FACTIONS, type FactionId } from '~/lib/world/factions';
import { FACTION_COLOR, ForceSchedule, SQUADRON_BY_ID, type LegRun, type Squadron } from '~/lib/world/forces';
import { IncidentLog } from '~/lib/world/incidents';
import { type Deed, FRONTS, FRONT_IDS, WarLog, campaignAt } from '~/lib/world/claims-war';
import { PORTS } from '~/lib/world/ports';
import { RaidLog, type RaidEffects } from '~/lib/world/raids';
import { PLAYER_SIGNAL, type Seen, type Track, Watch, legOrder, plottable } from '~/lib/world/watch';

export type Plot = 'plotted' | 'plotting' | 'failed' | 'estimated';

const COURSE_LIMIT = 40;
const UNKNOWN = '#ffb454';
const SELECTED = '#7deaff';
const TEXT = '#c9d6e3';
const RAID = '#ff5577';
const FACTION_SHORT = Object.fromEntries(Object.entries(FACTIONS).map(([id, f]) => [id, f.short])) as Record<FactionId, string>;
/** A raid stays marked on the map this many days, and so does a boarding or a shot. */
const RAID_MARK_DAYS = 3;
const INCIDENT_MARK_DAYS = 3;

/** The ship the captain is escorting, drawn in formation beside their own. */
export interface Escorted {
  name: string;
  hull: Class;
  faction: FactionId;
}

/** Solves legs with the planner in a worker, one at a time, in the order asked. */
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
        this.worker = new Worker(new URL('../../lib/world/plot.worker.ts', import.meta.url), { type: 'module' });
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
  seen: Map<string, Seen>;
  /** The player's ship, in heliocentric km, when it is anywhere. */
  observer: Vec3 | null;
}

/**
 * One per page. `observer` places the player's ship, docked or in flight, in
 * heliocentric km at any date near now, or gives null when there is none.
 */
export class LivingForces {
  readonly schedule = new ForceSchedule();
  readonly watch = new Watch(this.schedule);
  /** Raids, and the sorties they send flying: kept on the same schedule, so the map shows the answers. */
  readonly raids = new RaidLog(this.schedule);
  /** The powers' incidents: they read the timetables only, so the same for every captain. */
  readonly incidents = new IncidentLog();
  /** Halden against Occator: the fronts move with what the captain did in the war. */
  readonly war = new WarLog([], this.schedule);
  readonly plotter = new Plotter();
  selected: string | null = null;
  escorted: Escorted | null = null;
  private last: Picture | null = null;

  constructor(
    private readonly observer: (jd: number) => Vec3 | null,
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

  /** Everyone at `jd`, and what the player sees. Repeated calls at one date cost nothing. */
  picture(jd: number): Picture {
    if (this.last?.jd === jd) return this.last;
    // Raids first: an answer to one changes where a task group is.
    this.raids.through(jd);
    const tracks = this.watch.tracks(jd, (leg) => this.plotter.course(leg));
    const observer = this.observer(jd);
    const observers: Signal[] = observer ? [{ id: PLAYER_SIGNAL, position: observer, burn: 0, pulse: null }] : [];
    this.last = { jd, tracks, seen: this.watch.sightings(tracks, observers, jd), observer };
    return this.last;
  }

  /** Hands the planner the legs that matter now: the one picked, then those near the player. */
  promote(jd: number) {
    const legs: LegRun[] = [];
    const picked = this.selected ? SQUADRON_BY_ID.get(this.selected) : undefined;
    const status = picked && this.schedule.status(picked, jd);
    if (status?.kind === 'transit') legs.push(status.leg);
    if (this.observer(jd)) legs.push(...this.watch.nearLegs(jd, (t) => this.observer(t)!));
    this.plotter.want(legs);
  }

  /** Whether the player may pick a squadron: lawful ones always, dark ones only while heard. */
  visible(s: Squadron, jd: number) {
    return this.picture(jd).seen.has(s.id);
  }

  overlay(canvas: HTMLCanvasElement, select: (id: string) => void): MapOverlay {
    const c = canvas.getContext('2d')!;
    const hits: { id: string; x: number; y: number }[] = [];
    return {
      pick: (x, y) => {
        let best = 16;
        let id: string | null = null;
        for (const hit of hits) {
          const d = Math.hypot(hit.x - x, hit.y - y);
          if (d < best) [best, id] = [d, hit.id];
        }
        if (id) select(id);
        return !!id;
      },
      draw: (w, h, project, visible, jd) => {
        const ratio = Math.min(devicePixelRatio, 2);
        if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
          canvas.width = Math.round(w * ratio);
          canvas.height = Math.round(h * ratio);
        }
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        c.clearRect(0, 0, w, h);
        hits.length = 0;
        if (!visible) return;
        const { tracks, seen, observer } = this.picture(jd);
        this.drawIncidents(c, jd, w, project);
        this.drawRaids(c, jd, w, project);
        if (observer && this.escorted) this.drawEscorted(c, this.escorted, observer, project);
        // Courses first, so markers sit on top of every line.
        for (const t of tracks) {
          if (t.status.kind !== 'transit' || t.squadron.id !== this.selected || !seen.has(t.squadron.id)) continue;
          this.drawCourse(c, t.status.leg, project);
        }
        for (const t of tracks) {
          const how = seen.get(t.squadron.id);
          if (t.status.kind !== 'transit' || !how) continue;
          const p = project(t.position);
          if (!p) continue;
          const leg = t.status.leg;
          const ahead = project(ForceSchedule.proxyKm(leg, Math.min(leg.arrive, jd + 0.2 * (leg.arrive - leg.depart))));
          const angle = ahead && (ahead[0] !== p[0] || ahead[1] !== p[1]) ? Math.atan2(ahead[1] - p[1], ahead[0] - p[0]) : 0;
          const known = how === 'Transponder';
          const color = known ? FACTION_COLOR[t.squadron.faction] : UNKNOWN;
          const active = t.squadron.id === this.selected;
          hits.push({ id: t.squadron.id, x: p[0], y: p[1] });
          c.fillStyle = '#061322e6';
          c.strokeStyle = active ? SELECTED : color;
          c.lineWidth = active ? 1.6 : 1;
          c.beginPath();
          if (known) c.arc(p[0], p[1], active ? 15 : 11, 0, 2 * Math.PI);
          else {
            // A sensor contact without a name: a diamond, never a flag.
            const r = active ? 14 : 10;
            c.moveTo(p[0], p[1] - r);
            c.lineTo(p[0] + r, p[1]);
            c.lineTo(p[0], p[1] + r);
            c.lineTo(p[0] - r, p[1]);
            c.closePath();
          }
          c.fill();
          c.stroke();
          if (known) paintHull(c, displayDesign(t.squadron.ships[0].hull), color, p[0], p[1], angle, active ? 26 : 19);
          c.font = '500 11px "Geist Variable",sans-serif';
          c.fillStyle = TEXT;
          c.textBaseline = 'middle';
          const label = known ? `${t.squadron.name}  ×${t.squadron.ships.length}` : 'Unknown contact';
          // Near the right edge the label goes on the left, so it is never cut off.
          const gap = active ? 20 : 15;
          const left = p[0] + gap + c.measureText(label).width > w - 6;
          c.textAlign = left ? 'right' : 'left';
          c.fillText(label, p[0] + (left ? -gap : gap), p[1]);
          c.textAlign = 'left';
        }
      },
    };
  }

  /** A ring and the crew's name at a port raided in the last few days, fading as it ages. */
  private drawRaids(c: CanvasRenderingContext2D, jd: number, w: number, project: (km: number[]) => [number, number] | null) {
    const marked = new Set<string>();
    for (const raid of this.raids.recent(jd, RAID_MARK_DAYS)) {
      if (marked.has(raid.port)) continue;
      marked.add(raid.port);
      const p = project(this.watch.bodyKm(PORTS[raid.port].bodyId, jd));
      if (!p) continue;
      const age = (jd - raid.jd) / RAID_MARK_DAYS;
      c.save();
      c.globalAlpha = 1 - 0.6 * age;
      c.strokeStyle = RAID;
      c.lineWidth = 1.4;
      c.setLineDash([3, 4]);
      c.beginPath();
      c.arc(p[0], p[1], 22, 0, 2 * Math.PI);
      c.stroke();
      c.setLineDash([]);
      c.font = '500 11px "Geist Variable",sans-serif';
      c.fillStyle = TEXT;
      c.textBaseline = 'middle';
      const label = `Raid · ${raid.crew.name}`;
      const left = p[0] + 28 + c.measureText(label).width > w - 6;
      c.textAlign = left ? 'right' : 'left';
      c.fillText(label, p[0] + (left ? -28 : 28), p[1] - 18);
      c.restore();
    }
  }

  /**
   * A blockade, as a square drawn round the port in the blockading side's
   * colour for as long as it holds; a boarding or a shot, as a short-lived
   * square that fades. Every mark is labelled, never colour alone.
   */
  private drawIncidents(
    c: CanvasRenderingContext2D,
    jd: number,
    w: number,
    project: (km: number[]) => [number, number] | null,
  ) {
    const marks = new Map<string, { label: string; color: string; alpha: number; solid: boolean }>();
    for (const b of this.incidents.blockades(jd))
      marks.set(b.port, {
        label: `Blockade · ${FACTION_SHORT[b.by]}`,
        color: FACTION_COLOR[b.by],
        alpha: 1,
        solid: true,
      });
    for (const x of this.incidents.recent(jd, INCIDENT_MARK_DAYS)) {
      if (marks.has(x.port) || (x.kind !== 'boarding' && x.kind !== 'shots')) continue;
      marks.set(x.port, {
        label: `${x.kind === 'shots' ? 'Shots fired' : 'Boarding'} · ${FACTION_SHORT[x.by]}`,
        color: FACTION_COLOR[x.by],
        alpha: 1 - (0.6 * (jd - x.jd)) / INCIDENT_MARK_DAYS,
        solid: false,
      });
    }
    // While a campaign is on, each front's port carries a bar: Halden's share of it, then Occator's.
    if (campaignAt(jd)) {
      const holds = this.war.holdsAt(jd);
      for (const id of FRONT_IDS) {
        const p = project(this.watch.bodyKm(PORTS[FRONTS[id].port].bodyId, jd));
        if (!p) continue;
        const hold = holds[id] / 100;
        const [x, y] = [p[0] - 27, p[1] + 34];
        c.save();
        c.fillStyle = FACTION_COLOR.halden;
        c.fillRect(x, y, 54 * hold - 1, 4);
        c.fillStyle = FACTION_COLOR.occator;
        c.fillRect(x + 54 * hold + 1, y, 54 * (1 - hold) - 1, 4);
        c.font = '500 10px "Geist Variable",sans-serif';
        c.fillStyle = TEXT;
        c.textBaseline = 'middle';
        c.textAlign = 'left';
        c.fillText(`Front · H ${Math.round(holds[id])} · O ${100 - Math.round(holds[id])}`, x, y + 13);
        c.restore();
      }
    }
    for (const [port, m] of marks) {
      const p = project(this.watch.bodyKm(PORTS[port as keyof typeof PORTS].bodyId, jd));
      if (!p) continue;
      c.save();
      c.globalAlpha = m.alpha;
      c.strokeStyle = m.color;
      c.lineWidth = m.solid ? 1.6 : 1.2;
      if (!m.solid) c.setLineDash([4, 3]);
      c.strokeRect(p[0] - 27, p[1] - 27, 54, 54);
      c.setLineDash([]);
      c.font = '500 11px "Geist Variable",sans-serif';
      c.fillStyle = TEXT;
      c.textBaseline = 'middle';
      const left = p[0] + 32 + c.measureText(m.label).width > w - 6;
      c.textAlign = left ? 'right' : 'left';
      c.fillText(m.label, p[0] + (left ? -32 : 32), p[1] + 20);
      c.restore();
    }
  }

  /** The escorted ship, a little behind the captain's own. */
  private drawEscorted(
    c: CanvasRenderingContext2D,
    ship: Escorted,
    observer: Vec3,
    project: (km: number[]) => [number, number] | null,
  ) {
    const p = project(observer);
    if (!p) return;
    const x = p[0] - 18;
    const y = p[1] + 16;
    const color = FACTION_COLOR[ship.faction];
    c.fillStyle = '#061322e6';
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(x, y, 10, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
    paintHull(c, displayDesign(ship.hull), color, x, y, 0, 17);
    c.font = '500 11px "Geist Variable",sans-serif';
    c.fillStyle = TEXT;
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    c.fillText(`${ship.name} · escorted`, x - 15, y);
    c.textAlign = 'left';
  }

  private drawCourse(c: CanvasRenderingContext2D, leg: LegRun, project: (km: number[]) => [number, number] | null) {
    const course = this.plotter.course(leg);
    c.save();
    c.strokeStyle = SELECTED;
    c.lineWidth = 1.4;
    c.beginPath();
    let pen = false;
    // Project many points of the estimate too: on a logarithmic map a straight line bends.
    const points = course
      ? course.samples.map((s) => s.position)
      : Array.from({ length: 33 }, (_, k) => ForceSchedule.proxyKm(leg, leg.depart + ((leg.arrive - leg.depart) * k) / 32));
    if (!course) c.setLineDash([5, 6]);
    for (const point of points) {
      const p = project(point);
      if (!p) {
        pen = false;
        continue;
      }
      if (pen) c.lineTo(p[0], p[1]);
      else c.moveTo(p[0], p[1]);
      pen = true;
    }
    c.globalAlpha = course ? 0.9 : 0.6;
    c.stroke();
    c.restore();
  }

  dispose() {
    this.plotter.dispose();
  }
}
