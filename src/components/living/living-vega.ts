// Vega on /living: the frigate a navy lends its officer, drawn on the map
// where Sol's date puts her. In flight she is drawn on the course she flies,
// resumed from the career's trip; at a berth, beside her port.
import type { MapOverlay } from '~/engine';
import type { Vec3 } from '~/lib/astro/kepler';
import type { Course } from '~/lib/flight/navigation';
import { VEGA, type VegaLoan } from '~/lib/world/bridge';
import { FACTION_COLOR } from '~/lib/world/forces';
import { PORTS } from '~/lib/world/ports';
import { vegaCourse, vegaKm } from '~/lib/world/vega';

const TEXT = '#c9d6e3';

type Project = (km: number[]) => [number, number] | null;

/** The course behind a loan's trip, flown once per trip and kept. */
function courses() {
  let key = '';
  let course: Course | null = null;
  return (loan: VegaLoan) => {
    const trip = loan.trip;
    if (!trip) return null;
    const next = `${loan.epoch}:${trip.from}:${trip.to}:${trip.departure}:${trip.arrival}`;
    if (next !== key) {
      key = next;
      course = vegaCourse(loan);
    }
    return course;
  };
}

/**
 * Vega's overlay, on its own canvas. `loan` reads the career's loan for the
 * frame; `bodyKm` places a body at a date; a click on her calls `select`.
 */
export function vegaOverlay(
  canvas: HTMLCanvasElement,
  loan: () => VegaLoan | undefined,
  bodyKm: (bodyId: string, jd: number) => Vec3,
  select: () => void,
): MapOverlay {
  const c = canvas.getContext('2d')!;
  const courseOf = courses();
  let hit: [number, number] | null = null;
  return {
    pick: (x, y) => {
      if (!hit || Math.hypot(hit[0] - x, hit[1] - y) > 16) return false;
      select();
      return true;
    },
    draw: (w, h, project, visible, jd) => {
      const ratio = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, w, h);
      hit = null;
      const now = loan();
      if (!visible || !now) return;
      const color = FACTION_COLOR[now.navy];
      const course = courseOf(now);
      let at: [number, number] | null;
      let label: string;
      if (now.trip && course) {
        drawCourse(c, course, project, color);
        at = project(vegaKm(now, course, jd));
        label = `${VEGA} → ${PORTS[now.trip.to].name}`;
      } else {
        const port = now.dockedAt ?? now.trip?.from;
        if (!port) return;
        at = project(bodyKm(PORTS[port].bodyId, jd));
        // Beside the port, so the body's own marker stays clear.
        if (at) at = [at[0] + 14, at[1] - 14];
        label = `${VEGA} · berthed`;
      }
      if (!at) return;
      hit = at;
      drawMarker(c, at, color, label, w);
    },
  };
}

function drawCourse(c: CanvasRenderingContext2D, course: Course, project: Project, color: string) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = 1.4;
  c.globalAlpha = 0.75;
  c.setLineDash([2, 5]);
  c.beginPath();
  let pen = false;
  for (const sample of course.samples) {
    const p = project(sample.position);
    if (!p) {
      pen = false;
      continue;
    }
    if (pen) c.lineTo(p[0], p[1]);
    else c.moveTo(p[0], p[1]);
    pen = true;
  }
  c.stroke();
  c.restore();
}

/** A filled triangle, her own mark, with her name beside it: never colour alone. */
function drawMarker(c: CanvasRenderingContext2D, p: [number, number], color: string, label: string, w: number) {
  c.save();
  c.fillStyle = color;
  c.strokeStyle = '#061322';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(p[0], p[1] - 8);
  c.lineTo(p[0] + 7, p[1] + 6);
  c.lineTo(p[0] - 7, p[1] + 6);
  c.closePath();
  c.stroke();
  c.fill();
  c.font = '600 11px "Geist Variable",sans-serif';
  c.fillStyle = TEXT;
  c.textBaseline = 'middle';
  const left = p[0] + 14 + c.measureText(label).width > w - 6;
  c.textAlign = left ? 'right' : 'left';
  c.fillText(label, p[0] + (left ? -14 : 14), p[1]);
  c.restore();
}
