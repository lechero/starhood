import type { MapHit } from './ship-rendezvous';

type Point = { x: number; y: number };
type Box = Omit<MapHit, 'id'>;

// Suppress a minor traffic glyph when it would obscure a chart marker.
// Visible craft reserve the same space against later names and traffic.
export function reserveTraffic(blocked: Box[]) {
  return (p: Point) => {
    if (blocked.some((b) => Math.abs(b.x - p.x) < b.w / 2 + 9 && Math.abs(b.y - p.y) < b.h / 2 + 9)) return false;
    blocked.push({ ...p, w: 18, h: 18 });
    return true;
  };
}
