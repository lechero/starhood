import type { MapHit } from './ship-rendezvous';
import type { Outskirts } from './chart-outskirts';

type Point = { x: number; y: number };
// How far a chart's stylesheet fades each edge under the instruments, in pixels.
export type ChartFade = { left: number; top: number; right: number; bottom: number };
export type ChartFocus = {
  name?: string;
  hull?: string;
  radius?: number;
  fade?: ChartFade;
  /** Lays out the worlds past the chart's range, in the room around its ring. */
  outskirts?: Outskirts;
};

// Keep orbital calculations in the host's frame. Only the viewport moves,
// so tangents, distance guides and projected velocity vectors stay linear.
export function chartViewport(follow?: ChartFocus) {
  const centre = { x: 0, y: 0 };
  function lock(ship: Point) {
    if (follow) Object.assign(centre, { x: ship.x, y: ship.y });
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
