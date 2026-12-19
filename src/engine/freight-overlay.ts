import type { BeltLayer } from './belt-layer';
import type { IndustryLayer } from './industry-layer';
import type { TrafficLayer } from './index';
import type { TrafficView } from './trade-chart';
import { locationAt } from '../lib/economy/traffic';
import { paintHull } from './hull-view';
import { terminals } from '../lib/economy/traffic';
import { sampleCourse } from '../lib/flight/navigation';
import { Propagator } from '../lib/flight/propagator';
import { registry } from '../lib/flight/registry';
import { livingSol } from '../lib/world/system';

export function freightOverlay(
  canvas: HTMLCanvasElement,
  session: TrafficView,
  select: (id: number) => void,
  playerId?: number,
  industry?: IndustryLayer,
  belt?: BeltLayer,
): Pick<TrafficLayer, 'draw' | 'pick'> {
  const c = canvas.getContext('2d')!;
  const gravity = new Propagator(livingSol, session.epoch);
  const hits: { id: number; x: number; y: number }[] = [];

  return {
    pick(x, y) {
      if (industry?.view) return industry.pick(x, y);
      if (belt?.view) return belt.pick(x, y);
      if (belt?.pickSite(x, y)) return true;
      let distance = 18,
        id = 0;
      for (const hit of hits) {
        const d = Math.hypot(hit.x - x, hit.y - y);
        if (d < distance) {
          distance = d;
          id = hit.id;
        }
      }
      if (!id) return false;
      select(id);
      return true;
    },

    draw(w, h, project, visible) {
      const d = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
        canvas.width = Math.round(w * d);
        canvas.height = Math.round(h * d);
      }
      c.setTransform(d, 0, 0, d, 0, 0);
      c.clearRect(0, 0, w, h);
      hits.length = 0;
      if (!visible) return;
      const ships = session.ships.filter((s) => s.course);
      const atDock = new Map<number, number>();
      gravity.seek(session.time);
      if (belt?.view) {
        belt.draw(c, session.time, project);
        return;
      }
      if (industry?.view) {
        industry.draw(c, w, h, (index) => project(gravity.position(3 * gravity.layout.indexOf(terminals[index].body))));
        return;
      }
      // Outer docks can be on bodies absent from the explorer catalog.
      if (!playerId)
        for (const p of terminals.slice(5)) {
          const point = project(gravity.position(3 * gravity.layout.indexOf(p.body)));
          if (!point) continue;
          c.strokeStyle = '#8cbed7';
          c.lineWidth = 1;
          c.strokeRect(point[0] - 3, point[1] - 3, 6, 6);
          c.fillStyle = '#badbf2';
          c.font = '11px "Geist Variable",sans-serif';
          c.fillText(p.name, point[0] + 7, point[1] + 4);
        }
      for (const s of session.ships) {
        if (!s.owned || s.course || s.id === session.miningShip) continue;
        const point = project(locationAt(gravity, s, session.time).position);
        if (!point) continue;
        const index = atDock.get(s.from) ?? 0;
        atDock.set(s.from, index + 1);
        const angle = -2.35 + index * 2.4,
          radius = 40 + Math.sqrt(index) * 10;
        const x = point[0] + radius * Math.cos(angle),
          y = point[1] + radius * Math.sin(angle);
        c.beginPath();
        c.moveTo(...point);
        c.lineTo(x, y);
        c.strokeStyle = '#89e3ff';
        c.stroke();
        const active = s.id === session.selected;
        c.fillStyle = '#061322ec';
        c.beginPath();
        c.arc(x, y, active ? 18 : 13, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        paintHull(c, { hull: s.hull, load: s.tonnes }, registry[s.hull].paint, x, y, -0.6, active ? 32 : 22);
        hits.push({ x, y, id: s.id });
      }
      for (const s of ships) {
        const course = s.course!;
        const selected = s.id === session.selected;
        c.beginPath();
        let pen = false;
        for (let i = 0; i < course.samples.length; i += 6) {
          const p = project(course.samples[i].position);
          if (!p) {
            pen = false;
            continue;
          }
          if (pen) c.lineTo(...p);
          else c.moveTo(...p);
          pen = true;
        }
        c.strokeStyle = selected ? '#7deaff' : s.owned ? '#52c9ebbc' : '#80caff73';
        c.lineWidth = selected ? 1.7 : 1;
        c.stroke();
      }
      for (const s of ships) {
        const course = s.course!;
        const p = project(sampleCourse(course, session.time).position);
        const ahead = project(sampleCourse(course, Math.min(session.time + 300, course.arrival)).position);
        if (!p || !ahead) continue;
        const [x, y] = p;
        hits.push({ x, y, id: s.id });
        const active = s.id === session.selected;
        const color = s.owned ? '#89e3ff' : registry[s.hull].paint;
        c.fillStyle = '#061322ec';
        c.strokeStyle = active ? '#87eaff' : color;
        c.lineWidth = 1;
        c.beginPath();
        c.arc(x, y, active ? 17 : 11, 0, 2 * Math.PI);
        c.fill();
        c.stroke();
        paintHull(
          c,
          { hull: s.hull, load: s.tonnes },
          color,
          x,
          y,
          Math.atan2(ahead[1] - y, ahead[0] - x),
          active ? 30 : 19,
        );
      }
      belt?.drawSites(c, gravity.layout.jd, project);
    },
  };
}
