import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type PerspectiveCamera,
} from 'three';

import type { OrbitInput } from './camera';
import { FlightMarker, type FlightCamera } from './guidance';
import { Fleet } from './fleet';
import { AU_KM } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { StarSystem } from '../lib/astro/types';
import { subtract } from '../lib/flight/propagator';

export interface FlightSnapshot extends ReturnType<Fleet['snapshot']> {
  camera: FlightCamera;
}

export interface FlightControls {
  pause(): void;
  setRate(rate: number): void;
  camera(view: FlightCamera): void;
  plan(target: string, drive: number, longCoast?: boolean): void;
  scrub(progress: number): void;
  execute(hold?: boolean): void;
  selectShip(id: number): void;
  addShip(site: string): void;
  form(...args: Parameters<Fleet['form']>): void;
  reshape(...args: Parameters<Fleet['reshape']>): void;
  split(disband: boolean): void;
  discard(): void;
  restart(id?: number): void;
  targetHostile(number: number): void;
  launchMissile(): void;
  editSalvo(...args: Parameters<Fleet['editSalvo']>): void;
  launchSalvo(): void;
  cancelSalvo(number: number): void;
  toggleDefense(mode: 'pd' | 'evade' | 'cover'): void;
  evade(): void;
  service(): void;
  refuel(): void;
  append(): void;
  toggleRefuel(): void;
  setRefuel(index: number, enabled: boolean): boolean;
  removeLast(): void;
  pulse(): void;
  suspend(): void;
  resume(): void;
  exit(): void;
}

/** Faceted shuttle with a dorsal canopy, swept wings, twin nacelles and aft plumes. */
function makeShip() {
  const ship = new Group();
  const plumes = new Group();
  plumes.name = 'plumes';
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

/** Local kilometre frame anchored to the reference body. The command chart
 * uses the same state but renders independently of the perspective camera. */
export class FlightLayer {
  readonly group = new Group();
  readonly fleet: Fleet;

  get simulation() {
    return this.fleet.selected.simulation;
  }
  get guidance() {
    return this.fleet.selected.guidance;
  }

  camera: FlightCamera = 'map';
  private readonly origin: Vec3 = [0, 0, 0];
  private readonly craft = makeShip();
  private readonly escorts: { ship: Group; plumes: Group }[] = [];
  private readonly target: FlightMarker;
  private readonly route = new Line(new BufferGeometry(), new LineBasicMaterial({ color: 0x7adffc }));

  constructor(
    system: StarSystem,
    id: string,
    jd: number,
    private readonly input: OrbitInput,
    labels: HTMLElement,
    wake: () => void,
  ) {
    this.fleet = new Fleet(system, id, jd, wake);
    this.target = new FlightMarker(labels);
    this.group.scale.setScalar(1 / AU_KM);
    this.route.frustumCulled = false;
    this.group.add(this.route, this.craft.ship);
    this.setCamera('map');
  }

  setCamera(mode: FlightCamera) {
    this.camera = mode;
    if (mode !== 'map') this.guidance.scrub(0);
    this.target.el.hidden = true;
    this.input.minDistance = 1e-12;
    this.input.maxDistance = 150;
    this.input.zoomSpeed = 1;
    const grouped = !!this.fleet.selected.formation;
    this.input.setAngles(mode === 'chase' ? -0.54 : Math.PI / 2, mode === 'chase' ? (grouped ? 0.72 : 1.14) : 0.48);
    const chase = grouped ? 4900 : 0.78 * this.simulation.launchRadius;
    this.input.setDistance((mode === 'chase' ? chase : 3.75 * this.simulation.launchRadius) / AU_KM);
  }

  frameDistance(screenFit: number) {
    const pos = this.fleet.relativePosition();
    if (this.camera === 'chase') {
      const ahead = this.simulation.attitude.forward;
      const formation = this.fleet.selected.formation;
      if (formation && !this.fleet.assembling) {
        const members = this.fleet.ships.filter((s) => s.formation === formation);
        const centre = new Vector3();
        for (const member of members) centre.add(new Vector3(...this.fleet.relativePosition(member)));
        centre.divideScalar(members.length);
        centre.toArray(this.origin);
        return this.input.distance;
      }
      for (let i = 0; i < 3; i++)
        this.origin[i] = pos[i] + ahead.getComponent(i) * this.input.distance * AU_KM * 0.1 * screenFit;
      return this.input.distance;
    }
    for (let i = 0; i < 3; i++) this.origin[i] = pos[i] / 2;
    return (this.input.distance * Math.max(1, Math.hypot(...pos) / (2 * this.simulation.launchRadius))) / screenFit;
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

  update(now: number, kmPerPixel: number, camera: PerspectiveCamera, width: number, height: number, distance: number) {
    const sim = this.simulation;
    const pos = this.fleet.relativePosition();
    const { ship, plumes } = this.craft;
    ship.position.set(...pos);
    ship.quaternion.copy(sim.attitude.orientation);
    const scale = (this.camera === 'chase' ? Math.min(93, width * 0.135) : 18) * kmPerPixel;
    const selected = this.fleet.selected;
    ship.scale.setScalar(selected.formation ? Math.min(200, scale) : scale);
    plumes.visible = sim.burn > 0;
    for (const jet of plumes.children) {
      const len = (0.32 + 0.69 * sim.burn) * (1 + 0.1 * Math.sin(now / 34));
      jet.scale.set(0.1, len, 0.1);
      jet.rotation.z = Math.PI / 2;
      jet.position.x = -0.92 - len / 2;
    }
    // Clones share the original geometry and materials. The first craft is
    // always the selected ship, including when command changes in flight.
    let active = 0;
    if (selected.formation) {
      for (const member of this.fleet.ships) {
        if (member === selected || member.formation !== selected.formation) continue;
        if (!this.escorts[active]) {
          const escort = ship.clone();
          this.escorts.push({ ship: escort, plumes: escort.getObjectByName('plumes') as Group });
          this.group.add(escort);
        }
        const { ship: escort, plumes: jets } = this.escorts[active++];
        escort.visible = true;
        escort.position.set(...this.fleet.relativePosition(member));
        escort.quaternion.copy(ship.quaternion);
        escort.scale.copy(ship.scale);
        jets.visible = plumes.visible;
        for (const [i, jet] of jets.children.entries()) {
          jet.position.copy(plumes.children[i].position);
          jet.scale.copy(plumes.children[i].scale);
        }
      }
    }
    for (let i = active; i < this.escorts.length; i++) this.escorts[i].ship.visible = false;
    const { gravity } = sim;
    // The 3D camera stays at the live ship while planning a future leg.
    const target = gravity.layout.indexOf(this.guidance.appending ? sim.course!.target : this.guidance.target);
    const origin = gravity.position(3 * gravity.layout.indexOf(sim.reference.id));
    this.target.label.data = gravity.layout.nodes[target].body.name;
    this.target.place(subtract(gravity.position(target * 3), origin), this.origin, distance, camera, width, height);

    const course = this.guidance.appending ? sim.course : this.guidance.course;
    this.route.visible = !!course && (this.guidance.planning || sim.phase !== 'arrived');
    if (course && this.route.visible) {
      const geometry = this.route.geometry;
      let points = geometry.getAttribute('position');
      if (!points || points.count < course.samples.length + 1) {
        geometry.dispose();
        points = new BufferAttribute(new Float32Array((course.samples.length + 1) * 3), 3);
        geometry.setAttribute('position', points);
      }
      const local = [course.origin, course.target].every((id) => id === 'earth' || id === 'moon');
      const earth = gravity.position(gravity.layout.indexOf('earth') * 3);
      points.setXYZ(0, ...pos);
      let count = 1;
      course.samples.forEach((point, i) => {
        if (point.elapsed <= sim.state.elapsed) return;
        const p = subtract(point.position, origin);
        if (local) for (let j = 0; j < 3; j++) p[j] += earth[j] - course.earthPath[i][j];
        points.setXYZ(count++, ...p);
      });
      points.needsUpdate = true;
      geometry.setDrawRange(0, count);
    }
  }

  snapshot(): FlightSnapshot {
    return { ...this.fleet.snapshot(), camera: this.camera };
  }

  suspend() {
    this.group.removeFromParent();
    this.target.el.hidden = true;
  }

  dispose() {
    this.fleet.dispose();
    this.target.el.remove();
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
