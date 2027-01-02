import { pennant, type ChartFlags } from './chart-flags';
import { admiralRange, type DistanceUnit } from '../lib/astro/admiral-distance';
import { reserveTraffic } from './chart-layout';
import { orbitalFleet } from './capitals';
import type { DeckStatus } from './ship-ports';
import {
  chartHull,
  chartViewport,
  clearBounds,
  orbitRadius,
  SHOWN,
  shareInView,
  type ChartFocus,
} from './chart-viewport';
import { labelSlots } from './label-slots';
import { lookLens } from './chart-look';
import type { ChartLook } from './ship-local';
import { sol } from '../data/sol';
import { AU_KM, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { Body } from '../lib/astro/types';
import { alongBelt, beltReach } from '../lib/flight/belt-reaches';
import { isLagrange, solarHome } from '../lib/flight/lagrange';
import { FIELD_MARK, type LaneShip } from '../lib/flight/chart-field';
import { beltSite } from '../lib/flight/ship-belt';
import type { ProspectPicture } from '../lib/flight/ship-industry';
import { subtract } from '../lib/flight/propagator';
import { norm } from '../lib/flight/navigation';
import { formatDistance } from '../lib/astro/format';
import { edgeArrow, edgeMarks, takeTurns, worldMarks } from './chart-outskirts';
import { orbit } from './orbit-path';
import { craftInk } from './field-chart';
import { drawLanes, laneMarks } from './lanes-chart';
import { drawProspects } from './prospect-chart';
import { drawSecurity } from './security-chart';
import { regionParticles } from './regions';
import type { MapHit } from './ship-rendezvous';
import type { ShipStatus } from './ship-session';
import { musterAt, type Harbour } from './harbour';
import { SOLAR_FIT } from './ship-zoom';
import { solarHarbour } from './harbour-chart';

export type ShipCamera = 'ship' | 'cinematic' | 'navigation' | 'tactical' | 'solar';

const colors: Record<string, string> = {
  mercury: '#c4b8ea',
  venus: '#ffc080',
  earth: '#73baff',
  mars: '#ff866a',
  jupiter: '#e5b58c',
  saturn: '#f5cd91',
  uranus: '#88edff',
  neptune: '#88acff',
};

type Point = { x: number; y: number };

export function solarProjection(radius: number, reach: number, angle: number, polar = 0) {
  // The screen axes of shipOrbit, with orthographic distances for charts.
  // Keep the third component for inclined orbits, even when seen edge-on.
  const cos = (Math.cos(angle) * radius) / reach,
    sin = (Math.sin(angle) * radius) / reach,
    tilt = Math.cos(polar),
    height = (Math.sin(polar) * radius) / reach;
  return ([x, y, z]: Vec3) => ({ x: x * cos + y * sin, y: (x * sin - y * cos) * tilt - z * height });
}

// How far a point lies beyond the plane of that chart through its origin, in
// its own units. Past zero it is on the far side from the eye.
export function chartDepth(angle: number, polar = 0) {
  const toEye: Vec3 = [Math.sin(angle) * Math.sin(polar), -Math.cos(angle) * Math.sin(polar), Math.cos(polar)];
  return ([x, y, z]: Vec3) => -(x * toEye[0] + y * toEye[1] + z * toEye[2]);
}

// In Admiral a light logarithmic scale outside Earth's orbit gives the
// inner worlds room at Neptune's range. Apply the same transform to the
// ship, bodies, flight, orbit paths and belt, before the camera tilt.
export function solarRadius(km: number, knee = AU_KM) {
  return km <= knee ? km : knee * (1 + Math.log(km / knee));
}

// Past the last planet the true part grows, for a chart that goes on there.
function overviewProjection(radius: number, reach: number, angle: number, polar: number, knee = AU_KM) {
  const plane = solarProjection(radius, solarRadius(reach, knee), angle, polar);
  return (v: Vec3) => {
    const p = plane(v);
    const km = Math.hypot(...v);
    if (km <= knee) return p;
    const k = solarRadius(km, knee) / km;
    return { x: p.x * k, y: p.y * k };
  };
}

// The same scale of distances, for a chart drawn in perspective.
export function solarPlace(v: Vec3, knee = AU_KM): Vec3 {
  const km = Math.hypot(...v);
  if (km <= knee) return v;
  const k = solarRadius(km, knee) / km;
  return [v[0] * k, v[1] * k, v[2] * k];
}

type SolarCourse = NonNullable<ShipStatus['course']>;
type ChartBounds = ReturnType<typeof clearBounds>;

// A wheel gesture only changes scale. Reuse the projected extrema until
// the course or camera angle changes, even when the ship itself moves.
const legBounds = new WeakMap<SolarCourse, ChartBounds & { angle: number; polar: number }>();
function projectedLeg(course: SolarCourse, angle: number, polar: number) {
  const cached = legBounds.get(course);
  if (cached?.angle === angle && cached.polar === polar) return cached;
  const plane = overviewProjection(1, AU_KM, angle, polar);
  const bounds = { angle, polar, left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  function include(position: Vec3) {
    const p = plane(position);
    bounds.left = Math.min(bounds.left, p.x);
    bounds.right = Math.max(bounds.right, p.x);
    bounds.top = Math.min(bounds.top, p.y);
    bounds.bottom = Math.max(bounds.bottom, p.y);
  }
  for (const sample of course.samples) include(sample.position);
  for (const position of course.targetPath) include(position);
  legBounds.set(course, bounds);
  return bounds;
}

// Approaching Leg, trade the Sun's framing for the projected course.
// Stay locked to the ship. Past Leg, the same projection can magnify freely.
function legRadius(
  bounds: ChartBounds,
  origin: Point,
  clear: ChartBounds,
  width: number,
  height: number,
  radius: number,
  reach: number,
  legKm: number,
) {
  const leg = solarRadius(legKm) / AU_KM;
  const span = solarRadius(reach) / AU_KM;
  const room = (px: number, extent: number) => extent > 0 ? Math.max(24, px - 36) / extent : Infinity;
  const fit = Math.min(
    radius * 1.5 / leg,
    room(-clear.left, origin.x - bounds.left),
    room(clear.right, bounds.right - origin.x),
    room(-clear.top, origin.y - bounds.top),
    room(clear.bottom, bounds.bottom - origin.y),
  );
  if (span <= leg) return leg * fit;
  // Express both ends in pixels per projected AU. In a narrow viewport a
  // sidebar can leave less room than the ordinary solar framing assumes.
  const wide = Math.max(span, solarRadius(Math.max(SOLAR_FIT, legKm * 1.6)) / AU_KM);
  const fix = { x: origin.x * radius / wide, y: origin.y * radius / wide };
  const base = Math.min(orbitRadius(width, height, radius, fix, 0.94) / wide, fit * (leg / wide) ** 0.25);
  const mix = Math.log(wide / span) / Math.log(wide / leg);
  return span * base * (fit / base) ** mix;
}

export function solarFrame(
  s: ShipStatus & Pick<DeckStatus, 'escortFix' | 'escortHost'>,
  width: number,
  height: number,
  reach: number,
  angle: number,
  belt = true,
  polar = 0,
  follow?: ChartFocus,
  legKm = 0,
  look?: ChartLook,
) {
  const view = chartViewport(follow);
  const clear = clearBounds(width, height, follow?.fade);
  const overview = !!follow?.admiral;
  if (overview && legKm) {
    // Tall side panels (including Destinations) and the rail can occupy
    // either edge. A bottom sheet in portrait leaves the upper sky clear.
    for (const box of follow?.controls ?? []) {
      if (box.h > height * 0.4 && box.w < width / 2) {
        if (box.x < -width / 4) clear.left = Math.max(clear.left, box.x + box.w / 2);
        if (box.x > width / 4) clear.right = Math.min(clear.right, box.x - box.w / 2);
      } else if (box.w > width * 0.75 && box.y - box.h / 2 > 48) {
        clear.bottom = Math.min(clear.bottom, box.y - box.h / 2);
      }
    }
  }
  const knee = follow?.knee ?? AU_KM;
  const projection = overview
    ? (size: number, range: number, turn: number, tip: number) => overviewProjection(size, range, turn, tip, knee)
    : solarProjection;
  let radius = Math.max(40, Math.min(width, height) / 2 - 12);
  // About another place than the ship there is no ship to leave room for.
  const share = look ? 1 - look.mix : 1;
  if (follow) {
    const at = projection(radius, reach, angle, polar)(s.state.position);
    const fix = { x: at.x * share, y: at.y * share };
    if (follow.workArea) {
      radius = Math.min(
        follow.workArea.x / (1 + Math.abs(fix.x) / radius),
        follow.workArea.y / (Math.abs(Math.cos(polar)) + 0.05 + Math.abs(fix.y) / radius),
      );
    } else if (overview && !follow.radius && legKm && s.course) {
      const bounds = projectedLeg(s.course, angle, polar);
      const here = overviewProjection(1, AU_KM, angle, polar)(s.state.position);
      const fitted = legRadius(bounds, here, clear, width, height, radius, reach, legKm);
      radius = fitted * share + orbitRadius(width, height, radius, fix, 0.94) * (1 - share);
    } else radius = follow.radius ?? orbitRadius(width, height, radius, fix, 0.94);
  }
  // Give the four inner planets room to separate as Jupiter comes into
  // view. Pick targets below keep their touch padding at every scale.
  const iconScale = Math.max(overview ? 0.53 : 0, Math.min(1, ((beltRegion.outerAu * AU_KM) / reach) ** 0.7));
  const size = follow?.hullSize
    ? overview
      ? chartHull(follow.hullSize)
      : follow.hullSize
    : Math.min(38, Math.max(16, radius * 0.108 * (AU_KM / reach) ** 0.18));
  const margin = size * 0.6 + 4;
  const limitX = Math.max(1, width / 2 - margin);
  const limitY = Math.max(1, height / 2 - margin);
  const centre = view.centre;
  const boundary = (p: Point) => Math.max(Math.abs(p.x - centre.x) / limitX, Math.abs(p.y - centre.y) / limitY);
  const edge = (p: Point) => {
    const scale = 1 / Math.max(1, boundary(p));
    return { x: centre.x + (p.x - centre.x) * scale, y: centre.y + (p.y - centre.y) * scale };
  };
  const flat = projection(radius, reach, angle, polar);
  const span = overview ? solarRadius(reach, knee) : reach;
  const plane = solarProjection(radius, span, angle, polar);
  const away = chartDepth(angle, polar);
  const place = overview ? (v: Vec3) => solarPlace(v, knee) : (v: Vec3) => v;
  // The lens stands in the scale of the chart, which draws the far worlds in.
  const lens = look && lookLens({
    plane,
    depth: (v) => (away(v) * radius) / span,
    focal: look.focal,
    pivot: place(look.at),
    mix: look.mix,
  });
  const project = lens ? (v: Vec3) => lens.project(place(v)) : flat;
  const shrink = (v: Vec3) => (lens ? Math.max(0.5, Math.min(1.7, lens.scale(place(v)))) : 1);
  const fix = project(s.state.position);
  const axis = look ? project(look.at) : fix;
  const pan = follow?.pan;
  view.lock({ x: axis.x - (pan?.x ?? 0), y: axis.y - (pan?.y ?? 0) });
  const planets = s.bodies
    .filter(({ body }) => {
      if (overview && body.id === s.escortHost && s.escortFix && !s.escortFix.impact) return true;
      if (!overview && body.id in outerThreshold) return reach > outerThreshold[body.id] * AU_KM;
      // A point by a world is part of its dot. The others stand alone on its orbit.
      // The reaches of the belt are for somebody who is there. The Belt view has them all.
      if (beltReach(body.id) && body.id !== s.target && body.id !== s.reference && !alongBelt(s.reference, body.id)) return false;
      if (isLagrange(body)) return solarHome(body.id) === body.id;
      return colors[body.id] || (belt && beltSite(body.id));
    })
    .map(({ body, position }) => {
      const point = project(position);
      const size = Math.max(
        3,
        // The marker of a point is an open figure, and needs more room than a rock to be read.
        Math.min(18, radius * 0.048) * iconScale * (isLagrange(body) ? 1.15 : Math.min(1.9, 0.48 + (0.52 * body.radiusKm) / 6371)) * shrink(position),
      );
      const site = {
        body,
        ...point,
        depth: lens?.depth(place(position)) ?? 0,
        ships: overview ? orbitalFleet(body.id, s).length : 0,
        color: colors[body.id] ?? (isLagrange(body) ? body.color : '#ffcd85'),
        au: Math.hypot(...position) / AU_KM,
        km: norm(subtract(position, look?.at ?? s.state.position)),
        size,
      };
      if (overview) {
        // Every world stays on her own orbit, and shrinks away as she leaves the view.
        const share = shareInView({ x: point.x - centre.x, y: point.y - centre.y }, clear, size);
        return { ...site, size: size * share, visible: share > SHOWN && !lens?.behind(place(position)) };
      }
      return {
        ...site,
        visible: Math.abs(point.x - centre.x) <= width / 2 - 8 && Math.abs(point.y - centre.y) <= height / 2 - 8,
      };
    });
  const outside = boundary(fix) > 1;
  const ship = edge(fix);
  // An orbiting ship and its host can be less than a pixel apart. A chart
  // about the ship draws her there, over her world. On the others, offset
  // only the hull icon, keeping the route and leader on the true fix.
  for (const p of follow ? [] : planets) {
    if (!p.visible || outside) continue;
    const dx = ship.x - p.x,
      dy = ship.y - p.y;
    const gap = size * 0.62 + p.size + 5;
    const distance = Math.hypot(dx, dy);
    if (distance >= gap) continue;
    const tangent = (gap - distance) / Math.max(1, Math.hypot(p.x, p.y));
    // At a corner both tangents may fall outside the view. In that case
    // displace the icon toward the Sun instead.
    const left = { x: ship.x - p.y * tangent, y: ship.y + p.x * tangent };
    const right = { x: ship.x + p.y * tangent, y: ship.y - p.x * tangent };
    if (boundary(left) <= 1) Object.assign(ship, left);
    else if (boundary(right) <= 1) Object.assign(ship, right);
    else {
      ship.x -= p.x * tangent;
      ship.y -= p.y * tangent;
    }
    break;
  }
  const fullSun = Math.max(overview ? 9 : 6, Math.min(26, radius * 0.068) * iconScale) * shrink([0, 0, 0]);
  const sunShare = lens?.behind([0, 0, 0]) ? 0 : overview ? shareInView({ x: -centre.x, y: -centre.y }, clear, fullSun) : 1;
  const sunSize = fullSun * sunShare;
  const sun = { x: 0, y: 0 };
  // A world off the view has a mark at its edge, and so has the Sun.
  const past = planets
    .filter((p) => !p.visible)
    .map(({ body, x, y, km, color }) => ({ id: body.id, name: body.name, x, y, km, color }));
  if (sunShare <= SHOWN)
    past.push({ id: 'sun', name: 'Sun', ...sun, km: norm(look?.at ?? s.state.position), color: '#ffd38d' });
  const showing = [...planets.filter((p) => p.visible), ...(sunShare > SHOWN ? [{ ...sun, size: sunSize }] : [])];
  const edges = overview ? worldMarks(past, centre, clear, follow?.controls ?? [], showing) : [];
  return {
    radius,
    reach,
    angle,
    polar,
    project,
    look,
    axis: follow ? axis : ship,
    planets,
    sun,
    edges,
    clear,
    overview,
    knee,
    legKm,
    fix,
    ship,
    size,
    sunSize,
    sunShown: sunShare > SHOWN,
    outside,
    edge,
    boundary,
    view,
  };
}
type SolarFrame = ReturnType<typeof solarFrame>;

const beltRegion = sol.regions.find((region) => region.id === 'asteroid-belt')!;
const outerThreshold: Record<string, number> = { jupiter: beltRegion.outerAu, saturn: 6, uranus: 12, neptune: 22 };
let particles: Float32Array | undefined;

// Unnamed dust is statistical. Only individual bodies have flight solutions.
function drawBelt(ctx: CanvasRenderingContext2D, frame: SolarFrame) {
  const px = (frame.radius * AU_KM) / (frame.overview ? solarRadius(frame.reach, frame.knee) : frame.reach);
  const scale = (au: number) => (frame.overview ? (px * solarRadius(au * AU_KM, frame.knee)) / AU_KM : px * au);
  const { centre } = frame.view;
  const halfW = ctx.canvas.clientWidth / 2;
  const halfH = ctx.canvas.clientHeight / 2;
  if (!frame.polar && scale(beltRegion.innerAu) > Math.hypot(halfW, halfH)) return;
  particles ??= regionParticles(beltRegion, 0x5eed);
  const project = frame.overview
    ? (v: Vec3) => frame.project([v[0] * AU_KM, v[1] * AU_KM, v[2] * AU_KM])
    : solarProjection(px, 1, frame.angle, frame.polar);
  ctx.save();
  // The haze is a flat disc about the Sun. In perspective the dust alone shows the belt.
  if (frame.look) ctx.globalAlpha *= 1 - frame.look.mix;
  const squash = Math.max(0.08, Math.abs(Math.cos(frame.polar)));
  ctx.scale(1, squash);
  const wash = ctx.createRadialGradient(0, 0, scale(beltRegion.innerAu), 0, 0, scale(beltRegion.outerAu));
  wash.addColorStop(0, '#a3997700');
  wash.addColorStop(0.5, '#bda88313');
  wash.addColorStop(1, '#a3997700');
  ctx.fillStyle = wash;
  ctx.fillRect(centre.x - halfW, (centre.y - halfH) / squash, halfW * 2, (halfH * 2) / squash);
  ctx.restore();
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = ['#c2c0bc3b', '#c4bcb567', '#f7d8ac9c'][layer];
    ctx.beginPath();
    for (let i = 0; i < particles.length; i += 3) {
      const z = Math.abs(particles[i + 2]);
      if ((z > 0.68 ? 2 : z > 0.28 ? 1 : 0) !== layer) continue;
      const { x, y } = project([particles[i], particles[i + 1], particles[i + 2]]);
      if (Math.abs(x - centre.x) > halfW || Math.abs(y - centre.y) > halfH) continue;
      const d = 0.8 + layer * 0.5;
      ctx.rect(x, y, d, d);
    }
    ctx.fill();
  }
  // Feather the dust into the sky at the panel edges. Keep the planets,
  // paths and text drawn above it crisp all the way to the boundary.
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.translate(centre.x, centre.y);
  for (const [x, y] of [
    [halfW, 0],
    [0, halfH],
  ]) {
    const mask = ctx.createLinearGradient(-x, -y, x, y);
    mask.addColorStop(0, 'transparent');
    mask.addColorStop(0.08, 'black');
    mask.addColorStop(0.92, 'black');
    mask.addColorStop(1, 'transparent');
    ctx.fillStyle = mask;
    ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);
  }
  ctx.restore();
}

// Secular changes over a day are subpixel. Keep a single orbit per body.
const paths = new WeakMap<Body, { day: number; points: Vec3[] }>();
function orbitPath(body: Body, jd: number) {
  const day = Math.floor(jd);
  let path = paths.get(body);
  if (path?.day !== day) {
    path = { day, points: orbit(body, jd) };
    paths.set(body, path);
  }
  return path.points;
}

function track(ctx: CanvasRenderingContext2D, points: Vec3[], frame: SolarFrame) {
  ctx.beginPath();
  for (const v of points) {
    const p = frame.project(v);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function circle(ctx: CanvasRenderingContext2D, p: Point, r: number, color: string) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.strokeStyle = color;
  ctx.stroke();
}

function route(ctx: CanvasRenderingContext2D, frame: SolarFrame, s: ShipStatus) {
  const c = s.course;
  if (!c || s.state.elapsed >= c.arrival) return;
  // Draw the executed arc faintly, then the live position through arrival.
  const i = c.samples.findIndex((sample) => sample.elapsed > s.state.elapsed);
  if (i < 0) return;
  ctx.save();
  const end = c.samples.at(-1)!.position;
  ctx.strokeStyle = '#c5c2ba6b';
  track(ctx, [...c.samples.slice(0, i).map((p) => p.position), s.state.position], frame);
  ctx.setLineDash([2, 4]);
  ctx.strokeStyle = '#ffd38ca8';
  track(ctx, c.targetPath.slice(i), frame);
  ctx.lineWidth = 1.8;
  ctx.setLineDash(s.planning ? [6, 4] : []);
  ctx.strokeStyle = '#e5e2da';
  ctx.shadowColor = '#c1beb7';
  ctx.shadowBlur = 6;
  track(ctx, [s.state.position, ...c.samples.slice(i).map((p) => p.position)], frame);
  ctx.restore();
  return frame.project(end);
}

// The places that give way to the planets where there is no room for every name.
const minor = (body: Body) => !!beltSite(body.id) || isLagrange(body);

// No course can be plotted to the Sun, but it can be looked at.
const chartKey = (id: string) => (id === 'sun' ? 'host/sun' : id);

type Slot = [dx: number, dy: number, slide: number, step: number];
const solarSlots = labelSlots<Slot>();
const corners = [
  [1, -1],
  [1, 1],
  [-1, -1],
  [-1, 1],
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];
// On the Admiral's chart a name stands right beside what it names, with no line
// to it: on one of its four sides, slid along that side when the middle of it is
// taken. It gives a few pixels of room, and no more.
const beside = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9].flatMap((slide) => [
  [1, 0, slide],
  [-1, 0, slide],
  [0, 1, slide],
  [0, -1, slide],
]);
const besideSteps = [3, 8, 14];
// A fleet's plate says whose orbit it opens, so it can stand off a little more.
const fleetSteps = [...besideSteps, 22, 30, 38];
// A world's rings reach past her disc, and her name keeps off them.
const rim = ({ body, size }: { body: Body; size: number }) =>
  body.rings ? (size * body.rings.outerKm) / body.radiusKm : size;

export function drawSolar(
  ctx: CanvasRenderingContext2D,
  frame: SolarFrame,
  s: ShipStatus,
  orbits: boolean,
  labels: boolean,
  belt: boolean,
  overlays: (Point & { w: number; h: number })[],
  tracks = true,
  // The runs between worlds, for the charts that show the working traffic.
  harbour?: Harbour,
  // The fields of the belt and the craft Aurora has out among them.
  prospects?: ProspectPicture,
  // The rings between the zones of the system, and who holds each world.
  watch = false,
  units: DistanceUnit = 'auto',
  // What the chart says of the player's own: her name where she is not Aurora, and the
  // worlds where a place is theirs with what to write under each.
  own: { name?: string; flags?: ChartFlags; lanes?: readonly LaneShip[] } = {},
) {
  const { radius: r, planets, ship, fix, size } = frame;
  const small = r < 175;
  const hits: MapHit[] = [];
  const origin = frame.sun;
  ctx.save();
  ctx.lineWidth = 1;
  if (belt) drawBelt(ctx, frame);
  const light = ctx.createRadialGradient(origin.x, origin.y, frame.sunSize, origin.x, origin.y, r);
  light.addColorStop(0, '#ffb24c45');
  light.addColorStop(0.23, '#ff8b3014');
  light.addColorStop(0.62, '#c46e2406');
  light.addColorStop(1, '#c46e2400');
  ctx.fillStyle = light;
  ctx.fillRect(origin.x - r, origin.y - r, r * 2, r * 2);
  if (orbits) {
    for (const p of planets) {
      if (p.body.id === 'moon') continue;
      // A point runs on the orbit of its world, near enough to be one line with it.
      if (isLagrange(p.body)) continue;
      if (beltSite(p.body.id) && p.body.id !== s.target && p.body.id !== s.reference) continue;
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 0.9);
      glow.addColorStop(0, p.color + 'db');
      glow.addColorStop(0.45, p.color + '85');
      glow.addColorStop(1, p.color + '72');
      ctx.lineWidth = small ? 1.2 : 1.5;
      ctx.strokeStyle = glow;
      ctx.shadowColor = p.color + '66';
      ctx.shadowBlur = 6;
      track(ctx, orbitPath(p.body, s.jd), frame);
    }
    ctx.shadowBlur = 0;
  }
  const berth = tracks ? route(ctx, frame, s) : undefined;
  const onChart = (p: Point) => frame.boundary(p) <= 1;
  const disc = frame.overview ? frame.sunSize * 2 + 8 : r * 0.16;
  const room = frame.overview ? size * 1.32 + 6 : size;
  const blocked = [...overlays, { ...origin, w: disc, h: disc }, { ...ship, w: room, h: room }];
  const worlds = planets.filter((p) => p.visible);
  for (const p of worlds) {
    // On the Admiral's chart a name may come close to a body of the belt.
    const d = p.size + (frame.overview && minor(p.body) ? 1 : 5);
    blocked.push({ x: p.x, y: p.y, w: 2 * d, h: 2 * d });
  }
  for (const { x, y } of frame.edges) blocked.push({ x, y, w: 24, h: 24 });
  const runs = harbour
    ? solarHarbour(ctx, harbour, frame.project, onChart, frame.overview ? reserveTraffic(blocked) : undefined)
    : [];
  // Over the dust, the orbits and the runs, and under the worlds, the hull
  // and every name, which are all still to come. The belt closes up as the
  // chart widens, so its marks shrink with it, as the worlds' do.
  const beltScale = Math.min(1, Math.max(0.5, (r * AU_KM) / frame.reach / 30));
  const prospecting = prospects && drawProspects(ctx, prospects, frame.project, onChart, beltScale);
  // The player's own ships between the worlds, on a bow from one to the other.
  const lanes = own.lanes?.length
    ? laneMarks(own.lanes, (id) => worlds.find((p) => p.body.id === id) ?? (id === 'moon' ? worlds.find((p) => p.body.id === 'earth') : undefined), origin, s.state.elapsed)
    : undefined;
  if (lanes) drawLanes(ctx, lanes, onChart);
  // The cutters and raiders are counted from the traffic when the chart has
  // it. Without it, only the hulls that hold an orbit are known.
  const watched = watch
    ? drawSecurity(
        ctx,
        frame.project,
        onChart,
        planets
          .filter((p) => p.visible)
          .map((p) => ({
            id: p.body.id,
            p,
            size: p.size,
            muster: harbour ? harbour.muster(p.body.id) : musterAt(p.body.id, []),
          })),
      )
    : undefined;
  ctx.restore();
  const target = s.target === 'moon' ? 'earth' : solarHome(s.target);
  // The paths sit behind the Three.js meshes, even where an orbit crosses a planet.
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  for (const p of [...worlds, { ...origin, size: frame.sunSize }]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size + 1, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  for (const p of worlds) {
    const d = p.size + 5;
    const hit = Math.max(frame.overview ? 14 : 32, d * 2);
    hits.push({ x: p.x, y: p.y, id: p.body.id, w: hit, h: hit });
    if (p.body.id === target) circle(ctx, p, d, '#e2dfd7');
  }
  for (const mark of frame.edges) {
    const { lead, bearing, next } = takeTurns(mark, target);
    edgeArrow(ctx, { ...mark, bearing }, lead.color);
    if (lead.id === target) circle(ctx, mark, 13, '#e2dfd7');
    for (const id of next) hits.push({ x: mark.x, y: mark.y, id: chartKey(id), w: 30, h: 30 });
  }
  if (frame.overview && frame.sunShown) {
    const side = Math.max(24, 2 * frame.sunSize);
    hits.push({ ...origin, id: 'host/sun', w: side, h: side });
  }
  if (prospecting) hits.push(...prospecting.hits);
  for (const { ship: lane, p } of lanes?.marks ?? []) if (onChart(p)) hits.push({ ...p, id: FIELD_MARK + 'line/' + lane.id, w: 24, h: 24 });

  const halfW = ctx.canvas.clientWidth / 2,
    halfH = ctx.canvas.clientHeight / 2;
  const place = solarSlots(ctx);
  const label = (p: Point, offset: number, name: string, color: string, detail = '', id = '') => {
    const group = id.startsWith('fleet-at/');
    const font = frame.overview
      ? '550 ' + (small ? 11 : 13) + 'px "Geist Variable",sans-serif'
      : (small ? 10 : 12) + 'px "Geist Mono Variable",monospace';
    ctx.font = font;
    const w =
      Math.max(ctx.measureText(name).width, ctx.measureText(detail).width, detail.length * 6) + (group ? 20 : 10);
    const h = group ? (detail ? 40 : 26) : detail ? 33 : 18;
    const side = p.x < 0 ? -1 : 1;
    const slots = frame.overview
      ? (group ? fleetSteps : besideSteps).flatMap((step) => beside.map(([dx, dy, slide]): Slot => [dx * side, dy, slide, step]))
      : corners.map(([dx, dy]): Slot => [dx * side, dy, 0, 0]);
    return place(id || name, slots, ([dx, dy, slide, step]) => {
      const out = offset + step;
      const x = p.x + dx * (out + w / 2 + (frame.overview ? 0 : 5)) + (dx ? 0 : (slide * w) / 2),
        y = p.y + dy * (out + h / 2) + (dy ? 0 : (slide * h) / 2);
      const [fromX, fromY] = [x - frame.view.centre.x, y - frame.view.centre.y];
      if (frame.overview) {
        const { clear } = frame;
        if (fromX - w / 2 < clear.left + 2 || fromX + w / 2 > clear.right - 2) return false;
        if (fromY - h / 2 < clear.top + 2 || fromY + h / 2 > clear.bottom - 2) return false;
      } else if (Math.abs(fromX) + w / 2 > halfW - 2 || Math.abs(fromY) + h / 2 > halfH - 2) return false;
      if (blocked.some((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 2 && Math.abs(b.y - y) < (b.h + h) / 2 + 2))
        return false;
      const rect = { x, y, w, h };
      blocked.push(rect);
      if (id) hits.push({ ...rect, id });
      if (!frame.overview) {
        const end = { x: x - dx * (w / 2 - 4), y: y - dy * (h / 2 - 3) };
        const a = Math.atan2(end.y - p.y, end.x - p.x);
        ctx.beginPath();
        ctx.moveTo(p.x + offset * Math.cos(a), p.y + offset * Math.sin(a));
        ctx.lineTo(end.x, end.y);
        ctx.strokeStyle = color + 'aa';
        ctx.stroke();
      }
      ctx.fillStyle = group ? '#1e2026ef' : '#0b0d0fdc';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, group ? 9 : 4);
      ctx.fill();
      if (group) {
        ctx.strokeStyle = '#cbc8c0ac';
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(name, x, y - (detail ? 7 : 0));
      if (detail) {
        ctx.fillStyle = group ? '#dad7cf' : '#c0beba';
        ctx.font = '10px "Geist Mono Variable",monospace';
        ctx.fillText(detail, x, y + 8);
      }
      return true;
    });
  };
  if ((ship.x !== fix.x || ship.y !== fix.y) && !frame.outside) {
    ctx.beginPath();
    const a = Math.atan2(ship.y - fix.y, ship.x - fix.x);
    ctx.moveTo(fix.x + size * 0.32 * Math.cos(a), fix.y + size * 0.32 * Math.sin(a));
    ctx.lineTo(ship.x - size * 0.5 * Math.cos(a), ship.y - size * 0.5 * Math.sin(a));
    ctx.strokeStyle = '#dedbd3a0';
    ctx.stroke();
  }
  ctx.strokeStyle = '#dcd9d1';
  const d = size * 0.56;
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ship.x + x * d, ship.y + y * d * 0.62);
      ctx.lineTo(ship.x + x * d, ship.y + y * d);
      ctx.lineTo(ship.x + x * d * 0.62, ship.y + y * d);
      ctx.stroke();
    }
  // How far from a world her name starts on the Admiral's chart: past her rings
  // and the mark of a world to be wary of, and past Aurora's marker when it
  // covers her. One beside that marker has her name on her other side.
  const berthOf = (p: (typeof worlds)[number]) => {
    const own = Math.max(rim(p), p.size + (watched?.lines.has(p.body.id) ? 9 : 5));
    const over = Math.hypot(ship.x - p.x, ship.y - p.y);
    return over < room * 0.3 ? Math.max(own, over + room / 2) : own;
  };
  // Projected arrival can be far from the planet's present-day bearing.
  // Keep its arrow on the clear chart even when the close zoom crops the leg.
  const arrival = berth && frame.legKm && frame.overview ? frame.view.screen(berth) : undefined;
  if (arrival && shareInView(arrival, frame.clear, 6) < 1) {
    const [mark] = edgeMarks([{ ...arrival, km: 0 }], frame.clear, blocked.map(frame.view.screen), 12);
    if (mark) {
      const p = { x: mark.x + frame.view.centre.x, y: mark.y + frame.view.centre.y, bearing: mark.bearing };
      edgeArrow(ctx, p, '#dcd9d1');
      blocked.push({ ...p, w: 18, h: 18 });
      if (labels) label(p, 10, 'Arrival', '#dcd9d1');
    }
  } else if (berth && frame.boundary(berth) > 1 && !frame.overview) {
    const p = frame.edge(berth);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.y - frame.view.centre.y, p.x - frame.view.centre.x));
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-5, 5);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fillStyle = '#dcd9d1';
    ctx.fill();
    ctx.restore();
    if (labels) label(p, 6, s.bodies.find((b) => b.body.id === s.target)!.body.name, '#dcd9d1');
  } else if (berth && (arrival || onChart(berth)) && !worlds.some((p) => Math.hypot(berth.x - p.x, berth.y - p.y) < p.size + 8)) {
    circle(ctx, berth, 5, '#e8e5dd');
    if (arrival) blocked.push({ ...berth, w: 14, h: 14 });
    if (labels && (arrival || (!small && (!frame.overview || halfW >= 300)))) label(berth, 6, 'Arrival', '#e8e5dd');
  }
  if (labels && frame.overview) {
    for (const p of worlds) {
      if (!p.ships) continue;
      // A fleet to be wary of says whose it is, in the ink of its standing.
      const wary = watched?.lines.get(p.body.id);
      const title = (wary?.text ?? p.ships + (p.ships === 1 ? ' ship' : ' ships')) + '  ›';
      const color = wary?.color ?? '#f8f7f5';
      const id = 'fleet-at/' + p.body.id;
      // In a crowd the plate closes up to one line.
      if (!label(p, berthOf(p), p.body.name + ' orbit', color, title, id))
        label(p, berthOf(p), (wary?.text ?? p.body.name + ' · ' + p.ships) + '  ›', color, '', id);
    }
    for (const mark of frame.edges) {
      const { lead, next, more } = takeTurns(mark, target);
      const name = lead.name + (more ? ' +' + more : '');
      const away = small ? '' : (units === 'auto' ? formatDistance(lead.km / AU_KM) : admiralRange(lead.km, units)) + ' away';
      const [first = '', ...others] = next.map(chartKey);
      if (label(mark, 12, name, lead.color, away, first) || label(mark, 12, name, lead.color, '', first))
        for (const id of others) hits.push({ ...blocked.at(-1)!, id });
    }
  }
  if (labels || frame.outside)
    label(
      ship,
      frame.overview ? room / 2 : d,
      frame.view.follow?.name ?? own.name?.toUpperCase() ?? 'AURORA',
      '#dcd9d1',
      frame.outside ? admiralRange(Math.hypot(...(frame.look ? subtract(s.state.position, frame.look.at) : s.state.position)), units) : '',
    );
  if (labels) {
    const priority = (p: (typeof worlds)[number]) =>
      p.body.id === target ? 0 : frame.overview && minor(p.body) ? 2 : 1;
    for (const p of worlds.sort((a, b) => priority(a) - priority(b))) {
      // A world where the player holds a place keeps its name on the smallest chart, under a pennant.
      const held = own.flags?.[p.body.id];
      if (held) pennant(ctx, p, p.size);
      if (p.ships && hits.some((h) => h.id === 'fleet-at/' + p.body.id)) continue;
      if (
        !held &&
        frame.overview &&
        (small || halfW < 300) &&
        minor(p.body) &&
        p.body.id !== target &&
        p.body.id !== s.reference
      )
        continue;
      const name =
        p.body.id === 'earth' && (s.target === 'moon' || s.reference === 'moon') ? 'Earth · Moon' : p.body.name;
      // A world to be wary of says why, in place of its distance.
      const wary = watched?.lines.get(p.body.id)?.text;
      const detail = held
        ? held
        : small || (frame.overview && halfW < 300) || (r < 240 && p.au < 2 && frame.reach > beltRegion.outerAu * AU_KM)
          ? ''
          : wary
            ? wary
            : admiralRange(p.au * AU_KM, units);
      // A ship over her world covers it. Its name goes clear of her marker.
      const off = Math.hypot(ship.x - p.x, ship.y - p.y) + size * 0.56;
      const near = !frame.overview && frame.view.follow && off < p.size + size * 1.12 ? Math.max(p.size, off) : p.size;
      if (!label(p, frame.overview ? berthOf(p) : near + 5, name, p.color, detail, p.body.id))
        label(p, frame.overview ? berthOf(p) : near + 2, p.body.name, p.color, '', p.body.id);
    }
    if (frame.overview) {
      if (frame.sunShown) label(origin, frame.sunSize + 4, 'Sun', '#ffd38d', '', 'host/sun');
    } else if (!small) label(origin, r * 0.07, 'Sun', '#ffd38d');
    for (const { ship: lane, p } of small ? [] : (lanes?.marks ?? [])) if (!lane.convoy?.place && onChart(p)) label(p, 8, lane.convoy?.name ?? lane.name, craftInk, '', FIELD_MARK + 'line/' + lane.id);
    watched?.names(label);
    for (const run of runs) label(run.p, 8, run.seen.name, run.color, small ? '' : run.seen.label);
    // The belt's names take the room the chart's own have left.
    prospecting?.names(label, blocked, small);
  }
  return hits;
}
