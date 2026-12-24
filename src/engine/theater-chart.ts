import { defaultLayers, type ViewLayers } from './view-layers';
import { paintHull } from './hull-view';
import { approachPath, leadPath } from './lead';
import { drawTrail, TrailProbe } from './trails';
import type { Fix } from '../lib/flight/history';
import { createGlobe } from './globe';
import { AU_KM, J2000, TAU } from '../lib/astro/constants';
import { clampRange, mixScale, scaleBlend, solarWeight, zoomDuration, ZoomTransition, zoomFactor } from './map-scale';
import { drawRadar } from './scope';
import { orbit } from './orbit-path';
import type { Vec3 } from '../lib/astro/kepler';

import { theaterFrame } from './theater-motion';
import { PD_RANGE } from '../lib/flight/defense';
import { type Point, type Theater, LIMIT, INNER, OUTER, RELAY } from '../lib/flight/theater';

export const theaterFit = 21050;
export const theaterRadar = 14000;

const anchorOf = (s: Theater) => {
  const primary = s.groups.find((g) => g.selected && g.alive) ?? s.groups.find((g) => g.alive);
  return primary?.members.find((m) => m.position)?.position ?? primary?.position ?? RELAY;
};

const gold = '#ffc775',
  red = '#ff786e',
  ice = '#a9ddff';
const font = (n: number) => '500 ' + n + 'px "Geist Mono Variable",monospace';
type Pick = { p: Point; type: 'group' | 'contact' | 'relay'; id: number };
const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class TheaterChart {
  private readonly c: CanvasRenderingContext2D;
  private readonly texture = new Image();
  private planet?: HTMLCanvasElement;
  private readonly stars = document.createElement('canvas');
  private readonly resize: ResizeObserver;
  private readonly events = new AbortController();
  private picks: Pick[] = [];
  private model?: Theater;
  private before?: Theater;
  private fraction = 1;
  private plotting = false;
  private layers = defaultLayers;
  private probe: TrailProbe;
  private range = theaterFit;
  private desired = theaterFit;
  private readonly motion = new ZoomTransition();
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly orbits = new Map<string, Vec3[]>();
  private pan: Point = [0, 0];
  private scale = 1;
  private origin: Point = [0, 0];

  constructor(
    private canvas: HTMLCanvasElement,
    select: (type: Pick['type'], id: number, extend: boolean) => void,
    place: (to: Point) => void,
    private readonly reportRange: (range: number) => void,
  ) {
    this.probe = new TrailProbe(canvas, this.events.signal);
    this.c = canvas.getContext('2d')!;
    this.texture.onload = () => {
      this.planet = createGlobe(this.texture, 640)();
      this.draw();
    };
    this.texture.src = '/bluemarble-2048.webp';
    this.resize = new ResizeObserver(() => this.draw());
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
          if (this.range <= theaterRadar || this.motion.active) return;
          this.pan = [this.pan[0] + p[0] - old[0], this.pan[1] + p[1] - old[1]];
          this.draw();
        } else {
          const other = [...pointers.values()].find((v) => v !== old)!;
          this.zoomBy(length(p, other) / Math.max(1, length(old, other)), true);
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
        this.zoomBy(
          zoomFactor(
            e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.canvas.clientHeight : 1),
            e.ctrlKey,
            this.desired,
          ),
        );
      },
      { ...opts, passive: false },
    );
  }
  dispose() {
    this.motion.stop();
    this.events.abort();
    this.resize.disconnect();
    this.texture.onload = null;
  }
  fit() {
    this.setRange(theaterFit);
  }
  zoomBy(factor: number, pinch = false) {
    this.setRange(this.desired / factor, pinch);
  }
  setRange(range: number, immediate = false) {
    this.desired = clampRange(range);
    this.reportRange(this.desired);
    const from = this.range,
      pan = this.pan;
    const duration = zoomDuration(from, this.desired);
    const render = (k: number) => {
      this.range = mixScale(from, this.desired, k);
      this.pan = [pan[0] * (1 - k), pan[1] * (1 - k)];
      this.draw();
    };
    if (immediate || this.reduced.matches) {
      this.motion.stop();
      render(1);
    } else this.motion.start(duration, render);
  }
  interpolate(fraction: number, advanced: boolean) {
    this.fraction = fraction;
    if (!advanced && this.before && !this.motion.active) this.draw();
  }
  update(model: Theater, plotting: boolean, layers: ViewLayers) {
    const previous = this.model;
    if (!model.running || this.reduced.matches) this.before = undefined;
    else if (previous && previous.now !== model.now) this.before = previous;
    this.model = model;
    if (previous && previous.selected !== model.selected && this.range < theaterFit && model.now === previous.now) {
      const a = anchorOf(previous),
        b = anchorOf(model);
      const shift = (1 - scaleBlend(this.range, 9800, theaterFit)) * this.scale;
      this.pan = [this.pan[0] + (b[0] - a[0]) * shift, this.pan[1] + (a[1] - b[1]) * shift];
      this.setRange(this.desired);
    }
    this.plotting = plotting;
    this.layers = layers;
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
    const s = this.before && this.model ? theaterFrame(this.before, this.model, this.fraction) : this.model,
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
    const anchor = anchorOf(s);
    const follow = 1 - scaleBlend(this.range, 9800, theaterFit);
    const radarRadius = Math.max(40, Math.min(w / 2 - 32, h / 2 - 45));
    const pixelRadius = theaterFit * Math.min(w / 50100, h / 42100);
    const k = (this.scale = (pixelRadius + (radarRadius - pixelRadius) * follow) / this.range);
    const earth = s.system.find((b) => b.body.id === 'earth')!.position;
    const rotate = ([x, y]: Vec3): Point => [
      x * Math.cos(s.rotation) - y * Math.sin(s.rotation),
      x * Math.sin(s.rotation) + y * Math.cos(s.rotation),
    ];
    const [ex, ey] = rotate(earth);
    const solar = solarWeight(this.range, Math.hypot(ex, ey));
    this.pan = [Math.max(-w * 0.8, Math.min(this.pan[0], w * 0.8)), Math.max(-h * 0.8, Math.min(this.pan[1], h * 0.8))];
    const center = (this.origin = [
      w / 2 + this.pan[0] + k * (solar * ex - follow * anchor[0]),
      h / 2 + this.pan[1] + k * ((1 - follow) * 3900 + follow * anchor[1] - solar * ey),
    ] as Point);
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
    const spacing = 10 ** Math.floor(Math.log10(135 / k));
    const step = k * spacing * (k * spacing < 35 ? 5 : 1);
    for (let x = center[0] % step; x < w; x += step) line('#8ebbf511', [x, 0], [x, h]);
    for (let y = center[1] % step; y < h; y += step) line('#8ebbf511', [0, y], [w, y]);
    if (this.range > 85000) {
      const sun = at([-ex, -ey]);
      if (this.range > AU_KM * 0.1) {
        glow(sun, 28, '#ffb25f');
        circle(sun, 7, gold, '#fff0c1');
        text([sun[0], sun[1] + 20], 'Sun', gold, 12);
      }
      for (const { body, position } of s.system) {
        if (body.id === 'moon' && k * 385000 < 40) continue;
        const xy = (v: Vec3): Point => {
          const [x, y] = rotate(v);
          return at([x - ex, y - ey]);
        };
        if (this.layers.orbits && body.orbit && body.orbit.a * AU_KM * k < 12 * w) {
          if (!this.orbits.has(body.id)) this.orbits.set(body.id, orbit(body, J2000));
          line('#87acce40', ...this.orbits.get(body.id)!.map((p) => (body.id === 'moon' ? at(rotate(p)) : xy(p))));
        }
        if (body.id === 'earth') continue;
        const p = xy(position);
        if (p[0] < -50 || p[0] > w + 50 || p[1] < -50 || p[1] > h + 50) continue;
        glow(p, 15, body.color);
        circle(p, 5, body.color, body.color);
        text([p[0], p[1] + 18], body.name, ice);
      }
    }
    const detail = 1 - scaleBlend(this.range, 95000, 340000);
    c.globalAlpha = this.layers.orbits || this.plotting ? detail : 0;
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
    c.globalAlpha = 1;
    const r = Math.max(10, k * 6371);
    const fullRelay = at(RELAY);
    glow(center, r * 1.85, '#2c88ed');
    c.save();
    c.shadowColor = '#4394ef';
    c.shadowBlur = 15;
    circle(center, r, '#659fee', '#0c2036');
    c.restore();
    if (this.planet) c.drawImage(this.planet, center[0] - r, center[1] - r, 2 * r, 2 * r);
    if (r > 27) text([center[0], center[1] + r * 0.52], 'E A R T H', '#d2ecff', compact ? 8 : 11);
    if (follow > 0) {
      const [x, y] = at(anchor);
      c.save();
      c.globalAlpha = follow;
      drawRadar(
        c,
        { fleetTime: s.now, sensors: { lastPulse: s.lastPulse } },
        { x, y, radius: radarRadius },
        !this.reduced.matches,
      );
      c.restore();
    }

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
    if (detail < 1) {
      c.globalAlpha = 1 - detail;
      circle(center, 20, '#76e4ff');
      glow(center, 24, '#7bdcff');
      label(
        center,
        'NIGHTWATCH · ' + s.surviving,
        ice,
        'group',
        Math.max(
          0,
          s.groups.findIndex((g) => g.selected),
        ),
      );
      text([center[0], center[1] - 30], 'Earth', ice);
      c.globalAlpha = 1;
    }
    this.probe.begin();
    if (!detail) {
      this.probe.show();
      return;
    }
    c.globalAlpha = detail;
    const fix = (sample: Fix): Point => {
      const x = sample.position[0] - sample.earthAtFix[0],
        y = sample.position[1] - sample.earthAtFix[1];
      const a = -sample.time * s.spin;
      return at([x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
    };
    if (this.layers.friendly)
      for (const group of s.groups)
        for (const member of group.members) {
          if (member.position)
            drawTrail(
              c,
              member.trail,
              s.now,
              this.layers.duration,
              fix,
              group.color,
              group.selected,
              this.probe,
              member.name,
            );
        }
    if (this.layers.contacts)
      for (const track of s.targets) {
        drawTrail(
          c,
          track.trail,
          s.now,
          this.layers.duration,
          fix,
          track.live ? red : gold,
          track.selected,
          this.probe,
          'H' + track.number,
        );
      }
    const planned = s.interceptDraft?.plan;
    if (s.prediction && (this.layers.predictions || planned)) {
      const active = s.groups.find((group) => group.intercept === s.target?.number && group.selected && group.eta);
      const lead = planned ? planned.arrival - s.now : active?.intercept ? active.eta : Math.min(600, LIMIT - s.now);
      leadPath(
        c,
        s.prediction,
        ([x, y]) => at([x, y]),
        lead,
        true,
        'H' + s.target!.number + '  +' + Math.round(lead / 60) + 'm',
        INNER,
      );
    }
    for (const { index, route } of planned?.routes ?? []) {
      const points = Array.from({ length: 48 }, (_, j) =>
        at(route.at(route.start + ((route.end - route.start) * j) / 47)),
      );
      approachPath(c, points, s.groups[index].color);
    }
    this.probe.show();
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
      if (this.layers.courses && g.path.length && !(planned && g.selected)) {
        c.lineWidth = 2;
        c.setLineDash([5, 4]);
        line(g.color, ...g.path.map(at));
        c.setLineDash([]);
        c.lineWidth = 1;
        circle(at(g.path.at(-1)!), 6, g.color, g.color + '42');
      }
      if (this.layers.defense) {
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
      c.globalAlpha = detail * (1 - f.age / 55);
      if (f.beam) line(ice, at(f.beam), at(f.position));
      glow(at(f.position), 15 + f.age * 0.5, '#ffb352');
      c.globalAlpha = detail;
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
      const aim = g.path[1] ?? (g.selected && lock ? lock.position : RELAY);
      const heading = Math.atan2(g.position[1] - aim[1], aim[0] - g.position[0]);
      if (follow > 0.5) {
        for (const m of g.members) {
          if (!m.position) continue;
          const p = at(m.position);
          const radius = this.layers.models ? Math.max(10, Math.min(24, k * 410)) : 9;
          circle(p, radius, g.color, '#0a1a2c');
          if (this.layers.models) paintHull(c, m.design, g.color, ...p, heading, 2 * radius);
          else circle(p, 4, g.color, g.color);
          if (g.selected) circle(p, radius + 4, g.color + 'aa');
          label(p, m.name, g.color, 'group', i);
        }
        return;
      }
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
      c.rotate(heading);
      for (const member of g.members) {
        if (!member.position) continue;
        if (this.layers.models) {
          const first = member === g.members[0];
          paintHull(c, member.design, color, first ? 3 : -4, first ? -6 : 7, 0, compact ? 23 : 29);
          continue;
        }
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
      c.fillStyle = t.live && !this.layers.models ? color : '#1e170b';
      c.strokeStyle = color;
      c.lineWidth = 2;
      const size = this.layers.models && t.type ? (compact ? 9 : 12) : 6;
      c.fillRect(-size, -size, 2 * size, 2 * size);
      c.strokeRect(-size, -size, 2 * size, 2 * size);
      if (t.type && this.layers.models) paintHull(c, { hull: t.type }, color, 0, 0, 0, 2 * size);
      if (t.selected) c.strokeRect(-size - 4, -size - 4, 2 * size + 8, 2 * size + 8);
      c.restore();
      label(p, 'H' + t.number + (compact ? '' : t.live ? ' · ' + t.hull + '%' : ' · FIX'), color, 'contact', t.number);
    });
    c.globalAlpha = 1;
    if (w <= 620) return;
    const km = step / k;
    line('#87a6c2', [14, h - 19], [14, h - 14], [14 + km * k, h - 14], [14 + km * k, h - 19]);
    text([14 + (km * k) / 2, h - 27], Math.round(km).toLocaleString('en-US') + ' km', '#94b6d2', 9);
  }
}
