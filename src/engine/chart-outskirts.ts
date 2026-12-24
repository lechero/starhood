// An Admiral chart fills a wide canvas and its range ring only the middle of
// it. The room around the ring shows what lies past its range: a world stays
// where the chart's own scale puts it, and one that scale puts off the canvas
// or under an instrument waits on its true bearing at the edge of the clear
// part. So a world leaves the ring, crosses the room outside and comes to
// rest at the edge without a jump at any zoom.

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };
type Bounds = { left: number; right: number; top: number; bottom: number };
// Both from 0 to 1: `slack` is 1 for a world that waits at the edge for a place
// farther out, and `loose` for any that may move a little to show another.
export type Outlying = Point & { id?: string; bearing: number; held: boolean; slack: number; loose?: number };
type World = Outlying & { size: number; km: number };

// The last pixels before the edge, where a world slows down to a stop.
const EASE = 48;
// How fast a world gets out of the way of an instrument, a second.
const TUCK = 11;
// How far a world at the edge can step in to let another by, in pixels.
const STEP = 30;

// Where a ray from the middle enters and leaves a box, `gap` clear of it.
function crossing(box: Box, dx: number, dy: number, gap: number) {
  let enter = 0;
  let leave = Infinity;
  for (const [at, half, d] of [
    [box.x, box.w / 2 + gap, dx],
    [box.y, box.h / 2 + gap, dy],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(at) > half) return;
      continue;
    }
    const a = (at - half) / d,
      b = (at + half) / d;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return leave > enter ? { enter, leave } : undefined;
}

// How far out a marker `r` from the middle is drawn. Never inside `ring`.
export function outskirt(
  r: number,
  bearing: number,
  canvas: { width: number; height: number },
  blocked: Box[],
  ring: number,
  gap: number,
) {
  const dx = Math.cos(bearing),
    dy = Math.sin(bearing);
  const edge = Math.min(
    (canvas.width / 2 - gap) / Math.max(1e-9, Math.abs(dx)),
    (canvas.height / 2 - gap) / Math.max(1e-9, Math.abs(dy)),
  );
  const limit = Math.max(ring, edge);
  const slow = Math.max(ring, limit - EASE);
  const room = limit - slow;
  const open = r <= slow ? r : slow + room * (1 - Math.exp((slow - r) / Math.max(1e-6, room)));
  // Only an instrument over the marker itself moves it. One the ray merely
  // passes on its way out leaves it where it is.
  let clear = open;
  for (let i = 0; i <= blocked.length; i++) {
    const cover = blocked
      .map((box) => crossing(box, dx, dy, gap))
      .find((span) => span && span.enter < clear - 1e-6 && span.leave > clear);
    if (!cover || clear <= ring) break;
    clear = Math.max(ring, cover.enter);
  }
  return { open, clear };
}

// Two worlds on one bearing would be drawn on top of each other. Move them
// apart, with the nearer one inside so they can change places as they turn.
export function spread(worlds: World[], middle: Point, canvas: { width: number; height: number }, ring: number) {
  const loose = (w: Outlying) => Math.max(w.slack, w.loose ?? 0);
  const movable = worlds.filter((w) => loose(w) > 0 && w.size > 0);
  const radius = (w: Point) => Math.hypot(w.x - middle.x, w.y - middle.y);
  // A world with no room outside it makes way inwards. On a narrow screen the
  // ring itself is at the edge, and a world there steps in over it.
  const tight = new Map(
    movable.map((w) => {
      const room = Math.min(canvas.width / 2 - Math.abs(w.x - middle.x), canvas.height / 2 - Math.abs(w.y - middle.y));
      return [w, Math.max(w.slack, Math.min(1, 1 - (room - w.size - 12) / STEP))];
    }),
  );
  const least = new Map(movable.map((w) => [w, Math.min(ring, radius(w)) - STEP * tight.get(w)!]));
  for (let pass = 0; pass < 10; pass++)
    for (const [i, a] of movable.entries())
      for (const b of movable.slice(i + 1)) {
        const [near, far] = a.km < b.km ? [a, b] : [b, a];
        const need = near.size + far.size + 9;
        const d = { x: far.x - near.x, y: far.y - near.y };
        const apart = Math.hypot(d.x, d.y);
        if (apart >= need) continue;
        const out = Math.atan2(near.y + far.y - 2 * middle.y, near.x + far.x - 2 * middle.x);
        const [rx, ry] = [Math.cos(out), Math.sin(out)];
        // How much of the way out from one to the other they can open up. A
        // world on the ring itself stays, and the other goes round it.
        const inward = tight.get(far)!;
        const give = inward * loose(near) + (1 - inward) * loose(far);
        const along = d.y * rx - d.x * ry || 1e-6;
        const across = Math.max(3, d.x * rx + d.y * ry) * give;
        const push = (need - apart) / Math.hypot(along, across);
        const slide = (push * along) / 2;
        const into = push * across * inward;
        const outof = push * across - into;
        near.x += (ry * slide - rx * into) * loose(near);
        near.y += (-rx * slide - ry * into) * loose(near);
        far.x += (rx * outof - ry * slide) * loose(far);
        far.y += (ry * outof + rx * slide) * loose(far);
      }
  for (const w of movable) {
    const over = (at: number, side: number) => Math.sign(at) * Math.max(0, Math.abs(at) - side / 2 + w.size + 12);
    w.x -= over(w.x - middle.x, canvas.width) * loose(w);
    w.y -= over(w.y - middle.y, canvas.height) * loose(w);
    const r = radius(w),
      floor = least.get(w)!;
    if (r >= floor || !r) continue;
    w.x = middle.x + ((w.x - middle.x) * floor) / r;
    w.y = middle.y + ((w.y - middle.y) * floor) / r;
  }
}

export class Outskirts {
  private tucked = new Map<string, number>();
  private nudged = new Map<string, Point>();
  private canvas = { width: 0, height: 0 };
  private blocked: Box[] = [];
  private share = 1;
  /** A world is still on its way round an instrument or another world. */
  moving = false;

  begin(width: number, height: number, blocked: Box[], dt: number, still: boolean) {
    this.canvas = { width, height };
    this.blocked = blocked;
    this.share = still ? 1 : 1 - Math.exp(-dt * TUCK);
    this.moving = false;
  }

  // `p` is measured from the middle of the canvas, where the followed ship is.
  place(id: string, p: Point, ring: number, gap: number): Outlying {
    const r = Math.hypot(p.x, p.y);
    const bearing = Math.atan2(p.y, p.x);
    if (r <= ring) {
      this.tucked.delete(id);
      return { id, x: p.x, y: p.y, bearing, held: false, slack: 0 };
    }
    const { open, clear } = outskirt(r, bearing, this.canvas, this.blocked, ring, gap);
    const goal = open - clear;
    let tuck = this.tucked.get(id) ?? goal;
    tuck += (goal - tuck) * this.share;
    if (Math.abs(goal - tuck) < 0.4) tuck = goal;
    else this.moving = true;
    this.tucked.set(id, tuck);
    const drawn = Math.max(ring, open - tuck);
    const slack = Math.min(1, (r - drawn) / 28);
    return { id, x: Math.cos(bearing) * drawn, y: Math.sin(bearing) * drawn, bearing, held: slack > 0.5, slack };
  }

  // Once all are placed, ease each aside as far as its neighbours need.
  spread(worlds: World[], middle: Point, ring: number) {
    const from = worlds.map(({ x, y }) => ({ x, y }));
    spread(worlds, middle, this.canvas, ring);
    for (const [i, w] of worlds.entries()) {
      if (!w.id) continue;
      const goal = { x: w.x - from[i].x, y: w.y - from[i].y };
      const at = this.nudged.get(w.id) ?? goal;
      const left = { x: goal.x - at.x, y: goal.y - at.y };
      const share = Math.hypot(left.x, left.y) < 0.4 ? 1 : this.share;
      if (share < 1) this.moving = true;
      const nudge = { x: at.x + left.x * share, y: at.y + left.y * share };
      this.nudged.set(w.id, nudge);
      w.x = from[i].x + nudge.x;
      w.y = from[i].y + nudge.y;
    }
  }
}

// How close two marks at the edge can come before they share one, in pixels.
const TOGETHER = 30;
export type EdgeMark<T> = Point & { bearing: number; ships: T[] };

// A ship off the view is marked where the line to her true place crosses the
// edge of its clear part. A mark that an instrument covers slides along the
// edge to the nearest open place on it, never into the view. Ships that leave
// by the same place share a mark, the nearest first. A ship on the view is
// never marked here. Points are measured from the middle of the view.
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
    if (near) near.ships.push(ship);
    else marks.push({ x, y, bearing: Math.atan2(ship.y - y, ship.x - x), ships: [ship] });
  }
  return marks;
}

// Points the way on to a world that lies farther out than it is drawn.
export function farther(ctx: CanvasRenderingContext2D, p: Point & { size: number; bearing: number }, color: string) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.bearing);
  const tip = p.size + 11;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tip - 5, -5);
  ctx.lineTo(tip, 0);
  ctx.lineTo(tip - 5, 5);
  ctx.stroke();
  ctx.restore();
}
