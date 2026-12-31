import { SECONDS_PER_DAY } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { earthFrame, type Course } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { solarProjection } from './ship-solar';
import type { DeckStatus } from './ship-ports';

export type CourseTarget = 'Route' | 'Aurora' | 'Arrival';
export type CoursePoint = { x: number; y: number };
export type CourseOrbit = { azimuth: number; polar: number; distance: number };

// Subtract Earth's position at each sample. A fixed Earth origin would
// add Earth's motion around the Sun to the shape of the lunar transfer.
const longitude = (p: Vec3) => Math.atan2(p[1], p[0]);
function turn(p: Vec3, angle: number): Vec3 {
  if (!angle) return p;
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
}

export function courseTracks(course: Course, earthLocked = false) {
  const local = earthFrame(course);
  // Synodic plot. Keep the Sun–Earth line at its initial bearing. Rotate
  // every fix at its own epoch, including the moving port and both worlds.
  const rotating = earthLocked && !local;
  const initial = rotating ? longitude(course.earthPath[0]) : 0;
  const rotation = (earth: Vec3) => rotating ? initial - longitude(earth) : 0;
  const relative = (position: Vec3, i: number) =>
    local ? subtract(position, course.earthPath[i]) : turn(position, rotation(course.earthPath[i]));
  const route = course.samples.map((p, i) => relative(p.position, i));
  const origin = course.originPath.map(relative);
  const target = course.targetPath.map(relative);
  const end = route.at(-1)!;
  const delta = subtract(end, route[0]);
  const span = Math.hypot(...delta);
  const bounds = [...route, ...origin, ...target];
  return { course, local, rotating, rotation, route, origin, target, end, bounds, span, bearing: Math.atan2(delta[1], delta[0]) };
}

export const courseTilt = 0.6;
export const transitTilt = 0.58;
export function courseBearing(path: ReturnType<typeof courseTracks>, w: number, h: number, polar = courseTilt) {
  // Put the transfer along the long diagonal, even in a portrait cockpit.
  return path.bearing - Math.atan2(Math.max(50, h - 180), Math.max(50, w - 180) * Math.cos(polar));
}

// The canvas spans the sky. Fit the transfer in the window left by the HUD.
// Controls use canvas-centred coordinates, the window uses its top left.
export function routeViewport(
  width: number,
  height: number,
  controls: { x: number; y: number; w: number; h: number }[],
  frame = { left: 0, top: 0, width, height },
) {
  const cx = frame.left + (frame.width - width) / 2;
  const cy = frame.top + (frame.height - height) / 2;
  let right = 0;
  let bottom = 0;
  for (const box of controls) {
    const x = box.x - cx, y = box.y - cy;
    if (Math.abs(x) >= (frame.width + box.w) / 2 || Math.abs(y) >= (frame.height + box.h) / 2) continue;
    const left = x - box.w / 2;
    const top = y - box.h / 2;
    // In portrait a low rail leaves the arrival end of the sky clear.
    // Allow the Moon's sweep to pass above it on a tall screen.
    // On wide, shallow charts the track can reach the preset buttons
    // extending left from the rail, especially with the panel folded.
    const besideRail = (frame.width > 2 * frame.height || frame.height < 270 || box.w >= 200) && y > 0 && box.h >= 40;
    if ((box.h > 60 || besideRail) && left > 0) {
      const room = frame.height / 2 + top;
      const inset = room > frame.height * 0.38 && frame.height > frame.width ? 0 : frame.width / 2 - left;
      right = Math.max(right, inset);
    }
    if (y > 0 && box.w > 90 && box.h < 55 && frame.height > frame.width)
      bottom = Math.max(bottom, frame.height / 2 - top);
  }
  return {
    left: frame.left,
    top: frame.top,
    width: Math.max(frame.width * 0.65, frame.width - right),
    height: Math.max(frame.height * 0.75, frame.height - bottom),
  };
}

function courseFit(
  path: ReturnType<typeof courseTracks>,
  width: number,
  height: number,
  azimuth: number,
  polar: number,
) {
  const project = solarProjection(1, 1, azimuth, polar);
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const point of path.bounds) {
    const { x, y } = project(point);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const short = Math.min(width, height);
  const size = Math.max(0.56, Math.min(1.3, short / 465));
  const innerW = Math.max(50, width - 182 * size);
  const innerH = Math.max(50, height - 205 * size);
  const fit = Math.min(
    innerW / Math.max(1, maxX - minX),
    innerH / Math.max(1, maxY - minY),
    Math.hypot(innerW, innerH) / Math.max(1, path.span * 0.74),
  );
  return { project, size, fit, midpoint: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 } };
}

// The destination's orbital sweep can use most of the width in portrait.
// Find the heading that spreads departure and arrival farthest apart while
// fitting both tracks. Solve only on resize, keeping a steady bearing in flight.
export function transitBearing(path: ReturnType<typeof courseTracks>, width: number, height: number) {
  const polar = transitTilt;
  const diagonal = courseBearing(path, width, height, polar);
  let bearing = diagonal;
  let best = 0;
  for (let i = -15; i <= 15; i++) {
    const angle = diagonal + (i * Math.PI) / 90;
    const { project, fit } = courseFit(path, width, height, angle, polar);
    const start = project(path.route[0]);
    const end = project(path.end);
    if (end.x < start.x || end.y > start.y) continue;
    const length = Math.hypot(end.x - start.x, end.y - start.y) * fit;
    if (length > best) {
      best = length;
      bearing = angle;
    }
  }
  return bearing;
}

// Let the route fill the screen at cruise, pulling back a little to show
// both orbital environments during departure and capture. The distance is
// relative to courseFrame's fit of all three tracks, never a fixed km scale.
export function transitEye(azimuth: number, progress: number, opening: number, reduced: boolean): CourseOrbit {
  const cruise = reduced ? 1 : Math.sin(Math.PI * progress);
  const approach = reduced ? 0 : (1 - opening) ** 3;
  const polar = 0.32 + 0.26 * cruise + 0.25 * approach;
  return {
    azimuth,
    polar,
    distance: 1 + 0.12 * (1 - cruise) + 0.44 * approach,
  };
}

const gap = (p: CoursePoint, q: CoursePoint) => Math.hypot(p.x - q.x, p.y - q.y);
const clamp = (x: number, n: number) => Math.min(n, Math.max(-n, x));

// One physical projection feeds the course ink, WebGL models, and tap targets.
// Displaced model centres have a leader back to the exact navigation fix. On
// the Admiral's chart only the station can be displaced.
export function courseFrame(
  s: DeckStatus,
  path: ReturnType<typeof courseTracks>,
  width: number,
  height: number,
  eye: CourseOrbit,
  focus: CourseTarget,
  // Hold the ship and the worlds on their fixes. She is drawn over a world,
  // and only the station gives way to her.
  exact = false,
  viewport = { left: 0, top: 0, width, height },
) {
  const { azimuth, polar, distance } = eye;
  const { project, size, fit, midpoint } = courseFit(path, viewport.width, viewport.height, azimuth, polar);
  const short = Math.min(viewport.width, viewport.height);
  const earth = s.bodies.find((site) => site.body.id === 'earth')!;
  const angle = path.rotating ? path.rotation(earth.position) : 0;
  const vector = (p: Vec3) => turn(p, angle);
  const relative = (p: Vec3) => path.local ? subtract(p, earth.position) : vector(p);
  const velocity = (v: Vec3): Vec3 => {
    if (!path.rotating) return v;
    const [x, y] = earth.position, [vx, vy] = earth.velocity;
    const rate = (x * vy - y * vx) / (x * x + y * y);
    return [v[0] + rate * s.state.position[1], v[1] - rate * s.state.position[0], v[2]];
  };
  const position = relative(s.state.position);
  const pixels = fit / distance;
  const center = focus === 'Route' ? midpoint : project(focus === 'Aurora' ? position : path.end);
  const dx = viewport.left + (viewport.width - width) / 2;
  const dy = viewport.top + (viewport.height - height) / 2;
  const place = (p: Vec3) => {
    const { x, y } = project(p);
    return { x: (x - center.x) * pixels + dx, y: (y - center.y) * pixels + dy };
  };
  const visible = (p: CoursePoint, r = 0) => Math.abs(p.x) < width / 2 + r && Math.abs(p.y) < height / 2 + r;
  const fix = place(position);
  const end = place(path.end);
  const future = place(path.target.at(-1)!);
  const occupied: (CoursePoint & { r: number })[] = [];
  function marker(p: CoursePoint, r: number, side: number) {
    if (!visible(p, r)) return { ...p, r };
    const insetX = Math.max(1, width / 2 - r - 6),
      insetY = Math.max(1, height / 2 - r - 23);
    let winner = p,
      best = Infinity;
    function consider(x: number, y: number) {
      const q = { x: clamp(x, insetX), y: clamp(y, insetY) };
      let score = gap(p, q) + 0.13 * side * (p.x - q.x);
      for (const other of occupied) score += 12 * Math.max(0, r + other.r + 7 - gap(q, other));
      if (score < best) {
        best = score;
        winner = q;
      }
    }
    consider(p.x, p.y);
    // Slide an overlapping globe back to its fix as the ship flies away.
    // Sample around the obstacle only when the nearest edge is crowded.
    for (const other of occupied) {
      const clearance = r + other.r + 7;
      if (gap(other, winner) >= clearance) continue;
      const bearing = Math.atan2(p.y - other.y, p.x - other.x);
      for (let i = 0; i < 16; i++) {
        const a = bearing + (i * Math.PI) / 8;
        consider(other.x + Math.cos(a) * clearance, other.y + Math.sin(a) * clearance);
      }
    }
    const result = { ...winner, r };
    occupied.push(result);
    return result;
  }
  function fixed(p: CoursePoint, r: number) {
    const mark = { ...p, r };
    if (visible(p, r)) occupied.push(mark);
    return mark;
  }
  const globe: typeof marker = exact ? fixed : marker;

  const zoom = Math.min(1.8, Math.max(0.75, 1 / Math.sqrt(distance)));
  // At capture both fixes coincide. The selected subject stays centred.
  const hull = size * zoom * (focus === 'Aurora' ? 65 : 47);
  const held = exact ? fixed(fix, hull) : null;
  // On Windfall's transfer chart both fixes belong to the same instant.
  // The planet is the final ephemeris sample. The ship meets the assigned
  // station at the final flight sample, offset by its actual orbital radius.
  const projected = !!s.merchantFleet && !path.course.passage && !path.course.intercept;
  const arrivalJd = s.jd + (path.course.arrival - s.state.elapsed) / SECONDS_PER_DAY;
  const stationSize = size * zoom * (focus === 'Arrival' ? 57 : 31);
  const combined = projected && gap(future, end) < stationSize + size * zoom * 40;
  const arrival = projected ? (combined ? { ...end, r: 0 } : fixed(end, stationSize))
    : focus === 'Arrival' ? marker(end, stationSize, -1) : null;
  const ship = held ?? marker(fix, hull, 1);
  const station = arrival ?? marker(end, stationSize, -1);
  const sites = s.bodies.map((site) => ({ ...site, point: place(relative(site.position)) }));
  const sunlight = !path.local ? place([0, 0, 0]) : null;
  let sun;
  const planets = [];
  for (const primary of [true, false]) {
    if (!primary && sunlight && visible(sunlight, 24)) sun = { ...globe(sunlight, 24 * size, 1), point: sunlight };
    for (const current of sites) {
      const forecast = projected && current.body.id === path.course.target;
      const site = forecast ? { ...current, point: future, position: path.course.targetPath.at(-1)! } : current;
      const { body, point } = site;
      if (primary !== (body.id === path.course.origin || body.id === path.course.target)) continue;
      if (!primary && (path.local || !body.orbit || body.parentId !== 'sun')) continue;
      const r = Math.min(
        short * 0.19,
        Math.max(body.radiusKm * pixels, size * zoom * (primary ? (body.id === 'moon' ? 25 : 38) : 11)),
      );
      if (!visible(point, r)) continue;
      if (!primary && occupied.some((p) => gap(p, point) < p.r + r + 28)) continue;
      planets.push({ ...(forecast ? fixed(point, r) : globe(point, r, point.x < 0 ? -1 : 1)), site, primary, forecast });
    }
  }
  return {
    width,
    height,
    viewport,
    path,
    azimuth: azimuth - angle,
    vector,
    velocity,
    polar,
    pixels,
    size,
    place,
    position,
    visible,
    sites,
    planets,
    fix,
    ship,
    end,
    future,
    projected,
    arrivalJd,
    combined,
    station,
    sun,
  };
}
export type CourseFrame = ReturnType<typeof courseFrame>;
