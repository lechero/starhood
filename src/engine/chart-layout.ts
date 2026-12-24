import { TAU } from '../lib/astro/constants';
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

// The ship picked on the chart, whole or at its edge.
export function pickedMark(ctx: CanvasRenderingContext2D, p: Point, r: number) {
  ctx.save();
  ctx.lineWidth = 1.8;
  ctx.setLineDash([]);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, (i * TAU) / 4 + 0.35, ((i + 1) * TAU) / 4 - 0.35);
    ctx.strokeStyle = '#f3fbff';
    ctx.stroke();
  }
  ctx.restore();
}
