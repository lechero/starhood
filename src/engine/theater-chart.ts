import { TAU } from '../lib/astro/constants';
import { PD_RANGE } from '../lib/flight/defense';
import { type Point, type Theater, INNER, OUTER, RELAY } from '../lib/flight/theater';

const gold = '#ffc775',
  red = '#ff786e',
  ice = '#a9ddff';
const font = (n: number) => '500 ' + n + 'px "Geist Mono Variable",monospace';
type Pick = { p: Point; type: 'group' | 'contact' | 'relay'; id: number };
const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Project the bundled equirectangular Blue Marble onto a sunlit sphere.
 * Bake it once per chart, independently of tactical pan and zoom. */
function globe(texture: HTMLImageElement) {
  const sphere = document.createElement('canvas'),
    source = document.createElement('canvas');
  const size = 640;
  sphere.width = sphere.height = size;
  source.width = texture.naturalWidth;
  source.height = texture.naturalHeight;
  const src = source.getContext('2d')!,
    ctx = sphere.getContext('2d')!;
  src.drawImage(texture, 0, 0);
  const pixels = src.getImageData(0, 0, source.width, source.height).data;
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = (2 * ((i % size) + 0.5)) / size - 1,
      y = 1 - (2 * (Math.floor(i / size) + 0.5)) / size;
    const z = Math.sqrt(1 - x * x - y * y);
    if (!Number.isFinite(z)) continue;
    const u = (0.535 + Math.atan2(x, z) / TAU) % 1,
      v = 0.5 - Math.asin(y) / Math.PI;
    const index = 4 * (Math.floor(u * source.width) + Math.floor(v * source.height) * source.width);
    const sun = Math.max(0, -0.8 * x + 0.5 * y + 0.26 * z);
    const rim = Math.pow(1 - z, 3) * (0.5 + sun);
    const light = 0.075 + 1.1 * Math.sqrt(sun);
    const d = image.data;
    d[i * 4] = pixels[index] * light * 0.86 + rim * 70 + 2;
    d[i * 4 + 1] = pixels[index + 1] * light + rim * 167 + 7;
    d[i * 4 + 2] = pixels[index + 2] * light + rim * 245 + 20;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return sphere;
}

export class TheaterChart {
  private readonly c: CanvasRenderingContext2D;
  private readonly texture = new Image();
  private planet?: HTMLCanvasElement;
  private readonly stars = document.createElement('canvas');
  private readonly resize: ResizeObserver;
  private readonly events = new AbortController();
  private picks: Pick[] = [];
  private model?: Theater;
  private plotting = false;
  private showPD = true;
  private zoom = 1;
  private pan: Point = [0, 0];
  private scale = 1;
  private origin: Point = [0, 0];

  constructor(
    private canvas: HTMLCanvasElement,
    select: (type: Pick['type'], id: number, extend: boolean) => void,
    place: (to: Point) => void,
  ) {
    this.c = canvas.getContext('2d')!;
    this.texture.onload = () => {
      this.planet = globe(this.texture);
      this.draw();
    };
    this.texture.src = '/bluemarble-2048.png';
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas);
    const opts = { signal: this.events.signal };
    const pointers = new Map<number, Point>();
    let start: Point = [0, 0],
      drag = false;
    const local = (event: MouseEvent): Point => {
      const r = canvas.getBoundingClientRect();
      return [event.clientX - r.left, event.clientY - r.top];
    };
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        start = local(e);
        pointers.set(e.pointerId, start);
        drag = pointers.size > 1;
      },
      opts,
    );
    canvas.addEventListener(
      'pointermove',
      (e) => {
        const old = pointers.get(e.pointerId);
        if (!old) return;
        const p = local(e);
        if (!drag && length(p, start) < 6) return;
        drag = true;
        if (pointers.size === 1) {
          this.pan = [this.pan[0] + p[0] - old[0], this.pan[1] + p[1] - old[1]];
          this.draw();
        } else {
          const other = [...pointers.values()].find((v) => v !== old)!;
          this.zoomBy(length(p, other) / Math.max(1, length(old, other)), other);
        }
        pointers.set(e.pointerId, p);
      },
      opts,
    );
    canvas.addEventListener(
      'pointercancel',
      (e) => {
        pointers.delete(e.pointerId);
        drag = true;
      },
      opts,
    );
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (!pointers.delete(e.pointerId) || drag) return;
        const p = local(e);
        const near = this.picks.filter((a) => length(a.p, p) < 23).sort((a, b) => length(a.p, p) - length(b.p, p))[0];
        if (this.plotting) place([(p[0] - this.origin[0]) / this.scale, (this.origin[1] - p[1]) / this.scale]);
        else if (near) select(near.type, near.id, e.shiftKey);
      },
      opts,
    );
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomBy(Math.exp(-e.deltaY * 0.002), local(e));
      },
      { ...opts, passive: false },
    );
  }
  dispose() {
    this.events.abort();
    this.resize.disconnect();
    this.texture.onload = null;
  }
  fit() {
    this.zoom = 1;
    this.pan = [0, 0];
    this.draw();
  }
  zoomBy(factor: number, anchor?: Point) {
    const next = Math.max(0.65, Math.min(5, this.zoom * factor));
    const [x, y] = anchor ?? [this.canvas.clientWidth / 2, this.canvas.clientHeight / 2];
    this.pan[0] += (this.origin[0] - x) * (next / this.zoom - 1);
    this.pan[1] += (this.origin[1] - y) * (next / this.zoom - 1);
    this.zoom = next;
    this.draw();
  }
  update(model: Theater, plotting: boolean, pd: boolean) {
    this.model = model;
    this.plotting = plotting;
    this.showPD = pd;
    this.draw();
  }
  private sky(w: number, h: number) {
    this.stars.width = w;
    this.stars.height = h;
    const c = this.stars.getContext('2d')!;
    let seed = 3412;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < (w * h) / 450; i++) {
      const x = rand() * w,
        y = rand() * h;
      const r = 0.18 + rand() ** 8 * 1.1;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fillStyle = 'rgba(185,221,255,' + (0.12 + rand() * 0.65) + ')';
      c.fill();
    }
  }

  private draw() {
    const s = this.model,
      c = this.c;
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!s || !w || !h) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(w * ratio) || this.canvas.height !== Math.round(h * ratio)) {
      this.canvas.width = Math.round(w * ratio);
      this.canvas.height = Math.round(h * ratio);
      this.sky(w, h);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    c.drawImage(this.stars, 0, 0);
    const compact = w < 550 || h < 400;
    const k = (this.scale = this.zoom * Math.min(w / 50100, h / 42100));
    this.pan = [Math.max(-w * 0.8, Math.min(this.pan[0], w * 0.8)), Math.max(-h * 0.8, Math.min(this.pan[1], h * 0.8))];
    const center = (this.origin = [w / 2 + this.pan[0], h / 2 + k * 3900 + this.pan[1]] as Point);
    const at = ([x, y]: Point): Point => [center[0] + x * k, center[1] - y * k];
    const circle = (p: Point, r: number, stroke: string, fill?: string | CanvasGradient) => {
      c.beginPath();
      c.arc(...p, r, 0, TAU);
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      c.strokeStyle = stroke;
      c.stroke();
    };
    const line = (color: string, ...points: Point[]) => {
      c.beginPath();
      for (const p of points) c.lineTo(...p);
      c.strokeStyle = color;
      c.stroke();
    };
    const text = (p: Point, t: string, color: string, size = 10) => {
      c.font = font(size);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = 4;
      c.strokeStyle = '#040b14dc';
      c.strokeText(t, ...p);
      c.lineWidth = 1;
      c.fillStyle = color;
      c.fillText(t, ...p);
    };
    const glow = (p: Point, r: number, color: string) => {
      const light = c.createRadialGradient(...p, 0, ...p, r);
      light.addColorStop(0, color + 'ac');
      light.addColorStop(0.33, color + '3e');
      light.addColorStop(1, color + '00');
      c.fillStyle = light;
      c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
    };
    c.lineWidth = 1;
    const step = k * (k < 0.006 ? 10000 : 5000);
    for (let x = center[0] % step; x < w; x += step) line('#8ebbf511', [x, 0], [x, h]);
    for (let y = center[1] % step; y < h; y += step) line('#8ebbf511', [0, y], [w, y]);
    for (const radius of [INNER, 12400, 18000, 23000, OUTER]) {
      const boundary = radius === INNER || radius === OUTER;
      c.setLineDash(boundary ? [5, 6] : []);
      circle(center, k * radius, boundary && this.plotting ? gold : radius === 12400 ? '#80bff46c' : '#699acf33');
    }
    c.setLineDash([]);
    for (let i = 0; i < 120; i++) {
      const a = (i * TAU) / 120,
        r = k * 18000;
      const ray = (d: number): Point => [center[0] + Math.cos(a) * d, center[1] + Math.sin(a) * d];
      line(i % 5 ? '#86b4e540' : '#86b4e589', ray(r - 1), ray(r + (i % 5 ? 2 : 6)));
      if (i % 30 === 0) line('#658ec02b', ray(INNER * k), ray(OUTER * k));
    }
    const r = k * 6371;
    const fullRelay = at(RELAY);
    glow(center, r * 1.85, '#2c88ed');
    c.save();
    c.shadowColor = '#4394ef';
    c.shadowBlur = 15;
    circle(center, r, '#659fee', '#0c2036');
    c.restore();
    if (this.planet) c.drawImage(this.planet, center[0] - r, center[1] - r, 2 * r, 2 * r);
    text([center[0], center[1] + r * 0.52], 'E A R T H', '#d2ecff', compact ? 8 : 11);

    this.picks = [];
    const occupied: Point[] = [];
    const add = (p: Point, type: Pick['type'], id: number) => this.picks.push({ p, type, id });
    const label = (p: Point, title: string, color: string, type: Pick['type'], id: number) => {
      add(p, type, id);
      const width = title.length * (compact ? 5.5 : 6.7) + 14;
      const d = compact ? 27 : 33;
      const offsets: Point[] = [
        [0, -d],
        [0, d],
        [width * 0.5 + 19, 0],
        [-width * 0.5 - 19, 0],
        [0, d + 24],
        [0, -d - 24],
      ];
      if (type === 'group' && id === 1) offsets.unshift([width * 0.5 + 25, 0]);
      if (type === 'group' && id !== 1) offsets.unshift([0, d + 13]);
      for (const [x, y] of offsets) {
        const q: Point = [p[0] + x, p[1] + y];
        if (q[0] < width / 2 || q[0] > w - width / 2 || q[1] < 10 || q[1] > h - 10) continue;
        if (occupied.some((o) => Math.abs(o[0] - q[0]) < width / 2 + 22 && Math.abs(o[1] - q[1]) < 22)) continue;
        if (Math.abs(y) > d || x) line(color + '80', p, q);
        c.beginPath();
        c.roundRect(q[0] - width / 2, q[1] - 10, width, 20, 4);
        c.fillStyle = '#061320ed';
        c.fill();
        c.strokeStyle = color + '66';
        c.stroke();
        text(q, title, color, compact ? 9 : 11);
        occupied.push(q);
        add(q, type, id);
        return;
      }
    };
    const drift = s.targets.map((t) => at(t.position));
    occupied.push(fullRelay, ...drift);
    // Offset crowded symbols only. Rings and paths stay on the actual ships.
    const icons = s.groups.map((group) => {
      const p = at(group.position);
      if (!group.alive) return p;
      for (let j = 0; j <= 32; j++) {
        const a = (j * TAU) / 8,
          r = j === 0 ? 0 : Math.ceil(j / 8) * 17;
        const q: Point = [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r];
        if (occupied.every((o) => length(o, q) > 36)) {
          occupied.push(q);
          return q;
        }
      }
      return p;
    });
    const lock = s.target;
    for (const g of s.groups) {
      if (!g.alive) continue;
      const p = at(g.position);
      if (g.selected && lock) {
        c.setLineDash([6, 7]);
        line(lock.live ? '#fdaa76ad' : '#fcaa6955', p, at(lock.position));
        c.setLineDash([]);
      }
      if (g.path.length) {
        c.lineWidth = 2;
        c.setLineDash([5, 4]);
        line(g.color, ...g.path.map(at));
        c.setLineDash([]);
        c.lineWidth = 1;
        circle(at(g.path.at(-1)!), 6, g.color, g.color + '42');
      }
      if (this.showPD) {
        for (const m of g.members)
          if (m.position && m.pd.ready) {
            c.setLineDash([3, 5]);
            circle(at(m.position), PD_RANGE * k, g.color + '70', g.color + '09');
            c.setLineDash([]);
          }
      }
    }
    for (const m of s.flights) {
      const color = m.incoming ? red : m.kind === 'mac' ? gold : '#78ffe2';
      c.lineWidth = 2;
      line(color + 'cf', ...m.trail.map(at));
      c.lineWidth = 1;
      const p = at(m.position);
      glow(p, 10, color);
      circle(p, 2, color, '#fff6de');
    }
    for (const f of s.flashes) {
      c.globalAlpha = 1 - f.age / 55;
      if (f.beam) line(ice, at(f.beam), at(f.position));
      glow(at(f.position), 15 + f.age * 0.5, '#ffb352');
      c.globalAlpha = 1;
    }
    glow(fullRelay, 33, gold);
    circle(fullRelay, 13, gold, '#261e15');
    c.save();
    c.translate(...fullRelay);
    for (let i = 0; i < 4; i++) {
      c.rotate(TAU / 4);
      c.fillStyle = gold;
      c.fillRect(-2, 6, 4, 10);
    }
    circle([0, 0], 4, gold, gold);
    c.restore();
    label(fullRelay, 'BEACON', gold, 'relay', 0);
    s.groups.forEach((g, i) => {
      if (!g.alive) return;
      const p = icons[i],
        color = g.color;
      const actual = at(g.position);
      if (length(actual, p) > 1) {
        line(color + 'b9', actual, p);
        circle(actual, 2, color, color);
      }
      if (g.selected) {
        glow(p, 34, color);
        c.lineWidth = 1.6;
        c.setLineDash([9, 4]);
        circle(p, 20, color);
        c.setLineDash([]);
        c.lineWidth = 1;
      }
      c.save();
      c.translate(...p);
      const aim = g.path[1] ?? (g.selected && lock ? lock.position : RELAY);
      c.rotate(Math.atan2(g.position[1] - aim[1], aim[0] - g.position[0]));
      for (const member of g.members) {
        if (!member.position) continue;
        c.save();
        c.translate(member === g.members[0] ? 2 : -4, member === g.members[0] ? -5 : 6);
        c.beginPath();
        c.moveTo(11, 0);
        c.lineTo(-8, -5);
        c.lineTo(-5, 0);
        c.lineTo(-8, 5);
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = '#0c2437';
        c.stroke();
        c.restore();
      }
      c.restore();
      label(p, compact ? '0' + (i + 1) : g.name.toUpperCase(), color, 'group', i);
    });
    s.targets.forEach((t, i) => {
      const p = drift[i],
        color = t.live ? red : gold;
      glow(p, 24, color);
      c.save();
      c.translate(...p);
      c.rotate(Math.PI / 4);
      c.fillStyle = t.live ? color : '#1e170b';
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.fillRect(-6, -6, 12, 12);
      c.strokeRect(-6, -6, 12, 12);
      if (t.selected) c.strokeRect(-11, -11, 22, 22);
      c.restore();
      label(p, 'H' + t.number + (compact ? '' : t.live ? ' · ' + t.hull + '%' : ' · FIX'), color, 'contact', t.number);
    });
    const km = k < 0.01 ? 5000 : k < 0.03 ? 2500 : 1000;
    line('#87a6c2', [14, h - 19], [14, h - 14], [14 + km * k, h - 14], [14 + km * k, h - 19]);
    text([14 + (km * k) / 2, h - 27], km.toLocaleString('en-US') + ' km', '#94b6d2', 9);
  }
}
