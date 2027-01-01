import { lagrangePoint } from '../lib/flight/lagrange';
import { beltSite } from '../lib/flight/ship-belt';

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };
type Bounds = { left: number; right: number; top: number; bottom: number };

// How close two marks at the edge can come before they share one, in pixels.
const TOGETHER = 30;
// The places that come after the planets.
const minor = (id: string) => !!beltSite(id) || !!lagrangePoint(id);
export type EdgeMark<T> = Point & { bearing: number; members: T[] };

// A ship or a world off the view is marked where the line to her true place
// crosses the edge of its clear part. A mark that an instrument covers slides
// along the edge to the nearest open place on it, never into the view. Those
// that leave by the same place share a mark, the nearest first. A ship on the
// view is never marked here. Points are measured from the middle of the view.
export function edgeMarks<T extends Point & { km: number }>(ships: T[], clear: Bounds, blocked: Box[], gap: number) {
  const left = clear.left + gap,
    right = clear.right - gap,
    top = clear.top + gap,
    bottom = clear.bottom - gap;
  const marks: EdgeMark<T>[] = [];
  if (left >= 0 || right <= 0 || top >= 0 || bottom <= 0) return marks;
  const [w, h] = [right - left, bottom - top];
  // How far round the edge a point on it is, clockwise from the top left.
  const along = ({ x, y }: Point) =>
    y === top ? x - left : x === right ? w + y - top : y === bottom ? w + h + right - x : 2 * w + h + bottom - y;
  const open = (p: Point) =>
    !blocked.some((b) => Math.abs(p.x - b.x) < b.w / 2 + gap - 0.01 && Math.abs(p.y - b.y) < b.h / 2 + gap - 0.01);
  // Where the edge comes clear of each instrument.
  const exits = [left, right].flatMap((x) => [top, bottom].map((y) => ({ x, y })));
  for (const b of blocked) {
    for (const y of [top, bottom]) for (const side of [-1, 1]) exits.push({ x: b.x + side * (b.w / 2 + gap), y });
    for (const x of [left, right]) for (const side of [-1, 1]) exits.push({ x, y: b.y + side * (b.h / 2 + gap) });
  }
  const free = exits.filter((p) => p.x >= left && p.x <= right && p.y >= top && p.y <= bottom && open(p));
  for (const ship of ships.toSorted((a, b) => a.km - b.km)) {
    const toX = ship.x > 0 ? right / ship.x : ship.x < 0 ? left / ship.x : Infinity;
    const toY = ship.y > 0 ? bottom / ship.y : ship.y < 0 ? top / ship.y : Infinity;
    let at: Point | undefined =
      toX < toY
        ? { x: ship.x > 0 ? right : left, y: ship.y * toX }
        : { x: ship.x * toY, y: ship.y > 0 ? bottom : top };
    if (!open(at)) {
      const from = along(at);
      const way = (p: Point) => {
        const d = Math.abs(along(p) - from);
        return Math.min(d, 2 * (w + h) - d);
      };
      at = free.length ? free.reduce((a, b) => (way(b) < way(a) ? b : a)) : undefined;
    }
    if (!at) continue;
    const { x, y } = at;
    const near = marks.find((m) => Math.hypot(m.x - x, m.y - y) < TOGETHER);
    if (near) near.members.push(ship);
    else marks.push({ x, y, bearing: Math.atan2(ship.y - y, ship.x - x), members: [ship] });
  }
  return marks;
}

// The arrow of one of those marks.
export function edgeArrow(ctx: CanvasRenderingContext2D, p: Point & { bearing: number }, color: string) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.bearing);
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -7);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

// The worlds off the view, given and marked in the chart's own coordinates, and
// clear of the ones still on it. A planet speaks for a mark she shares before a
// body of the belt does.
export function worldMarks<T extends Point & { id: string; km: number }>(
  worlds: T[],
  centre: Point,
  clear: Bounds,
  blocked: Box[],
  showing: (Point & { size: number })[],
) {
  const from = worlds.map((p) => ({ ...p, x: p.x - centre.x, y: p.y - centre.y }));
  const taken = showing.map(({ x, y, size }) => ({ x: x - centre.x, y: y - centre.y, w: 2 * size, h: 2 * size }));
  return edgeMarks(from, clear, [...blocked, ...taken], 11).map((mark) => ({
    x: mark.x + centre.x,
    y: mark.y + centre.y,
    members: mark.members
      .map((p) => ({ ...p, x: p.x + centre.x, y: p.y + centre.y }))
      .sort((a, b) => Number(minor(a.id)) - Number(minor(b.id))),
  }));
}

// The worlds that share a mark take turns. It shows the target of the course,
// and a click on it goes on to the first after her that can be flown to.
export function takeTurns<T extends Point & { id: string }>(mark: Point & { members: T[] }, target?: string) {
  const { x, y, members } = mark;
  const at = members.findIndex((p) => p.id === target);
  const lead = members[Math.max(0, at)];
  const next = [...members.slice(at + 1), ...members.slice(0, at + 1)].filter((p) => p.id !== 'sun');
  return { lead, bearing: Math.atan2(lead.y - y, lead.x - x), next: next.map((p) => p.id), more: members.length - 1 };
}
