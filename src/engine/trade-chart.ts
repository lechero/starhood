import { AU_KM, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { niceBelow } from '../lib/astro/scale';
import { berth, locationAt, terminals, type Broadcast } from '../lib/economy/traffic';
import { Propagator } from '../lib/flight/propagator';
import { registry } from '../lib/flight/registry';
import { livingSol } from '../lib/world/system';
import type { BeltLayer } from './belt-layer';
import type { IndustryLayer } from './industry-layer';
import { paintHull } from './hull-view';
import { orbit } from './orbit-path';
import type { Obstacle } from './ship-markers';
import { clampRange, describeRange, solarWeight, zoomFactor } from './map-scale';

export interface TrafficView {
  epoch: number;
  time: number;
  revision: number;
  selected: number;
  ships: Broadcast[];
  miningShip?: number;
}

type Point = [number, number];
const overview = 3.65 * AU_KM;
const silver = '#ddd9d2',
  chosen = '#ffc76f',
  amber = '#ffc078';
const stars = Array.from({ length: 1350 }, (_, i) => [
  Math.abs(Math.sin(i * 53) * 999) % 1,
  Math.abs(Math.sin(i * 17) * 755) % 1,
  i % 11 === 0 ? 1.5 : 0.8,
]);

// Chart distances are linear kilometres in the same inertial frame as the solver.
// At local zoom subtract Earth's sampled motion from Earth–Moon transfers.
export class TradeChart {
  private gravity: Propagator;
  private orbits = new Map<string, Vec3[]>();
  private hits: { point: Point; id: number }[] = [];
  private pan: Point = [0, 0];
  private range = overview;
  private goal = overview;
  private scale = 1;
  private previous = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private lastPaint = '';
  private pointers = new Map<number, Point>();
  private start?: Point;
  private abort = new AbortController();

  constructor(
    private canvas: HTMLCanvasElement,
    private session: TrafficView,
    choose: (id: number) => void,
    private industry?: IndustryLayer,
    private belt?: BeltLayer,
  ) {
    this.gravity = new Propagator(livingSol, session.epoch);
    const signal = this.abort.signal;
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(zoomFactor(e.deltaY, e.ctrlKey, this.goal));
      },
      { signal, passive: false },
    );
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        canvas.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
        this.start = this.pointers.size === 1 ? [e.clientX, e.clientY] : undefined;
      },
      { signal },
    );
    const spread = () => {
      const [a, b] = this.pointers.values();
      return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
    };
    canvas.addEventListener(
      'pointermove',
      (e) => {
        const p = this.pointers.get(e.pointerId);
        if (!p) return;
        const before = this.pointers.size === 2 ? spread() : 0;
        this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
        if (before) {
          this.zoom(before / spread());
          this.range = this.goal;
        } else if (!this.start || Math.hypot(e.clientX - this.start[0], e.clientY - this.start[1]) > 5) {
          this.start = undefined;
          this.pan[0] -= (e.clientX - p[0]) / this.scale;
          this.pan[1] += (e.clientY - p[1]) / this.scale;
        }
      },
      { signal },
    );
    canvas.addEventListener(
      'pointercancel',
      (e) => {
        this.pointers.delete(e.pointerId);
        this.start = undefined;
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerup',
      (e) => {
        this.pointers.delete(e.pointerId);
        if (!this.start) return;
        const rect = canvas.getBoundingClientRect();
        if (this.industry?.view) {
          this.industry.pick(e.clientX - rect.left, e.clientY - rect.top);
          return;
        }
        if (this.belt?.view) {
          this.belt.pick(e.clientX - rect.left, e.clientY - rect.top);
          return;
        }
        if (this.belt?.pickSite(e.clientX - rect.left, e.clientY - rect.top)) return;
        let nearest = 22,
          id = 0;
        for (const hit of this.hits) {
          const d = Math.hypot(hit.point[0] + rect.left - e.clientX, hit.point[1] + rect.top - e.clientY);
          if (d < nearest) {
            nearest = d;
            id = hit.id;
          }
        }
        if (id) choose(id);
      },
      { signal },
    );
  }
  dispose() {
    this.abort.abort();
  }
  zoom(factor: number) {
    this.goal = clampRange(this.goal * factor);
    if (factor < 1) this.pan = [this.pan[0] * factor, this.pan[1] * factor];
  }
  center() {
    this.pan = [0, 0];
  }
  reset() {
    this.goal = overview;
    this.center();
  }
  survey() {
    this.goal = 3400000;
    this.center();
  }
  focus() {
    const ship = this.session.ships[this.session.selected - 1];
    this.goal = ship?.course ? (ship.from < 2 && ship.to < 2 ? 550000 : 0.28 * AU_KM) : 42000;
    this.pan = [0, 0];
  }
  draw(now: number) {
    const { canvas, session, gravity } = this,
      { time } = session;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dpi = Math.min(devicePixelRatio, 2);
    const view = [w, h, dpi, time, session.selected, session.revision, this.goal, ...this.pan].join('/');
    if (
      !this.belt?.view &&
      !this.industry?.view &&
      this.lastPaint === view &&
      Math.abs(this.range - this.goal) < this.range * 1e-5
    ) {
      this.previous = now;
      return;
    }
    this.lastPaint = view;
    if (canvas.width !== Math.round(w * dpi) || canvas.height !== Math.round(h * dpi)) {
      canvas.width = Math.round(w * dpi);
      canvas.height = Math.round(h * dpi);
    }
    const c = canvas.getContext('2d')!;
    c.setTransform(dpi, 0, 0, dpi, 0, 0);
    c.clearRect(0, 0, w, h);
    const step = this.reduced.matches ? 1 : 1 - Math.exp(-(now - this.previous) / 95);
    this.previous = now;
    this.range *= Math.pow(this.goal / this.range, step);
    const unit = (this.scale = Math.min(w, h) / (2 * this.range));
    gravity.seek(time);
    const selected = session.ships[session.selected - 1];
    const focus = this.belt?.view
      ? this.belt.focus(time)
      : selected
        ? locationAt(gravity, selected, time).position
        : [0, 0, 0];
    const follow = 1 - solarWeight(this.range, Math.min(1.95 * AU_KM, Math.max(0.65 * AU_KM, Math.hypot(...focus))));
    const cx = focus[0] * follow + this.pan[0],
      cy = focus[1] * follow + this.pan[1];
    const project = ([x, y]: Vec3): Point => [w / 2 + (x - cx) * unit, h / 2 - (y - cy) * unit];
    const visible = ([x, y]: Point, r = 20) => x >= -r && x <= w + r && y >= -r && y <= h + r;
    const dot = ([x, y]: Point, r: number, fill: string | CanvasGradient, stroke?: string) => {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fillStyle = fill;
      c.fill();
      if (stroke) {
        c.lineWidth = 1;
        c.strokeStyle = stroke;
        c.stroke();
      }
    };
    const label = ([x, y]: Point, text: string, color: string, size = 11) => {
      c.font = '550 ' + size + 'px "Geist Variable",sans-serif';
      c.textAlign = 'center';
      c.lineJoin = 'round';
      c.lineWidth = 4;
      c.strokeStyle = '#0b0d10';
      c.strokeText(text, x, y);
      c.fillStyle = color;
      c.fillText(text, x, y);
    };
    c.fillStyle = '#cecbc377';
    for (const [x, y, size] of stars) c.fillRect(w * x, h * y, size, size);
    const bounds: Obstacle[] = [];
    const earth = gravity.position(3 * gravity.layout.indexOf('earth'));
    const local = this.range < 0.03 * AU_KM;
    const bodies = ['sun', ...terminals.map((p) => p.body), 'jupiter', 'saturn', 'uranus', 'neptune'].map((id) => {
      const i = gravity.layout.indexOf(id);
      const { body } = gravity.layout.nodes[i];
      const point = project(gravity.position(3 * i));
      if (body.orbit && ((id === 'moon' && local) || (!local && id !== 'moon'))) {
        if (!this.orbits.has(id)) this.orbits.set(id, orbit(body, session.epoch));
        c.beginPath();
        for (const v of this.orbits.get(id)!)
          c.lineTo(...project(id === 'moon' ? [v[0] + earth[0], v[1] + earth[1], v[2] + earth[2]] : v));
        c.strokeStyle = body.kind === 'dwarf-planet' ? '#b4b8be24' : '#b3b7be3b';
        c.lineWidth = 1;
        c.stroke();
      }
      return { point, body };
    });
    this.hits = [];
    const flying = session.ships.filter((s) => s.course && s !== selected);
    const survey = this.belt?.view;
    const traffic = selected ? [...flying, selected] : flying;
    if (!this.industry?.view && !survey)
      for (const ship of traffic) {
        const course = ship.course;
        if (!course) continue;
        const active = ship === selected;
        const relative = local && ship.from < 2 && ship.to < 2;
        const at = (v: Vec3, i: number): Point =>
          relative
            ? project([v[0] - course.earthPath[i][0] + earth[0], v[1] - course.earthPath[i][1] + earth[1], 0])
            : project(v);
        const plot = (target: boolean) => {
          c.beginPath();
          const stride = active ? 2 : 10;
          const path = target ? course.targetPath : course.samples;
          for (let i = 0; i < path.length; i += stride) {
            if (target && course.samples[i].elapsed < time) continue;
            c.lineTo(...at(target ? course.targetPath[i] : course.samples[i].position, i));
          }
          c.lineTo(...at(target ? course.targetPath.at(-1)! : course.samples.at(-1)!.position, path.length - 1));
        };
        plot(false);
        if (active) {
          c.lineWidth = 7;
          c.strokeStyle = '#cfccc424';
          c.stroke();
        }
        c.lineWidth = active ? 1.8 : 1.15;
        c.strokeStyle = active ? chosen : ship.owned ? '#b4b8bfbc' : '#b7bbc366';
        c.stroke();
        if (active) {
          plot(true);
          c.setLineDash([4, 5]);
          c.strokeStyle = amber + 'af';
          c.lineWidth = 1.5;
          c.stroke();
          c.setLineDash([]);
          const p = at(course.samples.at(-1)!.position, course.samples.length - 1);
          if (visible(p)) {
            dot(p, 6, '#141518', amber);
            dot(p, 2.4, amber);
            bounds.push({ x: p[0], y: p[1], radius: 8 });
            label([p[0], p[1] - 12], 'Arrival', amber, 10);
          }
        }
      }
    for (const { point, body } of bodies) {
      const { id } = body;
      if (id === 'moon' && unit * 380000 < 32) continue;
      const [x, y] = point;
      const sun = id === 'sun';
      const r = Math.max(sun ? 12 : body.kind === 'dwarf-planet' ? 5 : 8, body.radiusKm * unit);
      if (!visible(point, r + 20) || r > Math.max(w, h) * 2) continue;
      const color = sun ? '#ffbc5e' : id === 'earth' ? '#afb3ba' : body.color;
      const glow = c.createRadialGradient(x, y, 0, x, y, 4 * r);
      glow.addColorStop(0, color + (sun ? 'aa' : '5c'));
      glow.addColorStop(1, color + '00');
      dot(point, 4 * r, glow);
      const light = c.createRadialGradient(x - r * 0.35, y - r * 0.42, 0, x, y, r);
      light.addColorStop(0, sun ? '#fffbd9' : '#f8f7f5');
      light.addColorStop(0.46, color);
      light.addColorStop(1, sun ? '#ff8b38' : '#16191e');
      dot(point, r, light, color + 'cc');
      bounds.push({ x, y, radius: r + 5 });
      const index = terminals.findIndex((t) => t.body === id);
      const highlight = index === selected?.to;
      if (this.industry?.view) continue;
      if (index >= 0 && local) {
        const dock = project(berth(gravity, index, time).position);
        dot(dock, 4, silver, '#0f1117');
        if (visible(dock) && Math.hypot(dock[0] - x, dock[1] - y) > r + 12)
          label([dock[0], dock[1] - 10], terminals[index].name, silver);
      }
      if (!sun) {
        const name = id === 'earth' && unit * 380000 < 32 ? 'Earth / Moon' : body.name;
        const ly = y + r + 15;
        if (!bounds.some((o) => Math.abs(o.x - x) < 34 && Math.abs(o.y - ly) < 10)) {
          label([x, ly], name, highlight ? amber : '#e3e1dc', w < 450 ? 10 : 12);
          bounds.push({ x, y: ly, radius: 12 });
        }
      }
    }
    const atDock = new Map<number, number>();
    const drawShip = (s: Broadcast) => {
      if (s.id === session.miningShip) return;
      const active = s === selected;
      const { position, velocity } = locationAt(gravity, s, time);
      const p = project(position);
      if (!visible(p, 0)) return;
      // Offset only unresolved docked icons. Displacing a flying icon
      // whenever it passes a label makes the ship jump off its trajectory.
      const offset = !s.course && bounds.some((o) => Math.hypot(o.x - p[0], o.y - p[1]) < o.radius + 15);
      let [x, y] = p;
      if (s.owned && !s.course) {
        const index = atDock.get(s.from) ?? 0;
        atDock.set(s.from, index + 1);
        const angle = ((p[1] > 65 ? -1 : 1) * Math.PI) / 2 + index * 2.4;
        const radius = 46 + Math.sqrt(index) * 10;
        x += radius * Math.cos(angle);
        y += radius * Math.sin(angle);
      } else if (offset) y += p[1] > 60 ? -42 : 42;
      if (x !== p[0] || y !== p[1]) {
        c.beginPath();
        c.moveTo(...p);
        c.lineTo(x, y);
        c.lineWidth = 1;
        c.strokeStyle = active ? chosen : '#8e929999';
        c.stroke();
        dot(p, 2.3, active ? chosen : '#a4a7ad');
      }
      bounds.push({ x, y, radius: active ? 21 : 3 });
      this.hits.push({ point: [x, y], id: s.id });
      const accent = registry[s.hull].paint;
      if (active) {
        dot([x, y], 21, '#16181d', silver);
        const above = y > h - 77 || bounds.some((o) => o.y > y + 8 && o.y < y + 44 && Math.abs(o.x - x) < 40);
        label([Math.min(w - 34, Math.max(34, x)), y + (above ? -27 : 35)], s.name, silver);
      } else if (s.owned) {
        dot([x, y], 14, '#1d1f26', silver);
        if (w > 480 && y > 31 && !bounds.some((o) => o.y < y - 5 && o.y > y - 35 && Math.abs(o.x - x) < 40))
          label([x, y - 18], s.name, silver, 10);
      } else dot([x, y], 11, '#16181dcc', accent + '77');
      paintHull(
        c,
        { hull: s.hull, load: s.tonnes },
        accent,
        x,
        y,
        Math.atan2(-velocity[1], velocity[0]),
        active ? 36 : 20,
      );
    };
    if (survey) {
      this.belt!.draw(c, time, project, unit);
    } else if (this.industry?.view) {
      this.industry.draw(c, w, h, (index) =>
        project(gravity.position(3 * gravity.layout.indexOf(terminals[index].body))),
      );
    } else {
      for (const s of flying) drawShip(s);
      for (const s of session.ships) if (s.owned && !s.course && s !== selected) drawShip(s);
      if (this.range < 120000) for (const ship of session.ships) if (ship.patrol && ship !== selected) drawShip(ship);
      if (selected) drawShip(selected);
      this.belt?.drawSites(c, gravity.layout.jd, project);
    }
    const length = niceBelow(Math.min(w * 0.23, 112) / unit),
      px = length * unit;
    c.fillStyle = '#a7aab0';
    c.fillRect(14, h - 13, px, 1);
    c.fillRect(14, h - 17, 1, 4);
    c.fillRect(14 + px, h - 17, 1, 5);
    c.font = '10px "Geist Mono Variable",monospace';
    c.textAlign = 'left';
    c.fillText(describeRange(length), 14, h - 22);
  }
}
