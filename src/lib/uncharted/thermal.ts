import { AU_KM } from '../astro/constants';
import { G } from '../flight/controls';
import { norm, type Course } from '../flight/navigation';
import { PORT_ACCEL, terminalTime } from '../flight/terminal';

/** Relative thermal load for the game, not a sensor probability. At 1 G
 * the main drive tends to one unit. Above the fitted rating, the cooling
 * plant has to work harder. Cold jets contribute very little engine heat. */
export type Propulsion = 'main' | 'coast' | 'cold';
function thermalLoad(mode: Propulsion, g: number, rating: number) {
  // The hot plant and radiators remain online even with a small plume.
  if (mode === 'main' && g > 0) return g < 1 ? .6 + .4 * g * g : g * g * Math.max(1, g / rating);
  return mode === 'cold' ? g * g : 0;
}

export function thermalStep(initial: number, seconds: number, mode: Propulsion, g: number, rating: number) {
  const load = thermalLoad(mode, g, rating);
  return load + (initial - load) * Math.exp(-seconds / 3600);
}

/** Evaluate on the actual maneuver boundaries, independent of warp speed.
 * The last part of coast is the unpowered turn. */
export function thermalProfile(c: Course, rating: number, elapsed = c.arrival) {
  const release = c.departure + terminalTime(c.portArcs, true);
  const capture = c.arrival - terminalTime(c.portArcs, false);
  const out = norm(c.outbound) / G, into = norm(c.inbound) / G;
  let at = c.departure, heat = 0, peak = 0;
  const visible: { start: number; end: number }[] = [];
  const threshold = HOT;
  function step(end: number, mode: Propulsion, g: number) {
    const dt = Math.max(0, Math.min(end, elapsed) - at);
    if (dt) {
      const before = heat;
      heat = thermalStep(heat, dt, mode, g, rating);
      // The exponential is monotone within a stage. Solve the threshold
      // crossing analytically, including the cooling tail into coast.
      if (before > threshold || heat > threshold) {
        let start = at, until = at + dt;
        if (before <= threshold || heat <= threshold) {
          const load = thermalLoad(mode, g, rating);
          const crossing = at - 3600 * Math.log((threshold - load) / (before - load));
          if (before <= threshold) start = crossing;
          else until = crossing;
        }
        visible.push({ start, end: until });
      }
    }
    peak = Math.max(peak, heat);
    at = end;
    return heat;
  }
  step(release, 'cold', PORT_ACCEL / G);
  const cutoff = step(c.cutoff, 'main', out);
  let max = Math.max(out, into);
  for (const burn of c.burns ?? []) {
    const g = norm(burn.thrust) / G;
    max = Math.max(max, g);
    step(burn.start, 'coast', 0);
    step(burn.end, 'main', g);
  }
  const coast = step(c.brake, 'coast', 0);
  step(capture, 'main', into);
  step(c.arrival, 'cold', PORT_ACCEL / G);
  return {
    out, into, cutoff, coast, peak, heat, visible,
    visibleSeconds: visible.reduce((n, span) => n + span.end - span.start, 0),
    boost: max > rating + 1e-8,
    signature: peak < 0.5 ? 'Low' : peak <= 1.05 ? 'Medium' : peak < 4 ? 'High' : 'Very high',
  };
}

/** Above this the engines alone show from far off, and the radiators have to stay open. */
export const HOT = .35;
/** What the engines still give off at a moment of a flight. */
export const engineHeat = (course: Course | undefined, rating: number, at: number) =>
  !course || at <= course.departure ? 0 : thermalProfile(course, rating, Math.min(at, course.arrival)).heat;

/** Clip hot intervals to the parts of the actual flight outside patrols.
 * Interpolate crossings between neighbouring heliocentric route fixes. */
export function exposedSeconds(c: Course, visible: ReturnType<typeof thermalProfile>['visible'],
  patrolAU: number, from = c.departure, until = c.arrival) {
  let total = 0;
  for (const span of visible) {
    const start = Math.max(from, span.start), end = Math.min(until, span.end);
    if (end <= start) continue;
    for (let i = 1; i < c.samples.length; i++) {
      const a = c.samples[i - 1], b = c.samples[i];
      if (a.elapsed >= end) break;
      if (b.elapsed <= start) continue;
      const r = Math.hypot(...a.position) / AU_KM, s = Math.hypot(...b.position) / AU_KM;
      if (Math.max(r, s) <= patrolAU) continue;
      let left = Math.max(start, a.elapsed), right = Math.min(end, b.elapsed);
      if (Math.min(r, s) < patrolAU) {
        const crossing = a.elapsed + (b.elapsed - a.elapsed) * (patrolAU - r) / (s - r);
        if (r < s) left = Math.max(left, crossing);
        else right = Math.min(right, crossing);
      }
      total += Math.max(0, right - left);
    }
  }
  return total;
}
