import type { MapHit } from './ship-rendezvous';

type Point = { x: number; y: number };
// How far a chart's stylesheet fades each edge under the instruments, in pixels.
export type ChartFade = { left: number; top: number; right: number; bottom: number };
export type ChartFocus = {
  /** One of the Admiral's charts: every ship on her true fix, and the ones off
   * the view marked at its edge. */
  admiral?: boolean;
  /** The chart key of the ship picked on it. */
  picked?: string;
  controls?: Omit<MapHit, 'id'>[];
  name?: string;
  hull?: string;
  /** Her own name on the books, when she is not the leader of her class. */
  unit?: string;
  radius?: number;
  /** Clear half-width and half-height inside the resource and threat labels. */
  workArea?: Point;
  hullSize?: number;
  fade?: ChartFade;
  /** How far the view has been slid off its middle by hand, in pixels. */
  pan?: Point;
  /** Up to how far from the Sun the solar chart is true to scale, in km. One AU when unsaid. */
  knee?: number;
};

// The part of a chart its stylesheet leaves clear, about the middle of the view.
export const clearBounds = (width: number, height: number, fade?: ChartFade) => ({
  left: (fade?.left ?? 0) - width / 2,
  right: width / 2 - (fade?.right ?? 0),
  top: (fade?.top ?? 0) - height / 2,
  bottom: height / 2 - (fade?.bottom ?? 0),
});

// How much of a marker to draw as it leaves the clear part: all of it while its
// middle is there, and nothing once the marker is past the edge. The models are
// drawn under the chart, where nothing else would hide them.
export function shareInView({ x, y }: Point, clear: ReturnType<typeof clearBounds>, size: number) {
  const inside = Math.min(x - clear.left, clear.right - x, y - clear.top, clear.bottom - y);
  return Math.max(0, Math.min(1, 1 + inside / (size * 0.6)));
}
// Less of a marker than this is not worth drawing. It is off the view.
export const SHOWN = 0.2;

// The followed ship's marker on the Admiral's charts. It covers whatever is
// near her true fix, so it is small on the wide charts and whole in a close-up.
export function chartHull(hullSize: number, closeup = 1) {
  const t = Math.max(0, Math.min(1, closeup - 1));
  return hullSize * (0.62 + 0.38 * t * t * (3 - 2 * t));
}

// Keep orbital calculations in the host's frame. Only the viewport moves,
// so tangents, distance guides and projected velocity vectors stay linear.
// The followed ship is the middle of the view at every scale: a zoom opens
// and closes about her, wherever the wheel or the fingers were.
export function chartViewport(follow?: ChartFocus) {
  const centre = { x: 0, y: 0 };
  function lock(ship: Point) {
    if (!follow) return;
    centre.x = ship.x;
    centre.y = ship.y;
  }
  function screen<T extends Point>(p: T) {
    return { ...p, x: p.x - centre.x, y: p.y - centre.y };
  }
  function paint(
    ctx: CanvasRenderingContext2D,
    overlays: Omit<MapHit, 'id'>[],
    draw: (blocked: Omit<MapHit, 'id'>[]) => MapHit[],
  ) {
    if (!follow) return draw(overlays);
    ctx.save();
    ctx.translate(-centre.x, -centre.y);
    const hits = draw(overlays.map((p) => ({ ...p, x: p.x + centre.x, y: p.y + centre.y })));
    ctx.restore();
    return hits.map(screen);
  }
  return { centre, lock, screen, paint, follow };
}

// Reserve space on the short axis for both the orbit and the displacement
// of the followed hull. A horizontal offset can use the spare width.
export function orbitRadius(width: number, height: number, radius: number, fix: Point, extent: number) {
  const fitX = (width / 2 - 12) / (radius * extent + Math.abs(fix.x));
  const fitY = (height / 2 - 12) / (radius * extent + Math.abs(fix.y));
  return Math.max(12, radius * Math.min(1, fitX, fitY));
}
