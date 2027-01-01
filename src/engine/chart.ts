import { defaultLayers, type ViewLayers } from './view-layers';
import { drawForecast } from './lead';
import { drawTrail, TrailProbe } from './trails';
import type { Fix } from '../lib/flight/history';
import { AU_KM, J2000, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import type { Vec3 } from '../lib/astro/kepler';
import { orbit } from './orbit-path';
import type { Body } from '../lib/astro/types';
import type { Course } from '../lib/flight/navigation';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import { MISSILE_RANGE } from '../lib/flight/missile';
import { PD_RANGE } from '../lib/flight/defense';
import { subtract } from '../lib/flight/propagator';
import { combatFrame, drawDefense, drawMissiles, drawRangeRings } from './combat-chart';
import { chartPosition } from '../lib/flight/tracks';
import type { FlightSnapshot } from './flight';
import {
  clampRange,
  FLEET_EDGE,
  RADAR_EDGE,
  mixScale,
  scaleBlend,
  solarWeight,
  zoomDuration,
  ZoomTransition,
  zoomFactor,
} from './map-scale';
import { defaultRange, drawRadar, radarDial } from './scope';
import { createGlobe, lunarSurface } from './globe';
import { fleetClusters, placeMarker, ShipMarkers, type Obstacle } from './ship-markers';

type Point = [number, number];
const zero: Vec3 = [0, 0, 0];
const silver = '#d6d3cb';
const lilac = '#b9acff';
const gold = '#ffb463';
const grey = '#b4b7bb';
export const moonPair = (a: string, b: string) => [a, b].every((id) => id === 'earth' || id === 'moon');

/** Orthographic ecliptic projection. Keep the local Earth–Moon chart in a
 * translating Earth frame so the Sun's motion doesn't dominate the plot. */
export class NavigationChart {
  private readonly markers: ShipMarkers;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly earth = new Image();
  private earthGlobe?: ReturnType<typeof createGlobe>;
  private moonGlobe?: ReturnType<typeof createGlobe>;
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly transition = new ZoomTransition();
  private destination?: { zoom: number; pan: Point };
  private readonly observer: ResizeObserver;
  private readonly abort = new AbortController();
  private readonly pointers = new Map<number, Point>();
  private readonly orbits = new Map<string, Vec3[]>();
  private framing?: {
    course: Course;
    angle: number;
    local: boolean;
    w: number;
    h: number;
    sidePanel: boolean;
    fit: number;
    midX: number;
    midY: number;
  };
  private readonly paths = new WeakMap<Course, { key: string; points: Point[]; origin?: Point[]; target?: Point[] }>();
  private readonly hits: { centre: Point; id: string; radius: number }[] = [];
  private moved = false;
  private readonly contactPoints = new Map<number, Point>();
  private status?: FlightSnapshot;
  private wide = false;
  private layers = defaultLayers;
  private probe: TrailProbe;
  private tactical = false;
  private mapRange: number | null = null;
  private autoRadar = false;
  private get localMap() {
    return !!this.mapRange && defaultRange / this.zoom <= Math.max(FLEET_EDGE, this.autoRadar ? this.mapRange : 0);
  }
  private lastProjection?: { ship: Point; scale: number; angle: number };
  private heading = 0;
  private savedCourseView?: { zoom: number; pan: Point; selected: number; target: string };
  private formation = false;
  private overview = false;
  private panel: 'route' | 'sensors' | null = null;
  private sunFrame = false;
  private width = 0;
  private height = 0;
  private zoom = 1;
  private pan: Point = [0, 0];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly sky: HTMLCanvasElement,
    markers: HTMLDivElement,
    private readonly select: (id: string) => void,
    selectShip: (id: number, extend: boolean) => void,
    private readonly inspect: (number: number) => void,
    private readonly zoomMap: (factor: number) => void,
    private readonly enterMap: (range: number) => void,
    private readonly widen: () => void,
    private readonly systems: () => void,
  ) {
    this.probe = new TrailProbe(canvas, this.abort.signal);
    this.markers = new ShipMarkers(markers, selectShip, inspect);
    this.ctx = canvas.getContext('2d')!;
    this.earth.onload = () => {
      this.earthGlobe = createGlobe(this.earth, 240);
      this.draw();
    };
    this.earth.src = '/bluemarble-2048.webp';
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    const opts = { signal: this.abort.signal };
    // Markers are real buttons over the canvas. Let a gesture start on
    // either surface without turning a pinch into a ship selection.
    const surfaces: HTMLElement[] = [canvas, markers];
    for (const surface of surfaces) {
      surface.addEventListener(
        'pointerdown',
        (e) => {
          if (!this.mapRange) this.stopZoom();
          if (surface === canvas) canvas.setPointerCapture(e.pointerId);
          else (e.target as Element).closest('button')?.setPointerCapture(e.pointerId);
          this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
          this.moved = this.pointers.size > 1;
        },
        opts,
      );
      surface.addEventListener(
        'pointermove',
        (e) => {
          const old = this.pointers.get(e.pointerId);
          if (!old) return;
          const dx = e.clientX - old[0];
          const dy = e.clientY - old[1];
          if (!this.moved && Math.hypot(dx, dy) < 5) return;
          this.moved = true;
          if (this.pointers.size === 1) {
            if (this.localMap && (this.autoRadar || this.mapRange! <= RADAR_EDGE)) return;
            if (this.mapRange && this.destination) return;
            this.stopZoom();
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
      surface.addEventListener(
        'pointerup',
        (e) => {
          this.pointers.delete(e.pointerId);
          if (this.moved || surface !== canvas) return;
          if (this.localMap) {
            let nearest = 16,
              lock: number | undefined;
            for (const [number, [x, y]] of this.contactPoints) {
              const distance = Math.hypot(e.clientX - x, e.clientY - y);
              if (distance < nearest) {
                nearest = distance;
                lock = number;
              }
            }
            if (lock !== undefined) this.inspect(lock);
            return;
          }
          const hit = this.hits.find(({ centre: [x, y], radius }) => Math.hypot(e.clientX - x, e.clientY - y) < radius);
          if (hit) this.select(hit.id);
        },
        opts,
      );
      surface.addEventListener('pointercancel', (e) => this.pointers.delete(e.pointerId), opts);
      surface.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.height : 1);
          this.zoomBy(
            this.mapRange
              ? zoomFactor(delta, e.ctrlKey, this.mapRange)
              : Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0016)),
            e.clientX,
            e.clientY,
          );
        },
        { ...opts, passive: false },
      );
    }
    markers.addEventListener(
      'click',
      (e) => {
        if (this.moved && e.detail > 0) e.stopPropagation();
      },
      { ...opts, capture: true },
    );
  }

  frame(status: FlightSnapshot) {
    this.status = status;
    this.draw();
  }

  update(
    status: FlightSnapshot,
    wide: boolean,
    sunFrame: boolean,
    overview: boolean,
    panel: typeof this.panel,
    tactical: boolean,
    formation: boolean,
    range: number | null,
    autoRadar: boolean,
    layers: ViewLayers,
  ) {
    this.layers = layers;
    this.autoRadar = autoRadar;
    const previous = this.mapRange;
    const priorShip = this.status?.selected !== status.selected ? this.status?.state.position : undefined;
    // A quick look at radar should not lose a hand-framed course.
    const onCourse = !wide && !overview && !tactical && !formation && status.camera === 'map';
    if (
      range &&
      !previous &&
      !this.wide &&
      !this.overview &&
      !this.tactical &&
      !this.formation &&
      this.status?.camera === 'map'
    ) {
      this.savedCourseView = {
        zoom: this.zoom,
        pan: this.pan,
        selected: this.status.selected,
        target: this.status.target,
      };
    }
    const restore = previous && !range && onCourse ? this.savedCourseView : undefined;
    if (!range) this.savedCourseView = undefined;
    this.mapRange = range;
    const reset =
      !!range !== !!previous ||
      tactical !== this.tactical ||
      formation !== this.formation ||
      (tactical && (status.combat.target !== this.status?.combat.target || !!status.salvo !== !!this.status?.salvo)) ||
      overview !== this.overview ||
      (overview && status.route.length !== this.status?.route.length) ||
      sunFrame !== this.sunFrame ||
      wide !== this.wide ||
      (!wide && ((!overview && status.target !== this.status?.target) || status.selected !== this.status?.selected));
    this.tactical = tactical;
    this.formation = formation;
    this.overview = overview;
    this.panel = panel;
    this.status = status;
    this.wide = wide;
    this.sunFrame = sunFrame;
    if (restore && status.selected === restore.selected && status.target === restore.target) {
      this.moveTo(restore.zoom, restore.pan, false);
    } else if (range) {
      if (!previous && this.lastProjection && this.width && this.height) {
        const { ship, scale, angle } = this.lastProjection;
        const center = this.dial();
        this.zoom = (scale * defaultRange) / center.radius;
        this.pan = [ship[0] - center.x, ship[1] - center.y];
        this.heading = Math.atan2(Math.sin(angle), Math.cos(angle));
      }
      if (previous && priorShip && this.lastProjection && this.localMap) {
        const [dx, dy] = subtract(status.state.position, priorShip);
        const { angle, scale } = this.lastProjection;
        const x = scale * (dx * Math.cos(angle) - dy * Math.sin(angle));
        const y = -scale * (dx * Math.sin(angle) + dy * Math.cos(angle));
        // Nearby escorts can hand off the camera directly. Farther away,
        // start at a scale that fits the gap rather than panning millions
        // of kilometers past the player at range scale.
        const factor = Math.max(1, Math.hypot(x, y) / this.dial().radius);
        this.zoom /= factor;
        this.pan = [(this.pan[0] + x) / factor, (this.pan[1] + y) / factor];
      }
      if (range !== previous || reset) this.moveTo(defaultRange / range, [0, 0], !!previous || !!this.lastProjection);
      else this.draw();
    } else if (reset) this.fit();
    else this.draw();
  }

  dispose() {
    this.stopZoom();
    this.observer.disconnect();
    this.earth.onload = null;
    this.abort.abort();
  }

  private resize() {
    this.savedCourseView = undefined;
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
      sky.fillStyle = i % 4 === 0 ? '#adafff' : i % 5 === 0 ? '#ffdcc8' : '#e4e1dc';
      sky.globalAlpha = 0.14 + luminosity * 0.55;
      sky.beginPath();
      sky.arc(x, y, 0.42 + luminosity * 0.7, 0, TAU);
      sky.fill();
    }
    this.fit();
  }

  locate(number: number) {
    const point = this.contactPoints.get(number);
    if (!point) return;
    this.stopZoom();
    this.pan[0] += this.width / 2 - (this.height < 510 ? 114 : 0) - point[0];
    this.pan[1] += this.height / 2 - (this.width <= 580 ? 48 : 0) - point[1];
    this.draw();
  }

  center() {
    if (this.mapRange) this.moveTo(defaultRange / this.mapRange, [0, 0]);
  }

  private dial() {
    const w = this.width,
      h = this.height;
    const d = radarDial(w, h, h - (w < 581 ? 243 : 224));
    if (w > 820 && h > 620) {
      d.y += 18;
      d.radius = Math.max(50, d.radius - 18);
    }
    return d;
  }

  private stopZoom() {
    this.transition.stop();
    this.destination = undefined;
  }

  private moveTo(zoom: number, pan: Point, animate = true) {
    if (!animate || this.reduced.matches || this.pointers.size) {
      this.stopZoom();
      this.pan = pan;
      this.heading = 0;
      this.zoom = zoom;
      this.draw();
      return;
    }
    const angle = this.heading;
    const duration = this.mapRange ? zoomDuration(this.zoom, zoom) : 210;
    const fromZoom = this.zoom,
      fromPan = this.pan;
    this.destination = { zoom, pan };
    this.transition.start(duration, (k, done) => {
      this.heading = angle * (1 - k);
      this.zoom = this.mapRange ? mixScale(fromZoom, zoom, k) : fromZoom + (zoom - fromZoom) * k;
      this.pan = [fromPan[0] + (pan[0] - fromPan[0]) * k, fromPan[1] + (pan[1] - fromPan[1]) * k];
      if (done) this.destination = undefined;
      // The simulation already draws once per frame while underway.
      if (this.status?.paused && !this.status.previewPlaying) this.draw();
    });
  }

  fit(animate = false) {
    this.moveTo(this.mapRange ? defaultRange / this.mapRange : 1, [0, 0], animate);
  }

  zoomBy(factor: number, x = this.width / 2, y = this.height / 2) {
    if (this.mapRange) {
      this.zoomMap(factor);
      return;
    }
    const zoom = this.destination?.zoom ?? this.zoom;
    const pan = this.destination?.pan ?? this.pan;
    const s = this.status;
    if (
      s &&
      !s.preview &&
      !s.appending &&
      !this.wide &&
      !this.overview &&
      !this.tactical &&
      !this.formation &&
      this.lastProjection &&
      (factor * zoom > 1.65 || factor * zoom < 0.7)
    ) {
      const range = (this.dial().radius / this.lastProjection.scale) * (this.zoom / zoom);
      // Widening a local course should keep the destination visible and
      // expose the system planner before reaching the orbit overview.
      const requested = range / factor;
      this.enterMap(clampRange(factor < 1 ? Math.max(FLEET_EDGE * 1.2, requested) : requested));
      return;
    }
    if (!this.wide && factor * zoom < 0.22) {
      this.stopZoom();
      this.widen();
      return;
    }
    if (this.wide && factor * zoom < 0.027) {
      this.stopZoom();
      this.systems();
      return;
    }
    const next = Math.max(0.03, Math.min(zoom * factor, 500));
    const k = next / zoom;
    this.moveTo(next, [k * pan[0] + (1 - k) * (x - this.width / 2), k * pan[1] + (1 - k) * (y - this.height / 2)]);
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

  private arrow(previous: Point, [x, y]: Point, colour: string) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(y - previous[1], x - previous[0]));
    this.line(
      [
        [-4, -4],
        [2, 0],
        [-4, 4],
      ],
      colour,
      2,
    );
    c.restore();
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
    c.strokeStyle = '#0a0b0edc';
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
    glow.addColorStop(0, body.color + (body.id === 'moon' ? '33' : '66'));
    glow.addColorStop(1, body.color + '00');
    this.circle(centre, radius * 2.3, glow);
    this.circle(centre, radius, body.color);
    c.save();
    c.clip();
    const spin = ((jd - J2000) * 24) / (body.rotationHours || 24);
    if (body.id === 'moon') this.moonGlobe ??= createGlobe(lunarSurface(), 168, true);
    const sphere = body.id === 'earth' ? this.earthGlobe : body.id === 'moon' ? this.moonGlobe : null;
    if (sphere) {
      c.drawImage(sphere(spin), x - radius, y - radius, 2 * radius, 2 * radius);
      c.restore();
      this.circle(centre, radius, 'transparent', body.id === 'earth' ? '#d7d4cd88' : '#e6e2d88c');
      return;
    }
    if (body.look === 'banded') {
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
    shade.addColorStop(0.44, '#12141b15');
    shade.addColorStop(0.85, '#06070ae6');
    this.circle(centre, radius, shade, '#e8e6e166');
    c.restore();
    if (body.rings) {
      c.strokeStyle = '#ecd6ae90';
      c.lineWidth = radius * 0.18;
      c.beginPath();
      c.ellipse(x, y, radius * 1.65, radius * 0.35, -0.3, 0, TAU);
      c.stroke();
    }
  }

  private drawBattle(s: FlightSnapshot) {
    const { ctx: c, width: w, height: h } = this;
    const panels = this.markers.panelBounds(w, h);
    const dial = this.mapRange ? { ...this.dial(), range: defaultRange / this.zoom, angle: this.heading } : undefined;
    const intensity = dial ? (this.autoRadar ? 1 : 1 - scaleBlend(dial.range, RADAR_EDGE, RADAR_EDGE * 1.6)) : 0;
    const frame = combatFrame(s, w, h, this.zoom, this.pan, this.formation, dial);
    const { base, project, ship, other, angle, local, scale, target } = frame;
    this.lastProjection = { ship: project(ship), scale, angle };
    const obstacles: Obstacle[] = [];
    c.clearRect(0, 0, w, h);
    this.hits.length = 0;
    if (intensity < 1) {
      c.save();
      c.globalAlpha = 1 - intensity;
      drawRangeRings(c, project(ship), scale, w, h, !s.salvo && !this.formation);
      c.restore();
    }
    for (const { body, position } of s.bodies) {
      const center = project(subtract(position, base));
      const [x, y] = center;
      const r = Math.max(dial ? 10 * (1 - intensity) : 0, body.radiusKm * scale);
      if (r < 3 || x < -r || x > w + r || y < -r || y > h + r || r > 4 * Math.max(w, h)) continue;
      this.globe(body, center, r, s.jd);
      if (x > 40 && x < w - 40 && y + r > 160) this.text(body.name, [x, y + r + 18]);
      obstacles.push({ x, y, radius: Math.min(r, 100) });
    }
    if (dial) {
      if (intensity > 0) {
        c.save();
        c.globalAlpha = intensity;
        const [x, y] = project(ship);
        drawRadar(c, s, { ...dial, x, y }, !this.reduced.matches);
        c.restore();
      }
      const course = s.course;
      if (!s.interceptDraft && this.layers.courses && course && (s.planning || s.phase !== 'arrived')) {
        // Keep the command ship's planned departure or remaining flight
        // visible in its local frame beneath the reports and ordnance.
        c.save();
        c.beginPath();
        c.arc(...project(ship), dial.radius + (1 - intensity) * Math.max(w, h), 0, TAU);
        c.clip();
        c.beginPath();
        c.moveTo(...project(ship));
        const [x, y, z] = subtract(s.bodies.find((b) => b.body.id === course.origin)!.position, base);
        for (const [i, sample] of course.samples.entries()) {
          if (sample.elapsed <= s.state.elapsed) continue;
          if (course.intercept) {
            const offset = subtract(sample.position, course.originPath[i]);
            c.lineTo(...project([offset[0] + x, offset[1] + y, offset[2] + z]));
          } else c.lineTo(...project(local ? subtract(sample.position, course.earthPath[i]) : sample.position));
        }
        c.strokeStyle = lilac + 'b0';
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }
    }
    if (s.formation) {
      const members = s.ships.filter((v) => v.fleet === s.formation!.id);
      const lead = project(subtract(members.find((v) => v.lead)!.position, base));
      for (const v of members) {
        const point = project(subtract(v.position, base));
        if (
          this.layers.defense &&
          v.id !== s.selected &&
          v.pd.ready &&
          v.pd.cover &&
          PD_RANGE * scale < 3 * Math.max(w, h)
        ) {
          c.setLineDash([5, 6]);
          this.circle(point, PD_RANGE * scale, v.colour + '0a', v.colour + 'a0');
          c.setLineDash([]);
        }
        if (!v.lead) this.line([lead, point], v.colour + 'b8', 1.5, [4, 4]);
      }
    }
    for (const patrol of s.patrols) {
      const points = patrol.map((n) =>
        project(
          chartPosition(
            s.hostiles.find((t) => t.number === n)!,
            local,
          ),
        ),
      );
      for (const point of points.slice(1)) this.line([points[0], point], '#ff757b8c', 1, [3, 4]);
    }
    if (target) {
      const point = project(other);
      if (s.salvo) {
        for (const member of s.salvo.members) {
          if (!member.included || member.distance > MISSILE_RANGE) continue;
          const vessel = s.ships.find((v) => v.id === member.id)!;
          this.line([project(subtract(vessel.position, base)), point], vessel.colour + 'cc', 1.4, [6, 6]);
        }
      } else this.line([project(ship), point], '#f59d8999', 1, [7, 6]);
      if (dial) this.circle(point, 12, '#ff838a22', target.live ? '#ff8b79' : '#ffc17c');
      else {
        this.circle(point, 29, 'transparent', '#ff7b6555');
        for (const sign of [-1, 1]) {
          this.line(
            [
              [point[0] + sign * 24, point[1]],
              [point[0] + sign * 36, point[1]],
            ],
            '#ff8b79',
          );
          this.line(
            [
              [point[0], point[1] + sign * 24],
              [point[0], point[1] + sign * 36],
            ],
            '#ff8b79',
          );
        }
      }
    }
    drawDefense(c, s, frame, this.layers.defense);
    drawMissiles(c, s, local, project, frame);
    this.drawMarkers(s, angle, base, local, project, obstacles, panels);
  }

  private draw() {
    const s = this.status;
    const { width: w, height: h, ctx: c } = this;
    const wide = this.mapRange ? !this.localMap : this.wide;
    if (!s || !w || !h || s.camera !== 'map') return;
    if (this.mapRange ? this.localMap : this.tactical || this.formation) {
      this.drawBattle(s);
      return;
    }
    const docked = s.phase === 'arrived' && !s.planning;
    // Once the ship is docked the station continues to move. Frame today's
    // positions, rather than the historical end of its last flight.
    const overview = this.overview && s.route.length > 0;
    const multi = overview || (wide && s.route.length > 1 && (!s.planning || s.appending));
    const course = multi || (docked && s.fleetTime > (s.course?.arrival ?? 0)) ? null : s.course;
    const body = (id: string) => s.bodies.find((site) => site.body.id === id)!;
    const origin = s.course?.origin ?? s.reference;
    const local = !wide && !overview && !this.sunFrame && moonPair(origin, s.target);
    const earth = body('earth').position;
    const base = local ? earth : zero;
    const start = course
      ? subtract(course.samples[0].position, local ? course.earthPath[0] : zero)
      : subtract(docked ? body(origin).position : s.state.position, base);
    const end = course
      ? subtract(course.samples.at(-1)!.position, local ? course.earthPath.at(-1)! : zero)
      : subtract(body(s.target).position, base);
    // Every stop shares one inertial projection. Use the longest leg to
    // orient closed routes whose first and last stops can be very close.
    let [dx, dy] = subtract(end, start);
    if (overview) {
      dx = dy = 0;
      for (const { course: leg } of s.route) {
        const [x, y] = subtract(leg.samples.at(-1)!.position, leg.samples[0].position);
        if (Math.hypot(x, y) > Math.hypot(dx, dy)) {
          dx = x;
          dy = y;
        }
      }
    }
    const narrow = w < 760;
    const low = h < 510;
    // Reserve room for the roster and inspector, including a halo for
    // displaced markers. Keep the same framing when a flight starts.
    const desktop = !wide && w >= 1080 && h >= 680;
    const sidePanel = !!this.panel && desktop;
    const centreX = w / 2 + (desktop ? (sidePanel ? -34 : 106) : low ? -114 : narrow ? -12 : 0);
    const compact = w <= 580 && !low;
    const centreY = h / 2 + (low ? 12 : compact ? -61 : desktop ? -39 : -23);
    const spanX = desktop
      ? w - (sidePanel ? 790 : 522)
      : Math.max(100, (w - (low ? 262 : 0)) * (narrow && !low ? 0.47 : 0.63));
    const spanY = desktop
      ? Math.max(92, (h - 495) * 0.63)
      : compact
        ? Math.max(55, (h - 500) * 0.78)
        : Math.max(75, (h - (low ? 120 : 278)) * 0.4);
    const angle = wide ? this.heading : Math.atan2(spanY, spanX) - Math.atan2(dy, dx);
    let extent = Math.max(1.75 * AU_KM, Math.hypot(...start) * 1.12, Math.hypot(...end) * 1.12);
    if (wide)
      for (const ship of s.ships) {
        if (!ship.hull) continue;
        extent = Math.max(extent, Math.hypot(...ship.position) * 1.12);
        const route = ship.id === s.selected && multi ? s.route : ship.route;
        for (const { course: leg } of route)
          extent = Math.max(extent, Math.hypot(...leg.samples.at(-1)!.position) * 1.12);
      }
    let fit = wide
      ? Math.min(w - (low ? 285 : 76), h - (low ? 98 : compact ? 365 : 256)) / (2 * extent)
      : Math.hypot(spanX, spanY) / Math.max(1, Math.hypot(dx, dy));
    let midX = wide ? 0 : (start[0] + end[0]) / 2;
    let midY = wide ? 0 : (start[1] + end[1]) / 2;
    const cached = this.framing;
    if (
      course &&
      !wide &&
      cached?.course === course &&
      cached.angle === angle &&
      cached.local === local &&
      cached.w === w &&
      cached.h === h &&
      cached.sidePanel === sidePanel
    ) {
      ({ fit, midX, midY } = cached);
    } else if ((course || overview) && !wide) {
      // A planet can sweep far outside the chord between launch and capture.
      // Fit all three paths in the rotated plane, once per chart projection.
      const c = Math.cos(angle),
        d = Math.sin(angle);
      let left = Infinity,
        right = -Infinity,
        bottom = Infinity,
        top = -Infinity;
      const include = (p: Vec3, i: number) => {
        const [x, y] = subtract(p, local && course ? course.earthPath[i] : zero);
        const u = x * c - y * d,
          v = x * d + y * c;
        left = Math.min(left, u);
        right = Math.max(right, u);
        bottom = Math.min(bottom, v);
        top = Math.max(top, v);
      };
      const includeLeg = (leg: Course) =>
        leg.samples.forEach((point, i) => {
          include(point.position, i);
          include(leg.originPath[i], i);
          include(leg.targetPath[i], i);
        });
      if (overview) {
        for (const leg of s.route) includeLeg(leg.course);
        include(s.state.position, 0);
      } else if (course) includeLeg(course);
      const u = (left + right) / 2,
        v = (bottom + top) / 2;
      midX = u * c + v * d;
      midY = v * c - u * d;
      const usableWidth = desktop ? spanX : w - (low ? 390 : compact ? 137 : 175);
      const usableHeight = h - (low ? 194 : compact ? 505 : desktop ? 498 : 390);
      fit = Math.min(fit, Math.max(115, usableWidth) / (right - left), Math.max(55, usableHeight) / (top - bottom));
      if (course) this.framing = { course, angle, local, w, h, sidePanel, fit, midX, midY };
    }
    const dial = this.mapRange ? this.dial() : undefined;
    if (dial) {
      const follow = 1 - solarWeight(defaultRange / this.zoom, Math.hypot(...s.state.position));
      midX = s.state.position[0] * follow;
      midY = s.state.position[1] * follow;
      fit = dial.radius / defaultRange;
    }
    const scale = fit * this.zoom;
    const cos = Math.cos(angle) * scale;
    const sin = Math.sin(angle) * scale;
    const x0 = (dial?.x ?? w / 2 + (centreX - w / 2) * this.zoom) + this.pan[0];
    const y0 = (dial?.y ?? h / 2 + (centreY - h / 2) * this.zoom) + this.pan[1];
    const project = ([x, y]: Vec3): Point => [
      x0 + (x - midX) * cos - (y - midY) * sin,
      y0 - (x - midX) * sin - (y - midY) * cos,
    ];
    this.lastProjection = { ship: project(subtract(s.state.position, base)), scale, angle };
    c.clearRect(0, 0, w, h);
    this.hits.length = 0;
    const grid = Math.pow(10, Math.floor(Math.log10(95 / scale)));
    const pitch = grid * scale * (grid * scale < 35 ? 5 : 1);
    const anchor = project(overview ? s.route[0].course.samples[0].position : start);
    for (let x = anchor[0] % pitch; x < w; x += pitch)
      this.line(
        [
          [x, 0],
          [x, h],
        ],
        '#c5c2bb0c',
      );
    for (let y = anchor[1] % pitch; y < h; y += pitch)
      this.line(
        [
          [0, y],
          [w, y],
        ],
        '#c5c2bb0c',
      );
    for (const { body: b } of s.bodies) {
      if (!this.layers.orbits || (b.id === 'moon') !== local || b.orbit!.a * AU_KM * scale > 12 * w) continue;
      if (!this.orbits.has(b.id)) this.orbits.set(b.id, orbit(b, s.jd));
      this.line(this.orbits.get(b.id)!.map(project), '#a4a8af3d', 1);
    }
    const obstacles: Obstacle[] = [];
    if (!local) {
      const sun = project(zero);
      obstacles.push({ x: sun[0], y: sun[1], radius: 13 });
      this.circle(sun, 17, '#ffb33918');
      this.circle(sun, 10, '#ffc35d88');
      this.circle(sun, 7, '#fff1b2');
      this.text('Sun', [sun[0], sun[1] + 26]);
    }
    // A solved path is immutable. Reuse its screen coordinates until the
    // projection changes, including while other ships are moving.
    const key = [local, cos, sin, ...project(zero)].join();
    const projected = (p: Course) => {
      let cached = this.paths.get(p);
      if (cached?.key !== key) {
        const points = p.samples.map((point, i) =>
          project(local ? subtract(point.position, p.earthPath[i]) : point.position),
        );
        cached = { key, points };
        this.paths.set(p, cached);
      }
      return cached;
    };
    if (this.layers.courses && wide) {
      for (const result of Object.values(s.options)) {
        if ('course' in result && result.course !== course)
          this.line(projected(result.course).points, '#cac6bf75', 1.25, [4, 6]);
      }
    }
    // Committed orders of other ships use their hull colours. Dashed cyan
    // paths above are only suggestions for the selected ship.
    for (const ship of s.ships) {
      if (!this.layers.courses || ship.id === s.selected || !ship.course || ship.phase === 'arrived') continue;
      if (ship.fleet && (!ship.lead || ship.fleet === s.formation?.id)) continue;
      for (const { course: leg } of ship.route.slice(ship.legIndex)) {
        const { points } = projected(leg);
        this.line(points, ship.colour + '24', 5);
        this.line(points, ship.colour + 'bb', 1.5);
      }
    }
    if (this.panel === 'sensors' && !s.preview && !s.appending) {
      const centre = project(subtract(s.state.position, base));
      c.setLineDash([5, 6]);
      for (const [range, colour] of [
        [QUIET_RANGE, silver],
        [PULSE_RANGE, lilac],
      ] as const) {
        const radius = range * scale;
        if (radius > 4 && radius < 3 * Math.max(w, h)) this.circle(centre, radius, colour + '07', colour + '85');
      }
      c.setLineDash([]);
      for (const contact of s.sensors.contacts) {
        const fix = project(subtract(contact.position, base));
        const colour = contact.source === 'Pulse' ? gold : contact.source === 'Echo' ? lilac : '#79e6bc';
        this.circle(fix, 13, 'transparent', colour);
        this.circle(fix, 3, colour);
      }
    }
    if (this.layers.courses && multi) {
      for (const [index, { course: leg }] of s.route.entries()) {
        const { points } = projected(leg);
        const colour = leg.arrival <= s.fleetTime ? grey : index === s.legIndex ? lilac : silver;
        if (!wide) {
          this.line(leg.originPath.map(project), silver + '55', 1, [4, 5]);
          this.line(leg.targetPath.map(project), gold + '77', 1, [4, 5]);
        }
        this.line(points, colour + '23', 8);
        this.line(points, colour, 2, s.appending && index === s.legIndex ? [7, 5] : []);
        const i = leg.samples.findIndex((sample) => sample.elapsed >= (leg.departure + leg.arrival) / 2);
        this.arrow(points[i - 1], points[i], colour);
      }
    }
    let futureOrigin: Point | undefined;
    let launch: Point | undefined;
    let intercept: Point | undefined;
    if (this.layers.courses && course) {
      const path = projected(course);
      const { points } = path;
      const cutoff = course.samples.findIndex((sample) => sample.elapsed >= course.cutoff - 1e-6);
      const brake = course.samples.findIndex((sample) => sample.elapsed >= course.brake - 1e-6);
      const depart = course.samples.findIndex((sample) => sample.elapsed >= course.departure);
      const track = (trajectory: Vec3[]) =>
        trajectory.map((p, i) => project(subtract(p, local && course ? course.earthPath[i] : zero)));
      const sourceTrack = (path.origin ??= track(course.originPath));
      const targetTrack = (path.target ??= track(course.targetPath));
      this.line(sourceTrack, silver + 'bd', 1.7, [5, 5]);
      this.line(targetTrack, gold + 'd0', 1.7, [5, 5]);
      futureOrigin = sourceTrack.at(-1);
      if (!wide && futureOrigin) obstacles.push({ x: futureOrigin[0], y: futureOrigin[1], radius: 12 });
      launch = points[depart];
      this.circle(targetTrack[0], 4, '#0c0d10', gold);
      this.line(points.slice(0, depart + 1), grey, 1.5, [3, 4]);
      for (const [segment, colour] of [
        [points.slice(depart, cutoff + 1), silver],
        [points.slice(cutoff, brake + 1), lilac],
        [points.slice(brake), gold],
      ] as const) {
        this.line(segment, colour + '19', 9);
        this.line(segment, colour + '38', 4.5);
        this.line(segment, colour, 1.8);
      }
      if (!s.planning || s.preview) {
        const past = course.samples.findIndex((sample) => sample.elapsed > s.state.elapsed);
        const flown = points.slice(0, past < 0 ? points.length : past);
        flown.push(project(subtract(s.state.position, base)));
        this.line(flown, '#f8f7f5', 2);
      }
      intercept = project(end);
      if (!wide) {
        // Arrowheads follow the actual velocity even while the engine points backwards.
        for (const fraction of [0.26, 0.73]) {
          const i = course.samples.findIndex(
            (p) => p.elapsed >= course.departure + fraction * (course.arrival - course.departure),
          );
          this.arrow(points[i - 1], points[i], lilac);
        }
      }
    }
    const mainRadius = low ? 17 : narrow ? (h > 740 ? 25 : 20) : Math.min(61, w * 0.041, h * 0.067);
    const lunarFrame = !wide && !overview && this.sunFrame && moonPair(origin, s.target);
    const moon = body('moon').position;
    const pairDistance = Math.hypot(moon[0] - earth[0], moon[1] - earth[1]) * scale;
    const hiddenSatellite = !overview && !wide && (s.target === 'moon' || origin === 'moon') ? 'earth' : 'moon';
    for (const { body: b, position } of s.bodies) {
      if (
        (local && !['moon', 'earth'].includes(b.id)) ||
        (!local && !lunarFrame && b.id === hiddenSatellite && scale * 385000 < 27)
      )
        continue;
      const centre = project(subtract(position, base));
      if (
        overview &&
        (w < 370 || low) &&
        !s.route.some(({ course }) => course.target === b.id || course.origin === b.id)
      )
        continue;
      const [x, y] = centre;
      if (x < -100 || x > w + 100 || y < -100 || y > h + 100) continue;
      if (!wide && b.id !== s.target && b.id !== origin && (x < 32 || x > w - 32 || y < 62 || (x < 240 && y < 155)))
        continue;
      const selected = b.id === s.target && (s.planning || s.phase !== 'parked');
      const source = b.id === origin;
      const important = !wide && !overview && (selected || source);
      const paired = lunarFrame && important;
      const symbol = paired ? Math.min(mainRadius, Math.max(7, pairDistance * 0.36)) : mainRadius;
      const radius = important
        ? symbol * (b.id === 'moon' ? 0.69 : 1)
        : Math.max(dial ? b.radiusKm * scale : 0, selected || source ? 11 : 7);
      if (selected || (source && !wide)) {
        c.setLineDash([2, 4]);
        this.circle(centre, radius + 10, 'transparent', selected ? gold : silver);
        c.setLineDash([]);
      }
      obstacles.push({ x, y, radius: radius + 5 });
      this.globe(b, centre, radius, s.jd);
      const above = paired
        ? y < project(b.id === 'moon' ? earth : moon)[1]
        : selected && !wide && (!compact || h > 740);
      obstacles.push({ x, y: y + (above ? -radius - 24 : radius + 23), radius: 14 });
      const name =
        overview &&
        b.id === 'earth' &&
        scale * 385000 < 27 &&
        s.route.some(({ course }) => course.target === 'moon' || course.origin === 'moon')
          ? 'Earth / Moon'
          : b.name;
      this.text(name, [x, y + (above ? -radius - 19 : radius + 28)], selected ? '#ffcc95' : '#efeeea', important);
      if (b.id !== s.reference) this.hits.push({ centre, id: b.id, radius: Math.max(22, radius + 12) });
    }
    if (intercept && !wide && (s.planning || s.phase !== 'arrived')) {
      const [x, y] = intercept;
      // The enlarged planet symbols often hide the projected arrival point.
      this.circle(intercept, 7, '#07080a88', gold);
      this.circle(intercept, 2.5, gold);
      if (!course?.intercept && narrow && !low && h > 620) {
        const target = project(subtract(body(s.target).position, base));
        if (Math.hypot(x - target[0], y - target[1]) > 60)
          this.text(body(s.target).body.name + ' at ETA', [x, y + (target[1] > y ? -16 : 24)], gold);
      }
      if (!narrow && !low) {
        const direction = y > 260 ? -1 : 1;
        const edge = x + (x > w - 208 || sidePanel ? -1 : 1) * 68;
        const labelY = y + direction * 52;
        this.circle(intercept, 13, 'transparent', gold + '80');
        this.line(
          [
            [x, y + direction * 14],
            [x, labelY - direction * 10],
            [edge, labelY - direction * 10],
          ],
          gold + '8c',
        );
        this.text(course?.intercept ? 'PASS H' + course.intercept.number : 'RENDEZVOUS', [edge, labelY + 4], gold);
        obstacles.push({ x: edge, y: labelY, radius: 36 });
      }
    }
    if (launch && futureOrigin && course) {
      const now = project(subtract(body(origin).position, base));
      if (Math.hypot(now[0] - launch[0], now[1] - launch[1]) > mainRadius + 12) this.circle(launch, 5, '#101115', silver);
      if (Math.hypot(now[0] - futureOrigin[0], now[1] - futureOrigin[1]) > mainRadius + 14) {
        this.circle(futureOrigin, 8, '#14161a', silver);
        this.circle(futureOrigin, 3, silver);
        if (!wide && !low && h > 620) {
          const y = futureOrigin[1] + (now[1] > futureOrigin[1] ? -16 : 24);
          this.text(body(origin).body.name + ' at ETA', [futureOrigin[0], y], silver);
          obstacles.push({ x: futureOrigin[0], y: y - 5, radius: 20 });
        }
      }
    }
    const panels = this.markers.panelBounds(w, h);
    if (this.layers.courses && multi) {
      // Keep short lunar legs and repeat visits identifiable at solar-system scale.

      for (const [i, { course: leg, refuel }] of s.route.entries()) {
        const stop = project(leg.samples.at(-1)!.position);
        if (stop[0] < 0 || stop[0] > w || stop[1] < 0 || stop[1] > h) continue;
        const colour = refuel ? '#82f0bd' : i === s.legIndex ? lilac : silver;
        const tag = placeMarker(stop, obstacles, w, h, panels, i + 1);
        const [x, y] = tag;
        this.line([stop, tag], colour + '99', 1);
        this.circle(stop, 3, colour);
        this.circle(tag, 11, '#101115', colour);
        this.text(String(i + 1), [x, y + 4], colour);
        const label = body(leg.target).body.name + (refuel ? ' +' : '');
        this.text(label, [x, y + 26], colour);
        obstacles.push({ x, y, radius: 14 }, { x, y: y + 22, radius: 23 });
      }
    }
    drawMissiles(c, s, local, project);
    this.drawMarkers(s, angle, base, local, project, obstacles, panels);
    if ((compact && h < 640) || (low && h <= 360)) return;
    const bar = compact && pitch > 90 ? pitch / 2 : pitch;
    const scaleX = low ? 75 : compact ? (this.mapRange ? 18 : w - Math.max(bar, 65) - (h < 680 ? 65 : 20)) : 25;
    const scaleY = h - (low ? 22 : compact ? 267 : w < 1050 ? 215 : 36);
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

  private drawMarkers(
    s: FlightSnapshot,
    angle: number,
    base: Vec3,
    local: boolean,
    project: (p: Vec3) => Point,
    obstacles: Obstacle[],
    panels: DOMRect[],
  ) {
    const { width: w, height: h } = this;
    this.probe.begin();
    if (!s.preview && !s.appending) {
      const fix = (sample: Fix) => project(local ? subtract(sample.position, sample.earthAtFix) : sample.position);
      if (this.layers.friendly)
        for (const ship of s.ships) {
          if (ship.hull)
            drawTrail(
              this.ctx,
              ship.trail,
              s.fleetTime,
              this.layers.duration,
              fix,
              ship.colour,
              ship.id === s.selected,
              this.probe,
              ship.name,
            );
        }
      if (this.layers.contacts)
        for (const contact of s.observations) {
          drawTrail(
            this.ctx,
            contact.trail,
            s.fleetTime,
            this.layers.duration,
            fix,
            contact.hull ? '#ff737c' : gold,
            contact.number === s.combat.target,
            this.probe,
            'H' + contact.number,
          );
        }
    }
    drawForecast(this.ctx, s, base, project, this.layers.predictions);
    this.probe.show();
    const clusters =
      this.mapRange && !this.localMap
        ? fleetClusters(
            s.ships
              .filter((ship) => ship.hull)
              .map((ship) => ({ id: ship.id, point: project(subtract(ship.position, base)) })),
            s.selected,
            s.hostiles
              .filter((t) => t.live)
              .map((t) => ({ number: t.number, point: project(chartPosition(t, local)) })),
          )
        : undefined;
    this.markers.draw(
      s,
      this.tactical && !!s.salvo,
      this.localMap,
      angle,
      w,
      h,
      obstacles,
      panels,
      (ship) => project(subtract(ship.position, base)),
      (actual, display, colour) => {
        this.line([actual, display], colour + 'a6', 1);
        this.circle(actual, 2.5, colour);
      },
      !!this.destination,
      clusters?.groups,
      this.layers.models,
    );
    // No hostile ephemeris is available to this chart. Forecasts must
    // never imply that we know where a patrol will be in the future.
    this.contactPoints.clear();
    const contacts =
      s.preview || s.appending
        ? []
        : this.formation || this.localMap
          ? s.hostiles.filter((track) => {
              const [x, y] = project(chartPosition(track, local));
              return (this.mapRange && track.number === s.combat.target) || (x >= 0 && x <= w && y >= 0 && y <= h);
            })
          : clusters
            ? s.hostiles.filter((t) => !clusters.merged.has(t.number))
            : s.hostiles;
    this.markers.drawContacts(
      contacts,
      s.observations,
      this.layers.models,
      this.tactical ? s.combat.target : null,
      this.localMap,
      s.fleetTime,
      w,
      h,
      obstacles,
      panels,
      (track) => {
        const point = project(chartPosition(track, local));
        this.contactPoints.set(track.number, point);
        return point;
      },
      (actual, display, colour) => {
        this.line([actual, display], colour + 'aa', 1, this.localMap ? [] : [3, 3]);
        if (this.localMap) {
          this.ctx.save();
          this.ctx.translate(...actual);
          this.ctx.rotate(Math.PI / 4);
          this.ctx.fillStyle = colour;
          this.ctx.fillRect(-4, -4, 8, 8);
          this.ctx.strokeStyle = '#120c19';
          this.ctx.strokeRect(-4, -4, 8, 8);
          this.ctx.restore();
        } else this.circle(actual, 3, colour, '#0f1115');
      },
    );
  }
}
