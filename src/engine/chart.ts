import { AU_KM, J2000, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import { elementsAt, perifocalBasis, pointAtE, type Vec3 } from '../lib/astro/kepler';
import type { Body } from '../lib/astro/types';
import type { Course } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import type { FlightSnapshot } from './flight';

type Point = [number, number];
const zero: Vec3 = [0, 0, 0];
const cyan = '#6ce7ff';
const gold = '#ffb463';
const grey = '#a4b9d1';
const moonPair = (a: string, b: string) => [a, b].every((id) => id === 'earth' || id === 'moon');

function orbit(body: Body, jd: number) {
  const elements = elementsAt(body.orbit!, jd);
  const p: Vec3 = [0, 0, 0];
  const q: Vec3 = [0, 0, 0];
  perifocalBasis(elements, p, q);
  elements.a *= AU_KM;
  return Array.from({ length: 241 }, (_, i) => {
    const point: Vec3 = [0, 0, 0];
    pointAtE(elements, p, q, (i / 240) * TAU, point, 0);
    return point;
  });
}

/** Orthographic ecliptic projection. Keep the local Earth–Moon chart in a
 * translating Earth frame so the Sun's motion doesn't dominate the plot. */
export class NavigationChart {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly earth = new Image();
  private readonly sky = document.createElement('canvas');
  private readonly observer: ResizeObserver;
  private readonly abort = new AbortController();
  private readonly pointers = new Map<number, Point>();
  private readonly orbits = new Map<string, Vec3[]>();
  private readonly hits: { centre: Point; id: string; radius: number }[] = [];
  private moved = false;
  private status?: FlightSnapshot;
  private wide = false;
  private width = 0;
  private height = 0;
  private zoom = 1;
  private pan: Point = [0, 0];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly select: (id: string) => void,
    private readonly widen: () => void,
    private readonly systems: () => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.earth.onload = () => this.draw();
    this.earth.src = '/bluemarble-2048.png';
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    const opts = { signal: this.abort.signal };
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        canvas.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
        this.moved = this.pointers.size > 1;
      },
      opts,
    );
    canvas.addEventListener(
      'pointermove',
      (e) => {
        const old = this.pointers.get(e.pointerId);
        if (!old) return;
        const dx = e.clientX - old[0];
        const dy = e.clientY - old[1];
        if (!this.moved && Math.hypot(dx, dy) < 5) return;
        this.moved = true;
        if (this.pointers.size === 1) {
          this.pan[0] += dx;
          this.pan[1] += dy;
          this.draw();
        } else {
          const other = [...this.pointers.values()].find((point) => point !== old)!;
          const distance = (x: number, y: number) => Math.max(1, Math.hypot(x - other[0], y - other[1]));
          this.zoomBy(
            distance(e.clientX, e.clientY) / distance(...old),
            (e.clientX + other[0]) / 2,
            (e.clientY + other[1]) / 2,
          );
        }
        this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      },
      opts,
    );
    canvas.addEventListener(
      'pointerup',
      (e) => {
        this.pointers.delete(e.pointerId);
        if (this.moved) return;
        const hit = this.hits.find(({ centre: [x, y], radius }) => Math.hypot(e.clientX - x, e.clientY - y) < radius);
        if (hit) this.select(hit.id);
      },
      opts,
    );
    canvas.addEventListener('pointercancel', (e) => this.pointers.delete(e.pointerId), opts);
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY);
      },
      { ...opts, passive: false },
    );
  }

  update(status: FlightSnapshot, wide: boolean) {
    const reset = wide !== this.wide || (status.target !== this.status?.target && !wide);
    this.status = status;
    this.wide = wide;
    if (reset) this.fit();
    else this.draw();
  }

  dispose() {
    this.observer.disconnect();
    this.earth.onload = null;
    this.abort.abort();
  }

  private resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Bake the small, decorative background stars once per viewport size.
    this.sky.width = this.canvas.width;
    this.sky.height = this.canvas.height;
    const sky = this.sky.getContext('2d')!;
    sky.scale(ratio, ratio);
    let seed = 1342;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < (this.width * this.height) / 720; i++) {
      const x = random() * this.width;
      const y = random() * this.height;
      const luminosity = random() ** 5;
      sky.fillStyle = i % 4 === 0 ? '#adafff' : i % 5 === 0 ? '#ffdcc8' : '#cbe5ff';
      sky.globalAlpha = 0.14 + luminosity * 0.55;
      sky.beginPath();
      sky.arc(x, y, 0.42 + luminosity * 0.7, 0, TAU);
      sky.fill();
    }
    this.fit();
  }

  fit() {
    this.pan = [0, 0];
    this.zoom = 1;
    this.draw();
  }

  zoomBy(factor: number, x = this.width / 2, y = this.height / 2) {
    if (!this.wide && factor * this.zoom < 0.22) {
      this.widen();
      return;
    }
    if (this.wide && factor * this.zoom < 0.027) {
      this.systems();
      return;
    }
    const next = Math.max(0.03, Math.min(this.zoom * factor, 500));
    const k = next / this.zoom;
    this.pan[0] = k * this.pan[0] + (1 - k) * (x - this.width / 2);
    this.pan[1] = k * this.pan[1] + (1 - k) * (y - this.height / 2);
    this.zoom = next;
    this.draw();
  }

  private line(points: Point[], colour: string, width = 1, dash: number[] = []) {
    const c = this.ctx;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  }

  private circle([x, y]: Point, radius: number, fill: string | CanvasGradient, stroke = '') {
    const c = this.ctx;
    c.beginPath();
    c.arc(x, y, radius, 0, TAU);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = 1;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  private text(label: string, [x, y]: Point, colour = grey, large = false) {
    const c = this.ctx;
    c.font = large ? '600 14px "Geist Variable", sans-serif' : '11px "Geist Mono Variable", monospace';
    c.textAlign = 'center';
    c.strokeStyle = '#060c18dc';
    c.lineWidth = 4;
    c.lineJoin = 'round';
    c.strokeText(label, x, y);
    c.fillStyle = colour;
    c.fillText(label, x, y);
  }

  private globe(body: Body, centre: Point, radius: number, jd: number) {
    const c = this.ctx;
    const [x, y] = centre;
    const glow = c.createRadialGradient(x, y, radius * 0.8, x, y, radius * 2.3);
    glow.addColorStop(0, body.color + '66');
    glow.addColorStop(1, body.color + '00');
    this.circle(centre, radius * 2.3, glow);
    this.circle(centre, radius, body.color);
    c.save();
    c.clip();
    const spin = ((jd - J2000) * 24) / (body.rotationHours || 24);
    if (body.id === 'earth' && this.earth.naturalWidth) {
      const shift = (spin - Math.floor(spin)) * 4 * radius;
      for (const offset of [0, 4 * radius])
        c.drawImage(this.earth, x - radius - shift + offset, y - radius, 4 * radius, 2 * radius);
    } else if (body.id === 'moon') {
      for (let i = 0; i < 32; i++) {
        const a = i * 7.732 + spin * TAU;
        const r = (Math.sin(i * 83.112) * 0.5 + 0.5) * radius;
        this.circle(
          [x + Math.cos(a) * r, y + Math.sin(a) * r],
          radius * (0.03 + 0.035 * (i % 5)),
          '#20232d40',
          '#ffffff22',
        );
      }
    } else if (body.look === 'banded') {
      for (let i = -10; i < 10; i += 2) {
        c.fillStyle = i % 4 ? '#774c353e' : '#fff3d950';
        c.fillRect(x - radius, y + (radius * i) / 10, 2 * radius, radius * 0.1);
      }
    }
    const shade = c.createRadialGradient(
      x - radius * 0.45,
      y - radius * 0.45,
      0,
      x - radius * 0.45,
      y - radius * 0.45,
      radius * 1.52,
    );
    shade.addColorStop(0, '#ffffff40');
    shade.addColorStop(0.44, '#08133315');
    shade.addColorStop(0.85, '#020715e6');
    this.circle(centre, radius, shade, '#ccecff66');
    c.restore();
    if (body.rings) {
      c.strokeStyle = '#ecd6ae90';
      c.lineWidth = radius * 0.18;
      c.beginPath();
      c.ellipse(x, y, radius * 1.65, radius * 0.35, -0.3, 0, TAU);
      c.stroke();
    }
  }

  private draw() {
    const s = this.status;
    const { width: w, height: h, ctx: c, wide } = this;
    if (!s || !w || !h || s.camera !== 'map') return;
    const course = s.course;
    const body = (id: string) => s.bodies.find((site) => site.body.id === id)!;
    const origin = course?.origin ?? s.reference;
    const local = !wide && moonPair(origin, s.target);
    const earth = body('earth').position;
    const base = local ? earth : zero;
    const start = course
      ? subtract(course.samples[0].position, local ? course.earthPath[0] : zero)
      : subtract(s.state.position, base);
    const end = course
      ? subtract(course.samples.at(-1)!.position, local ? course.earthPath.at(-1)! : zero)
      : subtract(body(s.target).position, base);
    const [dx, dy] = subtract(end, start);
    const narrow = w < 760;
    const low = h < 510;
    const centreX = w / 2 - (low ? 100 : narrow ? 12 : 0);
    const compact = w <= 580 && !low;
    const centreY = h / 2 + (low ? 12 : compact ? -42 : -8);
    const spanX = Math.max(100, (w - (low ? 262 : 0)) * (narrow && !low ? 0.47 : 0.63));
    const spanY = compact ? Math.max(55, (h - 475) * 0.82) : Math.max(75, (h - (low ? 120 : 278)) * 0.4);
    const angle = wide ? 0 : Math.atan2(spanY, spanX) - Math.atan2(dy, dx);
    const extent = Math.max(1.75 * AU_KM, Math.hypot(...start) * 1.12, Math.hypot(...end) * 1.12);
    const fit = wide
      ? Math.min(w - (low ? 285 : 76), h - (low ? 98 : compact ? 365 : 256)) / (2 * extent)
      : Math.hypot(spanX, spanY) / Math.max(1, Math.hypot(dx, dy));
    const scale = fit * this.zoom;
    const midX = wide ? 0 : (start[0] + end[0]) / 2;
    const midY = wide ? 0 : (start[1] + end[1]) / 2;
    const cos = Math.cos(angle) * scale;
    const sin = Math.sin(angle) * scale;
    const project = ([x, y]: Vec3): Point => [
      w / 2 + this.pan[0] + (centreX - w / 2) * this.zoom + (x - midX) * cos - (y - midY) * sin,
      h / 2 + this.pan[1] + (centreY - h / 2) * this.zoom - (x - midX) * sin - (y - midY) * cos,
    ];
    c.clearRect(0, 0, w, h);
    c.drawImage(this.sky, 0, 0, w, h);
    this.hits.length = 0;
    const grid = Math.pow(10, Math.floor(Math.log10(95 / scale)));
    const pitch = grid * scale * (grid * scale < 35 ? 5 : 1);
    const anchor = project(start);
    for (let x = anchor[0] % pitch; x < w; x += pitch)
      this.line(
        [
          [x, 0],
          [x, h],
        ],
        '#95c7ff0c',
      );
    for (let y = anchor[1] % pitch; y < h; y += pitch)
      this.line(
        [
          [0, y],
          [w, y],
        ],
        '#95c7ff0c',
      );
    for (const { body: b } of s.bodies) {
      if ((b.id === 'moon') !== local || b.orbit!.a * AU_KM * scale > 12 * w) continue;
      if (!this.orbits.has(b.id)) this.orbits.set(b.id, orbit(b, s.jd));
      this.line(this.orbits.get(b.id)!.map(project), '#87acce3d', 1);
    }
    if (!local) {
      const sun = project(zero);
      this.circle(sun, 17, '#ffb33918');
      this.circle(sun, 10, '#ffc35d88');
      this.circle(sun, 7, '#fff1b2');
      this.text('Sun', [sun[0], sun[1] + 26]);
    }
    const path = (p: Course) =>
      p.samples.map((point, i) => project(subtract(point.position, local ? p.earthPath[i] : zero)));
    if (wide) {
      for (const result of Object.values(s.options)) {
        if ('course' in result && result.course !== course) this.line(path(result.course), '#77d7ed75', 1.25, [4, 6]);
      }
    }
    let turn: Point | undefined;
    let intercept: Point | undefined;
    if (course) {
      const points = path(course);
      const flip = course.samples.findIndex((sample) => sample.elapsed >= course.flip);
      const depart = course.samples.findIndex((sample) => sample.elapsed >= course.departure);
      turn = points[flip];
      const track = course.targetPath.map((p, i) => project(subtract(p, local ? course.earthPath[i] : zero)));
      this.line(track, '#d3ddffb0', 2, [3, 4]);
      this.line(points.slice(0, depart + 1), grey, 1.5, [3, 4]);
      for (const [segment, colour] of [
        [points.slice(depart, flip + 1), cyan],
        [points.slice(flip), gold],
      ] as const) {
        this.line(segment, colour + '19', 9);
        this.line(segment, colour + '38', 4.5);
        this.line(segment, colour, 1.8);
      }
      if (!s.planning || s.preview) {
        const past = course.samples.findIndex((sample) => sample.elapsed > s.state.elapsed);
        this.line(points.slice(0, past < 0 ? points.length : past), '#e7fafd', 2);
      }
      intercept = project(end);
      if (!wide) {
        // Arrowheads follow the actual velocity even while the engine points backwards.
        for (const fraction of [0.26, 0.73]) {
          const i = course.samples.findIndex(
            (p) => p.elapsed >= course.departure + fraction * (course.arrival - course.departure),
          );
          const [x, y] = points[i];
          const prev = points[i - 1];
          c.save();
          c.translate(x, y);
          c.rotate(Math.atan2(y - prev[1], x - prev[0]));
          this.line(
            [
              [-4, -4],
              [2, 0],
              [-4, 4],
            ],
            fraction < 0.5 ? cyan : gold,
            2,
          );
          c.restore();
        }
      }
    }
    const mainRadius = low ? 17 : narrow ? 21 : Math.min(44, w * 0.033);
    const hiddenSatellite = !wide && (s.target === 'moon' || origin === 'moon') ? 'earth' : 'moon';
    for (const { body: b, position } of s.bodies) {
      if ((local && !['moon', 'earth'].includes(b.id)) || (!local && b.id === hiddenSatellite && scale * 385000 < 27))
        continue;
      const centre = project(subtract(position, base));
      const [x, y] = centre;
      if (x < -100 || x > w + 100 || y < -100 || y > h + 100) continue;
      if (!wide && b.id !== s.target && b.id !== origin && (x < 32 || x > w - 32 || y < 62 || (x < 240 && y < 155)))
        continue;
      const selected = b.id === s.target;
      const source = b.id === origin;
      const important = !wide && (selected || source);
      const radius = important ? mainRadius * (b.id === 'moon' ? 0.69 : 1) : selected || source ? 11 : 7;
      if (selected || (source && !wide)) {
        c.setLineDash([2, 4]);
        this.circle(centre, radius + 10, 'transparent', selected ? gold : cyan);
        c.setLineDash([]);
      }
      this.globe(b, centre, radius, s.jd);
      const above = selected && !wide;
      this.text(b.name, [x, y + (above ? -radius - 19 : radius + 28)], selected ? '#ffcc95' : '#def1ff', important);
      if (b.id !== s.reference) this.hits.push({ centre, id: b.id, radius: Math.max(22, radius + 12) });
    }
    if (intercept && !wide && (s.planning || s.phase !== 'arrived')) {
      const [x, y] = intercept;
      // The enlarged planet symbols often hide the projected arrival point.
      this.circle(intercept, 7, '#05091288', gold);
      this.circle(intercept, 2.5, gold);
      if (!narrow && !low) {
        this.line(
          [
            [x, y + 9],
            [x, y + 55],
            [x + 10, y + 65],
          ],
          '#ffb46399',
        );
        this.text('RENDEZVOUS', [x + 50, y + 79], gold);
      }
    }
    if (turn) {
      const [x, y] = turn;
      this.circle(turn, 7, '#0e1929', gold);
      this.circle(turn, 2.5, gold);
      if (!wide) {
        this.line(
          [
            [x, y - 9],
            [x, y - 32],
            [x - 8, y - 40],
          ],
          '#ffba6b90',
        );
        this.text('FLIP', [x - 25, y - 44], gold);
      }
    }
    const ship = project(subtract(s.state.position, base));
    const heading = s.planning && !s.preview && course ? Math.atan2(course.outbound[1], course.outbound[0]) : s.heading;
    c.save();
    c.translate(...ship);
    c.rotate(-heading - angle);
    c.shadowColor = '#30ccff';
    c.shadowBlur = 10;
    if (s.burn) {
      this.line(
        [
          [-6, 0],
          [-14 - 4 * s.burn, 0],
        ],
        (s.preview ?? s.phase) === 'braking' ? gold : cyan,
        3,
      );
    }
    const arrow = new Path2D('M 13 0 L -9 -7 L -5 0 L -9 7 Z');
    c.strokeStyle = '#081624';
    c.lineWidth = 3;
    c.stroke(arrow);
    c.fillStyle = '#f2fcff';
    c.fill(arrow);
    c.restore();
    const bar = compact && pitch > 90 ? pitch / 2 : pitch;
    const scaleX = low ? 75 : compact ? w - Math.max(bar, 65) - (h < 680 ? 65 : 20) : 25;
    const scaleY = h - (low ? 22 : compact ? 232 : w < 1050 ? 185 : 36);
    this.line(
      [
        [scaleX, scaleY - 4],
        [scaleX, scaleY],
        [scaleX + bar, scaleY],
        [scaleX + bar, scaleY - 4],
      ],
      grey,
    );
    this.text(formatDistance(bar / scale / AU_KM), [scaleX + Math.max(30, bar / 2), scaleY - 10]);
  }
}
