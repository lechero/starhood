import type { Vec3 } from '../../lib/astro/kepler';
import type { AirPicture, AirTrack, Box, PlotHit } from './types';

// The camera over the plot: a turn, a tilt, how many metres fit from the
// middle to the edge, and what stands in the middle.
//
// A wing circles five kilometres off the carrier while the raiders are two
// hundred, or twenty thousand, kilometres out. To scale, one of the two is a
// dot. So distance is drawn to scale only near the middle and is squeezed more
// and more beyond it, as on a logarithmic chart. Bearings stay true, the rings
// carry the true distances, and zoomed in on a knife fight the whole plot is
// to scale by itself. Without `near` it is to scale everywhere.

export interface PlotView {
  /** Radians about the vertical, and up from the side (0) to straight down (π/2). */
  yaw: number;
  pitch: number;
  /** Metres from the middle to the nearer edge. */
  reach: number;
  center: Vec3;
  /** Keep this track in the middle. */
  follow?: number;
  /** Metres round the middle that are to scale. Distance is squeezed beyond them. */
  near?: number;
}
/** Metres to scale about the middle when the whole battle is on the plot. */
export const nearby = 6_000;
export const openingView: PlotView = { yaw: 0.5, pitch: 0.86, reach: 400_000, center: [0, 0, 0], near: nearby };
export const closest = 300;
export const farthest = 120_000_000;
const steepest = Math.PI / 2;
const flattest = 0.12;
/** The ways to look at it that have a button of their own. */
export const stances = { Top: steepest, Tilted: openingView.pitch, Side: flattest } as const;
export type Stance = keyof typeof stances;
/** Pixels from the middle to the rim. A plot that lies flat needs less height,
 * and on a wide screen the panels want the sides. */
function rimOf(width: number, height: number, pitch: number) {
  const across = (width > 900 ? 0.268 : 0.44) * width;
  return Math.max(1, Math.min(across, (0.44 * height) / Math.max(0.55, Math.sin(pitch))));
}

/** How far out a distance is drawn, in metres of the middle, and back again. */
function scaling(near: number | undefined, reach: number) {
  if (!near || near > 50 * reach) return { squeeze: (r: number) => r, open: (r: number) => r, flat: true };
  return {
    squeeze: (r: number) => near * Math.asinh(r / near),
    open: (r: number) => near * Math.sinh(Math.max(-40, Math.min(40, r / near))),
    flat: false,
  };
}

export type PlotFrame = ReturnType<typeof plotFrame>;
export function plotFrame(width: number, height: number, view: PlotView) {
  const { yaw, pitch, reach, near } = view;
  const [x0, y0, z0] = view.center;
  const { squeeze, open, flat } = scaling(near, reach);
  const rim = rimOf(width, height, pitch);
  const pixels = rim / squeeze(reach);
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  // Height is squeezed with the distance it stands at. So she is over her own
  // place on the floor, and as steeply above it as she looks from the middle.
  const lift = (c: number, r: number) => {
    const far = Math.hypot(c, r);
    return far > 1e-6 ? (c * squeeze(far)) / far : 0;
  };
  const project = ([x, y, z]: Vec3) => {
    let a = x - x0,
      b = y - y0,
      c = z - z0;
    if (!flat) {
      const r = Math.hypot(a, b);
      c = lift(c, r);
      if (r > 1e-6) {
        const k = squeeze(r) / r;
        a *= k;
        b *= k;
      }
    }
    const north = sy * a + cy * b;
    return {
      x: width / 2 + (cy * a - sy * b) * pixels,
      y: height / 2 - (north * sp + c * cp) * pixels,
      depth: c * sp - north * cp,
    };
  };
  const away = (at: Vec3) => Math.hypot(at[0] - x0, at[1] - y0);
  return {
    /** Pixels to a metre in the middle. Elsewhere ask `sizeAt`. */
    pixels,
    /** Pixels from the middle to the distance `reach`. */
    rim,
    /** The plot is to scale everywhere. */
    flat,
    /** Screen place of a point. A larger `depth` is nearer to the eye. */
    project,
    /** Pixels a length takes at a place. */
    sizeAt(at: Vec3, metres: number) {
      const r = flat ? 0 : away(at);
      return metres * pixels * (r > 1e-6 ? squeeze(r) / r : 1);
    },
    /** Which way a direction points on the screen, for somebody who is there. */
    way(at: Vec3, [x, y, z]: Vec3) {
      const a = project(at);
      const step = flat ? 0.05 * reach : 0.05 * Math.max(near!, away(at));
      const b = project([at[0] + x * step, at[1] + y * step, at[2] + z * step]);
      return Math.atan2(b.y - a.y, b.x - a.x);
    },
    /** The point of the plane at height z under a place on the screen. */
    ground(x: number, y: number, z = 0): Vec3 {
      const across = (x - width / 2) / pixels;
      let r = 0,
        k = 1,
        north = 0;
      // How high the plane is drawn depends on how far out the point is, so close in on it.
      for (let i = 0; i < (flat || z === z0 ? 1 : 24); i++) {
        const c = flat ? z - z0 : lift(z - z0, i ? r * k : open(Math.abs(across)));
        north = ((height / 2 - y) / pixels - c * cp) / sp;
        r = Math.hypot(across, north);
        k = flat || r < 1e-6 ? 1 : open(r) / r;
      }
      return [x0 + (cy * across + sy * north) * k, y0 + (cy * north - sy * across) * k, z];
    },
  };
}

export function turn(view: PlotView, dx: number, dy: number): PlotView {
  return {
    ...view,
    yaw: view.yaw + dx * 0.006,
    pitch: Math.max(flattest, Math.min(steepest, view.pitch + dy * 0.005)),
  };
}
/** What is in the middle grows by the factor, whether or not the plot is to scale. */
export function zoom(view: PlotView, factor: number): PlotView {
  const { squeeze, open } = scaling(view.near, view.reach);
  return { ...view, reach: Math.max(closest, Math.min(farthest, open(squeeze(view.reach) / factor))) };
}
/** Carry the plane along under the finger. The view then follows nobody. */
export function slide(view: PlotView, frame: PlotFrame, from: [number, number], to: [number, number]): PlotView {
  const z = view.center[2];
  // Seen from the side the plane is a line, so up and down is height there.
  const edge = view.pitch < 0.3;
  const y = edge ? from[1] : to[1];
  const a = frame.ground(from[0], from[1], z),
    b = frame.ground(to[0], y, z);
  const rise = edge ? (to[1] - from[1]) / frame.pixels / Math.cos(view.pitch) : 0;
  return {
    ...view,
    follow: undefined,
    center: [view.center[0] + a[0] - b[0], view.center[1] + a[1] - b[1], z + rise],
  };
}
/** Zoom and keep what is under the pointer there. One who is followed stays in the middle. */
export function zoomAt(view: PlotView, size: [number, number], point: [number, number], factor: number): PlotView {
  const next = zoom(view, factor);
  if (view.follow !== undefined || view.pitch < 0.3) return next;
  const held = plotFrame(...size, view).ground(...point, view.center[2]);
  const now = plotFrame(...size, next).ground(...point, view.center[2]);
  return { ...next, center: [next.center[0] + held[0] - now[0], next.center[1] + held[1] - now[1], next.center[2]] };
}

/** The part of the plot that no panel covers. */
export interface Screen {
  width: number;
  height: number;
  free: Box;
}
/** The view that has all these tracks and the carrier on it, clear of the
 * panels if their place is known. The one it follows stays in the middle if
 * `along`, and otherwise the carrier is. */
export function fit(view: PlotView, tracks: readonly Pick<AirTrack, 'at'>[], screen?: Screen, along = false): PlotView {
  const center: Vec3 = along ? view.center : [0, 0, 0];
  const all = along ? [...tracks, { at: [0, 0, 0] as Vec3 }] : tracks;
  const far = Math.max(8_000, ...all.map(({ at }) => Math.hypot(...at.map((x, i) => x - center[i]))));
  const follow = along ? view.follow : undefined;
  const whole = { ...view, follow, center, reach: Math.min(farthest, far * 1.18) };
  if (!screen) return whole;
  const { width, height, free } = screen;
  const edge = Math.min(46, 0.12 * Math.min(free.w, free.h));
  const clear = (reach: number) => {
    const { project } = plotFrame(width, height, { ...whole, reach });
    return all.every(({ at }) => {
      const { x, y } = project(at);
      return x > free.x + edge && x < free.x + free.w - edge && y > free.y + edge && y < free.y + free.h - edge;
    });
  };
  // The least that shows them all. Somebody under a panel needs more, somebody straight up less.
  let low = Math.max(8_000, 0.3 * far),
    high = Math.min(farthest, 40 * far);
  for (let i = 0; i < 26; i++) {
    const mid = Math.sqrt(low * high);
    if (clear(mid)) high = mid;
    else low = mid;
  }
  return { ...whole, reach: Math.min(farthest, high) };
}
/** The view that has these close up and to scale, for somebody in the middle of them. */
export function closeUp(view: PlotView, points: readonly Vec3[]): PlotView {
  const center = [0, 1, 2].map((i) => points.reduce((sum, p) => sum + p[i], 0) / Math.max(1, points.length)) as Vec3;
  const wide = Math.max(0, ...points.map((p) => Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2])));
  return { ...view, follow: undefined, near: undefined, center, reach: Math.max(2 * closest, 1.3 * wide) };
}

const mix = (a: number, b: number, part: number) => a + (b - a) * part;
/** One step of the way from one view to another, over about a third of a second. */
export function ease(view: PlotView, goal: PlotView, seconds: number): PlotView {
  const part = 1 - Math.exp(-9 * seconds);
  const log = (a: number, b: number) => Math.exp(mix(Math.log(a), Math.log(b), part));
  const reach = log(view.reach, goal.reach);
  // To scale everywhere is the same as to scale for far longer than the plot is wide.
  const flat = 50 * Math.max(view.reach, goal.reach);
  const from = view.near ?? flat,
    to = goal.near ?? flat;
  const near = log(Math.min(from, flat), Math.min(to, flat));
  // A plot nobody turns should not spin round more than once to get there.
  const yaw = goal.yaw + Math.atan2(Math.sin(view.yaw - goal.yaw), Math.cos(view.yaw - goal.yaw));
  const there =
    Math.abs(Math.log(reach / goal.reach)) < 0.002 &&
    Math.abs(Math.log(near / Math.min(to, flat))) < 0.01 &&
    Math.abs(yaw - goal.yaw) + Math.abs(view.pitch - goal.pitch) < 0.002 &&
    Math.hypot(...view.center.map((x, i) => x - goal.center[i])) <
      0.002 * (goal.near ? Math.min(goal.near, goal.reach) : goal.reach);
  if (there) return goal;
  return {
    yaw: mix(yaw, goal.yaw, part),
    pitch: mix(view.pitch, goal.pitch, part),
    reach,
    near,
    center: view.center.map((x, i) => mix(x, goal.center[i], part)) as Vec3,
    follow: goal.follow,
  };
}
/** Put the followed track back in the middle. */
export function keepUp(view: PlotView, air: AirPicture): PlotView {
  if (view.follow === undefined) return view;
  const at = view.follow === air.carrier.id ? [0, 0, 0] : air.tracks.find((t) => t.id === view.follow)?.at;
  if (!at) return { ...view, follow: undefined };
  // The same view comes back while she has not moved, so that the plot can rest.
  return view.center.every((x, i) => x === at[i]) ? view : { ...view, center: [at[0], at[1], at[2]] };
}

/** What a tap meant: the nearest thing within its own radius, the one painted
 * last when two are as near. Where marks lie on one another, the next tap on
 * the same place gives the next of them: `held` is who was picked before. */
export function plotHit(
  hits: readonly PlotHit[],
  x: number,
  y: number,
  held?: (hit: PlotHit) => boolean,
): PlotHit | undefined {
  const near = hits
    .map((hit, i) => ({ hit, i, d: Math.hypot(x - hit.x, y - hit.y) }))
    .filter(({ hit, d }) => d <= hit.radius)
    .sort((a, b) => Number(!!a.hit.behind) - Number(!!b.hit.behind) || a.d - b.d || b.i - a.i);
  const [first] = near;
  if (!first || !held) return first?.hit;
  const pile = near.filter(
    ({ hit }) => !hit.behind === !first.hit.behind && Math.hypot(hit.x - first.hit.x, hit.y - first.hit.y) < 12,
  );
  const at = pile.findIndex(({ hit }) => held(hit));
  return pile[(at + 1) % pile.length].hit;
}

/** Degrees round the carrier, clockwise as seen from above, with 000 along +X. */
export const bearingOf = ([x, y]: Vec3) => (360 - (Math.atan2(y, x) * 180) / Math.PI) % 360;
/** Degrees above the plane of the carrier. */
export const heightOf = ([x, y, z]: Vec3) => (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI;
export const readBearing = (at: Vec3) => String(Math.round(bearingOf(at)) % 360).padStart(3, '0') + '°';

/** A round step for the rings of the floor, so that about four of them fit. */
export function ringStep(reach: number) {
  const unit = 10 ** Math.floor(Math.log10(reach / 2));
  return unit * ([1, 2, 5, 10].find((n) => (n * unit) / reach >= 0.22) ?? 10);
}
/** The rings of the floor, in metres. Even steps where the plot is to scale.
 * Where it is not, steps of ten, and the twos and fives between them that
 * have room. A full one carries its distance. */
export function floorRings(
  { reach, near }: PlotView,
  pixels: number,
  out = reach,
): { metres: number; full: boolean }[] {
  const { squeeze, flat } = scaling(near, reach);
  if (flat || squeeze(reach) > 0.6 * reach) {
    const step = ringStep(reach);
    const count = Math.min(14, Math.ceil(out / step));
    return Array.from({ length: count }, (_, i) => ({ metres: (i + 1) * step, full: i < 4 }));
  }
  const room = (a: number, b: number) => (squeeze(b) - squeeze(a)) * pixels;
  const rings: { metres: number; full: boolean }[] = [];
  let last = 0;
  for (let ten = 100; ten <= out; ten *= 10) {
    if (room(last, ten) < 34) continue;
    for (const n of [2, 5]) {
      const metres = (ten / 10) * n;
      if (room(last, metres) > 30 && room(metres, ten) > 30) {
        rings.push({ metres, full: false });
        last = metres;
      }
    }
    rings.push({ metres: ten, full: true });
    last = ten;
  }
  // What is left between the last full ring and the edge.
  for (const n of [2, 5]) {
    const metres = 10 ** Math.floor(Math.log10(out)) * n;
    if (last && metres <= out && metres > last && room(last, metres) > 30) {
      rings.push({ metres, full: false });
      last = metres;
    }
  }
  return rings;
}

/** What is left of the plot once the panels have their sides of it. A panel
 * that is only a small thing in a corner takes nothing: labels go round it. */
export function clearOf(width: number, height: number, lids: readonly Box[]): Box {
  let [left, top, right, bottom] = [4, 4, width - 4, height - 4];
  for (const { x, y, w, h } of lids) {
    const middle = x + w / 2;
    const across = w > 0.3 * width || (w > 0.1 * width && Math.abs(middle - width / 2) < 0.1 * width);
    if (across && h < 0.3 * height) {
      if (y + h / 2 < height / 2) top = Math.max(top, y + h + 4);
      else bottom = Math.min(bottom, y - 4);
    } else if (h > 0.25 * height && w < 0.45 * width) {
      if (middle < width / 2) left = Math.max(left, x + w + 4);
      else right = Math.min(right, x - 4);
    }
  }
  return right - left > 0.25 * width && bottom - top > 0.25 * height
    ? { x: left, y: top, w: right - left, h: bottom - top }
    : { x: 4, y: 4, w: width - 8, h: height - 8 };
}
