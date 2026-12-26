import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { atOnce, FrameShare, type Steps } from './steps';

// A clock that only the work moves on: a step of it takes a fifth of a ms.
function bench() {
  let ms = 0;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => ms);
  onTestFinished(() => clock.mockRestore());
  const log: string[] = [];
  function* job(name: string, steps: number): Steps<void> {
    log.push(name + ' begins');
    for (let n = 0; n < steps; n++) {
      yield;
      ms += 0.2;
    }
    log.push(name + ' done');
  }
  const plots = new FrameShare();
  /** One frame that comes `after` ms from the last, and what the work took of it. */
  const frame = (after = 1000 / 60) => {
    ms = Math.ceil((ms + 1e-9) / after) * after;
    const from = ms;
    plots.work();
    return ms - from;
  };
  return { plots, job, log, frame };
}

describe('work done a step at a time', () => {
  it('comes to the same answer at once', () => {
    function* sum(): Steps<number> {
      let total = 0;
      for (let n = 1; n <= 4; n++) {
        yield;
        total += n;
      }
      return total;
    }
    expect(atOnce(sum())).toBe(10);
  });

  it('takes a small share of every frame until it is done', () => {
    const { plots, job, log, frame } = bench();
    frame();
    plots.add('path', () => job('path', 60));
    const took: number[] = [];
    while (plots.has('path')) took.push(frame());
    // Twelve ms of work, a fifth of a frame at a time.
    expect(took).toHaveLength(4);
    expect(Math.max(...took)).toBeLessThan(3.6);
    expect(log).toEqual(['path begins', 'path done']);
  });

  it('takes the same share of the time where frames are slow, and never a whole one', () => {
    const { plots, job, frame } = bench();
    frame(50);
    plots.add('path', () => job('path', 1000));
    expect(frame(50)).toBeCloseTo(10, 0);
    // After a long while away it does not try to make it all up.
    expect(frame(60_000)).toBeLessThan(20.3);
  });

  it('works once a frame, whoever asks', () => {
    const { plots, job, frame } = bench();
    frame();
    plots.add('path', () => job('path', 1000));
    expect(frame()).toBeGreaterThan(3);
    const before = performance.now();
    plots.work();
    plots.work();
    expect(performance.now()).toBe(before);
  });

  it('gives every job its turn, though one is asked for again at once', () => {
    const { plots, job, log, frame } = bench();
    frame();
    plots.add('path', () => job('path', 20));
    plots.add('burn', () => job('burn', 20));
    for (let n = 0; n < 4; n++) {
      frame();
      plots.add('path', () => job('path', 20));
    }
    expect(log.slice(0, 5)).toEqual(['path begins', 'path done', 'burn begins', 'burn done', 'path begins']);
  });

  it('keeps the job under way when it is asked for again, and lets go of one that is dropped', () => {
    const { plots, job, log, frame } = bench();
    frame();
    plots.add('path', () => job('first', 40));
    frame();
    plots.add('path', () => job('second', 40));
    plots.drop('path');
    expect(plots.has('path')).toBe(false);
    plots.add('path', () => job('third', 1));
    frame();
    expect(log).toEqual(['first begins', 'third begins', 'third done']);
  });
});
