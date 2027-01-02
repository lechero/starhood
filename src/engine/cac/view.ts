import type { Vec3 } from '../../lib/astro/kepler';
import type { AirPicture, AirTrack, PlotHit } from './types';

// The camera over the plot: a turn, a tilt, how many metres fit from the
// middle to the edge, and what stands in the middle. Distances on the plot
// are true. Only the marks are larger than life.

export interface PlotView {
  /** Radians about the vertical, and up from the side (0) to straight down (π/2). */
  yaw: number;
  pitch: number;
  /** Metres from the middle to the nearer edge. */
  reach: number;
  center: Vec3;
  /** Keep this track in the middle. */
  follow?: number;
}
export const openingView: PlotView = { yaw: 0.5, pitch: 0.86, reach: 400_000, center: [0, 0, 0] };
export const closest = 300;
export const farthest = 120_000_000;
const steepest = Math.PI / 2;
const flattest = 0.12;

export type PlotFrame = ReturnType<typeof plotFrame>;
export function plotFrame(width: number, height: number, view: PlotView) {
  const { yaw, pitch, reach, center } = view;
  const pixels = Math.max(1, Math.min(width, height) * 0.44) / reach;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  return {
    pixels,
    /** Screen place of a point. A larger `depth` is nearer to the eye. */
    project([x, y, z]: Vec3) {
      const a = x - center[0],
        b = y - center[1],
        c = z - center[2];
      const north = sy * a + cy * b;
      return {
        x: width / 2 + (cy * a - sy * b) * pixels,
        y: height / 2 - (north * sp + c * cp) * pixels,
        depth: c * sp - north * cp,
      };
    },
    /** The point of the plane at height z under a place on the screen. */
    ground(x: number, y: number, z = 0): Vec3 {
      const across = (x - width / 2) / pixels;
      const north = ((height / 2 - y) / pixels - (z - center[2]) * cp) / sp;
      return [center[0] + cy * across + sy * north, center[1] - sy * across + cy * north, z];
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
export function zoom(view: PlotView, factor: number): PlotView {
  return { ...view, reach: Math.max(closest, Math.min(farthest, view.reach / factor)) };
}
/** Carry the plane along under the finger. The view then follows nobody. */
export function slide(view: PlotView, frame: PlotFrame, from: [number, number], to: [number, number]): PlotView {
  const z = view.center[2];
  const a = frame.ground(from[0], from[1], z),
    b = frame.ground(to[0], to[1], z);
  return { ...view, follow: undefined, center: [view.center[0] + a[0] - b[0], view.center[1] + a[1] - b[1], z] };
}

/** The view that has all these tracks and the carrier on it. */
export function fit(view: PlotView, tracks: readonly Pick<AirTrack, 'at'>[]): PlotView {
  const reach = Math.max(8_000, ...tracks.map(({ at }) => Math.hypot(...at))) * 1.18;
  return { ...view, follow: undefined, center: [0, 0, 0], reach: Math.min(farthest, reach) };
}

const mix = (a: number, b: number, share: number) => a + (b - a) * share;
/** One step of the way from one view to another, over about a third of a second. */
export function ease(view: PlotView, goal: PlotView, seconds: number): PlotView {
  const share = 1 - Math.exp(-9 * seconds);
  const reach = Math.exp(mix(Math.log(view.reach), Math.log(goal.reach), share));
  const near =
    Math.abs(Math.log(reach / goal.reach)) < 0.002 &&
    Math.abs(view.yaw - goal.yaw) + Math.abs(view.pitch - goal.pitch) < 0.002 &&
    Math.hypot(...view.center.map((x, i) => x - goal.center[i])) < 0.002 * goal.reach;
  if (near) return goal;
  return {
    yaw: mix(view.yaw, goal.yaw, share),
    pitch: mix(view.pitch, goal.pitch, share),
    reach,
    center: view.center.map((x, i) => mix(x, goal.center[i], share)) as Vec3,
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

/** What a tap meant: the nearest thing within its own radius, the one painted last when two are as near. */
export function plotHit(hits: readonly PlotHit[], x: number, y: number) {
  let best: PlotHit | undefined;
  let least = Infinity;
  for (const hit of hits) {
    const d = Math.hypot(x - hit.x, y - hit.y);
    if (d <= hit.radius && d <= least) {
      best = hit;
      least = d;
    }
  }
  return best;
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
