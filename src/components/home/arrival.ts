import type { Dock } from './highport/dock-scene';
import { ALONE, FIRST, LOCKED, PATIENCE } from './film/motion';

// The page comes in two steps. First the first screen, with the line to
// itself. Then the film behind the rest of the page, and only when all of that
// is there and has been drawn once can the page be scrolled.

/** What the film waits for, and how much of the wait each of it is. */
const PARTS = {
  /** The dock on the first screen moves. */
  dock: 14,
  /** The film's own code, and the shapes a worker builds for it. */
  code: 8,
  shapes: 14,
  earth: 10,
  moon: 7,
  mars: 7,
  ceres: 12,
  /** The photographs of the chapters. */
  pictures: 10,
  /** Everything is on the graphics card, and every shot has been drawn once. */
  film: 18,
} as const;
export type Part = keyof typeof PARTS;

export function createArrival() {
  const whole = Object.values(PARTS).reduce((sum, part) => sum + part, 0);
  const here = new Set<Part>(),
    listeners = new Set<(share: number, open: boolean) => void>();
  let open = false,
    late = 0,
    opened!: () => void,
    line!: () => void,
    alive!: () => void;
  const whenOpen = new Promise<void>((go) => (opened = go)),
    whenClear = new Promise<void>((go) => (line = go)),
    whenAlive = new Promise<void>((go) => (alive = go));
  const clear = () => {
    document.documentElement.classList.remove(ALONE);
    line();
  };
  const share = () => [...here].reduce((sum, part) => sum + PARTS[part], 0) / whole;
  const tell = () => listeners.forEach((listener) => listener(open ? 1 : share(), open));

  const release = () => {
    if (open) return;
    open = true;
    clearTimeout(late);
    clear();
    alive();
    document.documentElement.classList.remove(LOCKED, FIRST);
    tell();
    opened();
  };

  return {
    /** The living picture of the dock. The film winds it too, while she leaves. */
    dock: undefined as Dock | undefined,
    /** The first screen stands: now the rest of the page is laid out, and holds the scrollbar back until it is ready. */
    begin() {
      const page = document.documentElement.classList;
      page.remove(FIRST);
      if (open || late) return;
      // With a page that came from the server this counts from the moment that somebody asked for it.
      const sinceThen = page.contains(LOCKED) ? performance.now() : 0;
      page.add(LOCKED);
      late = window.setTimeout(release, Math.max(4000, PATIENCE - sinceThen));
    },
    /** One of the parts is here, or will never come. */
    done(part: Part) {
      if (open || here.has(part)) return;
      here.add(part);
      if (part === 'dock') {
        clear();
        alive();
      }
      if (here.size === Object.keys(PARTS).length) release();
      else tell();
    },
    /** The dock has all its files: the line is free for the film. */
    clear,
    /** There is nothing to wait for, or no longer. */
    release,
    /** The line is free. */
    free: whenClear,
    /** The dock moves, or never will. */
    alive: whenAlive,
    /** The page can be scrolled. */
    open: whenOpen,
    isOpen: () => open,
    /** Hears how much is here, from 0 to 1, now and after every change. */
    hear(listener: (share: number, open: boolean) => void) {
      listeners.add(listener);
      listener(open ? 1 : share(), open);
      return () => void listeners.delete(listener);
    },
  };
}
export type Arrival = ReturnType<typeof createArrival>;
