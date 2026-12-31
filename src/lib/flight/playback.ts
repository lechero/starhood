import type { Course } from './navigation';

// Time on the scrubber follows the automatic playback clock. Even a short
// flip has a usable target on a months-long interplanetary flight.
const ramp = 0.6;
const cache = new WeakMap<Course, ReturnType<typeof schedule>>();

function schedule(course: Course) {
  const { departure, cutoff, flip, brake, arrival } = course;
  const times = [course.samples[0].elapsed, departure, cutoff, flip, brake, arrival];
  // Give sustained main-engine arcs more screen time at low G. Take it
  // from free coast so the same flight still fits the playback clock.
  const stretch = (span: number) => course.drive < 1
    ? Math.min(3, 10 * Math.sqrt(span / (arrival - departure))) : 0;
  const launch = stretch(cutoff - departure), capture = stretch(arrival - brake);
  const boost = course.flyby && course.burns?.length
    ? stretch(course.burns[0].end - course.burns[0].start) : 0;
  const cruise = 17 - launch - capture - boost;
  const lengths = [2, 3 + launch, cruise, 1.5, 3 + capture];
  if (course.burns?.length) {
    // Keep even a ten-second correction visible on a multi-week flight.
    times.splice(3, 0, ...course.burns.flatMap(b => [b.start, b.end]));
    const coast = cruise / (course.burns.length + 1);
    lengths.splice(2, 1, coast, ...course.burns.flatMap((_, i) => [2 + (i ? 0 : boost), coast]));
  }
  const rates = lengths.map((duration, i) => (times[i + 1] - times[i]) / duration);
  let total = 0;
  const stages = lengths
    .map((seconds, i) => {
      const start = times[i],
        end = times[i + 1],
        offset = total;
      const duration = start === end ? 0 : seconds;
      total += duration;
      if (!duration) return null;
      // Match the slower speed at each joint. Leave the middle of every
      // phase on the original timeline, preserving its planned duration.
      const entry = Math.min(1, (rates[i - 1] || 0) / rates[i]);
      const exit = Math.min(1, (rates[i + 1] || 0) / rates[i]);
      return { start, end, offset, duration, entry, exit };
    })
    .filter((stage) => stage !== null);
  return { stages, total };
}

export function playback(course: Course) {
  let track = cache.get(course);
  if (!track) {
    track = schedule(course);
    cache.set(course, track);
  }
  return track;
}

// Hermite blend from the shared boundary speed to the normal stage speed.
function blend(t: number, speed: number) {
  return t - (1 - speed) * t * (1 - t / ramp) ** 2;
}

function invert(value: number, speed: number) {
  if (value <= 0 || speed === 1) return value;
  let lo = 0,
    hi = ramp;
  for (let i = 0; i < 36; i++) {
    const t = (lo + hi) / 2;
    if (blend(t, speed) < value) lo = t;
    else hi = t;
  }
  return (lo + hi) / 2;
}

export function elapsedAt(course: Course, seconds: number) {
  const { stages, total } = playback(course);
  if (seconds <= 0) return course.samples[0].elapsed;
  if (seconds >= total) return course.arrival;
  const { start, end, offset, duration, entry, exit } = stages.find((s) => seconds < s.offset + s.duration)!;
  const x = seconds - offset;
  const t = x < ramp ? blend(x, entry) : x > duration - ramp ? duration - blend(duration - x, exit) : x;
  return start + (end - start) * (t / duration);
}

export function secondsAt(course: Course, elapsed: number) {
  const { stages, total } = playback(course);
  if (elapsed <= course.samples[0].elapsed) return 0;
  if (elapsed >= course.arrival) return total;
  const { start, end, offset, duration, entry, exit } = stages.find((s) => elapsed < s.end)!;
  const y = (duration * (elapsed - start)) / (end - start);
  return offset + (y < ramp ? invert(y, entry) : y > duration - ramp ? duration - invert(duration - y, exit) : y);
}

export function playhead(course: Course, elapsed: number) {
  return secondsAt(course, elapsed) / playback(course).total;
}

// A flight of several legs plays as one, each leg on its own time map and
// the legs end to end. A flight of one leg reads as that course alone.
export function routePlayhead(legs: readonly Course[], elapsed: number) {
  let played = 0,
    total = 0;
  for (const leg of legs) {
    played += secondsAt(leg, elapsed);
    total += playback(leg).total;
  }
  return total ? played / total : 0;
}

export function routeElapsedAt(legs: readonly Course[], fraction: number) {
  let seconds = fraction * legs.reduce((sum, leg) => sum + playback(leg).total, 0);
  for (const leg of legs) {
    const length = playback(leg).total;
    if (seconds <= length || leg === legs.at(-1)) return elapsedAt(leg, seconds);
    seconds -= length;
  }
  return legs.at(-1)?.arrival ?? 0;
}

export function advanceCourse(course: Course, elapsed: number, dt: number) {
  if (dt <= 0) return elapsed;
  const seconds = secondsAt(course, elapsed) + dt;
  // Avoid a one-frame stall when floating point roundoff leaves a tiny remainder.
  return seconds >= playback(course).total - 1e-7 ? course.arrival : elapsedAt(course, seconds);
}
