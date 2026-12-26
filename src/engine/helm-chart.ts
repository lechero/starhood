import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { pathAhead, type OrbitKind, type PathMark, type Prediction } from '../lib/flight/hand-helm';

type Point = { x: number; y: number };

/**
 * The helm's own ink on an orbital chart, while the captain has her in hand:
 * the way ahead of her with the drive dark, where that way turns, ends or
 * leaves, where the drive pushes, and what she is being flown at.
 */
export interface HelmInk {
  /** The world the way ahead is drawn about, by its id. */
  host: string;
  /** Nothing at a berth, where only what she is to be flown at is marked. */
  path?: Prediction;
  /** Now, on the voyage clock. */
  elapsed: number;
  /** Whether the orbit holds, falls into the world or leaves it. */
  kind: OrbitKind;
  /** As good as round: it has no low or high point worth a mark. */
  round?: boolean;
  /** Where the drive pushes, and whether it is lit yet or she is still coming about. */
  thrust?: { direction: Vec3; lit: boolean };
  /** What she is flown at: where it lies about the same world, and whether it can be taken from here. */
  target?: { name: string; at: Vec3; ready: boolean; note: string };
  /** The world a path that leaves passes on to. */
  onward?: string;
}

export interface HelmChart {
  project(v: Vec3): Point;
  /** The world the ink is about, from the world the chart is about, in km. Nothing where the chart cannot place it. */
  origin?: Vec3;
  /** Where she is: from the chart's world in km, and on the chart, with the size of her marker. */
  at: Vec3;
  fix: Point;
  size: number;
  /** A step of the chart's own scale in km, for a direction drawn at her. */
  step: number;
  inView(p: Point): boolean;
  /** Name a point clear of everything already named. False where there was no room at that distance. */
  label(
    p: Point,
    text: string,
    color: string,
    gap: number,
    key: string,
    tag?: { text: string; color: string },
  ): boolean;
}

const inks: Record<OrbitKind, string> = { orbit: '#7fe9ff', impact: '#ff8f7a', escape: '#ffd27a' };
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function helmDistance(km: number) {
  const size = Math.abs(km);
  if (size >= 1e7) return (km / 1e6).toFixed(0) + ' M km';
  if (size >= 1e6) return (km / 1e6).toFixed(2) + ' M km';
  if (size >= 100) return Math.round(km).toLocaleString('en-US') + ' km';
  return km.toFixed(1) + ' km';
}

export function helmTime(seconds: number) {
  const s = Math.max(0, seconds);
  if (s < 90) return Math.round(s) + ' s';
  if (s < 5400) return Math.round(s / 60) + ' min';
  if (s < 2 * 86400) return (s / 3600).toFixed(1) + ' h';
  return (s / 86400).toFixed(1) + ' d';
}

/** A world as it is spoken of: the Sun and the Moon take their article. */
export const spoken = (name: string) => (name === 'Sun' || name === 'Moon' ? 'the ' + name : name);

// A name goes as near its mark as there is room for.
function name(
  chart: HelmChart,
  p: Point,
  text: string,
  color: string,
  gap: number,
  key: string,
  tag: { text: string; color: string },
) {
  for (const out of [0, 16, 34]) if (chart.label(p, text, color, gap + out, key, tag)) return;
}

const markNames: Record<PathMark['kind'], string> = {
  periapsis: 'Low point',
  apoapsis: 'High point',
  impact: 'Impact',
  escape: 'Leaves',
};

/** The way ahead of her, under her marker and the discs of the worlds. */
export function drawHelmPath(ctx: CanvasRenderingContext2D, ink: HelmInk, chart: HelmChart) {
  const { origin } = chart;
  if (!origin) return;
  const { path, elapsed } = ink;
  if (!path) return;
  const color = inks[ink.kind];
  const closed = path.end === 'orbit';
  const ahead = closed ? path.points : pathAhead(path, elapsed);
  const points = ahead.map((v) => chart.project(add(v, origin)));
  // A path that does not close starts at her, not at where it was taken.
  if (!closed) points.unshift(chart.fix);
  if (points.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const stroke = (width: number, style: string, dash: number[] = []) => {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.setLineDash(dash);
    ctx.stroke();
  };
  // A soft bed under the line, so it reads over a lit world and a busy ring.
  stroke(6, color + '24');
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  stroke(2, color + 'f0', closed ? [] : [9, 5]);
  ctx.shadowBlur = 0;
  ctx.setLineDash([]);
  // Which way she goes round it.
  let run = 0;
  let next = 46;
  ctx.fillStyle = color;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (!(length > 0)) continue;
    while (run + length >= next) {
      const t = (next - run) / length;
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      next += 120;
      if (!chart.inView(p) || Math.hypot(p.x - chart.fix.x, p.y - chart.fix.y) < chart.size) continue;
      const heading = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(heading);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, 4.2);
      ctx.lineTo(-1.5, 0);
      ctx.lineTo(-4, -4.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    run += length;
  }
  ctx.restore();
}

/** Its marks and their names, the push of the drive and the target, over everything else. */
export function drawHelmMarks(ctx: CanvasRenderingContext2D, ink: HelmInk, chart: HelmChart) {
  const { origin, fix } = chart;
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);
  if (origin) {
    const seen: Partial<Record<PathMark['kind'], number>> = {};
    for (const mark of ink.path?.marks ?? []) {
      if (mark.elapsed <= ink.elapsed) continue;
      if (ink.round && (mark.kind === 'periapsis' || mark.kind === 'apoapsis')) continue;
      const p = chart.project(add(mark.at, origin));
      if (!chart.inView(p)) continue;
      const color = mark.kind === 'impact' ? inks.impact : mark.kind === 'escape' ? inks.escape : '#e9fbff';
      ctx.strokeStyle = color;
      ctx.fillStyle = '#04111fd9';
      ctx.beginPath();
      if (mark.kind === 'impact') {
        for (const turn of [1, -1]) {
          ctx.moveTo(p.x - 6, p.y - 6 * turn);
          ctx.lineTo(p.x + 6, p.y + 6 * turn);
        }
        ctx.lineWidth = 2.4;
      } else if (mark.kind === 'escape') {
        ctx.arc(p.x, p.y, 5.5, 0, TAU);
        ctx.fill();
        ctx.moveTo(p.x + 10, p.y);
        ctx.arc(p.x, p.y, 10, 0, TAU);
      } else {
        // A low point is a diamond that points down the well, a high point one that stands on it.
        const tall = mark.kind === 'periapsis' ? 5 : 7;
        ctx.moveTo(p.x, p.y - tall);
        ctx.lineTo(p.x + 5, p.y);
        ctx.lineTo(p.x, p.y + tall);
        ctx.lineTo(p.x - 5, p.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();
      ctx.lineWidth = 1.5;
      const what =
        mark.kind === 'escape'
          ? ink.onward
            ? 'Leaves for ' + spoken(ink.onward)
            : markNames.escape
          : mark.kind === 'impact'
            ? markNames.impact
            : markNames[mark.kind] + ' ' + helmDistance(mark.altitude);
      // Its place among the marks of its kind names it from one fix of the path to the next.
      seen[mark.kind] = (seen[mark.kind] ?? 0) + 1;
      name(chart, p, what, color, 11, 'helm/' + mark.kind + '/' + seen[mark.kind], {
        text: 'in ' + helmTime(mark.elapsed - ink.elapsed),
        color: '#9fc3d9',
      });
    }
  }
  const { target } = ink;
  if (target && origin) {
    const p = chart.project(add(target.at, origin));
    const color = target.ready ? '#7dffc4' : '#ffca80';
    const gap = Math.hypot(p.x - fix.x, p.y - fix.y);
    if (gap > chart.size * 0.9 + 16) {
      // A line of sight from her to it, clear of both markers.
      const ux = (p.x - fix.x) / gap,
        uy = (p.y - fix.y) / gap;
      ctx.beginPath();
      ctx.moveTo(fix.x + ux * (chart.size * 0.7 + 4), fix.y + uy * (chart.size * 0.7 + 4));
      ctx.lineTo(p.x - ux * 15, p.y - uy * 15);
      ctx.strokeStyle = color + '9c';
      ctx.setLineDash([2, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (chart.inView(p)) {
      // Brackets at the four corners.
      const r = 13,
        arm = 6;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          ctx.moveTo(p.x + sx * r, p.y + sy * (r - arm));
          ctx.lineTo(p.x + sx * r, p.y + sy * r);
          ctx.lineTo(p.x + sx * (r - arm), p.y + sy * r);
        }
      ctx.stroke();
      ctx.lineWidth = 1.5;
      name(chart, p, target.name, color, 19, 'helm/target', { text: target.note, color: '#cfe6f5' });
    }
  }
  const { thrust } = ink;
  if (thrust) {
    // The push of the drive, as the chart sees it from where she is.
    const from = chart.project(chart.at);
    const there = chart.project(add(chart.at, thrust.direction.map((x) => x * chart.step) as Vec3));
    const dx = there.x - from.x,
      dy = there.y - from.y;
    const length = Math.hypot(dx, dy);
    if (length > 1e-6) {
      const ux = dx / length,
        uy = dy / length;
      const start = chart.size * 0.62 + 5;
      const reach = start + (thrust.lit ? 34 : 22);
      const color = thrust.lit ? '#ffb84d' : '#b9d4e8';
      const tip = { x: fix.x + ux * reach, y: fix.y + uy * reach };
      ctx.save();
      if (thrust.lit) {
        ctx.shadowColor = '#ff9a2e';
        ctx.shadowBlur = 10;
      } else ctx.setLineDash([3, 4]);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = thrust.lit ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(fix.x + ux * start, fix.y + uy * start);
      ctx.lineTo(tip.x - ux * 6, tip.y - uy * 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(tip.x + ux * 3, tip.y + uy * 3);
      ctx.lineTo(tip.x - ux * 7 - uy * 5.5, tip.y - uy * 7 + ux * 5.5);
      ctx.lineTo(tip.x - ux * 7 + uy * 5.5, tip.y - uy * 7 - ux * 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}
