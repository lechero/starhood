// What the globe a chart is about hides of a line. An orbit passes in front of
// its world and then behind it, so the near half is drawn across the globe and
// the far half goes down at the limb and comes up again on the other side.
import type { Vec3 } from '../lib/astro/kepler';
import { isLagrange } from '../lib/flight/lagrange';
import { chartDepth } from './ship-solar';
import type { localFrame } from './ship-local';

type Point = { x: number; y: number };
/** A point of the chart, and how far beyond the middle of the world it lies, in pixels. */
export type Placed = Point & { depth: number };
/** The globe as it is drawn. */
export type Disc = Point & { r: number };
/** A piece of a line that is all in sight or all hidden, and how far along the line it begins. */
export type Run = { hidden: boolean; from: number; points: Point[] };

// A line on the ground itself is in sight, whatever the last digit says.
const SKIN = 0.5;
// How a stretch of a line across the globe is tried for the places it goes down and comes up.
const TRIES = [0, 0.25, 0.5, 0.75, 1];
// Halvings until the place a line crosses the limb is good to a part of a pixel.
const HALVINGS = 14;

export function hides(disc: Disc, p: Placed) {
  const inside = disc.r ** 2 - (p.x - disc.x) ** 2 - (p.y - disc.y) ** 2;
  return inside > 0 && p.depth > SKIN - Math.sqrt(inside);
}

// Where a stretch of a line enters the disc and leaves it, as shares of its length.
function crossing(disc: Disc, a: Placed, b: Placed): [number, number] | undefined {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const [x, y] = [a.x - disc.x, a.y - disc.y];
  const square = dx * dx + dy * dy;
  const rest = x * x + y * y - disc.r ** 2;
  if (!square) return rest < 0 ? [0, 1] : undefined;
  const half = (x * dx + y * dy) / square;
  const root = half * half - rest / square;
  if (root <= 0) return;
  const reach = Math.sqrt(root);
  const [from, to] = [Math.max(0, -half - reach), Math.min(1, -half + reach)];
  return from < to ? [from, to] : undefined;
}

/** A line cut where it goes down behind the globe and where it comes up again. */
export function splitLine(points: readonly Placed[], disc?: Disc): Run[] {
  if (points.length < 2) return [];
  let run: Run = { hidden: !!disc && hides(disc, points[0]), from: 0, points: [points[0]] };
  const runs = [run];
  let along = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const over = disc && crossing(disc, a, b);
    if (disc && over) {
      const at = (t: number): Placed => ({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        depth: a.depth + (b.depth - a.depth) * t,
      });
      let before = 0;
      for (const t of [...TRIES.map((share) => over[0] + (over[1] - over[0]) * share), 1]) {
        if (hides(disc, at(t)) !== run.hidden) {
          let [low, high] = [before, t];
          for (let n = 0; n < HALVINGS; n++) {
            const middle = (low + high) / 2;
            if (hides(disc, at(middle)) === run.hidden) low = middle;
            else high = middle;
          }
          const cut = at(high);
          run.points.push(cut);
          run = { hidden: !run.hidden, from: along + high * length, points: [cut] };
          runs.push(run);
        }
        before = t;
      }
    }
    run.points.push(b);
    along += length;
  }
  return runs;
}

type MaskedFrame = Pick<ReturnType<typeof localFrame>, 'id' | 'planets' | 'project' | 'angle' | 'polar' | 'perKm'>;

/** The globe a chart is about, where it is on the view, and the chart's points with their depth against it. */
export function globeMask(frame: MaskedFrame) {
  const host = frame.planets.find((p) => p.body.id === frame.id);
  // A balance point has no globe. Its buoy is open, and hides nothing.
  const disc: Disc | undefined =
    host?.visible && !isLagrange(host.body) ? { x: host.x, y: host.y, r: host.size } : undefined;
  const away = chartDepth(frame.angle, frame.polar);
  const place = (v: Vec3): Placed => {
    const { x, y } = frame.project(v);
    return { x, y, depth: away(v) * frame.perKm };
  };
  return { disc, place, hides: (v: Vec3) => !!disc && hides(disc, place(v)) };
}

/** The pieces of a line in sight, or the hidden ones, as one path to stroke. False with none of them. */
export function traceRuns(ctx: CanvasRenderingContext2D, runs: readonly Run[], hidden: boolean) {
  let any = false;
  ctx.beginPath();
  for (const run of runs) {
    if (run.hidden !== hidden || run.points.length < 2) continue;
    any = true;
    ctx.moveTo(run.points[0].x, run.points[0].y);
    for (let i = 1; i < run.points.length; i++) ctx.lineTo(run.points[i].x, run.points[i].y);
  }
  return any;
}

/** Draw an instrument of the screen, which has no depth of its own, round the globe and not across it. */
export function roundGlobe(ctx: CanvasRenderingContext2D, disc: Disc | undefined, draw: () => void) {
  if (!disc) return draw();
  const far = 2 * Math.hypot(ctx.canvas.clientWidth, ctx.canvas.clientHeight) + Math.hypot(disc.x, disc.y) + disc.r;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-far, -far);
  ctx.lineTo(far, -far);
  ctx.lineTo(far, far);
  ctx.lineTo(-far, far);
  ctx.closePath();
  ctx.moveTo(disc.x + disc.r, disc.y);
  ctx.arc(disc.x, disc.y, disc.r, 0, 2 * Math.PI);
  ctx.clip('evenodd');
  draw();
  ctx.restore();
}
