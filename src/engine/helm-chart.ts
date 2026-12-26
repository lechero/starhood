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
  target?: { to?: string; name: string; at: Vec3; ready: boolean; note: string };
  /** The world a path that leaves passes on to. */
  onward?: string;
  /** Everything in reach of the helm, and how what she is flown at lies to her. */
  nav?: NavInk;
}

/**
 * Navigation's ink, all of it about the same world as the rest: every ship
 * and station within the helm's horizon, the course the helm would fly to the
 * one picked, and the lines that say how that one lies to her.
 */
export interface NavInk {
  /** How far the helm looks, in km. */
  horizon: number;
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
  /** The world the ink is about, from the world the chart is about, in km. Nothing where the chart cannot place it. */
  origin?: Vec3;
  /** Where she is: from the chart's world in km, and on the chart, with the size of her marker. */
  at: Vec3;
  fix: Point;
  size: number;
  /** A step of the chart's own scale in km, for a direction drawn at her. */
  step: number;
  inView(p: Point): boolean;
  /** Whether the chart already marks a ship or a station, by its key. */
  marked?(to: string): boolean;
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
  tag?: { text: string; color: string },
  reaches: readonly number[] = [0, 16, 34],
) {
  for (const out of reaches) if (chart.label(p, text, color, gap + out, key, tag)) return;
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

const navInks = { course: '#8dffd0', plane: '#c9b6ff', pass: '#ffe08a', ring: '#5fb8d8' };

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

// Navigation's lines, under every marker: the horizon, the circle of what is
// picked, where the two orbits cross, the drop to her plane, and the course.
function drawNavLines(ctx: CanvasRenderingContext2D, nav: NavInk, chart: HelmChart, origin: Vec3) {
  const at = (v: Vec3) => chart.project(add(v, origin));
  const line = (points: Point[], color: string, width: number, dash: number[] = []) => {
    if (points.length < 2) return;
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // The horizon is a ring about her, in the plane of the chart.
  const ring = Array.from({ length: 97 }, (_, i) => {
    const a = (TAU * i) / 96;
    return chart.project([
      chart.at[0] + Math.cos(a) * nav.horizon,
      chart.at[1] + Math.sin(a) * nav.horizon,
      chart.at[2],
    ]);
  });
  const wide = Math.max(...ring.map((p) => Math.hypot(p.x - chart.fix.x, p.y - chart.fix.y)));
  // Drawn where the chart is wide enough to hold a good part of it.
  if (wide > 60 && ring.some((p) => chart.inView(p))) {
    line(ring, navInks.ring + '66', 1.2, [3, 7]);
    const top = ring.reduce((a, b) => (b.y < a.y ? b : a));
    if (chart.inView(top))
      chart.label(top, 'Helm horizon', navInks.ring, 6, 'helm/horizon', {
        text: Math.round(nav.horizon).toLocaleString('en-US') + ' km',
        color: '#9fc3d9',
      });
  }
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
        color: '#cfe6f5',
      });
  }
  if (lines?.drop && shown?.drop) {
    const foot = at(lines.drop.foot);
    if (chart.inView(foot))
      name(chart, foot, 'Off her plane', navInks.plane, 8, 'helm/drop', {
        text: helmHeight(lines.drop.height),
        color: '#cfe6f5',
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
      ctx.fillStyle = '#04111fd9';
      ctx.fill();
      ctx.stroke();
    }
    if (chart.inView(mine))
      name(chart, mine, 'Nearest ' + helmDistance(lines.approach.range), navInks.pass, 9, 'helm/pass', {
        text: 'in ' + helmTime(lines.approach.seconds),
        color: '#9fc3d9',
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
        name(chart, p, 'Burn', navInks.course, 9, 'helm/burn', { text: 'drive lit', color: '#9fc3d9' });
    }
    ctx.beginPath();
    ctx.arc(end.x, end.y, 7, 0, TAU);
    ctx.stroke();
    if (chart.inView(end))
      name(chart, end, 'Arrive', navInks.course, 11, 'helm/arrive', {
        text: 'in ' + helmTime(course.seconds),
        color: '#9fc3d9',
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
    ctx.fillStyle = '#04111fd9';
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
          '#a8e6ff',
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
      if (contact.to !== aimed) name(chart, p, contact.name, contact.color, clear(p), 'helm/contact/' + contact.to);
    }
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
  if (ink.nav && origin) drawNavMarks(ctx, ink.nav, chart, origin);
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
