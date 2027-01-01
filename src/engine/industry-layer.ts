import type { Good } from '../lib/economy/traffic';
import type { IndustryFilter, IndustryReport, StationReport } from '../lib/world/industry';
import { PORTS, type PortId } from '../lib/world/ports';

export const cargoColor: Record<Good, string> = {
  Water: '#babec5',
  Propellant: '#b7a2ff',
  Metals: '#ff9d67',
  Machinery: '#ffd270',
  Food: '#79dfbd',
  Ore: '#ef95ba',
};
export interface IndustryView {
  report: IndustryReport;
  good: IndustryFilter;
  port: PortId | null;
}

type Point = [number, number];
type Tag = { x: number; y: number; w: number; h: number; id: PortId };
const silver = '#dad7cf',
  amber = '#ffb176';

export function dailyOutput(s: StationReport, good: IndustryFilter) {
  return s.lines.reduce(
    (sum, l) => sum + (l.status === 'running' && (good === 'All' || l.bin.good === good) ? 4 * l.output : 0),
    0,
  );
}

// A schematic link joins today's projected ports. Chevrons indicate
// direction, not a second representation of a ship's orbital position.
export class IndustryLayer {
  view: IndustryView | null = null;
  private hits: Tag[] = [];
  private reduced = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  constructor(private select: (id: PortId) => void) {}

  pick(x: number, y: number) {
    const tag = this.hits.find((t) => Math.abs(x - t.x) < t.w / 2 + 3 && Math.abs(y - t.y) < t.h / 2 + 4);
    if (!this.view || !tag) return false;
    this.select(tag.id);
    return true;
  }

  draw(c: CanvasRenderingContext2D, w: number, h: number, project: (index: number) => Point | null) {
    this.hits = [];
    if (!this.view) return;
    const { report, port, good } = this.view;
    const small = w < 560;
    const points = new Map(report.stations.map((s) => [s.id, project(s.index)]));
    c.save();
    c.fillStyle = '#0e101448';
    c.fillRect(0, 0, w, h);
    // Earth and the Moon can share a pixel at system scale. Offset the
    // lunar symbol with a dotted leader so short hauls still have direction.
    const earth = points.get('highport'),
      moon = points.get('shackleton');
    if (
      earth &&
      moon &&
      Math.hypot(earth[0] - moon[0], earth[1] - moon[1]) < 62 &&
      (good === 'All' || report.stations.find((s) => s.id === 'shackleton')?.bins.some((b) => b.good === good))
    ) {
      const p: Point = [earth[0] + (earth[0] > w - 100 ? -56 : 56), earth[1] + (earth[1] > h - 75 ? -30 : 30)];
      c.setLineDash([2, 4]);
      c.beginPath();
      c.moveTo(...moon);
      c.lineTo(...p);
      c.strokeStyle = '#aaaeb58c';
      c.lineWidth = 1;
      c.stroke();
      c.setLineDash([]);
      points.set('shackleton', p);
      c.fillStyle = '#eceae5';
      c.beginPath();
      c.arc(...p, 3, 0, Math.PI * 2);
      c.fill();
    }
    // Aggregate concurrent deliveries on the same lane and commodity.
    const lanes = new Map<string, { from: PortId; to: PortId; cargo: Good; weight: number }>();
    for (const f of report.flows) {
      if (good !== 'All' && f.good !== good) continue;
      const { from, to } = f.plan,
        key = [from, to, f.good].join('/');
      const prev = lanes.get(key);
      if (prev) prev.weight += f.tonnes;
      else lanes.set(key, { from, to, cargo: f.good, weight: f.tonnes });
    }
    const phase = this.reduced?.matches ? 0 : performance.now() / 3900;
    const pathPoints: Point[] = [];
    for (const { from, to, cargo, weight } of lanes.values()) {
      const a = points.get(from),
        b = points.get(to);
      if (!a || !b) continue;
      const color = cargoColor[cargo];
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        d = Math.hypot(dx, dy);
      const bend = d < 25 ? 0 : Math.min(0.33, 145 / d);
      const mx = (a[0] + b[0]) / 2 - dy * bend,
        my = (a[1] + b[1]) / 2 + dx * bend;
      const strong = !port || port === from || port === to;
      c.globalAlpha = strong ? 1 : 0.18;
      c.beginPath();
      c.moveTo(...a);
      c.quadraticCurveTo(mx, my, ...b);
      const stroke = 1 + Math.min(3, Math.sqrt(weight) / 3.3);
      c.strokeStyle = color + '20';
      c.lineWidth = stroke + 6;
      c.stroke();
      c.strokeStyle = color + 'c0';
      c.lineWidth = stroke;
      c.stroke();
      if (strong && lanes.size < 20)
        for (let k = 1; k < 10; k++) {
          const t = k / 10,
            r = 1 - t;
          pathPoints.push([r * r * a[0] + 2 * r * t * mx + t * t * b[0], r * r * a[1] + 2 * r * t * my + t * t * b[1]]);
        }
      const count = Math.max(1, Math.min(6, Math.ceil(d / 155)));
      for (let i = 0; i < count && d > 30; i++) {
        const t = (i + (phase % 1)) / count,
          r = 1 - t;
        const x = r * r * a[0] + 2 * r * t * mx + t * t * b[0],
          y = r * r * a[1] + 2 * r * t * my + t * t * b[1];
        c.save();
        c.translate(x, y);
        c.rotate(Math.atan2(r * (my - a[1]) + t * (b[1] - my), r * (mx - a[0]) + t * (b[0] - mx)));
        c.beginPath();
        c.moveTo(-5, -4);
        c.lineTo(3, 0);
        c.lineTo(-5, 4);
        c.lineWidth = 4;
        c.strokeStyle = '#121418';
        c.stroke();
        c.lineWidth = 2;
        c.strokeStyle = color;
        c.stroke();
        c.restore();
      }
    }
    c.globalAlpha = 1;
    const obstacles: Tag[] = [];
    const visible = report.stations.filter((s) => {
      const p = points.get(s.id);
      if (!p || p[0] < 0 || p[0] > w || p[1] < 0 || p[1] > h) return false;
      obstacles.push({ x: p[0], y: p[1], w: 22, h: 22, id: s.id });
      return good === 'All' || s.bins.some((b) => b.good === good) || s.id === port;
    });
    const tags = visible.map((s) => {
      const [x, y] = points.get(s.id)!;
      const focus = s.id === port;
      const deficit = s.deficits.reduce((sum, d) => sum + (good === 'All' || d.good === good ? d.needed : 0), 0);
      const output = dailyOutput(s, good);
      const name = PORTS[s.id].name.split(' ')[0];
      const lines = s.lines.filter((l) => good === 'All' || l.bin.good === good);
      const text = output
        ? '+' + output + ' t/d'
        : lines.some((l) => l.status === 'starved')
          ? 'Paused'
          : lines.length
            ? 'Full'
            : '';
      const need = deficit ? '−' + deficit + ' t' : '';
      const tw = small ? 85 : 106,
        th = small ? 36 : 40;
      // Try both sides of each anchor. Penalise overlaps before length.
      let lowest = Infinity,
        tag: Tag = { x, y, w: tw, h: th, id: s.id };
      for (const radius of [1, 1.8, 2.7, 3.8])
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          const tx = Math.max(tw / 2 + 5, Math.min(w - tw / 2 - 5, x + Math.cos(a) * (tw / 2 + 22) * radius));
          const ty = Math.max(th / 2 + 6, Math.min(h - th / 2 - 6, y + Math.sin(a) * (th / 2 + 24) * radius));
          const penalty = obstacles.reduce(
            (n, o) =>
              n +
              Math.max(0, (tw + o.w) / 2 + 5 - Math.abs(o.x - tx)) *
                Math.max(0, (th + o.h) / 2 + 4 - Math.abs(o.y - ty)),
            0,
          );
          let overlaps = 0;
          for (const [px, py] of pathPoints)
            if (Math.abs(px - tx) < tw / 2 + 3 && Math.abs(py - ty) < th / 2 + 4) overlaps++;
          const score = penalty * 50 + overlaps * 17 + Math.hypot(tx - x, ty - y) + i * 0.12;
          if (score < lowest) {
            lowest = score;
            tag = { x: tx, y: ty, w: tw, h: th, id: s.id };
          }
        }
      obstacles.push(tag);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(tag.x, tag.y);
      c.lineWidth = 1;
      c.strokeStyle = focus ? silver : '#b2b6bc90';
      c.stroke();
      c.beginPath();
      c.arc(x, y, focus ? 10 : 7, 0, Math.PI * 2);
      c.strokeStyle = focus ? silver : '#cdcbc5';
      c.stroke();
      return { tag, focus, name, text, need };
    });
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const { tag, focus, name, text, need } of tags) {
      this.hits.push(tag);
      const x = tag.x - tag.w / 2,
        y = tag.y - tag.h / 2;
      c.beginPath();
      c.roundRect(x, y, tag.w, tag.h, 7);
      c.fillStyle = focus ? '#2e3139f8' : '#131519ef';
      c.fill();
      c.strokeStyle = focus ? silver : '#585b63';
      c.lineWidth = focus ? 1.7 : 1;
      c.stroke();
      c.font = '600 ' + (small ? 11 : 12) + 'px "Geist Variable", sans-serif';
      c.fillStyle = focus ? silver : '#f5f5f3';
      c.fillText(name, x + 7, y + 11);
      c.font = '500 ' + (small ? 9 : 10) + 'px "Geist Mono Variable",monospace';
      c.fillStyle = silver;
      c.fillText(text || (!need ? 'Balanced' : ''), x + 7, y + tag.h - 9);
      if (need) {
        c.fillStyle = amber;
        const value = text ? need.split(' ')[0] : need;
        c.fillText(value, x + tag.w - 7 - c.measureText(value).width, y + tag.h - 9);
      }
    }
    this.hits.push(...obstacles.filter((o) => o.w === 22));
    c.restore();
  }
}
