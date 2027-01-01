import { TAU } from '../lib/astro/constants';
import { duration } from '../lib/astro/format';
import type { Vec3 } from '../lib/astro/kepler';
import type { Course } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { stageInk } from './course-stages';
import { courseWells, sampleAt, timeMarks, type Well } from './course-wells';
import { labelSlots } from './label-slots';
import { onChart, type CourseFrame, type CoursePoint } from './ship-course';

export const wellInk = '#93a9ff';
type Box = CoursePoint & { w: number; h: number };
type Ctx = CanvasRenderingContext2D;

const wellsOf = (f: CourseFrame) =>
  courseWells(
    f.path.course,
    f.sites.map((site) => site.body),
  );

/** Shade a well and draw where its pull equals the drive, twice and four times. */
function shadeWell(ctx: Ctx, at: CoursePoint, rim: number, strong: number) {
  const glow = ctx.createRadialGradient(at.x, at.y, Math.min(rim, strong * 0.9), at.x, at.y, strong);
  glow.addColorStop(0, wellInk + '52');
  glow.addColorStop(0.45, wellInk + '1f');
  glow.addColorStop(1, wellInk + '08');
  ctx.beginPath();
  ctx.arc(at.x, at.y, strong, 0, TAU);
  ctx.fillStyle = glow;
  ctx.fill();
  for (const pull of [1, 2, 4]) {
    const r = strong / Math.sqrt(pull);
    if (r < rim + 4) break;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r, 0, TAU);
    ctx.strokeStyle = wellInk + (pull === 1 ? 'b8' : '4d');
    ctx.lineWidth = pull === 1 ? 1.3 : 1;
    ctx.stroke();
  }
}

/** The wells on the main chart, at the scale of the chart. The origin's stands
 * where that world is now, the destination's where it will be on arrival.
 * Returns the captions that belong to them. */
export function drawWells(ctx: Ctx, f: CourseFrame, elapsed: number) {
  const { origin, target } = wellsOf(f);
  const c = f.path.course;
  const captions: (CoursePoint & { r: number; text: string })[] = [];
  const size = Math.hypot(f.width, f.height);
  ctx.save();
  const place = (well: Well | undefined, at: CoursePoint, rim: number) => {
    if (!well) return;
    const strong = well.strong * f.pixels;
    if (strong > rim + 5 && strong < size && f.visible(at, strong)) {
      shadeWell(ctx, at, rim, strong);
      captions.push({ ...at, r: strong, text: 'Gravity well · ' + round(well.strong) + ' km' });
    }
  };
  const rimOf = (id: string) => f.planets.find((p) => p.site.body.id === id)?.r ?? 0;
  if (elapsed < (origin?.at ?? c.cutoff)) {
    const home = f.sites.find((p) => p.body.id === c.origin);
    if (home) place(origin, home.point, rimOf(c.origin));
  }
  place(target, f.future, rimOf(c.target));
  const reach = (target?.at ? target.reach! : 0) * f.pixels;
  if (reach > 26 && reach < size) {
    const field = ctx.createRadialGradient(f.future.x, f.future.y, 0, f.future.x, f.future.y, reach);
    field.addColorStop(0, wellInk + '26');
    field.addColorStop(1, wellInk + '05');
    ctx.beginPath();
    ctx.arc(f.future.x, f.future.y, reach, 0, TAU);
    ctx.fillStyle = field;
    ctx.fill();
    ctx.setLineDash([2, 6]);
    ctx.strokeStyle = wellInk + '80';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // The orbit she is captured into, once it is wide enough to see.
  const port = c.ports?.capture;
  if (port && f.resolved(c.target)) {
    const a = onChart(f, port.radial, f.arrivalVector),
      b = onChart(f, port.tangent, f.arrivalVector);
    trace(ctx, circle(f.future, port.radius * f.pixels, a, b), stageInk.dock + 'a0', 1.3);
  }
  ctx.restore();
  return captions;
}

const round = (km: number) =>
  (km < 10000 ? Math.round(km / 100) * 100 : Math.round(km / 500) * 500).toLocaleString('en-US');
const circle = (at: CoursePoint, r: number, a: CoursePoint, b: CoursePoint) =>
  Array.from({ length: 73 }, (_, i) => {
    const t = (i / 72) * TAU;
    return {
      x: at.x + r * (a.x * Math.cos(t) + b.x * Math.sin(t)),
      y: at.y + r * (a.y * Math.cos(t) + b.y * Math.sin(t)),
    };
  });

function trace(ctx: Ctx, points: CoursePoint[], color: string, width: number, dash: number[] = []) {
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** The gravity events of the flight still to come, as points on her track. */
export function wellEvents(f: CourseFrame, elapsed: number) {
  const { origin, target } = wellsOf(f);
  const c = f.path.course;
  const events: (CoursePoint & { text: string; short: string })[] = [];
  const add = (t: number | undefined, text: string, short: string) => {
    if (t === undefined || t <= elapsed) return;
    const { i, u } = sampleAt(c, t);
    const a = f.trackPoint(i),
      b = f.trackPoint(i + 1);
    events.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, text, short });
  };
  if (origin) add(origin.at, 'Free of ' + origin.body.name, 'Free');
  if (target) add(target.at, target.body.name + '’s gravity', 'Gravity');
  return events;
}

type Tick = CoursePoint & { label: string; ink: string; across: CoursePoint };

/** Matching times on her track and on the destination's: where each will be
 * after the same hours. The world stands on its own mark as a small globe.
 * Draws the marks and returns them, so their labels can wait for the names. */
export function drawTimeMarks(ctx: Ctx, f: CourseFrame, elapsed: number, worlds: boolean, busy: Box[]) {
  const c = f.path.course;
  const color = f.sites.find((p) => p.body.id === c.target)?.body.color ?? '#ffffff';
  const ticks: Tick[] = [];
  let last: CoursePoint[] = [];
  ctx.save();
  for (const mark of timeMarks(c, f.viewport.width < 480 ? 3 : 5)) {
    if (mark.elapsed <= elapsed) continue;
    const { i, u } = sampleAt(c, mark.elapsed);
    const on = (a: CoursePoint, b: CoursePoint, ink: string): Tick => {
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        label: mark.label,
        ink,
        across: { x: -(b.y - a.y) / d, y: (b.x - a.x) / d },
      };
    };
    const next = [on(f.trackPoint(i), f.trackPoint(i + 1), '#eeece6')];
    if (worlds) next.push(on(f.place(f.path.target[i]), f.place(f.path.target[i + 1]), '#ffcb8c'));
    // Marks closer than their own labels say nothing. Earth keeps still on
    // the chart it carries, so only the ship is marked there.
    const crowded = (k: number) => last.length > k && Math.hypot(next[k].x - last[k].x, next[k].y - last[k].y) < 14;
    if (crowded(0)) continue;
    const still = worlds && crowded(1);
    last = still ? [next[0], last[1]] : next;
    next.forEach((p, k) => {
      if ((k && still) || !f.visible(p) || f.planets.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < m.r + 4)) return;
      const r = k ? 4.5 : 3.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fillStyle = k ? color + 'b0' : '#15171c';
      ctx.fill();
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      busy.push({ x: p.x, y: p.y, w: 2 * r, h: 2 * r });
      ticks.push(p);
    });
  }
  ctx.restore();
  return ticks;
}

export function labelTimeMarks(ctx: Ctx, f: CourseFrame, ticks: Tick[], busy: Box[]) {
  ctx.save();
  ctx.font = '600 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of ticks) {
    const w = ctx.measureText(p.label).width + 4;
    for (const off of [16, -16, 21, -21, 27, -27]) {
      const q = { x: p.x + p.across.x * off * (1 + Math.abs(p.across.x) * 0.45), y: p.y + p.across.y * off };
      if (
        !f.visible(q, -w / 2) ||
        busy.some((b) => Math.abs(q.x - b.x) < (w + b.w) / 2 && Math.abs(q.y - b.y) < (12 + b.h) / 2)
      )
        continue;
      busy.push({ ...q, w, h: 12 });
      ctx.strokeStyle = '#090a0e';
      ctx.lineWidth = 3.5;
      ctx.strokeText(p.label, q.x, q.y);
      ctx.fillStyle = p.ink;
      ctx.fillText(p.label, q.x, q.y);
      break;
    }
  }
  ctx.restore();
}

const slots = labelSlots<[number, number]>();

/** A close-up of a well the chart is too wide to show, at one true scale and
 * in the same axes as the chart. The climb is what fuel and time are spent on,
 * so it should never be hidden under a globe. */
export function drawCloseUps(
  ctx: Ctx,
  f: CourseFrame,
  elapsed: number,
  busy: Box[],
  visibleFix: (p: CoursePoint) => CoursePoint,
  span = duration,
) {
  const c = f.path.course;
  if (c.flyby || c.approach) return;
  const { origin, target } = wellsOf(f);
  const { viewport: v } = f;
  const choose = slots(ctx);
  const centre = { x: v.left + (v.width - f.width) / 2, y: v.top + (v.height - f.height) / 2 };
  const roomy = v.width >= 520 && v.height >= 400;
  const w = roomy ? 176 : 132,
    h = roomy ? 158 : 116;
  const show = (well: Well | undefined, leaving: boolean) => {
    const port = leaving ? c.ports?.release : c.ports?.capture;
    const id = leaving ? c.origin : c.target;
    if (!well || !port || f.resolved(id)) return;
    const home = visibleFix(
      f.trackPoint(leaving ? c.samples.findIndex((p) => p.elapsed >= c.departure) : c.samples.length - 1),
    );
    const corners: [number, number][] = leaving
      ? [
          [-1, 1],
          [-1, -1],
          [0, 1],
          [1, 1],
          [-0.5, 1],
          [0.5, 1],
          [-1, 0],
        ]
      : [
          [1, -1],
          [1, 1],
          [0, -1],
          [-1, -1],
          [0.5, -1],
          [-0.5, -1],
          [1, 0],
        ];
    // Leave the destination's sphere of influence clear when a corner allows.
    const sphere = target?.at ? target.reach! * f.pixels : 0;
    const far = corners.filter(
      ([a, b]) =>
        Math.hypot(
          Math.max(0, Math.abs(centre.x + a * ((v.width - w) / 2 - 8) - f.future.x) - w / 2),
          Math.max(0, Math.abs(centre.y + b * ((v.height - h) / 2 - 8) - f.future.y) - h / 2),
        ) > sphere,
    );
    const box = choose(id, [...far, ...corners], ([a, b]) => {
      const x = centre.x + a * ((v.width - w) / 2 - 8),
        y = centre.y + b * ((v.height - h) / 2 - 8);
      if (busy.some((o) => Math.abs(x - o.x) < (w + o.w) / 2 + 4 && Math.abs(y - o.y) < (h + o.h) / 2 + 4)) return;
      return { x, y, w, h };
    });
    if (box) {
      busy.push(box);
      closeUp(ctx, f, c, well, port, leaving, elapsed, box, home, span);
    }
  };
  if (elapsed < c.cutoff) show(origin, true);
  if (elapsed >= c.cutoff || (roomy && f.path.local) || v.width >= 700) show(target, false);
}

function closeUp(
  ctx: Ctx,
  f: CourseFrame,
  c: Course,
  well: Well,
  port: NonNullable<NonNullable<Course['ports']>['release']>,
  leaving: boolean,
  elapsed: number,
  box: Box,
  home: CoursePoint,
  span: typeof duration,
) {
  const { w, h } = box;
  const path = leaving ? c.originPath : c.targetPath;
  const turn = leaving ? f.vector : f.arrivalVector;
  const relative = (t: number) => {
    const { i, u } = sampleAt(c, t);
    const a = subtract(c.samples[i].position, path[i]),
      b = subtract(c.samples[i + 1].position, path[i + 1]);
    return a.map((x, k) => x + (b[k] - x) * u) as Vec3;
  };
  const start = leaving ? c.departure : c.brake,
    end = leaving ? c.cutoff : c.arrival;
  // Take in the well and most of the burn, and never lose the orbit itself.
  const far = Math.hypot(...relative(leaving ? end : start)) * 1.1;
  const extent = Math.min(port.radius * 4.5, Math.max(port.radius * 1.9, well.strong * 1.12, far));
  const scale = (h - 40) / 2 / extent;
  const at = (v: Vec3) => {
    const p = onChart(f, v, turn);
    return { x: p.x * scale, y: p.y * scale };
  };
  const color = leaving ? stageInk.burn : stageInk.brake;
  ctx.save();
  // Tie the view to its place on the chart.
  trace(
    ctx,
    [
      {
        x: box.x + Math.max(10 - w / 2, Math.min(w / 2 - 10, home.x - box.x)),
        y: box.y + Math.max(10 - h / 2, Math.min(h / 2 - 10, home.y - box.y)),
      },
      home,
    ],
    wellInk + '90',
    1.1,
    [2, 5],
  );
  ctx.translate(box.x, box.y);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 13);
  ctx.fillStyle = '#111317f2';
  ctx.fill();
  ctx.strokeStyle = '#595c64';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const large = w > 150;
  ctx.font = '600 ' + (large ? 12.5 : 11) + 'px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText((leaving ? 'Escape from ' : 'Capture at ') + well.body.name, 0, 12 - h / 2, w - 10);
  ctx.font = (large ? 11 : 10) + 'px ui-monospace, monospace';
  ctx.fillStyle = '#f1f0ec';
  ctx.fillText(
    leaving
      ? well.at
        ? 'Free after ' + span(well.at - c.departure)
        : 'Burn ' + span(end - start)
      : 'Brake ' + span(end - start),
    0,
    h / 2 - 11,
    w - 10,
  );
  ctx.beginPath();
  ctx.rect(-w / 2, 20 - h / 2, w, h - 40);
  ctx.clip();
  const globe = Math.max(1.5, well.body.radiusKm * scale);
  if (well.strong) shadeWell(ctx, { x: 0, y: 0 }, globe, well.strong * scale);
  const shade = ctx.createRadialGradient(-globe * 0.4, -globe * 0.45, 0, 0, 0, globe);
  shade.addColorStop(0, '#faf9f8');
  shade.addColorStop(0.5, well.body.color);
  shade.addColorStop(1, '#24272d');
  ctx.beginPath();
  ctx.arc(0, 0, globe, 0, TAU);
  ctx.fillStyle = shade;
  ctx.fill();
  trace(
    ctx,
    circle({ x: 0, y: 0 }, port.radius * scale, onChart(f, port.radial, turn), onChart(f, port.tangent, turn)),
    leaving ? '#c1beb7b8' : stageInk.dock + 'a0',
    1.2,
  );
  const along = (from: number, until: number) => {
    const points = [at(relative(from))];
    for (let i = sampleAt(c, from).i + 1; i < c.samples.length && c.samples[i].elapsed < until; i++) {
      points.push(at(subtract(c.samples[i].position, path[i])));
      if (Math.hypot(...subtract(c.samples[i].position, path[i])) > 3 * extent && leaving) break;
    }
    points.push(at(relative(until)));
    return points;
  };
  const coast = leaving ? along(c.cutoff, c.flip) : along(c.cutoff, c.brake);
  trace(ctx, coast, stageInk.coast, 1.8);
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;
  trace(ctx, along(start, end), color, 2.4);
  ctx.shadowBlur = 0;
  const fix = (p: CoursePoint, r: number, ink: string) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fillStyle = '#0e1014';
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };
  fix(at(relative(leaving ? c.departure : c.arrival)), 3, leaving ? color : stageInk.dock);
  if (leaving && well.at && well.at < c.arrival) fix(at(relative(well.at)), 3, wellInk);
  if (elapsed > start - 1 && elapsed < end) {
    const p = at(relative(elapsed));
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.restore();
}
