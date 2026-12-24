import { crosses, pin, reserveTraffic } from './chart-layout';
import { orbitalFleet } from './capitals';
import type { DeckStatus } from './ship-ports';
import { chartViewport, orbitRadius, type ChartFocus } from './chart-viewport';
import { labelSlots } from './label-slots';
import { sol } from '../data/sol';
import { AU_KM, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { Body } from '../lib/astro/types';
import { beltSite } from '../lib/flight/ship-belt';
import type { ProspectPicture } from '../lib/flight/ship-industry';
import { subtract } from '../lib/flight/propagator';
import { norm } from '../lib/flight/navigation';
import { formatDistance } from '../lib/astro/format';
import { farther } from './chart-outskirts';
import { orbit } from './orbit-path';
import { drawProspects } from './prospect-chart';
import { drawSecurity } from './security-chart';
import { regionParticles } from './regions';
import type { MapHit } from './ship-rendezvous';
import type { ShipStatus } from './ship-session';
import { musterAt, type Harbour } from './harbour';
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
function solarRadius(km: number) {
  return km <= AU_KM ? km : AU_KM * (1 + Math.log(km / AU_KM));
}

function overviewProjection(radius: number, reach: number, angle: number, polar: number) {
  const plane = solarProjection(radius, solarRadius(reach), angle, polar);
  return (v: Vec3) => {
    const p = plane(v);
    const km = Math.hypot(...v);
    if (km <= AU_KM) return p;
    const k = solarRadius(km) / km;
    return { x: p.x * k, y: p.y * k };
  };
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
) {
  const view = chartViewport(follow);
  const overview = !!follow?.layout;
  const projection = overview ? overviewProjection : solarProjection;
  let radius = Math.max(40, Math.min(width, height) / 2 - 12);
  if (follow) {
    const fix = projection(radius, reach, angle, polar)(s.state.position);
    radius = follow.radius ?? orbitRadius(width, height, radius, fix, 0.94);
  }
  // Give the four inner planets room to separate as Jupiter comes into
  // view. Pick targets below keep their touch padding at every scale.
  const iconScale = Math.max(overview ? 0.53 : 0, Math.min(1, ((beltRegion.outerAu * AU_KM) / reach) ** 0.7));
  const size = follow?.hullSize ?? Math.min(38, Math.max(16, radius * 0.108 * (AU_KM / reach) ** 0.18));
  const margin = size * 0.6 + 4;
  const limitX = Math.max(1, width / 2 - margin);
  const limitY = Math.max(1, height / 2 - margin);
  const centre = view.centre;
  const boundary = (p: Point) => Math.max(Math.abs(p.x - centre.x) / limitX, Math.abs(p.y - centre.y) / limitY);
  const edge = (p: Point) => {
    const scale = 1 / Math.max(1, boundary(p));
    return { x: centre.x + (p.x - centre.x) * scale, y: centre.y + (p.y - centre.y) * scale };
  };
  const project = projection(radius, reach, angle, polar);
  const fix = project(s.state.position);
  view.lock(fix, radius / (overview ? solarRadius(reach) : reach), width, height);
  // The worlds this scale leaves off the canvas wait at its edge.
  const { outskirts } = follow ?? {};
  const planets = s.bodies
    .filter(({ body }) => {
      if (overview && body.id === s.escortHost && s.escortFix && !s.escortFix.impact) return true;
      if (!outskirts && body.id in outerThreshold) return reach > outerThreshold[body.id] * AU_KM;
      return colors[body.id] || (belt && beltSite(body.id));
    })
    .map(({ body, position }) => {
      const point = project(position);
      const size = Math.max(
        3,
        Math.min(18, radius * 0.048) * iconScale * Math.min(1.9, 0.48 + (0.52 * body.radiusKm) / 6371),
      );
      const site = {
        body,
        ...point,
        fix: point,
        ships: overview ? orbitalFleet(body.id, s).length : 0,
        color: colors[body.id] ?? '#ffcd85',
        au: Math.hypot(...position) / AU_KM,
        km: norm(subtract(position, s.state.position)),
        size,
        held: false,
        slack: 0,
        bearing: 0,
      };
      if (outskirts) {
        const at = outskirts.place(body.id, { x: point.x - centre.x, y: point.y - centre.y }, 0, size + 14);
        const shrunk = size * (1 - 0.35 * at.slack);
        return { ...site, ...at, x: at.x + centre.x, y: at.y + centre.y, size: shrunk, visible: true };
      }
      return {
        ...site,
        visible: Math.abs(point.x - centre.x) <= width / 2 - 8 && Math.abs(point.y - centre.y) <= height / 2 - 8,
      };
    });
  outskirts?.spread(planets, centre, 0);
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
  const sunSize = Math.max(overview ? 9 : 6, Math.min(26, radius * 0.068) * iconScale);
  const sun = { x: 0, y: 0 };
  if (follow?.layout) {
    // At a mooring the ship and world share a pixel. Separate only the
    // visual icons, leaving the course and physical measurements intact.
    const marks = planets
      .filter((p) => p.visible)
      .sort((a, b) => b.ships - a.ships)
      .map((p) => ({
        key: p.body.id,
        point: { x: p.x, y: p.y },
        x: p.x,
        y: p.y,
        r: p.size + 8,
        marker: p as Point,
      }));
    if (boundary(sun) <= 1) marks.unshift({ key: 'sun', point: { ...sun }, ...sun, r: sunSize + 5, marker: sun });
    const omitted = follow.layout.arrange(marks, [{ ...ship, r: size * 0.67 + 5 }], follow.controls ?? [], centre, {
      left: -width / 2,
      right: width / 2,
      top: -height / 2,
      bottom: height / 2,
    });
    for (const p of planets) if (omitted.has(p.body.id)) p.visible = false;
    for (const p of marks) {
      p.marker.x = p.x;
      p.marker.y = p.y;
    }
  }
  return {
    radius,
    reach,
    angle,
    polar,
    project,
    planets,
    sun,
    overview,
    fix,
    ship,
    size,
    sunSize,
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
  const px = (frame.radius * AU_KM) / (frame.overview ? solarRadius(frame.reach) : frame.reach);
  const scale = (au: number) => (frame.overview ? (px * solarRadius(au * AU_KM)) / AU_KM : px * au);
  const { centre } = frame.view;
  const halfW = ctx.canvas.clientWidth / 2;
  const halfH = ctx.canvas.clientHeight / 2;
  if (!frame.polar && scale(beltRegion.innerAu) > Math.hypot(halfW, halfH)) return;
  particles ??= regionParticles(beltRegion, 0x5eed);
  const project = frame.overview
    ? (v: Vec3) => frame.project([v[0] * AU_KM, v[1] * AU_KM, v[2] * AU_KM])
    : solarProjection(px, 1, frame.angle, frame.polar);
  ctx.save();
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
    ctx.fillStyle = ['#b2c2d53b', '#c4bcb567', '#f7d8ac9c'][layer];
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
  ctx.strokeStyle = '#89ccf26b';
  track(ctx, [...c.samples.slice(0, i).map((p) => p.position), s.state.position], frame);
  ctx.setLineDash([2, 4]);
  ctx.strokeStyle = '#ffd38ca8';
  track(ctx, c.targetPath.slice(i), frame);
  ctx.lineWidth = 1.8;
  ctx.setLineDash(s.planning ? [6, 4] : []);
  ctx.strokeStyle = '#99f3ff';
  ctx.shadowColor = '#36d1ff';
  ctx.shadowBlur = 6;
  track(ctx, [s.state.position, ...c.samples.slice(i).map((p) => p.position)], frame);
  ctx.restore();
  return frame.project(end);
}

const solarSlots = labelSlots<[number, number, number]>();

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
    const d = p.size + 5;
    blocked.push({ x: p.x, y: p.y, w: 2 * d, h: 2 * d });
  }
  const runs = harbour
    ? solarHarbour(ctx, harbour, frame.project, onChart, frame.overview ? reserveTraffic(blocked) : undefined)
    : [];
  // Over the dust, the orbits and the runs, and under the worlds, the hull
  // and every name, which are all still to come. The belt closes up as the
  // chart widens, so its marks shrink with it, as the worlds' do.
  const beltScale = Math.min(1, Math.max(0.5, (r * AU_KM) / frame.reach / 30));
  const prospecting = prospects && drawProspects(ctx, prospects, frame.project, onChart, beltScale);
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
  const target = s.target === 'moon' ? 'earth' : s.target;
  if (frame.overview) {
    if (onChart(origin)) pin(ctx, { x: 0, y: 0 }, origin, frame.sunSize, '#ffc477');
    for (const p of worlds) if (!p.held) pin(ctx, p.fix, p, p.size, p.color);
  }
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
    if (p.body.id === target) circle(ctx, p, d, '#9deeff');
    if (p.held) farther(ctx, p, p.color);
  }
  if (prospecting) hits.push(...prospecting.hits);

  const halfW = ctx.canvas.clientWidth / 2,
    halfH = ctx.canvas.clientHeight / 2;
  const firstLabel = blocked.length;
  const hull = { ...ship, w: size, h: size * 0.7 };
  const place = solarSlots(ctx);
  const label = (p: Point, offset: number, name: string, color: string, detail = '', id = '') => {
    const group = id.startsWith('fleet-at/');
    const font = frame.overview
      ? '550 ' + (small ? 11 : 13) + 'px "Geist Variable",sans-serif'
      : (small ? 10 : 12) + 'px "Geist Mono Variable",monospace';
    ctx.font = font;
    const w =
      Math.max(ctx.measureText(name).width, ctx.measureText(detail).width, detail.length * 6) + (group ? 20 : 10);
    const h = group ? 40 : detail ? 33 : 18;
    const side = p.x < 0 ? -1 : 1;
    const offsets: [number, number][] = [
      [side, -1],
      [side, 1],
      [-side, -1],
      [-side, 1],
      [0, 1],
      [0, -1],
      [side, 0],
      [-side, 0],
    ];
    const choices = frame.overview ? [0, 16, 36, 60, 90] : [0];
    const slots = choices.flatMap((step) => offsets.map(([x, y]): [number, number, number] => [x, y, step]));
    return place(id || name, slots, ([dx, dy, step]) => {
      const x = p.x + dx * (offset + step + w / 2 + 5),
        y = p.y + dy * (offset + step + h / 2);
      if (
        Math.abs(x - frame.view.centre.x) + w / 2 > halfW - 2 ||
        Math.abs(y - frame.view.centre.y) + h / 2 > halfH - 2
      )
        return false;
      if (blocked.some((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 2 && Math.abs(b.y - y) < (b.h + h) / 2 + 2))
        return false;
      const end = { x: x - dx * (w / 2 - 4), y: y - dy * (h / 2 - 3) };
      if (frame.overview) {
        if (p !== ship && !group && crosses(p, end, hull)) return false;
        if (blocked.some((b, i) => i >= firstLabel && crosses(p, end, b))) return false;
      }
      const rect = { x, y, w, h };
      blocked.push(rect);
      if (id) hits.push({ ...rect, id });
      const a = Math.atan2(end.y - p.y, end.x - p.x);
      ctx.beginPath();
      ctx.moveTo(p.x + offset * Math.cos(a), p.y + offset * Math.sin(a));
      ctx.lineTo(end.x, end.y);
      ctx.strokeStyle = color + 'aa';
      ctx.stroke();
      ctx.fillStyle = group ? '#0a2439ef' : '#060e19dc';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, group ? 9 : 4);
      ctx.fill();
      if (group) {
        ctx.strokeStyle = '#65d9ffac';
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(name, x, y - (detail ? 7 : 0));
      if (detail) {
        ctx.fillStyle = group ? '#77ebff' : '#aec1d6';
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
    ctx.strokeStyle = '#95ebffa0';
    ctx.stroke();
  }
  ctx.strokeStyle = '#8de9ff';
  const d = size * 0.56;
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ship.x + x * d, ship.y + y * d * 0.62);
      ctx.lineTo(ship.x + x * d, ship.y + y * d);
      ctx.lineTo(ship.x + x * d * 0.62, ship.y + y * d);
      ctx.stroke();
    }
  if (labels && frame.overview) {
    for (const p of worlds) {
      if (!p.ships) continue;
      // A fleet to be wary of says whose it is, in the ink of its standing.
      const wary = watched?.lines.get(p.body.id);
      const title = (wary?.text ?? p.ships + (p.ships === 1 ? ' ship' : ' ships')) + '  ›';
      label(p, p.size + 10, p.body.name + ' orbit', wary?.color ?? '#ebfaff', title, 'fleet-at/' + p.body.id);
    }
    label(origin, frame.sunSize + 4, 'Sun', '#ffd38d');
  }
  if (labels || frame.outside)
    label(
      ship,
      d,
      frame.view.follow?.name ?? 'AURORA',
      '#8beaff',
      frame.outside ? (Math.hypot(...s.state.position) / AU_KM).toFixed(2) + ' AU' : '',
    );
  if (berth && frame.boundary(berth) > 1 && frame.view.follow?.outskirts) {
    // The world she is bound for is already at the edge, on the same bearing.
  } else if (berth && frame.boundary(berth) > 1) {
    const p = frame.edge(berth);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.y - frame.view.centre.y, p.x - frame.view.centre.x));
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-5, 5);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fillStyle = '#8beaff';
    ctx.fill();
    ctx.restore();
    if (labels) label(p, 6, s.bodies.find((b) => b.body.id === s.target)!.body.name, '#8beaff');
  } else if (berth && !worlds.some((p) => Math.hypot(berth.x - p.x, berth.y - p.y) < p.size + 8)) {
    circle(ctx, berth, 5, '#a2f6ff');
    if (labels && !small && (!frame.overview || halfW >= 300)) label(berth, 6, 'Arrival', '#a2f6ff');
  }
  if (labels) {
    const priority = (p: (typeof worlds)[number]) =>
      p.body.id === target ? 0 : frame.overview && beltSite(p.body.id) ? 2 : 1;
    for (const p of worlds.sort((a, b) => priority(a) - priority(b))) {
      if (p.ships && hits.some((h) => h.id === 'fleet-at/' + p.body.id)) continue;
      if (
        frame.overview &&
        (small || halfW < 300) &&
        beltSite(p.body.id) &&
        p.body.id !== target &&
        p.body.id !== s.reference
      )
        continue;
      const name =
        p.body.id === 'earth' && (s.target === 'moon' || s.reference === 'moon') ? 'Earth · Moon' : p.body.name;
      // A world to be wary of says why, in place of its distance.
      const wary = watched?.lines.get(p.body.id)?.text;
      const detail =
        small || (frame.overview && halfW < 300) || (r < 240 && p.au < 2 && frame.reach > beltRegion.outerAu * AU_KM)
          ? ''
          : wary
            ? wary
            : p.held
              ? formatDistance(p.km / AU_KM) + ' away'
              : p.au.toFixed(2) + ' AU';
      // A ship over her world covers it. Its name goes clear of her marker.
      const off = Math.hypot(ship.x - p.x, ship.y - p.y) + size * 0.56;
      const room = p.held
        ? p.size + 9
        : !frame.overview && frame.view.follow && off < p.size + size * 1.12
          ? Math.max(p.size, off)
          : p.size;
      if (!label(p, room + 5, name, p.color, detail, p.body.id))
        label(p, room + 2, p.body.name, p.color, '', p.body.id);
    }
    if (!small && !frame.overview) label(origin, r * 0.07, 'Sun', '#ffd38d');
    watched?.names(label);
    for (const run of runs) label(run.p, 8, run.seen.name, run.color, small ? '' : run.seen.label);
    // The belt's names take the room the chart's own have left.
    prospecting?.names(label, blocked, small);
  }
  return hits;
}
