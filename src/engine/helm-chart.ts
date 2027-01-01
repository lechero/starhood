import { horizon, sensorTag, type OrbitWatch } from '../lib/flight/orbit-sensors';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { pathAhead, type OrbitKind, type PathMark, type Prediction } from '../lib/flight/hand-helm';
import { roundGlobe, splitLine, type Disc } from './globe-mask';
import { flybyWords, type CourseInk, type LegInk, type LegMark, type Track } from './helm-course';
import type { PlanInk } from './helm-swing';
import { helmDistance, helmTime, spoken } from './helm-words';

export { helmDistance, helmTime, spoken };

/** `depth` is how far beyond the middle of the chart's world it lies, in pixels. Without one it is in front. */
type Point = { x: number; y: number; depth?: number };
export type Box = { left: number; right: number; top: number; bottom: number };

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
  target?: { to?: string; name: string; at: Vec3; ready: boolean; note: string };
  /** The world a path that leaves passes on to, and whether that one goes
   * round the world she leaves: then she meets it. */
  onward?: string;
  meets?: boolean;
  /** Where that takes her: the legs about the worlds after this one. */
  ahead?: CourseInk;
  /** Where a burn leaves her if it is held a while more, chosen or lit. */
  whatIf?: WhatIfInk;
  /** The slingshot that is planned, and where the burn for it is. */
  plan?: PlanInk;
  /** Everything in reach of the helm, and how what she is flown at lies to her. */
  nav?: NavInk;
}

/** The course a burn would leave her on, about the world it is drawn about. */
export interface WhatIfInk {
  host: string;
  points: Vec3[];
  end: Prediction['end'];
  ahead: CourseInk;
  /** The place on it that says how it comes out, and what is said there. */
  mark?: Vec3;
  text: string;
  note: string;
}

/**
 * Navigation's ink, all of it about the same world as the rest: every ship
 * and station within the helm's horizon, the course the helm would fly to the
 * one picked, and the lines that say how that one lies to her.
 */
export interface NavInk {
  /** How far the helm looks, in km. */
  horizon: number;
  watch?: OrbitWatch;
  contacts: {
    to: string;
    name: string;
    kind: 'ship' | 'station';
    color: string;
    /** The world it circles, by name, and whether that is hers. */
    world: string;
    near: boolean;
    at: Vec3;
  }[];
  /** The flight the helm would fly, before it is taken: the way, where the
   * drive is lit if she waits first, and how long it takes from now. */
  course?: { points: Vec3[]; burn?: Vec3; seconds: number };
  lines?: {
    /** The circle it keeps about the world. */
    circle?: Vec3[];
    /** Where its orbit climbs and falls through hers, and the angle between the two. */
    nodes?: { up: Vec3; down: Vec3; inclination: number };
    /** Where it is, the place in her plane straight under it, and how far it stands off, in km. */
    drop?: { from: Vec3; foot: Vec3; height: number };
    /** The nearest she comes to it if nothing is done: where each is then. */
    approach?: { at: Vec3; other: Vec3; range: number; seconds: number };
  };
}

export interface HelmChart {
  project(v: Vec3): Point;
  /** The globe the chart is about, which a line can go down behind. */
  disc?: Disc;
  /** The world the ink is about, from the world the chart is about, in km. Nothing where the chart cannot place it. */
  origin?: Vec3;
  /** Where she is: from the chart's world in km, and on the chart, with the size of her marker. */
  at: Vec3;
  fix: Point;
  size: number;
  /** A step of the chart's own scale in km, for a direction drawn at her. */
  step: number;
  inView(p: Point): boolean;
  /** The world the chart is about, by its id, and where any world lies from it, in km. */
  about?: string;
  world?(id: string): Vec3 | undefined;
  /** The chart's edges. A line is followed no farther than a little past them. */
  box?: Box;
  /** Whether the chart already marks a ship or a station, by its key. */
  marked?(to: string): boolean;
  /** Whether the chart names that ship itself, and says there what the helm has to say of her. */
  named?(to: string): boolean;
  /** Let a mark of the helm's be picked as that ship or station. */
  hit?(to: string, p: Point, side: number): void;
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

const inks: Record<OrbitKind, string> = { orbit: '#dad7cf', impact: '#ff8f7a', escape: '#ffd27a' };
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// A name goes as near its mark as there is room for.
function name(
  chart: HelmChart,
  p: Point,
  text: string,
  color: string,
  gap: number,
  key: string,
  tag?: { text: string; color: string },
  reaches: readonly number[] = [0, 16, 34],
) {
  for (const out of reaches) if (chart.label(p, text, color, gap + out, key, tag)) return;
}

/**
 * The parts of a line that cross a box, each with how far along the line it
 * begins. The way round the Sun runs millions of pixels off a chart of the
 * Moon, and a dashed stroke is paid for by its length, seen or not.
 */
export function clipLine(points: readonly Point[], box: Box) {
  const runs: { from: number; points: Point[] }[] = [];
  let run: { from: number; points: Point[] } | undefined;
  let along = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    let t0 = 0,
      t1 = 1;
    for (const [p, q] of [
      [-dx, a.x - box.left],
      [dx, box.right - a.x],
      [-dy, a.y - box.top],
      [dy, box.bottom - a.y],
    ]) {
      if (p === 0) {
        if (q < 0) t1 = -1;
      } else if (p < 0) t0 = Math.max(t0, q / p);
      else t1 = Math.min(t1, q / p);
    }
    if (t0 <= t1) {
      const at = (t: number) => ({ x: a.x + dx * t, y: a.y + dy * t });
      if (!run || t0 > 0) runs.push((run = { from: along + t0 * length, points: [t0 > 0 ? at(t0) : a] }));
      run.points.push(t1 < 1 ? at(t1) : b);
      if (t1 < 1) run = undefined;
    } else run = undefined;
    along += length;
  }
  return runs;
}

// How much of its ink a line keeps behind the world. The way ahead is there to be followed.
const BEHIND = 0.38;
const IN_FRONT = -1e12;

// The parts of a line within a gap of the chart's edges, in front of its world and behind it.
function runsOf({ box, disc }: HelmChart, points: readonly Point[], gap = 0) {
  const pieces = splitLine(points.map(({ x, y, depth = IN_FRONT }) => ({ x, y, depth })), disc);
  if (!box) return pieces;
  const wide = { left: box.left - gap, right: box.right + gap, top: box.top - gap, bottom: box.bottom + gap };
  return pieces.flatMap(({ hidden, from, points }) =>
    clipLine(points, wide).map((run) => ({ hidden, from: from + run.from, points: run.points })),
  );
}

function strokeLine(
  ctx: CanvasRenderingContext2D,
  chart: HelmChart,
  points: readonly Point[],
  width: number,
  style: string,
  dash: number[] = [],
) {
  const beat = dash.reduce((a, b) => a + b, 0);
  const ink = ctx.globalAlpha;
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.setLineDash(dash);
  for (const run of runsOf(chart, points, 60)) {
    // The dashes keep their places as the chart moves under its edges.
    ctx.lineDashOffset = beat ? run.from % beat : 0;
    ctx.globalAlpha = run.hidden ? ink * BEHIND : ink;
    ctx.beginPath();
    for (const p of run.points) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.globalAlpha = ink;
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}

// Which way she goes along a line, at even places of it that are in view.
function arrows(
  ctx: CanvasRenderingContext2D,
  chart: HelmChart,
  points: readonly Point[],
  color: string,
  first = 46,
  every = 120,
) {
  ctx.fillStyle = color;
  for (const run of runsOf(chart, points)) {
    if (run.hidden) continue;
    let along = run.from;
    let next = first + Math.max(0, Math.ceil((along - first) / every)) * every;
    for (let i = 1; i < run.points.length; i++) {
      const a = run.points[i - 1],
        b = run.points[i];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (!(length > 0)) continue;
      while (along + length >= next) {
        const t = (next - along) / length;
        const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        next += every;
        if (!chart.inView(p) || Math.hypot(p.x - chart.fix.x, p.y - chart.fix.y) < chart.size) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, 4.2);
        ctx.lineTo(-1.5, 0);
        ctx.lineTo(-4, -4.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      along += length;
    }
  }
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
  if (ink.nav) drawNavLines(ctx, ink.nav, chart, origin);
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
  const stroke = (width: number, style: string, dash: number[] = []) =>
    strokeLine(ctx, chart, points, width, style, dash);
  // A soft bed under the line, so it reads over a lit world and a busy ring.
  stroke(6, color + '24');
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  stroke(2, color + 'f0', closed ? [] : [9, 5]);
  ctx.shadowBlur = 0;
  arrows(ctx, chart, points, color);
  if (ink.ahead) drawAhead(ctx, ink.ahead, elapsed, chart, points);
  if (ink.plan) drawPlan(ctx, ink.plan, elapsed, chart);
  if (ink.whatIf) drawWhatIf(ctx, ink.whatIf, chart);
  ctx.restore();
}

// The legs after the first, each in an ink of its own. One that ends on the ground is red.
const legInks = ['#a9b8ff', '#ff9ed2', '#9fe8a8'];
const legInk = (leg: LegInk) => (leg.end === 'impact' ? inks.impact : legInks[(leg.leg - 1) % legInks.length]);

// A leg that comes in from a greater world is drawn as that one sees it, so
// that it joins the leg before. On a chart of the world she passes, close
// enough to read the pass itself, it is drawn about that world.
function framed(leg: LegInk, chart: HelmChart) {
  const { own, carried } = leg;
  const lay = (track: Track) => {
    const origin = chart.world?.(track.host);
    return origin && { origin, points: track.points.map((v) => chart.project(add(v, origin))) };
  };
  const close = chart.about === own.host || !carried ? lay(own) : undefined;
  const near = !!close && (!carried || !small(chart, close.points, 0.4));
  const line = near ? close : lay(carried!);
  if (!line) return;
  return {
    near,
    points: line.points,
    at: (mark: LegMark) => chart.project(add((near ? undefined : mark.carried) ?? mark.at, line.origin)),
  };
}

// How far a line reaches on the chart, across. A line that falls together to
// a point at this scale says nothing there.
function across(points: readonly Point[]) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const p of points) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  }
  return Math.hypot(right - left, bottom - top);
}

const small = ({ box }: HelmChart, points: readonly Point[], share = 0.75) =>
  !box || across(points) < share * Math.min(box.right - box.left, box.bottom - box.top);

// Where that takes her: the legs about the next worlds, and those worlds
// where they will be by then.
function drawAhead(
  ctx: CanvasRenderingContext2D,
  ahead: CourseInk,
  elapsed: number,
  chart: HelmChart,
  firstLeg: readonly Point[],
  // Not flown yet: in the one ink of what it is drawn for.
  only?: { ink: string; width: number; dash: number[]; ghosts?: boolean },
) {
  const { trace } = ahead;
  const from = trace && chart.world?.(trace.host);
  // Close in, her own world stands still and the path about it is the one to
  // read. The line that goes along with it is for a chart that holds them both.
  if (trace && from && small(chart, firstLeg)) {
    const next = trace.times.findIndex((t) => t > elapsed);
    const left = next < 0 ? [] : trace.points.slice(next);
    const points = [chart.fix, ...left.map((v) => chart.project(add(v, from)))];
    strokeLine(ctx, chart, points, 1.3, only ? only.ink.slice(0, 7) + '60' : inks.escape + '90', [2, 5]);
  }
  // Drawn about the world she passes, that world is there itself.
  const there = new Set<number>();
  for (const leg of ahead.legs) {
    const line = framed(leg, chart);
    if (line?.near) there.add(leg.leg);
    if (!line || across(line.points) < 18) continue;
    if (only) {
      strokeLine(ctx, chart, line.points, only.width, only.ink, only.dash);
      continue;
    }
    const color = legInk(leg);
    strokeLine(ctx, chart, line.points, 6, color + '1f');
    ctx.shadowColor = color;
    ctx.shadowBlur = 5;
    strokeLine(ctx, chart, line.points, 1.8, color + 'e6', leg.end === 'orbit' ? [] : [9, 5]);
    ctx.shadowBlur = 0;
    arrows(ctx, chart, line.points, color, 60, 150);
  }
  if (only && !only.ghosts) return;
  for (const ghost of ahead.ghosts) {
    const origin = chart.world?.(ghost.host);
    if (!origin || (ghost.why === 'pass' && there.has(ghost.leg))) continue;
    const p = chart.project(add(ghost.at, origin));
    if (!chart.inView(p)) continue;
    const rim = chart.project(add(add(ghost.at, [ghost.radiusKm, 0, 0]), origin));
    const r = Math.max(5, Math.hypot(rim.x - p.x, rim.y - p.y));
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fillStyle = '#b3b5bb2e';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#e0dfdbb0';
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// Where a burn leaves her if it is held a while more: a dotted line, since
// she is not on it yet, and red where it brings her down.
const whatIfInk = (whatIf: WhatIfInk) => (whatIf.end === 'impact' ? '#ffb3a3' : '#ffffff');
function whatIfLine(whatIf: WhatIfInk, chart: HelmChart) {
  const origin = chart.world?.(whatIf.host);
  return origin && whatIf.points.map((v) => chart.project(add(v, origin)));
}
function drawWhatIf(ctx: CanvasRenderingContext2D, whatIf: WhatIfInk, chart: HelmChart) {
  const points = whatIfLine(whatIf, chart);
  if (!points) return;
  const color = whatIfInk(whatIf);
  strokeLine(ctx, chart, points, 1.8, color + 'd8', [1.5, 5]);
  arrows(ctx, chart, points, color, 90, 170);
  drawAhead(ctx, whatIf.ahead, 0, chart, points, { ink: color + 'b8', width: 1.6, dash: [1.5, 5] });
}

// The planned slingshot: dashed green, as any flight is that the helm offers
// and she has not flown. Once the burn is done it stays under the course she
// is really on, so the one can be read against the other.
function drawPlan(ctx: CanvasRenderingContext2D, plan: PlanInk, elapsed: number, chart: HelmChart) {
  const origin = chart.world?.(plan.host);
  if (!origin) return;
  const points = plan.points.map((v) => chart.project(add(v, origin)));
  const ink = navInks.course + (plan.flown ? '70' : 'e6');
  if (!plan.flown) {
    strokeLine(ctx, chart, points, 7, navInks.course + '2e');
    ctx.shadowColor = navInks.course;
    ctx.shadowBlur = 6;
  }
  strokeLine(ctx, chart, points, plan.flown ? 1.4 : 1.9, ink, [10, 6]);
  drawAhead(ctx, plan.ahead, elapsed, chart, points, { ink, width: plan.flown ? 1.4 : 1.9, dash: [10, 6], ghosts: !plan.flown });
  ctx.shadowBlur = 0;
  if (!plan.flown) arrows(ctx, chart, points, navInks.course, 80, 170);
}

// Where to light the drive for it, and what the pass it leads to gives.
function drawPlanMarks(ctx: CanvasRenderingContext2D, plan: PlanInk, elapsed: number, chart: HelmChart) {
  const origin = chart.world?.(plan.host);
  if (!origin || plan.flown) return;
  const color = navInks.course;
  ctx.strokeStyle = color;
  if (plan.burn) {
    const p = chart.project(add(plan.burn.at, origin));
    if (chart.inView(p)) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const turn of [1, -1]) {
        ctx.moveTo(p.x - 5, p.y - 5 * turn);
        ctx.lineTo(p.x + 5, p.y + 5 * turn);
      }
      ctx.moveTo(p.x + 10, p.y);
      ctx.arc(p.x, p.y, 10, 0, TAU);
      ctx.stroke();
      name(chart, p, plan.burn.text, color, 14, 'helm/plan/burn', { text: plan.burn.note, color: '#e4e2de' }, [0, 16, 34, 56]);
    }
  }
  for (const leg of plan.ahead.legs) {
    const { flyby } = leg;
    const mark = flyby && leg.marks.find((it) => it.elapsed === flyby.elapsed);
    const line = mark && framed(leg, chart);
    const p = line?.at(mark!);
    if (!p || !chart.inView(p)) continue;
    ctx.lineWidth = 1.6;
    ctx.fillStyle = '#0d0f13d9';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 6);
    ctx.lineTo(p.x + 6, p.y);
    ctx.lineTo(p.x, p.y + 6);
    ctx.lineTo(p.x - 6, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    name(
      chart, p, 'Plan · past ' + spoken(leg.name) + ' ' + helmDistance(flyby!.altitude), color, 13, 'helm/plan/pass',
      { text: 'in ' + helmTime(flyby!.elapsed - elapsed) + ' · ' + flybyWords(flyby!), color: '#e4e2de' }, [0, 16, 34, 56, 84],
    );
  }
}

const navInks = { course: '#8dffd0', plane: '#c9b6ff', pass: '#ffe08a', ring: '#a7abb2' };

// The lines to what she is flown at are drawn where the chart is close enough
// to tell them apart. Wider than that they would be a knot of ink at a world.
function navShown(lines: NonNullable<NavInk['lines']>, at: (v: Vec3) => Point) {
  const long = (a: Vec3, b: Vec3, least: number) => {
    const p = at(a),
      q = at(b);
    return Math.hypot(p.x - q.x, p.y - q.y) >= least;
  };
  const round = !lines.circle || long(lines.circle[0], lines.circle[Math.floor(lines.circle.length / 2)], 56);
  return {
    circle: !!lines.circle && round,
    nodes: !!lines.nodes && round && long(lines.nodes.up, lines.nodes.down, 56),
    drop: !!lines.drop && round && long(lines.drop.from, lines.drop.foot, 9),
    approach: !!lines.approach && round,
  };
}

/** Signed, as a height off a plane is read. */
export const helmHeight = (km: number) => (km >= 0 ? '+' : '−') + helmDistance(Math.abs(km));

export function drawHorizon(ctx: CanvasRenderingContext2D, nav: Pick<NavInk, 'horizon' | 'watch'>, chart: HelmChart) {
  // The horizon is a ring about her, in the plane of the chart.
  const samples = horizon(nav.watch?.masks ?? [], nav.horizon);
  const at = (angle: number, distance: number) => chart.project([
    chart.at[0] + Math.cos(angle) * distance,
    chart.at[1] + Math.sin(angle) * distance,
    chart.at[2],
  ]);
  const ring = samples.map(p => at(p.angle, p.distance));
  const wide = Math.max(...ring.map((p) => Math.hypot(p.x - chart.fix.x, p.y - chart.fix.y)));
  // Drawn where the chart is wide enough to hold a good part of it.
  const outer = ring.filter((p, i) => !samples[i].masked && chart.inView(p));
  if (wide < 60 || !outer.length) return;
  ctx.save();
  if (samples.some(p => p.masked)) {
    // Tint only the missing sectors, between the near limb and the limit.
    roundGlobe(ctx, chart.disc, () => {
      ctx.beginPath();
      for (const p of ring) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      for (const { angle } of samples) {
        const p = at(angle, nav.horizon);
        if (angle === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.fillStyle = '#9374ce17';
      ctx.fill('evenodd');
    });
    for (const { name, at: [x, y, z], radius } of nav.watch?.masks ?? []) {
      const d = Math.hypot(x, y);
      if (d >= nav.horizon * 0.65 || radius ** 2 - z ** 2 < (0.1 * d) ** 2) continue;
      const p = at(Math.atan2(y, x), nav.horizon * 0.68);
      if (chart.inView(p)) chart.label(p, name + ' shadow', '#c5adff', 5, 'helm/shadow/' + name);
    }
  }
  if (!nav.watch?.fit.sweeping) {
    strokeLine(ctx, chart, ring, 1.2, navInks.ring + '88', [3, 7]);
    const top = outer.reduce((a, b) => (b.y < a.y ? b : a));
    if (chart.inView(top))
      chart.label(top, 'Helm horizon', navInks.ring, 6, 'helm/horizon', {
        text: Math.round(nav.horizon).toLocaleString('en-US') + ' km',
        color: '#babdc3',
      });
  }
  ctx.restore();
}

// Navigation's lines, under every marker: the horizon, the circle of what is
// picked, where the two orbits cross, the drop to her plane, and the course.
function drawNavLines(ctx: CanvasRenderingContext2D, nav: NavInk, chart: HelmChart, origin: Vec3) {
  const at = (v: Vec3) => chart.project(add(v, origin));
  const line = (points: Point[], color: string, width: number, dash: number[] = []) =>
    strokeLine(ctx, chart, points, width, color, dash);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  drawHorizon(ctx, nav, chart);
  const { lines, course } = nav;
  const shown = lines && navShown(lines, at);
  if (lines?.circle && shown?.circle) line(lines.circle.map(at), '#ffca8066', 1.2, [5, 6]);
  if (lines?.nodes && shown?.nodes) {
    const up = at(lines.nodes.up),
      down = at(lines.nodes.down);
    line([down, up], navInks.plane + 'b0', 1.3, [8, 5]);
    ctx.fillStyle = navInks.plane;
    for (const [p, rising] of [
      [up, true],
      [down, false],
    ] as const) {
      if (!chart.inView(p)) continue;
      // A wedge that points the way the other orbit goes through her plane.
      const tall = rising ? -6 : 6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + tall);
      ctx.lineTo(p.x + 5, p.y - tall * 0.6);
      ctx.lineTo(p.x - 5, p.y - tall * 0.6);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (lines?.drop && shown?.drop) {
    // From where it is to the place in her plane under it.
    const foot = at(lines.drop.foot);
    line([foot, at(lines.drop.from)], navInks.plane + '90', 1.1, [2, 4]);
    ctx.beginPath();
    ctx.ellipse(foot.x, foot.y, 5, 2.4, 0, 0, TAU);
    ctx.strokeStyle = navInks.plane + 'c0';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  if (course) {
    const points = course.points.map(at);
    line(points, navInks.course + '2e', 7);
    ctx.shadowColor = navInks.course;
    ctx.shadowBlur = 6;
    line(points, navInks.course + 'e6', 1.8, [10, 6]);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

// Navigation's marks and their names, over the markers of the chart.
function drawNavMarks(ctx: CanvasRenderingContext2D, nav: NavInk, chart: HelmChart, origin: Vec3) {
  const at = (v: Vec3) => chart.project(add(v, origin));
  const { lines, course } = nav;
  const shown = lines && navShown(lines, at);
  ctx.save();
  ctx.setLineDash([]);
  if (lines?.nodes && shown?.nodes) {
    // Named at one end of the line: the one farther right, clear of the helm's card.
    const ends = [at(lines.nodes.up), at(lines.nodes.down)].filter(chart.inView).sort((a, b) => b.x - a.x);
    if (ends.length)
      name(chart, ends[0], 'Planes cross', navInks.plane, 9, 'helm/node', {
        text: lines.nodes.inclination.toFixed(1) + '° apart',
        color: '#e4e2de',
      });
  }
  if (lines?.drop && shown?.drop) {
    const foot = at(lines.drop.foot);
    if (chart.inView(foot))
      name(chart, foot, 'Off her plane', navInks.plane, 8, 'helm/drop', {
        text: helmHeight(lines.drop.height),
        color: '#e4e2de',
      });
  }
  if (lines?.approach && shown?.approach) {
    const mine = at(lines.approach.at),
      theirs = at(lines.approach.other);
    ctx.strokeStyle = navInks.pass;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mine.x, mine.y);
    ctx.lineTo(theirs.x, theirs.y);
    ctx.stroke();
    for (const p of [mine, theirs]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, TAU);
      ctx.fillStyle = '#0d0f13d9';
      ctx.fill();
      ctx.stroke();
    }
    if (chart.inView(mine))
      name(chart, mine, 'Nearest ' + helmDistance(lines.approach.range), navInks.pass, 9, 'helm/pass', {
        text: 'in ' + helmTime(lines.approach.seconds),
        color: '#babdc3',
      });
  }
  if (course) {
    const end = at(course.points.at(-1)!);
    ctx.strokeStyle = navInks.course;
    ctx.lineWidth = 1.6;
    if (course.burn) {
      const p = at(course.burn);
      ctx.beginPath();
      ctx.moveTo(p.x - 5, p.y - 5);
      ctx.lineTo(p.x + 5, p.y + 5);
      ctx.moveTo(p.x - 5, p.y + 5);
      ctx.lineTo(p.x + 5, p.y - 5);
      ctx.stroke();
      if (chart.inView(p))
        name(chart, p, 'Burn', navInks.course, 9, 'helm/burn', { text: 'drive lit', color: '#babdc3' });
    }
    ctx.beginPath();
    ctx.arc(end.x, end.y, 7, 0, TAU);
    ctx.stroke();
    if (chart.inView(end))
      name(chart, end, 'Arrive', navInks.course, 11, 'helm/arrive', {
        text: 'in ' + helmTime(course.seconds),
        color: '#babdc3',
      });
  }
  ctx.restore();
}

/** Every ship and station in reach that the chart does not mark itself, once
 * the chart has marked its own. Those that fall together at this scale share
 * a mark and a count. */
export function drawHelmContacts(ctx: CanvasRenderingContext2D, ink: HelmInk, chart: HelmChart) {
  const { nav } = ink;
  const { origin } = chart;
  if (!nav || !origin) return;
  const at = (v: Vec3) => chart.project(add(v, origin));
  ctx.save();
  ctx.setLineDash([]);
  type Seen = { p: Point; contact: NavInk['contacts'][number] };
  const seen: Seen[] = [];
  for (const contact of nav.contacts) {
    const p = at(contact.at);
    if (chart.inView(p)) seen.push({ p, contact });
  }
  const glyph = (p: Point, kind: 'ship' | 'station' | 'many', color: string) => {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    ctx.fillStyle = '#0d0f13d9';
    ctx.beginPath();
    if (kind === 'many') {
      // Several at one place: a ring about a point.
      ctx.arc(p.x, p.y, 6.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, TAU);
      ctx.fillStyle = color;
    } else if (kind === 'station') ctx.rect(p.x - 4, p.y - 4, 8, 8);
    else {
      ctx.moveTo(p.x, p.y - 5.5);
      ctx.lineTo(p.x + 5.5, p.y);
      ctx.lineTo(p.x, p.y + 5.5);
      ctx.lineTo(p.x - 5.5, p.y);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
  };
  // A knot under her own marker is named clear of it.
  const clear = (p: Point) => (Math.hypot(p.x - chart.fix.x, p.y - chart.fix.y) < chart.size ? chart.size + 6 : 10);
  const aimed = ink.target?.to;
  for (const world of new Set(seen.map(({ contact }) => contact.world))) {
    const here = seen.filter(({ contact }) => contact.world === world);
    const [first] = here;
    const spread = Math.max(...here.map(({ p }) => Math.hypot(p.x - first.p.x, p.y - first.p.y)));
    if (here.length > 2 && spread < 15) {
      // The chart is too wide to tell a world's ships apart: one mark, and how many.
      glyph(first.p, 'many', navInks.ring);
      // A pick here takes the nearest of them. The helm's list has the rest.
      chart.hit?.((here.find(({ contact }) => contact.to === aimed) ?? first).contact.to, first.p, 24);
      if (!here.some(({ contact }) => contact.to === aimed))
        name(
          chart,
          first.p,
          world + ' · ' + here.length + ' in reach',
          '#dedbd3',
          clear(first.p),
          'helm/knot/' + world,
          undefined,
          [0, 16, 34, 56, 84],
        );
      continue;
    }
    for (const { p, contact } of here) {
      // One the chart marks itself needs no second mark.
      if (chart.marked?.(contact.to)) continue;
      glyph(p, contact.kind, contact.color);
      chart.hit?.(contact.to, p, 22);
      const report = nav.watch?.tracks.get(contact.to);
      if (contact.to !== aimed) name(chart, p, contact.name, contact.color, clear(p), 'helm/contact/' + contact.to,
        report && sensorTag(report));
    }
  }
  ctx.restore();
}

// The low and the high points of the legs to come, where they end, and the
// worlds she passes with what each pass does to her.
function drawAheadMarks(ctx: CanvasRenderingContext2D, ahead: CourseInk, elapsed: number, chart: HelmChart) {
  const tag = (seconds: number, more = '') => ({ text: 'in ' + helmTime(seconds) + more, color: '#babdc3' });
  for (const leg of ahead.legs) {
    const line = framed(leg, chart);
    if (!line || across(line.points) < 18) continue;
    const color = legInk(leg);
    for (const mark of leg.marks) {
      const p = line.at(mark);
      if (!chart.inView(p)) continue;
      const pass = leg.flyby && mark.kind === 'periapsis' && mark.elapsed === leg.flyby.elapsed ? leg.flyby : undefined;
      // Within a pass the low point is the one that counts.
      if (leg.flyby && !pass) continue;
      ctx.strokeStyle = color;
      ctx.fillStyle = '#0d0f13d9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (mark.kind === 'impact') {
        for (const turn of [1, -1]) {
          ctx.moveTo(p.x - 6, p.y - 6 * turn);
          ctx.lineTo(p.x + 6, p.y + 6 * turn);
        }
        ctx.lineWidth = 2.4;
      } else {
        const tall = mark.kind === 'apoapsis' ? 7 : 5;
        ctx.moveTo(p.x, p.y - tall);
        ctx.lineTo(p.x + 5, p.y);
        ctx.lineTo(p.x, p.y + tall);
        ctx.lineTo(p.x - 5, p.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();
      const key = 'helm/leg/' + leg.leg + '/' + mark.kind;
      const seconds = mark.elapsed - elapsed;
      if (pass)
        name(chart, p, 'Past ' + spoken(leg.name) + ' ' + helmDistance(pass.altitude), color, 13, key, tag(seconds, ' · ' + flybyWords(pass)), [0, 16, 34, 56]);
      else
        name(
          chart,
          p,
          mark.kind === 'escape'
            ? (mark.meets ? 'Meets ' : 'Leaves for ') + spoken(mark.into!)
            : mark.kind === 'impact'
              ? 'Falls to ' + spoken(leg.name)
              : leg.name + ' ' + (mark.kind === 'periapsis' ? 'low ' : 'high ') + helmDistance(mark.altitude),
          color,
          11,
          key,
          tag(seconds),
        );
    }
  }
  for (const ghost of ahead.ghosts) {
    // A pass is named at its low point. A world she leaves is named where she leaves it.
    if (ghost.why !== 'leave') continue;
    const origin = chart.world?.(ghost.host);
    const p = origin && chart.project(add(ghost.at, origin));
    if (p && chart.inView(p))
      name(chart, p, ghost.name + ' by then', '#e0dfdb', 10, 'helm/ghost/' + ghost.leg, tag(ghost.elapsed - elapsed));
  }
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
      const color = mark.kind === 'impact' ? inks.impact : mark.kind === 'escape' ? inks.escape : '#f8f7f4';
      ctx.strokeStyle = color;
      ctx.fillStyle = '#0d0f13d9';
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
            ? (ink.meets ? 'Meets ' : 'Leaves for ') + spoken(ink.onward)
            : markNames.escape
          : mark.kind === 'impact'
            ? markNames.impact
            : markNames[mark.kind] + ' ' + helmDistance(mark.altitude);
      // Its place among the marks of its kind names it from one fix of the path to the next.
      seen[mark.kind] = (seen[mark.kind] ?? 0) + 1;
      name(chart, p, what, color, 11, 'helm/' + mark.kind + '/' + seen[mark.kind], {
        text: 'in ' + helmTime(mark.elapsed - ink.elapsed),
        color: '#babdc3',
      });
    }
  }
  if (ink.whatIf) {
    const { host, mark, text, note } = ink.whatIf;
    const from = chart.world?.(host);
    const color = whatIfInk(ink.whatIf);
    let p = mark && from && chart.project(add(mark, from));
    const there = !!p && chart.inView(p);
    // Past the edge of the chart it is named on the last of the line that shows.
    if (!there) p = whatIfLine(ink.whatIf, chart)?.findLast((at) => chart.inView(at));
    if (p) {
      if (there) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
      }
      name(chart, p, text, color, 9, 'helm/what-if', { text: note, color: '#ffce85' }, [0, 16, 34, 56]);
    }
  }
  if (ink.plan) drawPlanMarks(ctx, ink.plan, ink.elapsed, chart);
  if (ink.ahead) drawAheadMarks(ctx, ink.ahead, ink.elapsed, chart);
  if (ink.nav && origin) drawNavMarks(ctx, ink.nav, chart, origin);
  const { target } = ink;
  if (target && origin) {
    const p = chart.project(add(target.at, origin));
    const color = target.ready ? '#7dffc4' : '#ffca80';
    const gap = Math.hypot(p.x - fix.x, p.y - fix.y);
    const report = target.to && ink.nav?.watch?.tracks.get(target.to);
    if (gap > chart.size * 0.9 + 16 && (!report || (!report.blockedBy && report.source !== 'Chart'))) {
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
      // One ship has one name.
      if (!target.to || !chart.named?.(target.to))
        name(chart, p, target.name, color, 19, 'helm/target', { text: target.note, color: '#e4e2de' });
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
      const color = thrust.lit ? '#ffb84d' : '#d2d0cb';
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
