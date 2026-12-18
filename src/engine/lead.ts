import type { Vec3 } from '../lib/astro/kepler';
import { forecastPath, type Prediction } from '../lib/flight/prediction';
import { subtract } from '../lib/flight/propagator';
import type { FlightSnapshot } from './flight';

type Pixel = [number, number];

function stroke(c: CanvasRenderingContext2D, path: Pixel[], color: string, width: number, dash: number[]) {
  c.beginPath();
  for (const [x, y] of path) c.lineTo(x, y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.setLineDash(dash);
  c.stroke();
  c.setLineDash([]);
}

export function approachPath(c: CanvasRenderingContext2D, points: Pixel[], color: string) {
  if (points.length < 2) return;
  c.save();
  stroke(c, points, color + '33', 7, []);
  stroke(c, points, color, 2, []);
  const [x, y] = points.at(-1)!;
  c.translate(x, y);
  c.strokeStyle = color;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(0, 0, 9, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = color;
  c.fillRect(-2, -2, 4, 4);
  c.restore();
}

export function leadPath(
  c: CanvasRenderingContext2D,
  p: Prediction,
  project: (v: Vec3) => Pixel,
  duration: number,
  selected: boolean,
  label: string,
  minimumRadius = 0,
) {
  const points: Pixel[] = [];
  for (const v of forecastPath(p, duration)) {
    if (Math.hypot(...v) < minimumRadius) break;
    points.push(project(v));
  }
  if (points.length < 2) return;
  const [x, y] = points.at(-1)!;
  const span = Math.hypot(points[0][0] - x, points[0][1] - y);
  if (span < 6) return;
  c.save();
  const color = selected ? '#ffcd76' : '#ffb485ab';
  stroke(c, points, color, selected ? 1.9 : 1.35, [5, 5]);
  c.translate(x, y);
  c.rotate(Math.PI / 4);
  c.strokeStyle = color;
  c.strokeRect(-4, -4, 8, 8);
  c.rotate(-Math.PI / 4);
  if (selected && points.length === 37 && span > 44) {
    c.font = '500 10px "Geist Mono Variable",monospace';
    const right = x >= points[0][0];
    const dx = right ? 12 : -12;
    c.textAlign = right ? 'left' : 'right';
    c.textBaseline = 'middle';
    c.lineWidth = 4;
    c.strokeStyle = '#050d19';
    c.strokeText(label, dx, -12);
    c.fillStyle = color;
    c.fillText(label, dx, -12);
  }
  c.restore();
}

export function drawForecast(
  c: CanvasRenderingContext2D,
  s: FlightSnapshot,
  base: Vec3,
  project: (v: Vec3) => Pixel,
  show: boolean,
) {
  if (s.preview || s.appending) return;
  const body = s.bodies.find((b) => b.body.id === s.reference)!;
  const centre = subtract(body.position, base);
  const local = ([x, y, z]: Vec3) => project([x + centre[0], y + centre[1], z + centre[2]]);
  const preview = s.interceptDraft?.course;
  const active = preview ?? (s.course?.intercept ? s.course : null);
  for (const report of s.observations) {
    const locked = report.number === s.combat.target;
    if (!report.prediction || (!show && !(preview && locked))) continue;
    const planned = active?.intercept?.number === report.number;
    const dt = planned ? active!.arrival - s.fleetTime : 600;
    if (dt > 0)
      leadPath(
        c,
        report.prediction,
        local,
        dt,
        locked,
        'H' + report.number + '  +' + Math.round(dt / 60) + 'm',
        body.body.radiusKm,
      );
  }
  if (preview) {
    const path = preview.samples.map((p, i) => local(subtract(p.position, preview.originPath[i])));
    approachPath(c, path, '#71e6ff');
    const end = path.at(-1)!;
    const intercept = preview.intercept!;
    stroke(c, [end, local(intercept.predicted)], '#ffc77f', 1, [2, 4]);
  }
}
