// The powers' ships on /living: where they are this frame, what the player
// can see of them, which legs the planner flies, and how they are drawn.
import type { MapOverlay } from '~/engine';
import { paintHull } from '~/engine/hull-view';
import type { Vec3 } from '~/lib/astro/kepler';
import type { Course } from '~/lib/flight/navigation';
import { displayDesign } from '~/lib/flight/registry';
import type { Signal } from '~/lib/flight/sensors';
import { FACTION_COLOR, ForceSchedule, SQUADRON_BY_ID, type LegRun, type Squadron } from '~/lib/world/forces';
import { PORTS, type PortId } from '~/lib/world/ports';
import { PLAYER_SIGNAL, type Seen, type Track, Watch, legOrder, plottable } from '~/lib/world/watch';

export type Plot = 'plotted' | 'plotting' | 'failed' | 'estimated';

const COURSE_LIMIT = 40;
const UNKNOWN = '#ffb454';
const SELECTED = '#7deaff';
const TEXT = '#c9d6e3';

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
 * One per page. `observerPort` says where the player's ship is docked; in
 * flight there is none yet (phase 2), and dark ships stay unseen.
 */
export class LivingForces {
  readonly schedule = new ForceSchedule();
  readonly watch = new Watch(this.schedule);
  readonly plotter = new Plotter();
  selected: string | null = null;
  private last: Picture | null = null;

  constructor(
    private readonly observerPort: () => PortId | null,
    onChange: () => void = () => {},
  ) {
    this.plotter.onChange = () => {
      this.last = null;
      onChange();
    };
  }

  private observerKm(jd: number) {
    const port = this.observerPort();
    return port ? this.watch.bodyKm(PORTS[port].bodyId, jd) : null;
  }

  /** Everyone at `jd`, and what the player sees. Repeated calls at one date cost nothing. */
  picture(jd: number): Picture {
    if (this.last?.jd === jd) return this.last;
    const tracks = this.watch.tracks(jd, (leg) => this.plotter.course(leg));
    const observer = this.observerKm(jd);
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
    if (this.observerPort()) legs.push(...this.watch.nearLegs(jd, (t) => this.observerKm(t)!));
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
        const { tracks, seen } = this.picture(jd);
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
