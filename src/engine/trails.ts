import { runs, type Fix, type Trail, type HistoryWindow } from '../lib/flight/history';

type Point = [number, number];
interface Sample {
  x: number;
  y: number;
  name: string;
  color: string;
  age: number;
}

function trackAge(seconds: number) {
  const t = Math.floor(seconds);
  if (t >= 3600) return Math.floor(t / 3600) + 'h ' + Math.floor((t % 3600) / 60) + 'm';
  return t >= 60 ? Math.floor(t / 60) + 'm ' + (t % 60) + 's' : t + 's';
}

// Inspect only measured samples, never a point interpolated across a gap.
// Keep the tooltip outside the drawing surface so hovering a paused chart
// doesn't reproject its orbits or move any of the ship buttons.
export class TrailProbe {
  private points: Sample[] = [];
  private cursor?: Point;
  private tag = document.createElement('span');
  private timeout = 0;
  constructor(canvas: HTMLCanvasElement, signal: AbortSignal) {
    this.tag.className = 'trail-fix';
    this.tag.hidden = true;
    canvas.after(this.tag);
    const clear = () => {
      this.cursor = undefined;
      this.tag.hidden = true;
      window.clearTimeout(this.timeout);
    };
    const point = (e: PointerEvent) => {
      if (e.buttons || !this.points.length) return clear();
      const bounds = canvas.getBoundingClientRect();
      this.cursor = [e.clientX - bounds.left, e.clientY - bounds.top];
      this.show();
    };
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'mouse') point(e);
        else clear();
      },
      { signal },
    );
    canvas.addEventListener('pointerdown', clear, { signal });
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerType === 'mouse') return;
        point(e);
        this.timeout = window.setTimeout(clear, 2400);
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerleave',
      (e) => {
        if (e.pointerType === 'mouse') clear();
      },
      { signal },
    );
    canvas.addEventListener('wheel', clear, { signal });
    signal.addEventListener(
      'abort',
      () => {
        clear();
        this.tag.remove();
      },
      { once: true },
    );
  }
  begin() {
    this.points.length = 0;
  }
  add(name: string, color: string, x: number, y: number, age: number) {
    if (age > 0) this.points.push({ name, color, x, y, age });
  }
  show() {
    if (!this.cursor) return;
    const [x, y] = this.cursor;
    let nearest: Sample | undefined,
      distance = 13;
    for (const p of this.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < distance) {
        nearest = p;
        distance = d;
      }
    }
    this.tag.hidden = !nearest;
    if (!nearest) return;
    const text = nearest.name + ' · ' + trackAge(nearest.age) + ' ago';
    if (this.tag.textContent !== text) this.tag.textContent = text;
    this.tag.style.color = nearest.color;
    this.tag.style.left = nearest.x + 'px';
    this.tag.style.top = nearest.y + 'px';
  }
}

// Older portions of a measured track fade out. Dots mark individual fixes,
// including an isolated echo. Only a continuous run gets a direction tick.
export function drawTrail(
  c: CanvasRenderingContext2D,
  trail: Trail | undefined,
  time: number,
  duration: HistoryWindow,
  project: (fix: Fix) => Point,
  color: string,
  selected: boolean,
  probe: TrailProbe,
  name: string,
) {
  if (!trail || trail.latest.time < time - duration) return;
  c.save();
  const alpha = c.globalAlpha;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = selected ? 2.3 : 1.55;
  for (const path of runs(trail, time, duration)) {
    let [x, y] = project(path[0]),
      travel = 0;
    probe.add(name, color, x, y, time - path[0].time);
    const dot = () => {
      c.beginPath();
      c.arc(x, y, selected ? 2.3 : 1.8, 0, Math.PI * 2);
      c.fill();
    };
    c.globalAlpha = alpha * 0.52;
    if (path.length > 1 || path[0].time !== trail.latest.time) dot();
    for (let i = 1; i < path.length; i++) {
      const point = path[i];
      const [u, v] = project(point);
      const distance = Math.hypot(u - x, v - y);
      if (distance < 1.6 && i < path.length - 1) continue;
      probe.add(name, color, u, v, time - point.time);
      const recency = Math.max(0, 1 - (time - point.time) / duration);
      const progress = i / path.length;
      c.globalAlpha = alpha * (selected ? 1 : 0.86) * (0.2 + 0.8 * recency) * (0.32 + 0.68 * progress);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
      travel += distance;
      if (travel >= 47 && distance > 0) {
        travel = 0;
        const dx = (u - x) / distance,
          dy = (v - y) / distance;
        c.beginPath();
        c.moveTo(u - 5 * dx + 3 * dy, v - 5 * dy - 3 * dx);
        c.lineTo(u, v);
        c.lineTo(u - 5 * dx - 3 * dy, v - 5 * dy + 3 * dx);
        c.stroke();
      }
      x = u;
      y = v;
    }
  }
  c.restore();
}
