import { PORT_ACCEL, PORT_SECONDS, terminalTime } from './terminal';
import { norm, type Course } from './navigation';
import { playback, secondsAt } from './playback';

export const shipRates = [0, 1, 10, 60, 600, 3600, 18000, 86400, 4320000] as const;
export const cinematicTiming = { release: 8, turn: 6, burn: 5, flip: 10, capture: 12 };

/** What Auto runs a flight at, taken over the whole of it: any flight plays in the same half minute. */
export function autoRate(c: Course) {
  return (c.arrival - c.samples[0].elapsed) / playback(c).total;
}

/** The next fixed rate up or down the list, or nothing at its end. Auto (0) is
 * left for the fixed rate next to the one the clock is really running at. */
export function stepRate(rates: readonly number[], rate: number, direction: 1 | -1, running = 1) {
  const fixed = rates.filter((r) => r > 0).sort((a, b) => a - b);
  const from = rate || running || 1;
  const next = direction > 0 ? fixed.find((r) => r > from * 1.001) : fixed.findLast((r) => r < from * 0.999);
  return next ?? (rate ? undefined : direction > 0 ? fixed.at(-1) : fixed[0]);
}

// Preserve the length and midpoint of each Auto burn, but leave enough
// frames to see the yard fall away and the station close in. Work in the
// existing playback coordinate so saves, seeks and the speed plot agree.
const shoulder = 1.45;
const approach = 0.65;
const cache = new WeakMap<Course, ReturnType<typeof timing>>();

// Estimate the playhead at a given range under the planned acceleration.
// Bound it to the burn for very short or low-thrust approaches.
export function portCue(c: Course, departing: boolean, km: number) {
  const seconds = terminalTime(c.portArcs, departing);
  const portRange = 0.5 * PORT_ACCEL * seconds ** 2;
  const velocity = PORT_ACCEL * seconds;
  const acceleration = norm(departing ? c.outbound : c.inbound);
  const dt =
    km <= portRange
      ? Math.sqrt((2 * km) / PORT_ACCEL)
      : seconds + (Math.sqrt(velocity ** 2 + 2 * acceleration * (km - portRange)) - velocity) / acceleration;
  return secondsAt(c, departing ? Math.min(c.cutoff, c.departure + dt) : Math.max(c.brake, c.arrival - dt));
}

function timing(c: Course) {
  const total = playback(c).total;
  const launch = secondsAt(c, c.departure);
  const flip = secondsAt(c, c.flip);
  const brake = secondsAt(c, c.brake);
  // Anchor both ends of the attitude change so even long planetary
  // burns have a readable turn.
  function ramp(departing: boolean) {
    const second = (km: number) => {
      const cue = portCue(c, departing, km);
      return departing ? cue - launch : total - cue;
    };
    const close = Math.max(1e-8, second(1));
    // On a very short burn the original clock is already slow enough.
    if (close >= approach) {
      const identity = (t: number) => t;
      return { compress: identity, expand: identity, start: Math.min(close, shoulder) };
    }
    const start = approach;
    const end = 1.21;
    const ratio = close / start;
    const clear = Math.min(end, Math.max(end * ratio, second(81)));
    const slope = Math.min(1, (clear - close) / (end - start));
    // Monotone cubic segments match velocity at the join and at the
    // unmodified part of each burn. Linear close-in motion makes the
    // last metres arrive at zero relative speed.
    function segment(t: number, duration: number, span: number, entry: number, exit: number) {
      const u = t / duration;
      return span * u * u * (3 - 2 * u) + duration * u * (1 - u) * ((1 - u) * entry - u * exit);
    }
    function compress(t: number) {
      if (t <= start) return t * ratio;
      if (t < end) return close + segment(t - start, end - start, clear - close, ratio, slope);
      return clear + segment(t - end, shoulder - end, shoulder - clear, slope, 1);
    }
    function expand(t: number) {
      if (t <= close) return t / ratio;
      let lo = start,
        hi = shoulder;
      for (let i = 0; i < 42; i++) {
        const mid = (lo + hi) / 2;
        if (compress(mid) < t) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    }
    return { compress, expand, start };
  }
  const out = ramp(true),
    into = ramp(false);
  // Cinematic flights linger on the maneuvers. Mapping absolute
  // time both ways avoids dropping the rest of a frame at any boundary.
  // Frame every drive change on the actual switch instant. A fixed
  // shoulder alone can swallow a short counterburn at high drive settings.
  const cue = (t: number) => ease(secondsAt(c, t), 'expand');
  const release = c.ports?.release ? cue(c.departure + PORT_SECONDS / 2) : launch + out.start;
  const ignition = c.ports?.release ? cue(c.departure + PORT_SECONDS) : launch + shoulder;
  const capture = c.ports ? cue(c.arrival - PORT_SECONDS) : total - shoulder;
  const final = c.ports ? cue(c.arrival - PORT_SECONDS / 2) : total - into.start;
  const engineTime = (seconds: number) => cinematicTiming.burn + (c.drive < 1 ? Math.max(0, seconds - 3) : 0);
  const beats = [
    [launch, release - launch, cinematicTiming.release],
    [release, ignition - release, cinematicTiming.turn],
    [ignition, c.ports?.release ? cue(c.cutoff) - ignition : 0, engineTime(cue(c.cutoff) - launch)],
    [flip, brake - flip, cinematicTiming.flip],
    [brake, c.ports ? capture - brake : 0, engineTime(total - brake)],
    [capture, final - capture, cinematicTiming.turn],
    [final, total - final, cinematicTiming.capture],
  ];
  function stretch(t: number, inverse: boolean) {
    let shift = 0;
    for (const [start, normal, slow] of beats) {
      if (!normal) continue;
      const elapsed = t - start - (inverse ? shift : 0);
      if (elapsed <= 0) break;
      shift += (slow - normal) * Math.min(1, elapsed / (inverse ? slow : normal));
    }
    return inverse ? t - shift : t + shift;
  }
  function ease(t: number, method: 'compress' | 'expand') {
    if (t > launch && t < launch + shoulder) return launch + out[method](t - launch);
    if (t > total - shoulder && t < total) return total - into[method](total - t);
    return t;
  }
  return { ease, stretch, total };
}

/** The seconds of flight that pass on Auto in so many seconds of watching. */
export type CourseStep = (course: Course, elapsed: number, seconds: number) => number;

export function shipStep(c: Course, elapsed: number, dt: number, cinematic = false) {
  if (dt <= 0 || elapsed >= c.arrival) return 0;
  let clock = cache.get(c);
  if (!clock) {
    clock = timing(c);
    cache.set(c, clock);
  }
  const at = secondsAt(c, elapsed);
  const start = clock.ease(at, 'expand');
  const end = cinematic ? clock.stretch(clock.stretch(start, false) + dt, true) : start + dt;
  return Math.max(0, clock.ease(Math.min(clock.total, end), 'compress') - at);
}
