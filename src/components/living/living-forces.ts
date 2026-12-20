// The powers' ships on /living, drawn: the picture itself (where they are,
// what the captain sees, which legs the planner flies) is lib/world's
// SolPicture, which /ship reads too.
import type { MapOverlay } from '~/engine';
import { paintHull } from '~/engine/hull-view';
import type { Vec3 } from '~/lib/astro/kepler';
import { type Class, displayDesign } from '~/lib/flight/registry';
import { FACTIONS, type FactionId } from '~/lib/world/factions';
import { FACTION_COLOR, ForceSchedule, SQUADRON_BY_ID, type LegRun } from '~/lib/world/forces';
import { FRONTS, FRONT_IDS, campaignAt } from '~/lib/world/claims-war';
import { PORTS } from '~/lib/world/ports';
import { SolPicture } from '~/lib/world/sol-picture';

export type { Plot } from '~/lib/world/sol-picture';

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

/**
 * One per page: the picture both pages share (sol-picture.ts), and how Living
 * Sol draws it. `observers` places the captain's ships whose sensors count:
 * the ship in hand first, then the lent ship while she is lent.
 */
export class LivingForces extends SolPicture {
  selected: string | null = null;
  escorted: Escorted | null = null;

  /** Hands the planner the legs that matter now: the one picked, then those near the captain's ships. */
  override promote(jd: number) {
    const picked = this.selected ? SQUADRON_BY_ID.get(this.selected) : undefined;
    const status = picked && this.schedule.status(picked, jd);
    super.promote(jd, status?.kind === 'transit' ? [status.leg] : []);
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

}
