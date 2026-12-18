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
  Vector3,
  type PerspectiveCamera,
} from 'three';

import type { OrbitInput } from './camera';
import { FlightMarker, type FlightCamera, LunarGuidance } from './guidance';
import type { LunarPlan } from '../lib/flight/lunar';
import { AU_KM } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { StarSystem } from '../lib/astro/types';
import { type Control, FORECAST_STEPS, TRAIL_POINTS } from '../lib/flight/controls';
import { FlightSimulation, type Prediction } from '../lib/flight/simulation';

export interface FlightSnapshot extends ReturnType<FlightSimulation['telemetry']> {
  reference: string;
  camera: FlightCamera;
  moon: ReturnType<LunarGuidance['snapshot']>;
  forecast: { impact: string | null; seconds: number };
}

export interface FlightControls {
  hold(control: Control, down: boolean): void;
  release(): void;
  pause(): void;
  togglePrograde(): void;
  setThrottle(value: number): void;
  setRate(rate: number): void;
  camera(view: FlightCamera): void;
  planMoon(days: number): void;
  execute(): void;
  cancelPlan(keepTarget: boolean): void;
  restart(id?: string): void;
  suspend(): void;
  resume(): void;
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

function pathLine(forecast: boolean, capacity?: number) {
  const geometry = new BufferGeometry();
  const size = capacity ?? (forecast ? FORECAST_STEPS : TRAIL_POINTS) + 1;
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
  camera: FlightCamera = 'orbit';
  readonly guidance: LunarGuidance;
  private readonly route = pathLine(false, 600);
  private readonly moonPath = pathLine(true, 600);
  private lastPlan: LunarPlan | null = null;
  private readonly target: FlightMarker;
  private readonly pass: FlightMarker;
  private readonly earth: FlightMarker;
  private readonly origin: Vec3 = [0, 0, 0];
  private readonly craft = makeShip();
  private readonly past = pathLine(false);
  private readonly future = pathLine(true);
  private readonly hit = new Mesh(new SphereGeometry(1, 16, 8), new MeshBasicMaterial({ color: 0xff644c }));
  private prediction: Prediction;
  private lastPrediction = -Infinity;
  private lastElapsed = -1;

  constructor(
    system: StarSystem,
    id: string,
    jd: number,
    private readonly input: OrbitInput,
    labels: HTMLElement,
    wake: () => void,
  ) {
    this.simulation = new FlightSimulation(system, id, jd);
    this.guidance = new LunarGuidance(this.simulation, wake);
    this.target = new FlightMarker(labels, 'Moon', 'moon');
    this.pass = new FlightMarker(labels, 'Flyby', 'flyby');
    this.earth = new FlightMarker(labels, 'Earth', 'earth');
    this.group.scale.setScalar(1 / AU_KM);
    (this.route.material as LineBasicMaterial).color.set(0xcaacff);
    this.group.add(this.route, this.moonPath);
    this.setCamera('orbit');
    this.group.add(this.past, this.future, this.craft.ship, this.hit);
    this.prediction = this.simulation.predict();
    setPoints(this.future, this.prediction.points);
  }

  setCamera(mode: FlightCamera) {
    if ((mode === 'route' || mode === 'flyby') && !this.guidance.targeted) return;
    this.lastElapsed = -1;
    this.camera = mode;
    this.input.minDistance = 1e-12;
    this.input.maxDistance = 150;
    this.input.zoomSpeed = 1;
    const radius = this.simulation.launchRadius;
    if (mode === 'flyby') {
      const [x, y, z] = this.simulation.moonRelative();
      this.input.setAngles(Math.PI / 2 - Math.atan2(y, x), Math.abs(z) > Math.hypot(x, y) ? 1.15 : 0.6);
      this.input.setDistance((2.4 * this.simulation.launchRadius) / AU_KM);
    } else if (mode === 'route') {
      const [x, y] = this.guidance.position;
      this.input.setAngles(2.28 - Math.atan2(y, x), 0.23);
      this.input.setDistance(970000 / AU_KM);
    } else if (mode === 'chase') {
      this.input.setAngles(-0.54, 1.14);
      this.input.setDistance((0.78 * radius) / AU_KM);
    } else {
      this.input.setAngles(Math.PI / 2, 0.48);
      this.input.setDistance((3.75 * radius) / AU_KM);
    }
  }

  /** Compute the target in the same Earth-relative frame as the predicted path. */
  frameDistance(screenFit: number) {
    const pos = this.simulation.relativePosition();
    if (this.camera === 'chase') {
      const ahead = this.simulation.attitude.forward;
      for (let i = 0; i < 3; i++)
        this.origin[i] = pos[i] + ahead.getComponent(i) * this.input.distance * AU_KM * 0.1 * screenFit;
      return this.input.distance;
    }
    if (this.camera === 'flyby') {
      const moon = this.guidance.position;
      for (let i = 0; i < 3; i++) this.origin[i] = (moon[i] + pos[i]) * 0.5;
      const separation = Math.hypot(...this.simulation.moonRelative());
      return (this.input.distance * Math.max(5500, separation)) / (this.simulation.launchRadius * screenFit);
    }
    if (this.camera === 'route') {
      const moon = this.guidance.position;
      const end = this.guidance.plan?.moonPath.at(-1) ?? moon;
      for (let i = 0; i < 3; i++) this.origin[i] = (moon[i] + end[i]) * 0.25;
      return this.input.distance / screenFit;
    }
    this.origin.fill(0);
    return (this.input.distance * Math.max(1, Math.hypot(...pos) / this.simulation.launchRadius)) / screenFit;
  }

  offsetTarget(target: number[]) {
    for (let i = 0; i < 3; i++) target[i] += this.origin[i] / AU_KM;
  }

  /** Rotate the behind-and-above camera boom and its up vector with the craft.
   * Then transform from the Z-up simulation to the Y-up scene. */
  chase(camera: PerspectiveCamera) {
    const { polar, azimuth } = this.input;
    const q = this.simulation.attitude.orientation;
    const offset = new Vector3(
      -Math.sin(polar) * Math.cos(azimuth),
      Math.sin(polar) * Math.sin(azimuth),
      Math.cos(polar),
    ).applyQuaternion(q);
    const up = new Vector3(0, 0, 1).applyQuaternion(q);
    camera.position.set(offset.x, offset.z, -offset.y);
    camera.up.set(up.x, up.z, -up.y);
  }

  private updateGuidance(
    camera: PerspectiveCamera,
    width: number,
    height: number,
    distance: number,
    kmPerPixel: number,
  ) {
    const { plan, targeted } = this.guidance;
    const route = this.camera === 'route';
    const resolved = targeted && Math.hypot(...this.simulation.moonRelative()) < 70000;
    this.target.place(
      targeted && this.camera !== 'flyby' ? this.guidance.position : null,
      this.origin,
      distance,
      camera,
      width,
      height,
    );
    this.pass.place(
      route && plan && !resolved ? plan.path.at(-1)! : null,
      this.origin,
      distance,
      camera,
      width,
      height,
    );
    this.earth.place(route ? [0, 0, 0] : null, this.origin, distance, camera, width, height);
    this.route.visible = this.moonPath.visible = !!plan && route;
    if (plan && this.lastPlan !== plan) {
      setPoints(this.route, plan.path);
      setPoints(this.moonPath, plan.moonPath);
    }
    this.lastPlan = plan;
    const mat = this.moonPath.material as LineDashedMaterial;
    mat.color.set(0xced8ed);
    mat.dashSize = 4 * kmPerPixel;
    mat.gapSize = 6 * kmPerPixel;
  }

  update(now: number, kmPerPixel: number, camera: PerspectiveCamera, width: number, height: number, distance: number) {
    this.updateGuidance(camera, width, height, distance, kmPerPixel);
    const sim = this.simulation;
    const pos = sim.relativePosition();
    const { ship, plumes } = this.craft;
    ship.position.set(...pos);
    ship.quaternion.copy(sim.attitude.orientation);
    const size = this.camera === 'chase' ? Math.min(93, width * 0.135) : this.camera === 'route' ? 10 : 23;
    ship.scale.setScalar(size * kmPerPixel);
    plumes.visible = sim.burn !== 0;
    for (const jet of plumes.children) {
      const len = (0.28 + 1.65 * Math.abs(sim.burn)) * (1 + 0.1 * Math.sin(now / 34));
      jet.scale.set(0.1, len, 0.1);
      jet.rotation.z = (Math.sign(sim.burn) * Math.PI) / 2;
      jet.position.x = sim.burn > 0 ? -0.92 - len / 2 : -0.1 + len / 2;
    }
    const lunar = this.camera === 'flyby';
    const local = lunar ? sim.moonRelative() : pos;
    if (lunar) this.future.position.set(...this.guidance.position);
    else this.future.position.set(0, 0, 0);
    this.past.position.copy(this.future.position);
    const changed = this.lastElapsed !== sim.state.elapsed;
    if (
      changed &&
      (this.lastElapsed < 0 ||
        now - this.lastPrediction > 125 ||
        sim.state.elapsed - this.lastElapsed > sim.period / FORECAST_STEPS ||
        sim.paused ||
        sim.state.impact)
    ) {
      this.lastPrediction = now;
      this.lastElapsed = sim.state.elapsed;
      this.prediction = sim.predict(lunar);
      setPoints(this.future, this.prediction.points);
    }
    // Keep both paths attached to the craft between prediction refreshes.
    const start = this.future.geometry.getAttribute('position');
    start.setXYZ(0, ...local);
    start.needsUpdate = true;
    setPoints(this.past, [...(lunar ? sim.lunarTrail : sim.trail), local]);
    const mat = this.future.material as LineDashedMaterial;
    mat.dashSize = 9 * kmPerPixel;
    mat.gapSize = 5 * kmPerPixel;
    mat.color.set(this.prediction.impact ? 0xff8971 : 0x75e7ff);
    this.hit.visible = !!this.prediction.impact;
    this.hit.position.set(...this.prediction.points.at(-1)!).add(this.future.position);
    this.hit.scale.setScalar(5 * kmPerPixel);
  }

  snapshot(): FlightSnapshot {
    const { impact, seconds } = this.prediction;
    return {
      ...this.simulation.telemetry(),
      reference: this.simulation.reference.id,
      camera: this.camera,
      moon: this.guidance.snapshot(),
      forecast: { impact, seconds },
    };
  }

  suspend() {
    this.simulation.controls.clear();
    this.group.removeFromParent();
    this.target.el.hidden = this.pass.el.hidden = this.earth.el.hidden = true;
  }

  dispose() {
    this.guidance.cancel(false);
    this.target.el.remove();
    this.earth.el.remove();
    this.pass.el.remove();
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
