import type { ZoomPlace } from './admiral-zoom';

// What makes two of the Admiral's views the same view. An angle turned by hand
// counts for nothing here: turning the chart is not leaving it.
export type ViewMark = {
  /** The view's name on the ruler: Orbit, Local, Route. */
  name: string;
  place: ZoomPlace;
  /** The world the chart is about. */
  world: string;
  /** The ship followed, unless it is the flagship. */
  ship?: string;
  /** The part of a course the route view is fitted to. */
  route?: string;
  /** The body a Local grid is centred on. */
  center?: string;
  /** The place the chart is looked from, and what it is turned towards. */
  look?: string;
  perspective: string;
};

const KEPT = 12;

// Two percent of the range is less than the smallest step of the ruler.
function samePlace(a: ZoomPlace, b: ZoomPlace) {
  const near = (x: number, y: number) => Math.abs(Math.log(x / y)) < 0.02;
  if (!a.chart !== !b.chart) return false;
  if (a.lens === undefined || b.lens === undefined) return a.lens === b.lens && near(a.km, b.km);
  return near(a.lens, b.lens);
}

export function sameView(a: ViewMark, b: ViewMark) {
  if (a.name !== b.name || a.world !== b.world || a.ship !== b.ship || a.route !== b.route || a.look !== b.look)
    return false;
  // A course is fitted to its length, which changes as she flies it.
  if (a.route) return true;
  return a.center === b.center && a.perspective === b.perspective && samePlace(a.place, b.place);
}

// Keep the view that is being left. Going to and fro between two views, or
// pressing the same button twice, leaves one mark and not a row of them.
export function leaveView<T extends ViewMark>(past: T[], view: T): T[] {
  const last = past.at(-1);
  return [...(last && sameView(last, view) ? past.slice(0, -1) : past), view].slice(-KEPT);
}

// The latest view that is not the one on screen, or -1. The captain may have
// come back to it by hand, and going back must always change something.
export function lastView(past: ViewMark[], now: ViewMark) {
  return past.findLastIndex((view) => !sameView(view, now));
}
