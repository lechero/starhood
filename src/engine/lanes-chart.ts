import type { LaneShip } from '../lib/flight/chart-field';
import { craftInk } from './field-chart';

// The player's own ships on their way between two worlds, on the solar chart: a
// bow from world to world, and her mark on it. Full she is solid, and empty she
// is an outline. She has the ink of our own craft: the amber ones are other people's.

interface Point {
  x: number;
  y: number;
}
/** Under this many pixels two worlds are one place, and there is no way to draw. */
const APART = 26;
/** How far the bow leans out, as a share of its length. */
const LEAN = 0.13;

/** The middle of the bow, which leans away from the Sun. */
function bend(a: Point, b: Point, sun: Point): Point {
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, long = Math.hypot(b.x - a.x, b.y - a.y);
  const side = { x: -(b.y - a.y) / long, y: (b.x - a.x) / long };
  const out = side.x * (middle.x - sun.x) + side.y * (middle.y - sun.y) < 0 ? -1 : 1;
  return { x: middle.x + side.x * out * long * LEAN * 2, y: middle.y + side.y * out * long * LEAN * 2 };
}
const along = (a: Point, c: Point, b: Point, t: number): Point => ({
  x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x,
  y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y,
});

export interface LaneMark {
  ship: LaneShip;
  p: Point;
}
/** Where each of them is on the chart. Ships on one leg in one week lie behind each other and not on each other. */
export function laneMarks(ships: readonly LaneShip[], worldAt: (id: string) => Point | undefined, sun: Point, elapsed: number) {
  const bows = new Map<string, [Point, Point, Point]>();
  const marks = ships.flatMap((ship): (LaneMark & { turn: number })[] => {
    const a = worldAt(ship.from), b = worldAt(ship.to);
    if (!a || !b || elapsed < ship.since || elapsed > ship.until || Math.hypot(b.x - a.x, b.y - a.y) < APART) return [];
    const c = bend(a, b, sun), t = (elapsed - ship.since) / Math.max(1, ship.until - ship.since);
    bows.set([ship.from, ship.to].sort().join('|'), [a, c, b]);
    const p = along(a, c, b, t), q = along(a, c, b, t + 0.01);
    return [{ ship, p, turn: Math.atan2(q.y - p.y, q.x - p.x) }];
  });
  return { bows: [...bows.values()], marks };
}

export function drawLanes(ctx: CanvasRenderingContext2D, lanes: ReturnType<typeof laneMarks>, onChart: (p: Point) => boolean) {
  ctx.save();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = craftInk + '8c';
  ctx.setLineDash([2, 5]);
  for (const [a, c, b] of lanes.bows) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const { ship, p, turn } of lanes.marks) {
    if (!onChart(p)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -4.5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, 4.5);
    ctx.closePath();
    ctx.fillStyle = ship.full ? craftInk : '#0e0f13';
    ctx.strokeStyle = craftInk;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
