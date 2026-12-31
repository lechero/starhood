import { G } from '../flight/controls';
import { norm, type Course } from '../flight/navigation';
import { PORT_ACCEL, terminalTime } from '../flight/terminal';

/** Relative thermal load for the game, not a sensor probability. At 1 G
 * the main drive tends to one unit. Above the fitted rating, the cooling
 * plant has to work harder. Cold jets contribute very little engine heat. */
export type Propulsion = 'main' | 'coast' | 'cold';
export function thermalStep(initial: number, seconds: number, mode: Propulsion, g: number, rating: number) {
  const load = mode === 'main' ? g * g * Math.max(1, g / rating) : mode === 'cold' ? g * g : 0;
  return load + (initial - load) * Math.exp(-seconds / 3600);
}

/** Evaluate on the actual maneuver boundaries, independent of warp speed.
 * The last part of coast is the unpowered turn. */
export function thermalProfile(c: Course, rating: number, elapsed = c.arrival) {
  const release = c.departure + terminalTime(c.portArcs, true);
  const capture = c.arrival - terminalTime(c.portArcs, false);
  const out = norm(c.outbound) / G, into = norm(c.inbound) / G;
  let at = c.departure, heat = 0, peak = 0;
  function step(end: number, mode: Propulsion, g: number) {
    const dt = Math.max(0, Math.min(end, elapsed) - at);
    if (dt) heat = thermalStep(heat, dt, mode, g, rating);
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
    out, into, cutoff, coast, peak, heat,
    boost: max > rating + 1e-8,
    signature: peak < 0.5 ? 'Low' : peak <= 1.05 ? 'Medium' : peak < 4 ? 'High' : 'Very high',
  };
}
