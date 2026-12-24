import type { MapHit } from './ship-rendezvous';
import type { ChartLayout } from './chart-layout';
import type { Outskirts } from './chart-outskirts';

type Point = { x: number; y: number };
// How far a chart's stylesheet fades each edge under the instruments, in pixels.
export type ChartFade = { left: number; top: number; right: number; bottom: number };
export type ChartFocus = {
  layout?: ChartLayout;
  controls?: Omit<MapHit, 'id'>[];
  name?: string;
  hull?: string;
  radius?: number;
  hullSize?: number;
  anchor?: ChartAnchor;
  fade?: ChartFade;
  /** Lays out the worlds past the chart's range, in the room around its ring. */
  outskirts?: Outskirts;
};

// Measure from the last painted frame, not the zoom target, so reversing
// a pinch during the dolly keeps the same fix under the fingers.
export class ChartAnchor {
  readonly offset = { x: 0, y: 0 };
  private pixels = 0;
  private pin?: Point & { dx: number; dy: number };

  aim(x: number, y: number, fresh: boolean) {
    if (!this.pixels || (!fresh && this.pin?.x === x && this.pin.y === y)) return;
    this.pin = { x, y, dx: (x - this.offset.x) / this.pixels, dy: (y - this.offset.y) / this.pixels };
  }

  project(pixels: number, width: number, height: number) {
    this.pixels = pixels;
    if (!this.pin) return;
    // Keep the followed ship reachable even on a long off-centre pinch.
    const clamp = (n: number, size: number) => Math.max(-size * 0.32, Math.min(size * 0.32, n));
    this.offset.x = clamp(this.pin.x - this.pin.dx * pixels, width);
    this.offset.y = clamp(this.pin.y - this.pin.dy * pixels, height);
  }

  release(immediate = false) {
    if (immediate) this.offset.x = this.offset.y = 0;
    this.pin = undefined;
    this.pixels = 0;
  }

  settle(dt: number) {
    if (this.pin || (!this.offset.x && !this.offset.y)) return false;
    const fade = Math.exp(-dt * 16);
    this.offset.x *= fade;
    this.offset.y *= fade;
    if (Math.hypot(this.offset.x, this.offset.y) > 0.1) return true;
    this.offset.x = this.offset.y = 0;
    return false;
  }
}

// Keep orbital calculations in the host's frame. Only the viewport moves,
// so tangents, distance guides and projected velocity vectors stay linear.
export function chartViewport(follow?: ChartFocus) {
  const centre = { x: 0, y: 0 };
  function lock(ship: Point, pixels: number, width: number, height: number) {
    if (!follow) return;
    follow.anchor?.project(pixels, width, height);
    centre.x = ship.x - (follow.anchor?.offset.x ?? 0);
    centre.y = ship.y - (follow.anchor?.offset.y ?? 0);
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
