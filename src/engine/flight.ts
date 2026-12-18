import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
} from 'three';

import { AU_KM } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { StarSystem } from '../lib/astro/types';
import {
  type Control,
  FlightSimulation,
  FORECAST_STEPS,
  type Prediction,
  TRAIL_POINTS,
} from '../lib/flight/simulation';

export interface FlightSnapshot extends ReturnType<FlightSimulation['telemetry']> {
  reference: string;
  following: boolean;
  forecast: { impact: string | null; seconds: number };
}

export interface FlightControls {
  hold(control: Control, down: boolean): void;
  release(): void;
  pause(): void;
  togglePrograde(): void;
  setThrottle(value: number): void;
  setRate(rate: number): void;
  follow(): void;
  restart(id?: string): void;
  exit(): void;
}

/** Faceted shuttle with a dorsal canopy, swept wings, twin nacelles and reversible plumes. */
function makeShip() {
  const ship = new Group();
  const plumes = new Group();
  const material = (color: number) => new MeshBasicMaterial({ color, side: DoubleSide });
  const hull = material(0xf1f6fc);
  const shaded = material(0x9caec9);
  const trim = material(0x25354b);
  const glass = material(0x32d4ff);
  const flame = material(0x68ecff);
  const box = new BoxGeometry();
  const cone = new ConeGeometry(1, 1, 10);
  const facet = (m: MeshBasicMaterial, ...corners: Vec3[]) => {
    const geom = new BufferGeometry();
    geom.setAttribute('position', new BufferAttribute(new Float32Array(corners.flat()), 3));
    ship.add(new Mesh(geom, m));
  };
  const nose: Vec3 = [1.22, 0, 0];
  const spine: Vec3 = [-0.78, 0, 0.32];
  const keel: Vec3 = [-0.78, 0, -0.15];
  for (const sign of [-1, 1]) {
    const side: Vec3 = [-0.78, 0.35 * sign, 0];
    const wing: Vec3 = [-0.98, 0.86 * sign, -0.03];
    facet(sign > 0 ? hull : shaded, nose, spine, side);
    facet(shaded, nose, side, keel);
    facet(trim, side, spine, keel);
    facet(hull, [0.61, 0, 0], wing, [-0.61, 0, -0.06]);
    facet(trim, [-0.12, 0.4 * sign, 0.05], wing, [-0.76, 0.46 * sign, 0.04]);
    facet(glass, [0.7, 0, 0.1], [-0.1, 0, 0.32], [-0.24, 0.17 * sign, 0.15]);
    const pod = new Mesh(box, shaded);
    pod.scale.set(0.82, 0.135, 0.19);
    pod.position.set(-0.51, 0.4 * sign, 0.05);
    ship.add(pod);
    const jet = new Mesh(cone, flame);
    jet.position.y = sign * 0.4;
    plumes.add(jet);
  }
  ship.add(plumes);
  return { ship, plumes };
}

function pathLine(forecast: boolean) {
  const geometry = new BufferGeometry();
  const size = (forecast ? FORECAST_STEPS : TRAIL_POINTS) + 1;
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(size * 3), 3));
  if (forecast) geometry.setAttribute('lineDistance', new BufferAttribute(new Float32Array(size), 1));
  const line = new Line(
    geometry,
    forecast
      ? new LineDashedMaterial({ color: 0x75e7ff, transparent: true, opacity: 0.96 })
      : new LineBasicMaterial({ color: 0xffc473 }),
  );
  line.frustumCulled = false;
  return line;
}

function setPoints(line: Line, points: Vec3[]) {
  const attr = line.geometry.getAttribute('position') as BufferAttribute;
  const distances = line.geometry.getAttribute('lineDistance');
  let length = 0;
  points.forEach((point, i) => {
    attr.setXYZ(i, ...point);
    if (distances && i > 0) {
      const prev = points[i - 1];
      length += Math.hypot(point[0] - prev[0], point[1] - prev[1], point[2] - prev[2]);
      distances.setX(i, length);
    }
  });
  if (distances) distances.needsUpdate = true;
  attr.needsUpdate = true;
  line.geometry.setDrawRange(0, points.length);
}

/** The local group has kilometre units and moves with the reference body. */
export class FlightLayer {
  readonly group = new Group();
  readonly simulation: FlightSimulation;
  following = false;
  private readonly craft = makeShip();
  private readonly past = pathLine(false);
  private readonly future = pathLine(true);
  private readonly hit = new Mesh(new SphereGeometry(1, 16, 8), new MeshBasicMaterial({ color: 0xff644c }));
  private prediction: Prediction;
  private lastPrediction = -Infinity;
  private lastElapsed = -1;

  constructor(system: StarSystem, id: string, jd: number) {
    this.simulation = new FlightSimulation(system, id, jd);
    this.group.scale.setScalar(1 / AU_KM);
    this.group.add(this.past, this.future, this.craft.ship, this.hit);
    this.prediction = this.simulation.predict();
    setPoints(this.future, this.prediction.points);
  }

  update(now: number, kmPerPixel: number) {
    const sim = this.simulation;
    const pos = sim.relativePosition();
    const { ship, plumes } = this.craft;
    ship.position.set(...pos);
    ship.rotation.z = sim.heading;
    ship.scale.setScalar(23 * kmPerPixel);
    plumes.visible = sim.burn !== 0;
    for (const jet of plumes.children) {
      const len = (0.28 + 1.65 * Math.abs(sim.burn)) * (1 + 0.1 * Math.sin(now / 34));
      jet.scale.set(0.1, len, 0.1);
      jet.rotation.z = (Math.sign(sim.burn) * Math.PI) / 2;
      jet.position.x = sim.burn > 0 ? -0.92 - len / 2 : -0.1 + len / 2;
    }
    const changed = this.lastElapsed !== sim.state.elapsed;
    if (
      changed &&
      (now - this.lastPrediction > 125 ||
        sim.state.elapsed - this.lastElapsed > sim.period / FORECAST_STEPS ||
        sim.paused ||
        sim.state.impact)
    ) {
      this.lastPrediction = now;
      this.lastElapsed = sim.state.elapsed;
      this.prediction = sim.predict();
      setPoints(this.future, this.prediction.points);
    }
    // Keep both paths attached to the craft between prediction refreshes.
    const start = this.future.geometry.getAttribute('position');
    start.setXYZ(0, ...pos);
    start.needsUpdate = true;
    setPoints(this.past, [...sim.trail, pos]);
    const mat = this.future.material as LineDashedMaterial;
    mat.dashSize = 9 * kmPerPixel;
    mat.gapSize = 5 * kmPerPixel;
    mat.color.set(this.prediction.impact ? 0xff8971 : 0x75e7ff);
    this.hit.visible = !!this.prediction.impact;
    this.hit.position.set(...this.prediction.points.at(-1)!);
    this.hit.scale.setScalar(5 * kmPerPixel);
  }

  snapshot(): FlightSnapshot {
    const { impact, seconds } = this.prediction;
    return {
      ...this.simulation.telemetry(),
      reference: this.simulation.reference.id,
      following: this.following,
      forecast: { impact, seconds },
    };
  }

  dispose() {
    this.group.removeFromParent();
    const resources = new Set<{ dispose(): void }>();
    this.group.traverse((obj) => {
      if (obj instanceof Mesh || obj instanceof Line) {
        resources.add(obj.geometry);
        resources.add(obj.material);
      }
    });
    for (const res of resources) res.dispose();
  }
}
