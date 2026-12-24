import type { MapHit } from './ship-rendezvous';

type Point = { x: number; y: number };
type Box = Omit<MapHit, 'id'>;

// Test the segment against a plate on both chart axes and on the
// segment's normal. No division, including for horizontal leaders.
export function crosses(a: Point, b: Point, box: Box) {
  const x = a.x + b.x - 2 * box.x,
    y = a.y + b.y - 2 * box.y;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  return (
    Math.abs(x) < box.w + Math.abs(dx) &&
    Math.abs(y) < box.h + Math.abs(dy) &&
    Math.abs(x * dy - y * dx) < box.w * Math.abs(dy) + box.h * Math.abs(dx)
  );
}

// Suppress a minor traffic glyph when it would obscure a chart marker.
// Visible craft reserve the same space against later names and traffic.
export function reserveTraffic(blocked: Box[]) {
  return (p: Point) => {
    if (blocked.some((b) => Math.abs(b.x - p.x) < b.w / 2 + 9 && Math.abs(b.y - p.y) < b.h / 2 + 9)) return false;
    blocked.push({ ...p, w: 18, h: 18 });
    return true;
  };
}
