import type { MapHit } from './ship-rendezvous';

type Point = { x: number; y: number };
type Box = Omit<MapHit, 'id'>;
type Disc = Point & { r: number };
type Bounds = { left: number; right: number; top: number; bottom: number };

// Positions in a chart are host-relative. Only control boxes and edge
// clearances are measured from the centre of the viewport.
export class ChartLayout {
  private previous = new Map<string, Point>();

  arrange(
    marks: (Disc & { key: string; point: Point })[],
    fixed: Disc[],
    controls: Box[],
    centre: Point,
    clear: Bounds,
  ) {
    const boxes = controls.map((b) => ({ ...b, x: b.x + centre.x, y: b.y + centre.y }));
    const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
    const constrain = (p: Disc) => {
      const left = centre.x + clear.left + p.r,
        right = centre.x + clear.right - p.r;
      const top = centre.y + clear.top + p.r,
        bottom = centre.y + clear.bottom - p.r;
      p.x = clamp(p.x, left, right);
      p.y = clamp(p.y, top, bottom);
      // The zoom rail and its buttons form a single obstacle. Look for an
      // exit clear of the entire stack, including the edge of the screen.
      const covered = (x: number, y: number) =>
        boxes.some((b) => Math.abs(x - b.x) < b.w / 2 + p.r - 0.1 && Math.abs(y - b.y) < b.h / 2 + p.r - 0.1);
      if (!covered(p.x, p.y)) return;
      let best = Infinity,
        atX = p.x,
        atY = p.y;
      const tryAt = (x: number, y: number) => {
        if (x < left || x > right || y < top || y > bottom) return;
        const d = Math.abs(p.x - x) + Math.abs(p.y - y);
        if (d >= best || covered(x, y)) return;
        best = d;
        atX = x;
        atY = y;
      };
      for (const b of boxes) {
        if (Math.abs(b.y - p.y) < b.h / 2 + p.r) {
          tryAt(b.x - b.w / 2 - p.r, p.y);
          tryAt(b.x + b.w / 2 + p.r, p.y);
        }
        if (Math.abs(b.x - p.x) < b.w / 2 + p.r) {
          tryAt(p.x, b.y - b.h / 2 - p.r);
          tryAt(p.x, b.y + b.h / 2 + p.r);
        }
      }
      p.x = atX;
      p.y = atY;
    };
    // Seed each frame with the previous displacement, rather than a new
    // ordering by bearing. Passing another ship must not swap two labels.
    for (const p of marks) {
      const last = this.previous.get(p.key);
      if (last) {
        p.x += last.x * 0.88;
        p.y += last.y * 0.88;
      }
    }
    const separate = (a: Disc, b: Disc, share: number) => {
      const x = a.x - b.x,
        y = a.y - b.y;
      const gap = a.r + b.r;
      const squared = x * x + y * y;
      if (squared >= gap * gap) return false;
      const d = Math.sqrt(squared);
      const shift = (gap - d) / (d || 1);
      const dx = d ? x * shift : gap,
        dy = y * shift;
      a.x += dx * share;
      a.y += dy * share;
      if (share < 1) {
        b.x -= dx * (1 - share);
        b.y -= dy * (1 - share);
      }
      return gap - d > 0.25;
    };
    for (let pass = 0; pass < 18; pass++) {
      let crowded = false;
      for (let i = 0; i < marks.length; i++) {
        const p = marks[i];
        constrain(p);
        for (const disc of fixed) if (separate(p, disc, 1)) crowded = true;
        for (let j = 0; j < i; j++) if (separate(p, marks[j], 0.5)) crowded = true;
      }
      if (!crowded) break;
    }
    // A pinched corner or edge-on ring can still trap a pair. Search
    // outward from the true fix for the nearest remaining clear space.
    this.previous.clear();
    const occupied = fixed.slice();
    const hidden = new Set<string>();
    for (const p of marks) {
      constrain(p);
      const free = () =>
        p.x - p.r >= centre.x + clear.left - 0.1 &&
        p.x + p.r <= centre.x + clear.right + 0.1 &&
        p.y - p.r >= centre.y + clear.top - 0.1 &&
        p.y + p.r <= centre.y + clear.bottom + 0.1 &&
        !boxes.some((b) => Math.abs(p.x - b.x) < b.w / 2 + p.r - 0.1 && Math.abs(p.y - b.y) < b.h / 2 + p.r - 0.1) &&
        !occupied.some((b) => (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + b.r - 1) ** 2);
      if (!free()) {
        p.x = p.point.x;
        p.y = p.point.y;
        constrain(p);
        const { x, y } = p;
        const step = Math.max(5, p.r * 0.55);
        search: for (let ring = 1; ring <= 28 && !free(); ring++) {
          for (let i = 0; i < 8 * ring; i++) {
            const a = (i * Math.PI) / (4 * ring);
            p.x = x + step * ring * Math.cos(a);
            p.y = y + step * ring * Math.sin(a);
            if (free()) break search;
          }
        }
        // An open sheet can leave less room than a single hull. Never
        // put a second tap target on top of a ship that already fits.
        if (!free()) {
          hidden.add(p.key);
          p.x = p.point.x;
          p.y = p.point.y;
          continue;
        }
      }
      occupied.push(p);
      this.previous.set(p.key, { x: p.x - p.point.x, y: p.y - p.point.y });
    }
    return hidden;
  }
}

// A displaced marker is a callout, with its precise position still visible.
export function pin(ctx: CanvasRenderingContext2D, fix: Point, p: Point, radius: number, color: string) {
  const x = fix.x - p.x,
    y = fix.y - p.y;
  const distance = Math.hypot(x, y);
  if (distance < radius + 3) return;
  ctx.save();
  ctx.strokeStyle = color + '85';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fix.x, fix.y);
  ctx.lineTo(p.x + (x * radius) / distance, p.y + (y * radius) / distance);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(fix.x, fix.y, 1.6, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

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
