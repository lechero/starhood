import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createArrival, type Part } from './arrival';
import { ALONE, EARLY, FIRST, LOCKED, PATIENCE } from './film/motion';

const PARTS: Part[] = ['dock', 'code', 'shapes', 'earth', 'moon', 'mars', 'ceres', 'pictures', 'film'];

describe('the page that waits for its film', () => {
  let classes: Set<string>;
  beforeEach(() => {
    vi.useFakeTimers();
    classes = new Set();
    const classList = {
      add: (...names: string[]) => names.forEach((name) => classes.add(name)),
      remove: (...names: string[]) => names.forEach((name) => classes.delete(name)),
      contains: (name: string) => classes.has(name),
    };
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('document', { documentElement: { classList } });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('holds the scrollbar until the last part is here', async () => {
    const arrival = createArrival(),
      heard: number[] = [];
    arrival.hear((share) => heard.push(share));
    arrival.begin();
    for (const part of PARTS) {
      expect(classes).toContain(LOCKED);
      arrival.done(part);
      // The same part twice is no progress.
      arrival.done(part);
    }
    await arrival.open;
    expect(classes.size).toBe(0);
    expect(heard[0]).toBe(0);
    expect(heard.at(-1)).toBe(1);
    expect(heard).toEqual([...new Set(heard)].sort((a, b) => a - b));
  });

  it('gives the line to the dock first', async () => {
    const arrival = createArrival(),
      order: string[] = [];
    void arrival.free.then(() => order.push('free'));
    void arrival.alive.then(() => order.push('alive'));
    classes.add(ALONE);
    arrival.begin();
    await vi.advanceTimersByTimeAsync(10);
    expect(order).toEqual([]);
    arrival.clear();
    await vi.advanceTimersByTimeAsync(10);
    expect(order).toEqual(['free']);
    expect(classes).not.toContain(ALONE);
    arrival.done('dock');
    await vi.advanceTimersByTimeAsync(10);
    expect(order).toEqual(['free', 'alive']);
  });

  it('lets go when it takes too long, and at once when there is nothing to wait for', async () => {
    const slow = createArrival();
    slow.begin();
    slow.done('dock');
    await vi.advanceTimersByTimeAsync(PATIENCE + 10);
    expect(slow.isOpen()).toBe(true);
    expect(classes.size).toBe(0);

    const none = createArrival();
    none.release();
    none.begin();
    expect(classes.size).toBe(0);
    await Promise.all([none.free, none.alive, none.open]);
  });

  it('is held back by the page itself, and let go again without any other script', () => {
    const run = (calm: boolean, type = 'navigate', hash = '') => {
      classes.clear();
      const own: string[] = [];
      const page = { classList: { add: (name: string) => own.push(name) } };
      Object.assign(document, { currentScript: { parentElement: page } });
      vi.stubGlobal('WebGL2RenderingContext', class {});
      vi.stubGlobal('matchMedia', () => ({ matches: calm }));
      vi.stubGlobal('location', { hash });
      vi.stubGlobal('performance', { getEntriesByType: () => [{ type }] });
      new Function(EARLY)();
      return own;
    };
    expect(run(false)).toEqual(['vm-filming']);
    expect([...classes].sort()).toEqual([ALONE, FIRST, LOCKED].sort());
    vi.advanceTimersByTime(PATIENCE + 10);
    expect(classes.size).toBe(0);
    // Further down the page all of it is laid out at once.
    run(false, 'reload');
    expect(classes).not.toContain(FIRST);
    run(false, 'navigate', '#ceres');
    expect(classes).not.toContain(FIRST);
    expect(run(true)).toEqual([]);
    expect(classes.size).toBe(0);
    // The server would write an ampersand in another way.
    expect(EARLY).not.toMatch(/[&<>]/);
  });
});
