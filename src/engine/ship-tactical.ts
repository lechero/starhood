import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import type { Vec3 } from '../lib/astro/kepler';
import { PD_RANGE } from '../lib/flight/defense';
import { MISSILE_RANGE } from '../lib/flight/missile';
import { subtract } from '../lib/flight/propagator';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import { equipment, initialDesign } from '../lib/flight/shipyard';
import type { ShipStatus } from './ship-session';

export const vega = initialDesign(1);
export const HULL_RANGE = 400;
const gun = equipment(vega).gun;
export const rings = [
  { label: 'Sensor pulse', short: 'Pulse', km: PULSE_RANGE, color: '#b8a6ff', dash: [6, 4] },
  { label: 'Missiles', short: 'Missiles', km: MISSILE_RANGE, color: '#ffb46f', dash: [] },
  { label: 'Passive sensors', short: 'Passive', km: QUIET_RANGE, color: '#64ddff', dash: [] },
  { label: gun.name, short: 'MAC', km: gun.range, color: '#ff8287', dash: [4, 4] },
  { label: 'Point defense', short: 'PD', km: PD_RANGE, color: '#74f6c6', dash: [] },
] as const;

export const smooth = (t: number) => t * t * (3 - 2 * t);
export function toward(value: number, goal: number, step: number) {
  return value < goal ? Math.min(value + step, goal) : Math.max(value - step, goal);
}

// A bearing-preserving radial chart. Height above the ecliptic contributes to
// true slant range so the rings agree with sensors and weapons in 3D.
export function tacticalProjection(radius: number, reach: number, angle: number, linear: number) {
  // Keep the compass and ecliptic bearing fixed. Below the point-defense
  // ring, the same camera closes in until the hull fills most of the dial.
  const detail = smooth(Math.min(1, Math.max(0, Math.log(PD_RANGE / reach) / Math.log(PD_RANGE / HULL_RANGE))));
  const overview = PULSE_RANGE ** (1 - linear) * QUIET_RANGE ** linear;
  const proximity = Math.max(0, Math.min(1, Math.log(overview / reach) / Math.log(overview / PD_RANGE)));
  const marker = 0.32 - 0.12 * linear + (0.2 + 0.12 * linear) * proximity;
  const shipSize = Math.max(24, radius * (marker + (1.55 - marker) * detail));
  const inner = shipSize / 2 + radius * 0.012;
  const arrow = Math.min(radius * 0.93, inner + radius * 0.14);
  const scale = Math.log1p(reach / 500);
  const toPixels = (km: number) => radius * (((1 - linear) * Math.log1p(km / 500)) / scale + (linear * km) / reach);
  const project = ([x, y, z]: Vec3) => {
    const km = Math.hypot(x, y, z);
    const r = toPixels(km);
    const bearing = Math.atan2(x, y) + angle;
    return { x: r * Math.sin(bearing), y: -r * Math.cos(bearing), km, r };
  };
  return { radius, reach, angle, toPixels, project, inner, arrow, shipSize };
}

type Projection = ReturnType<typeof tacticalProjection>;
type Point = ReturnType<Projection['project']>;

export function dialRadius(width: number, height: number) {
  // Bearings take more space along the horizontal edges than the vertical ones.
  const compact = Math.min(199, width / 2 - 33, height / 2 - 25);
  return Math.max(40, compact, Math.min(width / 2 - 46, height / 2 - 36));
}

export function markerSize(bodyRadius: number, p: Point, radius: number) {
  return Math.min(radius * 0.105, Math.max(Math.min(radius * 0.05, 10), (bodyRadius * p.r) / Math.max(1, p.km)));
}

function courseTrack(ctx: CanvasRenderingContext2D, status: ShipStatus, dial: Projection) {
  const c = status.course;
  if (!c || status.state.elapsed >= c.arrival) return;
  const local = [c.origin, c.target].every((id) => id === 'earth' || id === 'moon');
  const start = local
    ? subtract(status.state.position, status.bodies.find((b) => b.body.id === 'earth')!.position)
    : status.state.position;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, dial.radius, 0, TAU);
  ctx.moveTo(dial.inner, 0);
  ctx.arc(0, 0, dial.inner, 0, TAU);
  ctx.clip('evenodd');
  ctx.beginPath();
  // Even a long transfer whose first sample falls off the dial has a bearing.
  ctx.moveTo(0, 0);
  for (let i = 0; i < c.samples.length; i++) {
    const sample = c.samples[i];
    if (sample.elapsed <= status.state.elapsed) continue;
    const pos = local ? subtract(sample.position, c.earthPath[i]) : sample.position;
    const p = dial.project(subtract(pos, start));
    ctx.lineTo(p.x, p.y);
    if (p.r > dial.radius * 1.1) break;
  }
  ctx.strokeStyle = '#a1edff';
  ctx.lineWidth = 1.6;
  ctx.shadowColor = '#36d1ff';
  ctx.shadowBlur = 6;
  if (status.planning) ctx.setLineDash([6, 5]);
  ctx.stroke();
  const end = c.samples.at(-1)!.position;
  const berth = dial.project(subtract(local ? subtract(end, c.earthPath.at(-1)!) : end, start));
  if (berth.r < dial.radius && berth.r > dial.inner) {
    ctx.beginPath();
    ctx.arc(berth.x, berth.y, 3, 0, TAU);
    ctx.fillStyle = '#b7f4ff';
    ctx.fill();
  }
  ctx.restore();
}

function drawDial(ctx: CanvasRenderingContext2D, dial: Projection, status: ShipStatus) {
  const { radius: r, angle } = dial;
  const small = r < 200;
  const polar = (a: number, d: number) => [d * Math.sin(a), -d * Math.cos(a)] as const;
  const line = (a: number, start: number, end: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(...polar(a, start));
    ctx.lineTo(...polar(a, end));
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const arc = (d: number, color: string) => {
    ctx.beginPath();
    ctx.arc(0, 0, d, 0, TAU);
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = (small ? '10' : '12') + 'px "Geist Mono Variable",monospace';
  const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  wash.addColorStop(0, '#1d91d400');
  wash.addColorStop(0.42, '#15578724');
  wash.addColorStop(0.96, '#23538c12');
  wash.addColorStop(1, '#558feb24');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = wash;
  ctx.fill();
  arc(r + 4, '#86c7ff40');
  for (let i = 0; i < 120; i++) {
    const a = angle + (i * TAU) / 120;
    const major = i % 15 === 0;
    line(a, r + 4, r + (major ? (small ? 8 : 12) : i % 5 === 0 ? 9 : 7), major ? '#b4ddff' : '#8fc5f075');
    if (!major) continue;
    line(a, dial.inner, r, '#88bfe434');
    if (r > 95 && (!small || i % 30 === 0)) {
      ctx.fillStyle = '#bad0e6';
      const d = r + (small ? 18 : 28);
      const b = String(i * 3).padStart(3, '0') + '°';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#06101d';
      ctx.strokeText(b, ...polar(a, d));
      ctx.fillText(b, ...polar(a, d));
      ctx.lineWidth = 1;
    }
  }
  for (const ring of rings) {
    const d = dial.toPixels(ring.km);
    if (d > r + 0.5 || d < dial.inner) continue;
    ctx.setLineDash([...ring.dash]);
    ctx.lineWidth = 1.3;
    arc(d, ring.color + 'd4');
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) line(angle + (i * Math.PI) / 2, d - 3, d + 3, ring.color);
  }
  courseTrack(ctx, status, dial);
  const heading = angle + Math.PI / 2 - status.heading;
  line(heading, dial.inner + r * 0.02, dial.arrow, '#def7ffb0');
  ctx.save();
  ctx.rotate(heading);
  ctx.translate(0, -dial.arrow);
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.lineTo(0, -4);
  ctx.lineTo(4, 3);
  ctx.strokeStyle = '#def7ff';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
  return heading;
}

export function scopeContext(canvas: HTMLCanvasElement, ratio: number) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, (w * ratio) / 2, (h * ratio) / 2);
  ctx.clearRect(-w / 2, -h / 2, w, h);
  return ctx;
}

export function drawTactical(ctx: CanvasRenderingContext2D, dial: Projection, s: ShipStatus) {
  const w = ctx.canvas.clientWidth,
    h = ctx.canvas.clientHeight;
  const heading = drawDial(ctx, dial, s);
  const r = dial.radius;
  const small = r < 200;
  const height = small ? 16 : 20;
  const obstacles = [
    { x: 0, y: 0, w: 2 * dial.inner, h: 2 * dial.inner },
    { x: Math.sin(heading) * dial.arrow, y: -Math.cos(heading) * dial.arrow, w: 10, h: 10 },
  ];
  const badge = (text: string, x: number, y: number, color: string) => {
    const width = ctx.measureText(text).width + 12;
    if (Math.abs(x) + width / 2 > w / 2 - 2 || Math.abs(y) > h / 2 - 12) return false;
    if (obstacles.some((o) => Math.abs(o.x - x) < (o.w + width) / 2 + 4 && Math.abs(o.y - y) < (o.h + height) / 2 + 2))
      return false;
    obstacles.push({ x, y, w: width, h: height });
    ctx.fillStyle = '#07111ef0';
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - height / 2, width, height, 5);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    return true;
  };
  for (const { body, position } of s.bodies) {
    const p = dial.project(subtract(position, s.state.position));
    if (p.r > r + 1) {
      if (body.id === s.target && s.course && s.state.elapsed < s.course.arrival) {
        const a = Math.atan2(p.x, -p.y);
        ctx.save();
        ctx.rotate(a);
        ctx.translate(0, -r);
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(-5, 5);
        ctx.lineTo(5, 5);
        ctx.fillStyle = '#b9eeff';
        ctx.fill();
        ctx.restore();
        if (r > 115) badge(body.name, Math.sin(a) * (r - 24), -Math.cos(a) * (r - 24), '#98edff');
      }
      continue;
    }
    if (p.r < dial.inner) continue;
    const size = markerSize(body.radiusKm, p, r);
    const locked = body.id === s.target;
    obstacles.push({ x: p.x, y: p.y, w: 2 * size, h: 2 * size });
    if (locked) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, size + 5, 0, TAU);
      ctx.strokeStyle = '#98edff';
      ctx.stroke();
    }
    const label = body.name + (small ? '' : '  ' + formatDistance(p.km / AU_KM));
    const color = locked ? '#9aeaff' : '#f1f6ff';
    const offset = size + 17;
    if (!badge(label, p.x, p.y + offset, color)) badge(label, p.x, p.y - offset, color);
  }
  // Stagger the labels and try alternate bearings as the planets cross them.
  if (r < 91) return;
  const bearings = [-30, 57, -125, 135, 180];
  for (const [i, ring] of rings.entries()) {
    const d = dial.toPixels(ring.km);
    if (d > r + 0.5 || d < dial.inner) continue;
    // Keep the label clear of the hull on compact displays. Try the short
    // name alone when a nearby world or the heading occupies the full width.
    const distance = Math.max(d, dial.inner + height / 2 + 3);
    const place = (text: string) =>
      [0, 45, -45, 90, -90, 180, 15, -15].some((offset) => {
        const a = ((bearings[i] + offset) * TAU) / 360;
        return badge(text, distance * Math.sin(a), -distance * Math.cos(a), ring.color);
      });
    if (r < 180 || !place(ring.short + '  ' + ring.km.toLocaleString('en-US') + ' km')) place(ring.short);
  }
}
