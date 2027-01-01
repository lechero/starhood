import { Vector3 } from 'three';
import { spinAxis } from '../lib/astro/frames';
import type { Body } from '../lib/astro/types';
import type { Vec3 } from '../lib/astro/kepler';
import { FLYBY_ENTRY } from '../lib/flight/approach';
import type { Course } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import type { CourseFrame, CoursePoint } from './ship-course';
import type { DeckStatus } from './ship-ports';
import { labelSlots } from './label-slots';

// Face the encounter plane with the velocity at periapsis pointing right.
// One unit is the periapsis radius. This scale is entirely independent
// of the route camera, including the Sun–Earth rotating chart.
export function passPlot(c: Course, body: Body) {
  const pass = c.flyby;
  const approach = c.approach;
  const forecast: CoursePoint[] = [];
  let altitude: number, turn: number, side: number, offsets: Vec3[];
  let radial: Vector3, along: Vector3;
  if (pass && pass.body === body.id) {
    const i = pass.track.findIndex(p => p.elapsed === pass.closest);
    if (i < 1 || i + 1 >= pass.track.length) return;
    altitude = pass.altitude;
    turn = pass.turn;
    offsets = pass.track.map(p => p.offset);
    radial = new Vector3(...offsets[i]).normalize();
    const velocity = new Vector3(...subtract(offsets[i + 1], offsets[i - 1]));
    const normal = new Vector3().crossVectors(radial, velocity).normalize();
    side = normal.z < 0 ? -1 : 1;
    along = normal.cross(radial);
  } else if (approach?.kind === 'sling' && c.target === body.id) {
    altitude = approach.altitude;
    side = approach.retrograde ? -1 : 1;
    const e = approach.speed ** 2 - 1;
    turn = 2 * Math.asin(1 / e) * 180 / Math.PI;
    const pole = new Vector3(...spinAxis(body.poleRaDec, body.rotationHours)).multiplyScalar(side);
    const entry = subtract(c.samples.at(-1)!.position, c.targetPath.at(-1)!);
    radial = new Vector3(...entry).normalize().applyAxisAngle(pole, -FLYBY_ENTRY);
    along = pole.cross(radial);
    // The flight ends at entry. The dotted portion is the requested
    // two-body coast, never part of the transfer or its elapsed time.
    const end = Math.acos(((1 + e) / 4 - 1) / e);
    for (let i = 0; i <= 80; i++) {
      const f = FLYBY_ENTRY + i / 80 * (end - FLYBY_ENTRY);
      const r = (1 + e) / (1 + e * Math.cos(f));
      forecast.push({ x: Math.sin(f) * r, y: side * Math.cos(f) * r });
    }
    offsets = [];
    for (let i = c.samples.length - 1; i >= 0; i--) {
      const delta = subtract(c.samples[i].position, c.targetPath[i]);
      offsets.push(delta);
      if (Math.hypot(...delta) > 5 * (body.radiusKm + altitude)) break;
    }
    offsets.reverse();
  } else return;
  const radius = body.radiusKm + altitude;
  const project = (v: Vec3) => {
    const p = new Vector3(...v);
    return { x: along.dot(p) / radius, y: side * radial.dot(p) / radius };
  };
  const offset = (p: CoursePoint) => along.clone().multiplyScalar(p.x * radius)
    .addScaledVector(radial, side * p.y * radius).toArray();
  return { body, altitude, turn, side, radius, project, track: offsets.map(project), forecast,
    coast: forecast.map(offset) };
}

type Plot = NonNullable<ReturnType<typeof passPlot>>;
type Box = CoursePoint & { w: number; h: number };
const slots = labelSlots<[number, number]>();
const charts = new WeakMap<Course, Map<string, Plot>>();

export function drawPass(ctx: CanvasRenderingContext2D, f: CourseFrame, s: DeckStatus, busy: Box[],
  visibleFix: (p: CoursePoint) => CoursePoint) {
  const { state } = s;
  const c = f.path.course;
  const id = c.flyby && state.elapsed <= (c.burns?.[0]?.start ?? c.flyby.closest) ? c.flyby.body
    : c.approach?.kind === 'sling' ? c.target : undefined;
  if (!id) return;
  const site = f.sites.find(p => p.body.id === id);
  if (!site) return;
  let chart = charts.get(c)?.get(id);
  if (!chart) {
    chart = passPlot(c, site.body);
    if (!chart) return;
    if (!charts.has(c)) charts.set(c, new Map());
    charts.get(c)!.set(id, chart);
  }
  const { body, altitude, turn, side, radius, track, forecast, coast } = chart;
  // When the entry itself is resolved, continue the dotted prediction
  // around the target's arrival fix, in the same axes as the main map.
  if (coast.length && radius * f.pixels > 15 && f.visible(f.end)) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(f.end.x, f.end.y);
    const [a, b, d] = f.path.target.at(-1)!;
    for (const offset of coast) {
      const [x, y, z] = f.arrivalVector(offset);
      const p = f.place([a + x, b + y, d + z]);
      ctx.lineTo(p.x, p.y);
      if (f.visible(p)) busy.push({ ...p, w: 6, h: 6 });
    }
    ctx.strokeStyle = '#ffcb82';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.restore();
  }
  const { viewport: v } = f;
  const choose = slots(ctx);
  const center = { x: v.left + (v.width - f.width) / 2, y: v.top + (v.height - f.height) / 2 };
  const pos = (w: number, h: number, lift = 0) => choose(id + w,
    [[-1,-1], [1,1], [-1,1], [1,-1], [-1,0], [1,0], [0,-1], [0,1],
      [-0.5,-1], [0.5,-1], [-0.5,1], [0.5,1], [-1,-0.5], [1,-0.5]], ([u, t]) => {
      const x = center.x + u * ((v.width - w) / 2 - 7);
      const y = center.y + t * ((v.height - h) / 2 - 6) - lift;
      if (Math.abs(y) + h / 2 > f.height / 2 - 6) return;
      if (busy.some(b => Math.abs(x - b.x) < (w + b.w) / 2 + 3 && Math.abs(y - b.y) < (h + b.h) / 2 + 3)) return;
      return { x, y, w, h };
    });
  // The folded status panel leaves an extra strip of sky above a
  // portrait course review. Check actual controls before using it.
  const box = (v.width >= 460 && v.height >= 320 && pos(214, 146)) || pos(160, 112) || pos(134, 96)
    || (s.planning && !s.preview && v.height < 270 && pos(132, 88, 52));
  if (!box) return;
  busy.push(box);
  const { w, h } = box;
  const scale = (h - 38) / 3.2;
  const ring = scale * body.radiusKm / radius;
  const silver = '#ddd9d2', gold = '#ffcb82';
  // Tie the detail view to closest approach (or to the entry point of
  // a forecast), even while both worlds share one unresolved chart icon.
  const index = c.flyby && !forecast.length ? c.samples.findIndex(p => p.elapsed === c.flyby!.closest) : -1;
  const anchor = visibleFix(index < 0 ? f.end : f.trackPoint(index));
  if (f.visible(anchor)) {
    const color = forecast.length ? gold : silver;
    const x = box.x + Math.max(12 - w / 2, Math.min(w / 2 - 12, anchor.x - box.x));
    const y = box.y + Math.max(12 - h / 2, Math.min(h / 2 - 12, anchor.y - box.y));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(anchor.x, anchor.y);
    ctx.setLineDash([2, 5]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = color + 'b0';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 7, 0, 2 * Math.PI);
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(box.x, box.y);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 13);
  ctx.fillStyle = '#111317f2';
  ctx.fill();
  ctx.strokeStyle = '#686b72';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();
  ctx.textAlign = 'center';
  ctx.font = '600 ' + (w > 180 ? 13 : 11) + 'px system-ui, sans-serif';
  ctx.fillStyle = forecast.length ? gold : silver;
  ctx.fillText(body.name + (forecast.length ? ' · Coast forecast' : ' · Gravity assist'), 0, 13 - h / 2, w - 10);
  ctx.font = (w > 180 ? 12 : 10) + 'px ui-monospace, monospace';
  ctx.fillStyle = '#f1f0ec';
  ctx.fillText(Math.round(altitude).toLocaleString('en-US') + ' km · ' + turn.toFixed(1) + '° turn', 0, h / 2 - 12, w - 8);
  ctx.beginPath();
  ctx.rect(-w / 2, 20 - h / 2, w, h - 38);
  ctx.clip();
  ctx.translate(0, -side * scale * 0.18);
  const disc = (x: number, y: number, r: number, fill: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const shade = ctx.createRadialGradient(-ring * 0.44, -ring * 0.45, 0, 0, 0, ring);
  shade.addColorStop(0, '#faf9f8');
  shade.addColorStop(0.55, body.color);
  shade.addColorStop(1, '#24272d');
  disc(0, 0, ring, shade);
  ctx.strokeStyle = body.color;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, side * ring);
  ctx.lineTo(0, side * scale);
  ctx.strokeStyle = '#b4b8bf';
  ctx.stroke();
  const draw = (points: CoursePoint[], color: string) => {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x * scale, p.y * scale);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.stroke();
    ctx.shadowBlur = 0;
  };
  draw(track, silver);
  if (forecast.length) {
    ctx.setLineDash([4, 4]);
    draw(forecast, gold);
    ctx.setLineDash([]);
    disc(forecast[0].x * scale, forecast[0].y * scale, 3.5, silver);
  }
  disc(0, side * scale, 3, gold);
  const out = forecast.length ? forecast : track;
  const i = out.findIndex(p => p.x > 1.4);
  if (i > 0) {
    const a = out[i - 1], b = out[i];
    ctx.save();
    ctx.translate(a.x * scale, a.y * scale);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(1, 0);
    ctx.lineTo(-4, 4);
    ctx.stroke();
    ctx.restore();
  }
  const relative = subtract(state.position, site.position);
  if (Math.hypot(...relative) < 4 * radius) {
    const p = chart.project(relative);
    disc(p.x * scale, p.y * scale, 6, '#1c1f26');
    disc(p.x * scale, p.y * scale, 4, '#ffffff');
  }
  ctx.restore();
}
