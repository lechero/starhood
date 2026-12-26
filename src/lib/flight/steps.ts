// Work that is done a step at a time. It can be put down after any step and
// taken up again later, so a long look ahead can be spread over the frames of
// a moving deck, or done at once where there is no next frame to wait for.
// Either way it takes the same steps and comes to the same answer.

export type Steps<T> = Generator<undefined, T, undefined>;

/** Do all of it now. */
export function atOnce<T>(work: Steps<T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

// The part of the time that passes which the work may have. Being a part of
// it and not a number of ms, it falls no farther behind where frames are slow.
const SHARE = 0.2;
// The most of any one frame, however long the last was ago, in ms.
const MOST_MS = 20;
// Calls closer together than this are one frame's, in ms.
const FRAME_MS = 6;

/**
 * Works through what it is given with a small share of every frame: 3 ms of
 * one at 60 a second. Work is taken in the order it came, so one that is
 * asked for again as soon as it is done cannot keep another waiting. A job
 * begins when its turn comes, and reads what it starts from then.
 */
export class FrameShare {
  private readonly jobs = new Map<string, Steps<void>>();
  private atMs = -Infinity;

  has(name: string) {
    return this.jobs.has(name);
  }
  /** Put a job in line, unless one of that name is waiting or under way. */
  add(name: string, work: () => Steps<void>) {
    if (!this.jobs.has(name)) this.jobs.set(name, work());
  }
  drop(name: string) {
    this.jobs.delete(name);
  }
  clear() {
    this.jobs.clear();
  }

  /** Give the work this frame's share, to within a step. Call it on every
   * frame, with work or without. Everything that reads the results may: only
   * the first call of a frame does any. */
  work(nowMs = performance.now()) {
    const since = Math.abs(nowMs - this.atMs);
    if (since < FRAME_MS) return;
    this.atMs = nowMs;
    const until = performance.now() + Math.min(since * SHARE, MOST_MS);
    for (const [name, job] of this.jobs) {
      while (!job.next().done) if (performance.now() >= until) return;
      this.jobs.delete(name);
      if (performance.now() >= until) return;
    }
  }
}
