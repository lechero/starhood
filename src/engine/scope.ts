import type { FlightSnapshot } from './flight';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { PD_RANGE } from '../lib/flight/defense';
import { subtract } from '../lib/flight/propagator';

export const ranges = [5000, 10000, 20000, 40000, 80000, 160000, 500000, 3000000, 6000000];

export function bearing(origin: Vec3, fix: Vec3) {
  const [x, y] = subtract(fix, origin);
  return String((360 + Math.round((360 * Math.atan2(x, y)) / TAU)) % 360).padStart(3, '0') + '°';
}

type Point = [number, number];

export function drawScope(canvas: HTMLCanvasElement, s: FlightSnapshot, radius: number) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const hits: { x: number; y: number; number: number }[] = [];
  if (w < 10 || h < 10) return hits;
  const pixel = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * pixel) || canvas.height !== Math.round(h * pixel)) {
    canvas.width = Math.round(w * pixel);
    canvas.height = Math.round(h * pixel);
  }
  const c = canvas.getContext('2d')!;
  c.setTransform(pixel, 0, 0, pixel, 0, 0);
  c.clearRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  const size = Math.min(w, h);
  const r = Math.max(12, Math.min(size / 2 - (size > 320 ? 32 : 22), h / 2 - (w < 440 ? 43 : 32)));
  const k = r / radius;
  const self = s.state.position;
  const point = (p: Vec3): Point => [(p[0] - self[0]) * k, (self[1] - p[1]) * k];
  const arc = (x: number, y: number, d: number, stroke: string, fill?: string | CanvasGradient) => {
    c.beginPath();
    c.arc(x, y, d, 0, TAU);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    c.strokeStyle = stroke;
    c.stroke();
  };
  const path = (color: string, ...points: Point[]) => {
    c.beginPath();
    for (const p of points) c.lineTo(...p);
    c.strokeStyle = color;
    c.stroke();
  };
  const polar = (angle: number, length: number): Point => [Math.sin(angle) * length, -Math.cos(angle) * length];
  const font = (size: number) => size + 'px "Geist Mono Variable",monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const wash = c.createRadialGradient(0, 0, 0, 0, 0, r);
  wash.addColorStop(0, '#0e3639');
  wash.addColorStop(0.8, '#082325');
  wash.addColorStop(1, '#0b3031');
  arc(0, 0, r, '#459184', wash);
  c.save();
  c.clip();
  for (const { body, position } of s.bodies) {
    const [x, y] = point(position),
      d = body.radiusKm * k;
    if (d < 5 || Math.hypot(x, y) > r + d) continue;
    const edge = c.createRadialGradient(x, y, 0, x, y, d);
    edge.addColorStop(0, '#081921');
    edge.addColorStop(0.92, '#0a1e2b');
    edge.addColorStop(1, '#163843');
    arc(x, y, d, '#51909280', edge);
    c.fillStyle = '#77999f';
    c.font = font(10);
    if (d > 22) c.fillText(body.name.toUpperCase(), x, y);
  }
  c.setLineDash([2, 5]);
  for (let i = 0; i < 24; i++) path(i % 6 ? '#549b9050' : '#6dc1afaa', [0, 0], polar((i * TAU) / 24, r));
  c.setLineDash([]);
  for (let i = 1; i < 5; i++) arc(0, 0, (i * r) / 5, '#4e968b66');
  if (s.combat.defense.ready) arc(0, 0, k * PD_RANGE, '#7ae6ff88', '#6cdff913');
  const angle = ((s.fleetTime % 180) * TAU) / 180 - 0.76;
  const sweep = c.createConicGradient(angle - Math.PI / 2, 0, 0);
  sweep.addColorStop(0, '#56eeb800');
  sweep.addColorStop(0.83, '#56eeb800');
  sweep.addColorStop(1, '#56eeb836');
  arc(0, 0, r, '#86e8cb33', sweep);
  path('#62d8ae99', [0, 0], polar(angle, r));
  if (s.sensors.lastPulse !== null && s.fleetTime - s.sensors.lastPulse < 90) {
    arc(0, 0, r * (0.08 + (0.92 * (s.fleetTime - s.sensors.lastPulse)) / 90), '#9de9ff');
  }
  for (const v of s.ships) {
    if (!v.hull || v.id === s.selected) continue;
    const [x, y] = point(v.position);
    if (s.cover.includes(v.id)) arc(x, y, k * PD_RANGE, '#8de6ed54');
    c.save();
    c.translate(x, y);
    c.rotate(-v.heading);
    path(v.colour, [-5, -4], [5, 0], [-5, 4], [-5, -4]);
    c.restore();
  }
  for (const m of s.combat.missiles) {
    const color = m.incoming ? '#ff8b67' : m.kind === 'mac' ? '#ffdb86' : '#78e3ff';
    const [x, y] = point(m.position);
    const trail = m.trail.slice(-16).map((p) => point(p.position));
    c.lineWidth = 1.6;
    path(color + 'bc', ...trail);
    arc(x, y, 3, color, 'white');
    c.lineWidth = 1;
  }
  for (const event of s.combat.events) {
    const age = s.fleetTime - event.time;
    if (!event.impact || age > 55) continue;
    c.globalAlpha = 1 - age / 55;
    const p = point(event.impact.position);
    if (event.beam) path('#feefd0', point(event.beam), p);
    arc(...p, 4 + age * 0.3, '#ffb88e', '#ffad7b66');
  }
  c.globalAlpha = 1;
  c.restore();
  c.font = font(size < 350 ? 9 : 11);
  for (let i = 0; i < 120; i++) {
    const a = (TAU * i) / 120;
    path(i % 5 ? '#37716c' : '#82bfad', polar(a, r + 2), polar(a, r + (i % 5 ? 5 : 9)));
    if (i % 10 === 0 && (size >= 270 || i % 30 === 0)) {
      c.fillStyle = i % 30 ? '#70a99e' : '#afffe7';
      c.fillText(String(i * 3).padStart(3, '0'), ...polar(a, r + (size > 320 ? 20 : 15)));
    }
  }
  // Draw only fleet reports. Offset the touch labels of tight formations,
  // leaving true contact positions and the selected bearing line in place.
  const reports = [...s.hostiles].sort(
    (a, b) => Number(b.number === s.combat.target) - Number(a.number === s.combat.target),
  );
  for (const t of reports) {
    const p = point(t.position);
    const distance = Math.hypot(...p);
    const selected = t.number === s.combat.target;
    if (distance > r && !selected) continue;
    const [x, y] = p.map((v) => v * Math.min(1, r / Math.max(1, distance)));
    const color = t.live ? '#ff8b78' : '#ffc179';
    if (selected) {
      c.setLineDash([5, 4]);
      path(color, [0, 0], [x, y]);
      c.setLineDash([]);
      arc(x, y, 13, color, color + '22');
    }
    c.beginPath();
    c.moveTo(x, y - 6);
    c.lineTo(x + 5, y);
    c.lineTo(x, y + 6);
    c.lineTo(x - 5, y);
    c.closePath();
    c.strokeStyle = color;
    c.stroke();
    if (t.live) {
      c.fillStyle = color;
      c.fill();
    }
    let label: Point | undefined;
    for (let i = 0; i < 36; i++) {
      const [a, b] = polar((TAU * i) / 12, 31 + Math.floor(i / 12) * 30);
      const u = x + a,
        v = y + b;
      if (Math.abs(u) > w / 2 - 21 || Math.abs(v) > h / 2 - 25 || Math.hypot(u, v) < 28) continue;
      if (
        reports.some((other) => {
          const [a, b] = point(other.position);
          return Math.abs(u - a) < 22 && Math.abs(v - b) < 17;
        })
      )
        continue;
      if (hits.every((hit) => Math.abs(hit.x - u) > 40 || Math.abs(hit.y - v) > 32)) {
        label = [u, v];
        break;
      }
    }
    if (!label) continue;
    const [u, v] = label;
    path(color + '99', [x, y], label);
    c.fillStyle = selected ? color : '#091c21';
    c.beginPath();
    c.roundRect(u - 17, v - 11, 34, 22, 4);
    c.fill();
    c.strokeStyle = color;
    c.stroke();
    c.fillStyle = selected ? '#2d100f' : color;
    c.font = font(12);
    c.fillText('H' + t.number, u, v);
    hits.push({ x: u, y: v, number: t.number });
  }
  c.save();
  c.rotate(-s.heading);
  path('#a3ffff', [10, 0], [-7, 6], [-4, 0], [-7, -6], [10, 0]);
  c.fillStyle = '#c9fff6';
  c.fill();
  c.restore();
  return hits;
}
