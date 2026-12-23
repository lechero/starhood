// The clock's run to a burn, one decision at a time. The command column owns
// the timer and the deck's clock. This says what to do with them, so the
// decision can be tested without either.

// Paces the clock takes on its way to a burn, in seconds of flight per
// second. A wait of days runs at a day a second until the last half day.
export const paces = [60, 600, 3600, 18000, 86400];

export type Run = {
  // The flight time to stop at, in seconds.
  time: number;
  // The flight this run belongs to: the Julian day it started on.
  flight: number;
  // The pace this run last set.
  asked?: number;
};

// What the deck last told of its clock.
export type Clock = {
  elapsed: number;
  rate: number;
  paused: boolean;
  preview: boolean;
  flight: number;
  // Seconds on the wall since the deck told it. The deck tells the time once
  // a frame, and a frame can be slow.
  stale: number;
};

// End the run and hand the clock back as it was found, end it and leave the
// clock alone, set a pace, or nothing.
export type Step = { end: 'restore' | 'leave' } | { pace: number } | undefined;

// A second of flight, in days.
const second = 1 / 86400;

// The fastest pace that still leaves half a second of wall clock to the burn.
export const paceFor = (left: number) => paces.findLast((rate) => left / rate >= 0.5) ?? paces[0];

// `due` is whether the order still has a burn at the run's time.
export function step(run: Run, clock: Clock, due: boolean): Step {
  // A reset flight has its own clock. Nothing of this run belongs to it.
  if (Math.abs(clock.flight - run.flight) > second) return { end: 'leave' };
  // The flight moves by the wall clock between frames. Count it on from the
  // last one, or a slow frame carries the clock past the burn.
  const since = clock.paused || clock.rate !== run.asked ? 0 : clock.stale * clock.rate;
  const left = run.time - clock.elapsed - since;
  // She is there, the clock was held, or the order is gone: withdrawn,
  // replaced or planned again.
  if (left <= 0 || clock.paused || clock.preview || !due) return { end: 'restore' };
  // Someone picked another pace. It is theirs now.
  if (run.asked !== undefined && clock.rate !== run.asked) return { end: 'leave' };
  // Slow down on the way in, so the clock stops close to the burn.
  const pace = paceFor(left);
  return pace === run.asked ? undefined : { pace };
}
