import type { TrafficLayer } from './index';
import type { TrafficView } from './trade-chart';
import { berth } from '../lib/economy/traffic';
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
): Pick<TrafficLayer, 'draw' | 'pick'> {
  const c = canvas.getContext('2d')!;
  const gravity = new Propagator(livingSol, session.epoch);
  const hits: { id: number; x: number; y: number }[] = [];

  return {
    pick(x, y) {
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
      const captain = playerId ? session.ships[playerId - 1] : null;
      gravity.seek(session.time);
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
      if (captain && !captain.course) {
        const point = project(berth(gravity, captain.from, session.time).position);
        if (point) {
          const [x, y] = point;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - 25, y - 24);
          c.strokeStyle = '#89e3ff';
          c.stroke();
          paintHull(c, { hull: captain.hull, load: captain.tonnes }, '#89e3ff', x - 25, y - 24, -0.6, 32);
          hits.push({ x: x - 25, y: y - 24, id: captain.id });
        }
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
        c.strokeStyle = selected ? '#7deaff' : '#80caff73';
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
        const active = s.id === session.selected || s.id === playerId;
        const color = s.id === playerId ? '#89e3ff' : registry[s.hull].paint;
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
    },
  };
}
