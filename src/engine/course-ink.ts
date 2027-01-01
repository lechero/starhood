import { approachNames } from '../lib/flight/approach';
import { flagGold, pennant, type ChartFlags } from './chart-flags';
import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import { plainFigures, type DeckFigures } from '../lib/flight/deck-figures';
import { canPlotContact, type MapHit } from './ship-rendezvous';
import { labelSlots } from './label-slots';
import type { DeckStatus } from './ship-ports';
import type { AssistSettings } from './ship-assist';
import { drawAssist, orbitArc, transferMilestones } from './ship-transfer';
import { motionAt, thrustCue, velocityAngles } from './ship-speed';
import { screenDirection } from './ship-transit';
import { courseTracks, parkingOrbit, type CourseFrame, type CoursePoint } from './ship-course';
import type { Course } from '../lib/flight/navigation';
import { courseStages, stageInk, stagePins } from './course-stages';
import { drawPass } from './course-pass';
import { drawCloseUps, drawTimeMarks, drawWells, labelTimeMarks, wellEvents, wellInk } from './course-gravity';
import { facilityKey } from './facilities';
import { assignedDock } from './docking';
import { berthNames } from '../lib/flight/ship-docking';

type Mark = CoursePoint & { r: number };
/** A flight drawn beside the one plotted, and the name on it. The lit one stands out. */
export interface SidePath {
  course: Course;
  name: string;
  color: string;
  lit: boolean;
}
const sideTracks = new WeakMap<Course, { rotating: boolean; route: ReturnType<typeof courseTracks>['route'] }>();
/** The same flight in the frame of the chart it is drawn on. */
function sideRoute(course: Course, rotating: boolean) {
  let found = sideTracks.get(course);
  if (found?.rotating !== rotating) sideTracks.set(course, (found = { rotating, route: courseTracks(course, rotating).route }));
  return found.route;
}
/** The flight planned: a silver line in a gold light. Burning it is amber. */
const silver = '#f0ede6';
const light = '#ffb547';
const amber = '#ffcb8c';
const captionSlots = labelSlots<[number, number]>();

// Unroll the remaining flight from the moving ship to the moving gate.
// When the charts meet, this trace lies on the full course stroke.
export function drawRouteTrace(ctx: CanvasRenderingContext2D, f: CourseFrame, elapsed: number, t: number) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(f.fix.x * t, f.fix.y * t);
  for (const [i, point] of f.path.route.entries()) {
    if (f.path.course.samples[i].elapsed < elapsed) continue;
    const p = f.place(point);
    ctx.lineTo(p.x * t, p.y * t);
  }
  ctx.shadowBlur = 9;
  ctx.shadowColor = light;
  ctx.strokeStyle = silver;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  for (const m of [f.ship, f.station, ...f.planets]) {
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCourse(
  ctx: CanvasRenderingContext2D,
  f: CourseFrame,
  s: DeckStatus,
  orbits: boolean,
  labels: boolean,
  models: boolean,
  options: {
    tracks?: boolean;
    overlays?: Omit<MapHit, 'id'>[];
    route?: boolean;
    assist?: AssistSettings;
    // The worlds where the player holds a place of their own, and what to say of each.
    flags?: ChartFlags;
    paths?: readonly SidePath[];
    /** How a game on the flight writes its figures. */
    figures?: DeckFigures;
  } = {},
) {
  const { tracks = true, overlays = [], assist, figures = plainFigures } = options;
  const { path, place, ship, station, width: w, height: h, viewport } = f;
  const { course } = path;
  const hits: MapHit[] = [];
  const busy = [...overlays];
  const placeCaption = captionSlots(ctx);
  const xLimit = w / 2 - 9,
    yLimit = h / 2 - 8;
  const font = Math.max(11, Math.min(14, Math.round(viewport.width / 43)));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  function line(points: CoursePoint[], color: string, width: number, dash: number[] = []) {
    ctx.beginPath();
    // At encounter range most of a solar transfer lies hundreds of
    // screens away. Skip offscreen dashes and keep the crossing segments.
    let last: CoursePoint | undefined;
    for (const p of points) {
      if (f.power > 10 && last && (
        (p.x > w && last.x > w) || (p.x < -w && last.x < -w) ||
        (p.y > h && last.y > h) || (p.y < -h && last.y < -h)
      )) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
      last = p;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function dot(p: CoursePoint, r: number, color: string) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function reserve(p: Mark, id?: string) {
    if (!f.visible(p, p.r)) return;
    const rect = { x: p.x, y: p.y, w: 2 * p.r, h: 2 * p.r };
    busy.push(rect);
    // A world at its true size can be smaller than a fingertip.
    const reach = Math.max(rect.w, 36);
    if (id) hits.push({ id, ...rect, w: reach, h: reach });
  }
  function caption(p: Mark, text: string, color: string, id?: string, small = false, stage = false) {
    if (!labels || !f.visible(p)) return;
    const height = small ? 11 : font;
    ctx.font = (small && !stage ? '500 ' : '600 ') + height + 'px system-ui, sans-serif';
    const width = ctx.measureText(text).width + 14;
    // Keep the arrival time on the side opposite the incoming orbit trace.
    const side = p === forecast && live.point.y < p.y ? 1 : -1;
    const offsets: [number, number][] = [
      [0, side],
      [0, -side],
      [1, 0],
      [-1, 0],
      [1, -1],
      [-1, 1],
      [1, 1],
      [-1, -1],
    ];
    // A second line clears the first caption when a ship and a world
    // share a fix, even at the smallest phone type size.
    if (options.route) offsets.push([0, -2.5], [0, 2.5], [-1, -2.5], [1, -2.5], [-1, 2.5], [1, 2.5]);
    // At a tight rendezvous the ETA and the planet's present-day label
    // can fill both rows. A stage can reach past them with its leader.
    if (stage) offsets.push([1.7, 0], [-1.7, 0], [1, -4], [-1, -4], [1, 4], [-1, 4]);
    // Keep successful slots while flying. A resize or an open sheet
    // changes the clear area, so try the positions nearest the model again.
    const key = p === timing ? 'route-time' : (id ?? text);
    return placeCaption(options.route ? [viewport.width, viewport.height, key].join('/') : key, offsets, ([u, v]) => {
      const x = Math.max(width / 2 - xLimit, Math.min(xLimit - width / 2, p.x + (p.r + width / 2 + 4) * u));
      const target = p.y + Math.sign(v) * p.r + v * (height + 6);
      const y = options.route ? Math.max(height - yLimit, Math.min(yLimit - height, target)) : target;
      if (
        Math.abs(y) + height > yLimit ||
        busy.some((b) => Math.abs(x - b.x) < (width + b.w) / 2 && Math.abs(y - b.y) < (height + 6 + b.h) / 2)
      )
        return false;
      const rect = { x, y, w: width, h: height + 9 };
      busy.push(rect);
      if (id) hits.push({ id, ...rect });
      if (stage) {
        // A leader touches the model rim if the true fix is inside a
        // planet or ship. Never shift a burn along the track to make room.
        const d = Math.hypot(x - p.x, y - p.y);
        const a = Math.min(1, p.r / d);
        line([{ x: p.x + (x - p.x) * a, y: p.y + (y - p.y) * a }, rect], color + '99', 1);
        ctx.beginPath();
        ctx.roundRect(x - width / 2, y - rect.h / 2, width, rect.h, 6);
        ctx.fillStyle = '#111317f5';
        ctx.fill();
        ctx.strokeStyle = color + 'a0';
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#090a0e';
        ctx.lineWidth = 4;
        ctx.strokeText(text, x, y);
      }
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      return true;
    });
  }

  const live = f.sites.find((site) => site.body.id === course.target)!;
  const forecast = f.projected ? { ...f.end, r: f.combined ? 10 : station.r + 4 } : undefined;
  const cut = course.samples.findIndex((sample) => sample.elapsed >= s.state.elapsed);
  const parking = orbits && parkingOrbit(f, s.state.elapsed);
  const link = tracks && parking ? parking.link : undefined;
  const wells = f.projected && tracks ? drawWells(ctx, f, s.state.elapsed) : [];
  if (parking) {
    line(parking.ring, '#c1beb7b8', 1.4, parking.enlarged ? [3, 4] : []);
    if (parking.wait.length) line(parking.wait, silver, 2);
    if (link) {
      line(link.points, '#ffbe7244', 5);
      line(link.points, stageInk.burn, 2, [5, 3]);
      dot(link.join, 4, '#1b1e24');
      dot(link.join, 2.5, silver);
    }
    dot(parking.exit, 5, '#0e1014');
    dot(parking.exit, 3.2, stageInk.burn);
  }
  // Draw full orbital planes through the live ephemeris fixes. A lunar
  // route has only one relevant parent frame, even when zoomed far out.
  if (orbits && !f.localMix) {
    for (const site of f.sites) {
      const { body } = site;
      if (!body.orbit || (path.local ? body.id !== 'moon' : body.parentId !== 'sun')) continue;
      // An inertial ellipse is not the path Mars follows in a rotating frame.
      if (f.projected && path.rotating && body.id === course.target) continue;
      const primary = body.id === course.origin || body.id === course.target;
      if (!primary && !f.visible(site.point, Math.max(w, h) * 2)) continue;
      const points = orbitArc(site, s, true).map(f.vector).map(([x, y, z]) =>
        place([x + f.position[0], y + f.position[1], z + f.position[2]]),
      );
      line(points, primary ? '#a5a9b091' : '#8c909750', primary ? 1.4 : 1);
    }
    line(path.origin.map(place), '#aeb2b9', 1.6, [5, 6]);
    const sweep = f.projected ? [live.point, ...path.target.slice(cut).map(place)] : path.target.map(place);
    line(sweep, amber, 1.6, [5, 6]);
    // The amber globe is where the destination will be when Aurora arrives.
    const ghost = f.projected && f.planets.find((p) => p.site.body.id === course.target);
    if (ghost && Math.hypot(f.future.x - live.point.x, f.future.y - live.point.y) > ghost.r + 4) {
      dot(f.future, ghost.r, '#ffc98033');
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(f.future.x, f.future.y, ghost.r, 0, TAU);
      ctx.strokeStyle = amber;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (!f.projected && Math.hypot(f.future.x - live.point.x, f.future.y - live.point.y) > 32) {
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(f.future.x, f.future.y, 16 * f.size, 0, TAU);
      ctx.strokeStyle = amber;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
      dot(f.future, 16 * f.size, '#ffc98029');
    }
    if (!f.combined || Math.hypot(f.end.x - f.future.x, f.end.y - f.future.y) > 8)
      line([f.end, f.future], '#ffce98a8', 1, [3, 4]);
  }

  let departure: Mark | undefined;
  let timing: Mark | undefined;
  const coasts: Mark[] = [];
  let future: CoursePoint[] = [];
  const route = tracks ? path.route.map((_, i) => f.trackPoint(i)) : [];
  const stages = tracks && f.projected ? courseStages(course, route, s.state.elapsed, f.fix) : undefined;
  const visibleFix = (p: CoursePoint) => link && Math.hypot(p.x - link.body.x, p.y - link.body.y) < link.radius
    ? link.join : p;
  const pins = stages ? stagePins(stages, visibleFix) : [];
  function drawRemaining(glow: boolean) {
    if (!stages) {
      if (glow) {
        ctx.shadowColor = light;
        ctx.shadowBlur = 9;
        line(future, '#ffbe5c38', 6);
      }
      line(future, silver, glow ? 2.4 : 2);
    } else for (const { phase, points } of stages) {
      // The parking orbit already shows the wait, once around at most.
      if (phase === 'wait' && parking && !parking.enlarged) continue;
      const color = stageInk[phase];
      const dash = phase === 'wait' || phase === 'flip' ? [3, 5] : [];
      const powered = phase === 'burn' || phase === 'brake';
      if (glow) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        line(points, color + '4d', powered ? 7 : 5, dash);
      }
      line(points, color, powered ? 3.5 : 2.2, dash);
    }
    ctx.shadowBlur = 0;
  }
  function drawTracks() {
    const past = cut < 0 ? route : [...route.slice(0, cut), f.fix];
    future = cut < 0 ? [] : [f.fix, ...route.slice(cut)];
    if (link) {
      // Suppress only the unresolved central strokes under the enlarged
      // orbit. The dashed scale transition ends on this exact boundary.
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w, -h, 2 * w, 2 * h);
      ctx.moveTo(link.body.x + link.radius, link.body.y);
      ctx.arc(link.body.x, link.body.y, link.radius, 0, TAU);
      ctx.clip('evenodd');
    }
    line(past, '#94989f', 2, [5, 4]);
    drawRemaining(true);
    if (link) ctx.restore();
    const modelsOnMap = [ship, station, ...f.planets];
    if (f.sun) modelsOnMap.push(f.sun);
    // A long journey leaves the origin world well away from its launch
    // position. Keep the start of the flown track marked at the original fix.
    const start = route[0];
    if (
      options.route &&
      s.state.elapsed > course.departure &&
      f.visible(start) &&
      modelsOnMap.every((m) => Math.hypot(m.x - start.x, m.y - start.y) > m.r + 18)
    ) {
      departure = { ...start, r: 6 };
      dot(start, 6, '#adb1b8');
      dot(start, 4, '#14161a');
      dot(start, 2, '#e7e4de');
      reserve(departure);
    }
    // Locate the direction cues by screen distance. The simulator samples
    // much more densely near the two ports than in the middle of the leg.
    if (options.route && future.length > 1) {
      const lengths = future.map((q, i) => (i ? Math.hypot(q.x - future[i - 1].x, q.y - future[i - 1].y) : 0));
      const span = lengths.reduce((n, d) => n + d, 0);
      // The centre of a short phone track often carries a correction burn.
      // Keep another coast arrow to either side when the sky allows.
      const fractions = span > 375 || (stages && course.burns?.length && span > 180) ? [0.27, 0.53, 0.79] : [0.53];
      let at = 0,
        nextBlock = 0;
      for (let i = 1; i < future.length; i++) {
        const a = future[i - 1],
          b = future[i];
        const d = lengths[i];
        if (!d) continue;
        // Reserve a narrow corridor for the line, including on diagonals.
        // Leave the rest of the sky available for captions and tap targets.
        const extent = Math.hypot(w, h);
        nextBlock = Math.max(nextBlock, at + Math.hypot(a.x, a.y) - extent);
        for (; labels && nextBlock <= at + d; nextBlock += 10) {
          const u = (nextBlock - at) / d;
          const point = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
          if (f.visible(point)) busy.push({ ...point, w: 8, h: 8 });
          else if (Math.hypot(point.x, point.y) > extent) break;
        }
        nextBlock = Math.max(nextBlock, at + d);
        for (const fraction of fractions) {
          const along = span * fraction - at;
          if (along <= 0 || along > d) continue;
          const x = a.x + ((b.x - a.x) * along) / d,
            y = a.y + ((b.y - a.y) * along) / d;
          if (!f.visible({ x, y }) || modelsOnMap.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 15)) continue;
          if (fraction === 0.53) timing = { x, y, r: 5 };
          if (pins.some(p => Math.hypot(p.x - x, p.y - y) < 16)) continue;
          const j = cut + i - 1;
          const start = i === 1 ? s.state.elapsed : course.samples[j - 1].elapsed;
          const instant = start + (course.samples[j].elapsed - start) * along / d;
          const phase = stages?.find(stage => stage.end > instant)?.phase;
          if (phase === 'coast') coasts.push({ x, y, r: 5 });
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
          const arrow = [
            { x: -5, y: -4 },
            { x: 2, y: 0 },
            { x: -5, y: 4 },
          ];
          line(arrow, '#131519', 4);
          line(arrow, phase ? stageInk[phase] : '#edeae2', 1.8);
          ctx.restore();
        }
        at += d;
      }
    }
    if (stages) return [];
    return transferMilestones(
      ctx,
      (p) => {
        const q = place(p);
        if (!f.visible(q) || modelsOnMap.some((m) => Math.hypot(m.x - q.x, m.y - q.y) < m.r + 7)) return null;
        return q;
      },
      s,
      (i) => path.route[i],
    );
  }
  // Too close in, the other flights would only be strokes across the sky.
  const sides = tracks && f.power < 4 && !f.localMix
    ? (options.paths ?? []).filter((side) => side.course !== course).map((side) => ({ ...side, points: sideRoute(side.course, path.rotating).map(place) }))
    : [];
  for (const { points, color, lit } of [...sides].sort((a, b) => Number(a.lit) - Number(b.lit))) {
    line(points, '#0e1014', lit ? 5 : 3.5);
    line(points, color + (lit ? '' : '8c'), lit ? 2.8 : 1.5, lit ? [] : [7, 4]);
    const end = points.at(-1)!;
    dot(end, lit ? 5 : 4, '#0e1014');
    dot(end, lit ? 3.5 : 2.5, color);
  }
  const marks = tracks ? drawTracks() : [];
  function leader(fix: CoursePoint, p: Mark, color: string) {
    if (!f.visible(p, p.r)) return;
    const dx = p.x - fix.x,
      dy = p.y - fix.y,
      len = Math.hypot(dx, dy);
    if (len > p.r) {
      line([fix, { x: p.x - (dx * p.r) / len, y: p.y - (dy * p.r) / len }], color, 1.2, [3, 4]);
      dot(fix, 4.2, '#0e1014');
      dot(fix, 2.6, color);
    }
  }
  const port = s.destination?.port;
  const arrivalId = models && port ? facilityKey(port) : undefined;
  reserve(ship, 'aurora');
  if (!f.projected) leader(f.fix, ship, silver);
  if (f.combined) reserve({ ...f.end, r: 16 }, arrivalId);
  else {
    reserve(station, arrivalId);
    leader(f.end, station, amber);
  }
  for (const p of f.planets) {
    leader(p.site.point, p, '#9fa3aa');
    reserve(p, assist || canPlotContact(s, p.site.body.id) ? p.site.body.id : undefined);
  }
  if (f.sun) {
    reserve(f.sun);
    leader(f.sun.point, f.sun, amber);
  }
  // Retain velocity and thrust bearings from the flight instruments.
  if (tracks && f.visible(ship) && !f.bow) {
    const velocity = velocityAngles(f.localMix
      ? motionAt(s, 'earth').velocity
      : f.velocity(motionAt(s, path.local ? 'earth' : 'sun').velocity));
    const thrust = thrustCue(s);
    for (const [vector, color, len] of [
      [velocity, '#76edff', 41],
      [thrust, amber, 28],
    ] as const) {
      if (vector.track === null) continue;
      const dir = screenDirection(vector.track, vector.elevation ?? 0, f.azimuth, f.polar);
      const length = Math.hypot(dir.x, dir.y);
      if (length < 0.1) continue;
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(Math.atan2(dir.y, dir.x));
      const tip = ship.r + len * length;
      const middle = (ship.r + tip) / 2;
      busy.push({
        x: ship.x + (middle * dir.x) / length,
        y: ship.y + (middle * dir.y) / length,
        w: Math.abs(dir.x) * len + 10,
        h: Math.abs(dir.y) * len + 10,
      });
      line(
        [
          { x: ship.r, y: 0 },
          { x: tip, y: 0 },
        ],
        color,
        1.7,
        vector === thrust && thrust.aim ? [4, 4] : [],
      );
      line(
        [
          { x: tip - 5, y: -3 },
          { x: tip, y: 0 },
          { x: tip - 5, y: 3 },
        ],
        color,
        1.7,
      );
      ctx.restore();
    }
  }
  // Follow the moving phase on the guide, clipping the tether behind the
  // globe even when the ship callout is on the other side of the orbit.
  const guided = parking && parking.enlarged && (link || s.state.elapsed <= course.departure);
  if (guided && parking) {
    leader(parking.current, ship, silver);
    dot(parking.current, 5, '#1a1d24');
    dot(parking.current, 3, silver);
  }
  // The instruments sit above WebGL. Clear the track under each model
  // so the orbit and course never draw across the surface or flight deck.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (const p of f.planets) dot(p, p.r + 1, silver);
  if (f.sun) dot(f.sun, f.sun.r + 1, silver);
  const gate = station.r + 3;
  if (!f.combined) dot(station, gate, silver);
  const pose = f.bow ?? s.motion;
  const bow = screenDirection(pose.heading, pose.pitch, f.azimuth, f.polar);
  ctx.translate(ship.x, ship.y);
  ctx.rotate(Math.atan2(bow.y, bow.x));
  ctx.scale(0.3 + 0.75 * Math.hypot(bow.x, bow.y), 0.46);
  const fade = ctx.createRadialGradient(0, 0, 0.7 * ship.r, 0, 0, ship.r * 1.1);
  fade.addColorStop(0, '#000');
  fade.addColorStop(1, '#0000');
  ctx.fillStyle = fade;
  ctx.fillRect(-ship.r * 1.1, -ship.r * 1.1, ship.r * 2.2, ship.r * 2.2);
  ctx.restore();
  if (!f.combined && f.visible(station, gate)) {
    ctx.beginPath();
    ctx.arc(station.x, station.y, gate, 0, TAU);
    ctx.strokeStyle = '#ffcb8c59';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = ((i + 0.5) * TAU) / 4;
      ctx.moveTo(station.x + Math.cos(angle - 0.19) * gate, station.y + Math.sin(angle - 0.19) * gate);
      ctx.arc(station.x, station.y, gate, angle - 0.19, angle + 0.19);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = amber;
    ctx.stroke();
  }
  if (forecast && f.visible(f.end)) {
    // At small scales the live globe can cover the arrival. Restore the
    // final approach over it, preserving the actual sampled curve.
    const body = f.combined
      ? f.planets.find(p => Math.hypot(p.x - f.end.x, p.y - f.end.y) < p.r + 10)
      : station;
    if (body) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(body.x, body.y, body.r + 3, 0, TAU);
      ctx.clip();
      line(future, '#13151ab0', 4);
      drawRemaining(false);
      ctx.restore();
    }
    dot(f.end, 10, '#393c4480');
    dot(f.end, 7, '#0e1014');
    const ring = course.portArcs ? stageInk.dock : silver;
    dot(f.end, 6, ring);
    dot(f.end, 4.5, '#1d1f25');
    dot(f.end, 1.8, ring);
  }
  // The ship's dashed tether and true position sit above a globe even
  // when the entire parking orbit fits inside its minimum icon radius.
  if (!guided && f.projected && f.visible(f.fix) && Math.hypot(ship.x - f.fix.x, ship.y - f.fix.y) > ship.r) {
    const body = f.planets.find(p => Math.hypot(p.x - f.fix.x, p.y - f.fix.y) < p.r + 1);
    // The enlarged orbital guide already shows the wait. Replaying the
    // true-scale ring here would put a second orbit across the globe.
    if (body && tracks && !(parking && parking.enlarged)) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(body.x, body.y, body.r + 1, 0, TAU);
      ctx.clip();
      line(future, '#13151ace', 5);
      drawRemaining(false);
      ctx.restore();
    }
    leader(f.fix, ship, silver);
  }
  const ticks = stages && labels ? drawTimeMarks(ctx, f, s.state.elapsed, orbits && !f.localMix, busy) : [];
  if (f.projected && tracks && labels) {
    drawPass(ctx, f, s, busy, visibleFix);
    drawCloseUps(ctx, f, s.state.elapsed, busy, visibleFix, figures.span);
  }
  // Give the route, velocity arrows and captions first choice of space.
  function drawScale() {
    const left = viewport.left - xLimit + 12;
    const length = Math.min(92, viewport.width * 0.2);
    const y = viewport.top + viewport.height - h / 2 - 20;
    const clear = (cx: number, width: number) => !busy.some(
      (b) => Math.abs(b.x - cx) < (b.w + width) / 2 && Math.abs(b.y - (y - 7)) < (b.h + 30) / 2,
    );
    const center = viewport.left + (viewport.width - w) / 2;
    const x = [left, center - length / 2].find((x) => clear(x + 46, 108));
    if (x === undefined) return;
    ctx.textAlign = 'left';
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#cfcdc8';
    ctx.fillText(formatDistance(length / f.pixels / AU_KM), x, y - 13);
    line(
      [
        { x, y: y - 4 },
        { x, y },
        { x: x + length, y },
        { x: x + length, y: y - 4 },
      ],
      '#d0cec8',
      1.25,
    );
    if (x + 108 < xLimit - 96 && clear(xLimit - 46, 100)) {
      ctx.textAlign = 'right';
      ctx.fillText(path.local || f.localMix ? 'Earth frame' : path.rotating ? 'Sun–Earth rotating' : 'Sun frame', xLimit - 10, y - 4);
    }
    ctx.textAlign = 'center';
  }
  if (assist) {
    const body = f.planets.find((p) => p.site.body.id === assist.body);
    if (body) {
      const dial = { angle: f.azimuth, polar: f.polar, radius: Math.min(w, h) / 2 };
      drawAssist(ctx, dial, s, assist, body, body.r);
    }
  }
  const berth = port ? port.name + ' · ' + berthNames[assignedDock(port, s.docks, s.merchantFleet)] : '';
  if (forecast) {
    const label = course.approach ? approachNames[course.approach.kind] : 'Arrival';
    if (!caption(forecast, label + ' · ' + [figures.moment(f.arrivalJd), figures.zone].filter(Boolean).join(' '), silver, arrivalId) &&
      !caption(forecast, 'Arrival · ' + figures.day(f.arrivalJd), silver, arrivalId, true))
      caption(forecast, 'Arrival', silver, arrivalId, true);
  }
  if (port && !f.combined && !caption(station, berth, amber, arrivalId) && options.route)
    caption(station, port.name, amber, arrivalId);
  caption(ship, s.shipName ?? 'Aurora', silver, 'aurora');
  for (const p of f.planets) {
    const b = p.site.body;
    const name = f.projected && b.id === course.target && s.state.elapsed < course.arrival ? b.name + ' now' : b.name;
    // Name a world outside its well, clear of the climb.
    const well = b.id === course.origin && wells.find((mark) => mark.x === p.site.point.x && mark.y === p.site.point.y);
    caption(well && well.r < 70 ? { ...p, r: well.r } : p, name, p.primary ? '#f7f6f5' : '#c5c2bc', assist || canPlotContact(s, b.id) ? b.id : undefined, !p.primary);
    const held = options.flags?.[b.id];
    if (held && f.visible(p)) {
      pennant(ctx, p, p.r);
      caption(p, held, flagGold, undefined, true);
    }
  }
  if (departure) caption(departure, 'Departure', '#d3d0c8', undefined, true);
  if (f.sun) caption(f.sun, 'Sun', amber);
  for (const pin of pins) {
    if (!f.visible(pin)) continue;
    const radius = Math.max(5, ...[ship, station, ...f.planets].map(
      m => m.r - Math.hypot(m.x - pin.x, m.y - pin.y) + 2,
    ));
    if (radius === 5 && Math.hypot(pin.x - f.end.x, pin.y - f.end.y) > 14) {
      ctx.save();
      ctx.translate(pin.x, pin.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#101217';
      ctx.strokeStyle = pin.color;
      ctx.lineWidth = 2;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.strokeRect(-4, -4, 8, 8);
      ctx.restore();
    }
    const at = { ...pin, r: radius };
    if (!caption(at, pin.labels.join(' · '), pin.color, undefined, true, true) && pin.labels.length > 1)
      caption(at, pin.short, pin.color, undefined, true, true);
  }
  for (const event of stages ? wellEvents(f, s.state.elapsed) : []) {
    const at = visibleFix(event);
    if (at !== event || !f.visible(at) || pins.some((pin) => Math.hypot(pin.x - at.x, pin.y - at.y) < 13)) continue;
    dot(at, 4.6, wellInk);
    dot(at, 2.8, '#101217');
    if (!caption({ ...at, r: 5 }, event.text, wellInk, undefined, true, true))
      caption({ ...at, r: 5 }, event.short, wellInk, undefined, true, true);
  }
  labelTimeMarks(ctx, f, ticks, busy);
  for (const well of wells) caption(well, well.text, wellInk, undefined, true);
  coasts.some(p => caption(p, 'Coast', stageInk.coast, undefined, true));
  if (timing) {
    const planned = s.state.elapsed <= course.departure;
    const time = (planned ? figures.span : figures.left)(course.arrival - Math.max(course.departure, s.state.elapsed));
    if (!caption(timing, time + (planned ? ' flight' : ' left'), silver, undefined, true))
      caption(timing, time, silver, undefined, true);
  }
  // At overview scale a short coast and a flip can share one pixel.
  for (let i = 0; i < marks.length; i++) {
    const mark = marks[i];
    const names = [mark.text];
    while (i + 1 < marks.length && Math.hypot(marks[i + 1].x - mark.x, marks[i + 1].y - mark.y) < 15)
      names.push(marks[++i].text);
    caption({ ...mark, r: 3 }, names.join(' · '), '#e0ddd5', undefined, true);
  }
  if (viewport.height > 240 && viewport.width > 235) drawScale();
  for (const { points, name, color } of [...sides].sort((a, b) => Number(b.lit) - Number(a.lit)))
    caption({ ...points.at(-1)!, r: 4 }, name, color, undefined, true);
  ctx.restore();
  return hits;
}
