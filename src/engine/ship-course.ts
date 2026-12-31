import { SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { earthFrame, type Course } from '../lib/flight/navigation';
import { secondsAt } from '../lib/flight/playback';
import { subtract } from '../lib/flight/propagator';
import { engineAim, terminalTime } from '../lib/flight/terminal';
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
  controls: { x: number; y: number; w: number; h: number; editor?: boolean }[],
  frame = { left: 0, top: 0, width, height },
) {
  // Fit the plotted trajectory in the uncovered sky. Leave the canvas
  // and the live camera fixed when other menus open over the chart.
  const sheet = controls.find(box => box.editor);
  if (sheet) {
    if (sheet.w > width * .75) {
      const bottom = (height - sheet.h) / 2 + sheet.y - 6;
      frame = { ...frame, height: Math.max(108, Math.min(frame.height, bottom - frame.top)) };
    } else {
      const left = Math.max(frame.left, (width + sheet.w) / 2 + sheet.x + 6);
      frame = { ...frame, left, width: Math.max(108, frame.left + frame.width - left) };
    }
  }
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
    const phaseBar = box.w >= 300 && left < 0 && x + box.w / 2 > 0;
    if (y > 0 && box.w > 90 && box.h < 55 && (frame.height > frame.width || phaseBar))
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
const gap3 = (p: Vec3, q: Vec3) => Math.hypot(...subtract(p, q));
const clamp = (x: number, n: number) => Math.min(n, Math.max(-n, x));
const ease = (u: number) => {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
};

// Use the playback clock even for live flight. A two-hour brake on a
// month-long transfer gets as much camera time as on the lunar shuttle.
// Keep the first two burns of an assisted departure in the same shot.
export function flightZoom(c: Course, elapsed: number) {
  const t = secondsAt(c, elapsed);
  const release = secondsAt(c, c.flyby && c.burns?.length ? c.burns[0].end : c.cutoff);
  const flip = secondsAt(c, c.flip);
  const width = Math.min(5, (flip - release) * 0.48);
  if (width <= 0) return 1;
  const launch = 1 - ease((t - release + 1) / width);
  const approach = ease((t - flip + width - 1) / (width + 1.5));
  const normal = (earthFrame(c) ? 5 : 10) ** Math.max(launch, approach);
  if (!c.flyby) return normal;
  // Resolve the Earth–Moon pair during a solar transfer. Ease in while
  // leaving the berth and return to cruise after the outbound boost.
  const span = gap3(c.samples[0].position, c.samples.at(-1)!.position);
  const { track, closest } = c.flyby;
  const nearest = track.find(p => p.elapsed === closest)!;
  const pass = Math.min(12000, Math.max(10, span / (7 * Math.hypot(...nearest.offset))));
  const ignition = secondsAt(c, c.departure), encounter = secondsAt(c, closest);
  const approachPass = ease((t - ignition) / Math.min(5, encounter - ignition));
  // A low-G boost can last days. Release the close-up after the actual
  // encounter instead of following a tiny patch of sky through that burn.
  const leave = c.drive < 1 ? 1 - ease((t - encounter - .5) / 2.5) : 1;
  return normal * (pass / 10) ** (approachPass * launch * leave);
}

// Ease camera changes and jumps on the preview scrubber in log space.
export function settleZoom(current: number, goal: number, dt: number, instant: boolean) {
  const change = Math.log(goal / current);
  return instant || Math.abs(change) < 0.001 ? goal : current * Math.exp(change * (1 - Math.exp(-dt * 5)));
}

// The hull is a callout at unresolved ranges. Lift it perpendicular to
// the transfer, independently of the berth's fast-changing true anomaly.
// Ease back onto the fix once clear instead of orbiting an oversized icon.
type Mark = CoursePoint & { r: number };
/** Pixels from a world's centre to its berths from which the climb can be read,
 * and the approach. Below that a globe with an enlarged orbit says more. */
const CLIMB = 5, APPROACH = 18;
function shipCallout(fix: CoursePoint, r: number, start: CoursePoint, end: CoursePoint,
  obstacles: Mark[], center: CoursePoint, width: number, height: number, resolved: boolean) {
  const ship = { ...fix, r };
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const side = gap(fix, start) < gap(fix, end) ? -1 : 1;
  const w = Math.max(1, width / 2 - r - 6), h = Math.max(1, height / 2 - r - 8);
  // At a resolved dock the berth and the planet can both be nearby.
  // Pick one anchor and check the candidate against all of them.
  obstacles.sort((a, b) => gap(fix, a) - a.r - (gap(fix, b) - b.r));
  for (const body of obstacles) {
    const clear = body.r + r + 10;
    const distance = gap(ship, body);
    // At encounter scale the arc is resolved. Preserve the ship's
    // radial bearing and only lift the model enough to clear the limb.
    const radial = resolved && body.r > 0 && distance > body.r * 0.75;
    if (distance >= clear * (radial ? 1 : 1.5)) continue;
    const aim = radial ? Math.atan2(ship.y - body.y, ship.x - body.x) : angle + side * Math.PI / 2;
    const lift = 1 - ease((distance / clear - 1) * 2);
    // At a viewport edge swing the callout inward, never the navigation fix.
    let best = Infinity;
    let candidate = ship;
    for (let i = 0; i < 16; i++) {
      const a = aim + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8;
      const x = body.x + Math.cos(a) * clear, y = body.y + Math.sin(a) * clear;
      const point = { x: center.x + clamp(x - center.x, w), y: center.y + clamp(y - center.y, h), r };
      let penalty = i + gap(point, { x, y });
      for (const other of obstacles) penalty += 20 * Math.max(0, other.r + r + 6 - gap(point, other));
      if (penalty < best) {
        candidate = point;
        best = penalty;
      }
      if (!best) break;
    }
    ship.x += (candidate.x - ship.x) * lift;
    ship.y += (candidate.y - ship.y) * lift;
    const separation = gap(ship, body);
    if (separation < clear && lift < 1) {
      const direction = Math.atan2(ship.y - body.y, ship.x - body.x);
      ship.x = body.x + clear * Math.cos(direction);
      ship.y = body.y + clear * Math.sin(direction);
    }
    if (Math.abs(fix.x - center.x) <= w && Math.abs(fix.y - center.y) <= h) {
      ship.x = center.x + clamp(ship.x - center.x, w);
      ship.y = center.y + clamp(ship.y - center.y, h);
    }
    break;
  }
  return ship;
}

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
  follow = 1,
) {
  const { azimuth, polar, distance } = eye;
  const { project, size, fit, midpoint } = courseFit(path, viewport.width, viewport.height, azimuth, polar);
  const short = Math.min(viewport.width, viewport.height);
  const earth = s.bodies.find((site) => site.body.id === 'earth')!;
  const c = path.course;
  const projected = !!s.merchantFleet && !c.passage && !c.intercept;
  const elapsed = s.state.elapsed;
  const power = projected && focus === 'Route' ? follow : 1;
  // During the close-up, transfer the chart to the Earth–Moon frame.
  // Subtract Earth at each fix, including on the rotating chart. Blend
  // only as the camera travels between the two ranges.
  const localMix = c.flyby && elapsed < c.flip ? ease((power - 10) / 30) : 0;
  const angle = path.rotating ? path.rotation(earth.position) : 0;
  const vector = (p: Vec3) => turn(p, angle);
  const arrivalVector = (p: Vec3) => turn(p, path.rotation(c.earthPath.at(-1)!));
  const relative = (p: Vec3) => path.local ? subtract(p, earth.position) : vector(p);
  const velocity = (v: Vec3): Vec3 => {
    if (!path.rotating) return v;
    const [x, y] = earth.position, [vx, vy] = earth.velocity;
    const rate = (x * vy - y * vx) / (x * x + y * y);
    return [v[0] + rate * s.state.position[1], v[1] - rate * s.state.position[0], v[2]];
  };
  const position = relative(s.state.position);
  const pixels = fit * power / distance;
  const center = focus === 'Route' ? { ...midpoint } : project(focus === 'Aurora' ? position : path.end);
  if (power > 1) {
    // Interpolate in screen space, so the ship stays between its overview
    // point and the viewport centre even at the largest magnification.
    const anchor = project(position);
    const pan = 1 - 1 / (power * power);
    center.x += (anchor.x - center.x) * pan;
    center.y += (anchor.y - center.y) * pan;
  }
  const dx = viewport.left + (viewport.width - width) / 2;
  const dy = viewport.top + (viewport.height - height) / 2;
  const place = (p: Vec3) => {
    const { x, y } = project(p);
    return { x: (x - center.x) * pixels + dx, y: (y - center.y) * pixels + dy };
  };
  const samplePoint = (i: number, solar: Vec3, position: Vec3) => {
    if (!localMix) return place(solar);
    const local = vector(position.map((x, j) => x + (earth.position[j] - c.earthPath[i][j])) as Vec3);
    return place(localMix === 1 ? local : solar.map((x, j) => x + (local[j] - x) * localMix) as Vec3);
  };
  const trackPoint = (i: number) => samplePoint(i, path.route[i], c.samples[i].position);
  const visible = (p: CoursePoint, r = 0) => Math.abs(p.x) < width / 2 + r && Math.abs(p.y) < height / 2 + r;
  const fix = place(position);
  const end = trackPoint(path.route.length - 1);
  const future = samplePoint(path.route.length - 1, path.target.at(-1)!, c.targetPath.at(-1)!);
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
  const globe: typeof marker = exact || projected ? fixed : marker;

  const zoom = Math.min(1.8, Math.max(0.75, 1 / Math.sqrt(distance)));
  // At capture both fixes coincide. The selected subject stays centred.
  const hull = size * zoom * (focus === 'Aurora' ? 65 : projected ? 31 : 47);
  const held = exact && !projected ? fixed(fix, hull) : null;
  // The live planet stays on the main map's fix. At the arrival epoch
  // the planet will be at 'future' and the assigned berth at 'end'.
  // When they are unresolved use a single arrival ring, never a displaced
  // station model. A label may move but neither physical fix can move.
  const arrivalJd = s.jd + (path.course.arrival - s.state.elapsed) / SECONDS_PER_DAY;
  const stationSize = size * zoom * (focus === 'Arrival' ? 57 : 31);
  const combined = !!path.course.approach || (projected && gap(future, end) < stationSize + size * zoom * 40);
  const arrival = projected ? (combined ? { ...end, r: 0 } : fixed(end, stationSize))
    : focus === 'Arrival' ? marker(end, stationSize, -1) : null;
  const original = projected ? null : held ?? marker(fix, hull, 1);
  const station = arrival ?? marker(end, stationSize, -1);
  const sites = s.bodies.map((site) => ({ ...site, point: place(relative(site.position)) }));
  const sunlight = !path.local ? place([0, 0, 0]) : null;
  let sun: (Mark & { point: CoursePoint }) | undefined;
  const planets = [];
  // Where the berth's orbit is wide enough to see, the climb out of the well
  // is too. Draw that world at its true size, never as a globe over the burn.
  const orbits = [c.ports?.release, c.ports?.capture].map((port) => port ? port.radius * pixels : 0);
  // The destination keeps its globe for longer. Nothing flies under it until she arrives.
  const resolved = (id: string) => projected &&
    (id === c.origin ? orbits[0] >= CLIMB : id === c.target && orbits[1] >= APPROACH);
  const pass = projected && c.flyby;
  let hidden: string | undefined;
  if (pass) {
    const home = sites.find(p => p.body.id === c.origin)!;
    const via = sites.find(p => p.body.id === pass.body)!;
    if (gap(home.point, via.point) < size * zoom * 63 + 6)
      hidden = gap3(s.state.position, home.position) < gap3(s.state.position, via.position) ? pass.body : c.origin;
  }
  for (const primary of [true, false]) {
    if (!primary && sunlight && visible(sunlight, 24)) sun = { ...globe(sunlight, 24 * size, 1), point: sunlight };
    for (const site of sites) {
      const { body, point } = site;
      if (body.id === hidden) continue;
      if (primary !== (body.id === c.origin || body.id === c.target || (!!pass && body.id === pass.body))) continue;
      if (!primary && projected && (pass || c.approach?.kind === 'sling') && short < 320) continue;
      if (!primary && (path.local || !body.orbit || body.parentId !== 'sun')) continue;
      const minimum = !primary ? 11 : resolved(body.id) ? 0
        : projected && path.local ? (body.id === 'moon' ? 13 : 20) : body.id === 'moon' ? 25 : 38;
      const r = Math.min(
        short * 0.19,
        Math.max(body.radiusKm * pixels, minimum ? size * zoom * (minimum - localMix * (minimum - 10)) : 3),
      );
      if (!visible(point, r)) continue;
      if (!primary && occupied.some((p) => gap(p, point) < p.r + r + 28)) continue;
      planets.push({ ...globe(point, r, point.x < 0 ? -1 : 1), site, primary });
    }
  }
  const ship = original ?? shipCallout(fix, hull, trackPoint(0), end,
    [...planets.map((p) => resolved(p.site.body.id) ? { ...p, r: Math.max(p.r, orbits[p.site.body.id === c.origin ? 0 : 1]) } : p),
      ...(sun ? [sun] : []), station], { x: dx, y: dy }, viewport.width, viewport.height,
    power > 1 && elapsed >= c.departure);
  // Hold a chart bearing through parking revolutions and port manoeuvres.
  // The actual thrust, coast attitude and flip remain visible in flight.
  const bearing = !projected ? undefined
    : elapsed <= c.departure + terminalTime(c.portArcs, true) ? engineAim(c, 'release')
    : elapsed >= c.arrival - terminalTime(c.portArcs, false) ? engineAim(c, 'capture') : undefined;
  const bow = bearing && {
    heading: Math.atan2(bearing[1], bearing[0]),
    pitch: Math.atan2(bearing[2], Math.hypot(bearing[0], bearing[1])),
  };
  return {
    width,
    height,
    viewport,
    path,
    azimuth: azimuth - angle,
    vector,
    arrivalVector,
    velocity,
    polar,
    pixels,
    power,
    bow,
    size,
    place,
    trackPoint,
    localMix,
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
    resolved,
  };
}
export type CourseFrame = ReturnType<typeof courseFrame>;

/** A direction in space as the chart shows it. One unit is one kilometre at
 * full zoom, shorter when it points along the line of sight. */
export function onChart(f: Pick<CourseFrame, 'place' | 'pixels' | 'vector'>, v: Vec3, turn = f.vector): CoursePoint {
  const zero = f.place([0, 0, 0]);
  const point = f.place(turn(v));
  return { x: (point.x - zero.x) / f.pixels, y: (point.y - zero.y) / f.pixels };
}

// A berth can be narrower than a pixel. Join its enlarged exit to the
// first crossing of the real flight line outside the guide. Only this
// dashed link is schematic. Never move a course sample or extend its time.
function departureLink(f: CourseFrame, body: Mark, exit: CoursePoint, radius: number, sense: number) {
  const c = f.path.course;
  const i = c.samples.findIndex(p => p.elapsed >= c.departure);
  if (i < 0) return;
  let a = f.trackPoint(i);
  // For a distant scheduled departure the planet will have moved away.
  // Its wait track already connects the present fix to the future burn.
  if (gap(a, body) >= radius) return;
  for (let j = i + 1; j < c.samples.length; j++) {
    const b = f.trackPoint(j);
    if (gap(b, body) < radius) {
      a = b;
      continue;
    }
    const dx = b.x - a.x, dy = b.y - a.y;
    const dot = (a.x - body.x) * dx + (a.y - body.y) * dy;
    const len2 = dx * dx + dy * dy;
    const u = (Math.sqrt(dot * dot + len2 * (radius ** 2 - gap(a, body) ** 2)) - dot) / len2;
    const join = { x: a.x + dx * u, y: a.y + dy * u };
    const time = c.samples[j - 1].elapsed + u * (c.samples[j].elapsed - c.samples[j - 1].elapsed);
    const start = Math.atan2(exit.y - body.y, exit.x - body.x);
    const end = Math.atan2(join.y - body.y, join.x - body.x);
    const sweep = sense * ((sense * (end - start) + TAU) % TAU);
    const r = gap(exit, body);
    // Leave tangentially and straighten into the outgoing course.
    const point = (t: number) => {
      const angle = start + sweep * t * (2 - t);
      const distance = r + (radius - r) * t * t;
      return { x: body.x + distance * Math.cos(angle), y: body.y + distance * Math.sin(angle) };
    };
    const points = [exit, ...Array.from({ length: 47 }, (_, k) => point((k + 1) / 48)), join];
    return { points, join, radius, body, time, point };
  }
}

/** Project the berth's orbital plane through the same camera as the route.
 * The body has a minimum icon size. Enlarge the guide alone when it would
 * be swallowed by that icon, keeping the track and ship fix at true scale. */
export function parkingOrbit(f: CourseFrame, elapsed: number) {
  const c = f.path.course;
  const port = c.ports?.release;
  if (!f.projected || !port?.rate || elapsed >= (c.flyby?.closest ?? c.cutoff)) return;
  const body = f.planets.find(p => p.site.body.id === c.origin);
  if (!body) return;
  const a = onChart(f, port.radial), b = onChart(f, port.tangent);
  const cross = a.x * b.y - a.y * b.x;
  const minor = Math.abs(cross);
  const physical = port.radius * f.pixels;
  const radius = f.resolved(c.origin) ? physical : Math.max(physical, (body.r + 10) / Math.max(.69, minor));
  const point = (angle: number) => ({
    x: body.x + radius * (a.x * Math.cos(angle) + b.x * Math.sin(angle)),
    y: body.y + radius * (a.y * Math.cos(angle) + b.y * Math.sin(angle)),
  });
  const remaining = Math.max(0, c.departure - elapsed) * port.rate;
  const arc = (span: number) => Array.from({ length: 97 }, (_, i) => point((i / 96 - 1) * span));
  const exit = point(0);
  const enlarged = radius > physical;
  const link = enlarged ? departureLink(f, body, exit, radius + 12, Math.sign(cross) || 1) : undefined;
  if (elapsed > (link?.time ?? c.departure + terminalTime(c.portArcs, true))) return;
  const current = elapsed <= c.departure ? point(-remaining)
    : link ? link.point((elapsed - c.departure) / (link.time - c.departure)) : f.fix;
  return { ring: arc(TAU), wait: remaining > .01 ? arc(Math.min(TAU, remaining)) : [], exit, enlarged, current, link };
}
