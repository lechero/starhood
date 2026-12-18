import { BufferAttribute, BufferGeometry, Color, LineBasicMaterial, LineSegments } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { runs, type Fix, type Trail } from '../lib/flight/history';
import { forecastPath, type Prediction } from '../lib/flight/prediction';
import { subtract } from '../lib/flight/propagator';
import type { ViewLayers } from './view-layers';

// One disconnected line batch lets a contact disappear and return without
// a spurious chord through unobserved space. Coordinates match FlightLayer.
export class OrbitTrails {
  readonly lines = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.88 }),
  );
  private xyz: number[] = [];
  private rgb: number[] = [];
  private readonly colour = new Color();
  constructor() {
    this.lines.frustumCulled = false;
  }
  start() {
    this.xyz.length = this.rgb.length = 0;
  }
  add(trail: Trail | undefined, now: number, options: ViewLayers, project: (fix: Fix) => Vec3, tint: string) {
    if (!trail) return;
    const c = this.colour.set(tint);
    for (const run of runs(trail, now, options.duration)) {
      let prev = project(run[0]);
      for (let i = 1; i < run.length; i++) {
        const point = project(run[i]);
        const fade = 0.13 + 0.87 * (i / run.length) * (1 - (now - run[i].time) / options.duration);
        this.xyz.push(...prev, ...point);
        for (let j = 0; j < 2; j++) this.rgb.push(c.r * fade, c.g * fade, c.b * fade);
        prev = point;
      }
    }
  }
  forecast(motion: Prediction, seconds: number, radius: number, pixel: number) {
    const points = forecastPath(motion, seconds, 48);
    const tint = '#ffcd76';
    const c = this.colour.set(tint);
    for (let i = 1; i < points.length; i++) {
      if (Math.hypot(...points[i]) <= radius) return;
      if (i % 2 === 0) continue;
      this.xyz.push(...points[i - 1], ...points[i]);
      this.rgb.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    this.marker(points.at(-1)!, 6 * pixel, tint);
  }
  marker(p: Vec3, r: number, tint: string) {
    const c = this.colour.set(tint);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2,
        b = a + Math.PI / 2;
      for (const angle of [a, b]) {
        this.xyz.push(p[0] + r * Math.cos(angle), p[1] + r * Math.sin(angle), p[2]);
        this.rgb.push(c.r, c.g, c.b);
      }
    }
  }
  finish() {
    this.lines.visible = !!this.xyz.length;
    if (!this.lines.visible) return;
    const geometry = this.lines.geometry;
    if ((geometry.getAttribute('position')?.array.length ?? 0) < this.xyz.length) {
      geometry.dispose();
      const capacity = 3 * Math.max(256, 2 ** Math.ceil(Math.log2(this.xyz.length / 3)));
      for (const name of ['position', 'color'])
        geometry.setAttribute(name, new BufferAttribute(new Float32Array(capacity), 3));
    }
    for (const name of ['position', 'color']) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.set(name === 'position' ? this.xyz : this.rgb);
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.xyz.length);
      attribute.needsUpdate = true;
    }
    geometry.setDrawRange(0, this.xyz.length / 3);
  }
}

// The frame translates with Earth near the lunar system. In interplanetary
// space retain the measured inertial position and subtract today's origin.
export function orbitProjection(origin: Vec3, earth: Vec3, local: boolean) {
  const offset = subtract(earth, origin);
  return (fix: Fix): Vec3 =>
    local
      ? [
          fix.position[0] - fix.earthAtFix[0] + offset[0],
          fix.position[1] - fix.earthAtFix[1] + offset[1],
          fix.position[2] - fix.earthAtFix[2] + offset[2],
        ]
      : subtract(fix.position, origin);
}
