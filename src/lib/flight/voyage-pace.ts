import type { Course } from './navigation';
import { terminalTime } from './terminal';

// Auto for a voyage that is there to be watched. Every flight still plays in
// about half a minute, but the seconds go to what there is to see: she clears
// the pier, burns, turns, brakes and comes alongside at a pace the eye can
// follow. In between, time runs with the distance to the nearest of those
// moments, so the world behind her shrinks and the one ahead grows evenly.

/** Seconds of watching for each part of a flight, at the least. */
export const voyageSeconds = { wait: 1.5, port: 2.4, burn: 3.6, correction: 2, turn: 4.4, brake: 4, berth: 3.4 };
/** What a flight takes to watch, unless it is too short to fill that. */
export const VOYAGE_SECONDS = 30;
/** Nothing grows faster than this on the screen, in e-foldings a second. */
const FASTEST = 3;
/** Seconds in which the clock takes up a new pace. */
const EASE = 0.22;
/** With a longer ease than this share of an e-folding the clock would run past a moment before it has slowed for it. */
const DAMPED = 0.2;
const STEP = 1 / 60;

interface Part { start: number; end: number; rate: number }

/** The parts of the flight that keep a pace of their own, each at the seconds of flight it may take in one of ours. */
function parts(c: Course): Part[] {
  const release = terminalTime(c.portArcs, true), capture = terminalTime(c.portArcs, false);
  const clear = Math.min(c.cutoff, c.departure + release), close = Math.max(c.brake, c.arrival - capture);
  const part = (start: number, end: number, seconds: number) => ({ start, end, rate: Math.max(1, (end - start) / seconds) });
  return [
    part(c.samples[0].elapsed, c.departure, voyageSeconds.wait),
    part(c.departure, clear, voyageSeconds.port),
    part(clear, c.cutoff, voyageSeconds.burn),
    ...(c.burns ?? []).map((b) => part(b.start, b.end, voyageSeconds.correction)),
    part(c.flip, c.brake, voyageSeconds.turn),
    part(c.brake, close, voyageSeconds.brake),
    part(close, c.arrival, voyageSeconds.berth),
  ].filter((p) => p.end - p.start > 1e-6);
}

function schedule(c: Course) {
  const all = parts(c);
  const start = c.samples[0].elapsed;
  // A long wait or a burn of days is crossed like open space: only its ends are worth the time.
  const ends = all.flatMap((p) => (p.end - p.start > 7200 ? [{ start: p.start, end: p.start, rate: 400 }, { start: p.end, end: p.end, rate: 400 }] : [p]));
  const rateAt = (t: number, growth: number) => {
    let rate = Infinity;
    for (const p of ends) rate = Math.min(rate, p.rate + growth * Math.max(0, p.start - t, t - p.end));
    return rate;
  };
  function run(growth: number, keep?: number[]) {
    let t = start, frames = 0, rate = rateAt(start, growth);
    const ease = 1 - Math.exp(-STEP / Math.min(EASE, DAMPED / growth));
    keep?.push(t);
    // The bound is a guard: any flight is over long before it.
    while (t < c.arrival && frames < 7200) {
      // Ease in the logarithm of the pace. It looks as even at a minute a second as at a day.
      rate *= Math.exp(Math.log(rateAt(t, growth) / rate) * ease);
      t = Math.min(c.arrival, t + rate * STEP);
      frames++;
      keep?.push(t);
    }
    return frames * STEP;
  }
  let growth = FASTEST;
  if (run(FASTEST) < VOYAGE_SECONDS) {
    let low = 0, high = FASTEST;
    for (let i = 0; i < 14; i++) {
      growth = (low + high) / 2;
      if (run(growth) > VOYAGE_SECONDS) low = growth;
      else high = growth;
    }
    growth = high;
  }
  const times: number[] = [];
  run(growth, times);
  times[times.length - 1] = c.arrival;
  return times;
}

const cache = new WeakMap<Course, number[]>();
/** Where the flight is after each sixtieth of a second of watching. */
export function voyageTrack(c: Course) {
  let track = cache.get(c);
  if (!track) cache.set(c, (track = schedule(c)));
  return track;
}

/** How long the whole flight takes to watch, in seconds. */
export const voyageLength = (c: Course) => (voyageTrack(c).length - 1) * STEP;

/** How far into the watching a moment of the flight lies, in seconds. */
export function voyageAt(c: Course, elapsed: number) {
  const track = voyageTrack(c);
  if (elapsed <= track[0]) return 0;
  if (elapsed >= c.arrival) return voyageLength(c);
  let low = 0, high = track.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (track[mid] <= elapsed) low = mid;
    else high = mid;
  }
  return (low + (elapsed - track[low]) / (track[high] - track[low])) * STEP;
}

/** The seconds of flight that go by in so many seconds of watching. */
export function voyageStep(c: Course, elapsed: number, seconds: number) {
  if (seconds <= 0 || elapsed >= c.arrival) return 0;
  const track = voyageTrack(c);
  const at = (voyageAt(c, elapsed) + seconds) / STEP;
  if (at >= track.length - 1) return c.arrival - elapsed;
  const i = Math.floor(at);
  return Math.max(0, track[i] + (track[i + 1] - track[i]) * (at - i) - elapsed);
}
