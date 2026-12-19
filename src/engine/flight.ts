import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  Vector3,
  type PerspectiveCamera,
} from 'three';

import type { OrbitInput } from './camera';
import { FlightMarker, type FlightCamera } from './guidance';
import { defaultLayers, type ViewLayers } from './view-layers';
import { hullKey, type VisibleDesign } from '../lib/flight/ship-model';
import { OrbitLabels } from './orbit-labels';
import { priorFix } from '../lib/flight/history';
import { OrbitTrails, orbitProjection } from './orbit-trails';
import { makeShip } from './hull';
import { Fleet } from './fleet';
import { AU_KM } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { StarSystem } from '../lib/astro/types';
import type { Course } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';

export interface FlightSnapshot extends ReturnType<Fleet['snapshot']> {
  camera: FlightCamera;
}

export interface FlightControls {
  pause(): void;
  watch(run: boolean): void;
  setLayers(layers: ViewLayers): void;
  endWatch(): void;
  setRate(rate: number): void;
  camera(view: FlightCamera): void;
  plan(target: string, drive: number, longCoast?: boolean): void;
  scrub(progress: number): void;
  togglePreview(): void;
  onMapFrame(render: (status: FlightSnapshot) => void): () => void;
  execute(hold?: boolean): void;
  selectShip(id: number): void;
  addShip(site: string): void;
  form(...args: Parameters<Fleet['form']>): void;
  reshape(...args: Parameters<Fleet['reshape']>): void;
  split(disband: boolean): void;
  discard(): void;
  restart(id?: number): void;
  targetHostile(number: number): void;
  prepareIntercept(drive?: number, separation?: number): void;
  cancelIntercept(): void;
  observeIntercept(): void;
  commitIntercept(): void;
  launchMissile(): void;
  fireBattery(): void;
  refit(...args: Parameters<Fleet['refit']>): void;
  silent(): void;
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

function freeResources(group: Group) {
  const resources = new Set<{ dispose(): void }>();
  group.traverse((obj) => {
    if (obj instanceof Mesh || obj instanceof Line) {
      resources.add(obj.geometry);
      resources.add(obj.material);
    }
  });
  for (const res of resources) res.dispose();
}

/** Local kilometre frame anchored to the reference body. The command chart
 * uses the same state but renders independently of the perspective camera. */
export class FlightLayer {
  readonly group = new Group();
  readonly fleet: Fleet;
  layers = defaultLayers;

  get simulation() {
    return this.fleet.selected.simulation;
  }
  get guidance() {
    return this.fleet.selected.guidance;
  }

  camera: FlightCamera = 'map';
  mapFrame?: (status: FlightSnapshot) => void;
  private readonly centre = new Vector3();
  private readonly boom = new Vector3();
  private readonly up = new Vector3();
  private drawnCourse?: Course;
  private firstPoint = 0;
  private readonly origin: Vec3 = [0, 0, 0];
  private readonly craft = new Map<number, ReturnType<typeof makeShip>>();
  private readonly target: FlightMarker;
  private readonly history = new OrbitTrails();
  private readonly tags: OrbitLabels;
  private readonly route = new Line(new BufferGeometry(), new LineBasicMaterial({ color: 0x7adffc }));

  constructor(
    system: StarSystem,
    id: string,
    jd: number,
    private readonly input: OrbitInput,
    labels: HTMLElement,
    wake: () => void,
    pick: (id: number) => void,
  ) {
    this.tags = new OrbitLabels(labels, pick);
    this.fleet = new Fleet(system, id, jd, wake);
    this.target = new FlightMarker(labels);
    this.group.scale.setScalar(1 / AU_KM);
    this.route.frustumCulled = false;
    this.group.add(this.route, this.history.lines);
    this.setCamera('map');
  }

  setCamera(mode: FlightCamera) {
    this.camera = mode;
    this.tags.clear();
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
        const centre = this.centre.set(0, 0, 0);
        for (const member of members) centre.add(this.boom.fromArray(this.fleet.relativePosition(member)));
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
    const offset = this.boom
      .set(-Math.sin(polar) * Math.cos(azimuth), Math.sin(polar) * Math.sin(azimuth), Math.cos(polar))
      .applyQuaternion(q);
    const up = this.up.set(0, 0, 1).applyQuaternion(q);
    camera.position.set(offset.x, offset.z, -offset.y);
    camera.up.set(up.x, up.z, -up.y);
  }

  private vessel(id: number, design: VisibleDesign, tint: string, detail: 'symbol' | 'flight' | 'display' = 'symbol') {
    let craft = this.craft.get(id);
    if (!craft || craft.key !== hullKey(design, tint, detail)) {
      if (craft) {
        craft.ship.removeFromParent();
        freeResources(craft.ship);
      }
      craft = makeShip(design, tint, detail);
      this.craft.set(id, craft);
      this.group.add(craft.ship);
    }
    craft.ship.visible = true;
    return craft;
  }

  update(now: number, kmPerPixel: number, camera: PerspectiveCamera, width: number, height: number, distance: number) {
    const sim = this.simulation;
    const pos = this.fleet.relativePosition();
    const selected = this.fleet.selected;
    const { gravity } = sim;
    const origin = gravity.position(3 * gravity.layout.indexOf(sim.reference.id));
    const earth = gravity.position(3 * gravity.layout.indexOf('earth'));
    const project = orbitProjection(origin, earth, Math.hypot(...subtract(sim.state.position, earth)) < 2000000);
    const time = this.fleet.clock.elapsed;
    this.history.start();
    this.tags.begin();
    const tag = (id: number, name: string, tint: string, locked: boolean, p: Vec3) => {
      if (this.layers.labels) this.tags.place(id, name, tint, locked, p, this.origin, distance, camera, width, height);
    };
    for (const craft of this.craft.values()) craft.ship.visible = false;
    for (const member of this.fleet.ships) {
      const trail = this.fleet.friendlyTrail(member.id);
      if (!trail || !this.fleet.alive(member.id)) continue;
      const point = member === selected ? pos : subtract(trail.latest.position, origin);
      const nearby = Math.hypot(...subtract(point, this.origin)) < distance * 3;
      if (member !== selected && !nearby) continue;
      if (this.layers.friendly) this.history.add(trail, time, this.layers, project, member.colour);
      if (member !== selected) tag(member.id, member.name, member.colour, false, point);
      const { ship, plumes } = this.vessel(
        member.id,
        this.fleet.design(member.id),
        member.colour,
        member === selected ? (this.camera === 'chase' ? 'display' : 'flight') : 'symbol',
      );
      ship.position.set(...point);
      ship.quaternion.copy(member.simulation.attitude.orientation);
      const sameGroup = selected.formation && member.formation === selected.formation;
      const pixels =
        member === selected ? (this.camera === 'chase' ? Math.min(149, width * 0.205) : 35) : sameGroup ? 52 : 17;
      const scale = pixels * kmPerPixel;
      ship.scale.setScalar((sameGroup ? Math.min(200, scale) : scale) / 100);
      plumes.visible = member.simulation.burn > 0;
      for (const jet of plumes.children) {
        const len = (32 + 69 * member.simulation.burn) * (1 + 0.055 * Math.sin(now / 65));
        jet.scale.set(7, len, 7);
        jet.position.x = -117 - len / 2;
      }
    }
    for (const contact of this.fleet.observations) {
      const { trail, hull, number } = contact;
      const p = project(trail.latest);
      if (Math.hypot(...subtract(p, this.origin)) > distance * 3) continue;
      if (this.layers.contacts) this.history.add(trail, time, this.layers, project, hull ? '#ff737c' : '#ffc17c');
      this.history.marker(p, kmPerPixel * (hull ? 22 : 9), hull ? '#ff737c' : '#ffc17c');
      tag(-number, 'H' + number + (hull ? '' : ' · Fix'), hull ? '#ff808c' : '#ffc17c', selected.lock === number, p);
      if (this.layers.predictions && contact.prediction && selected.lock === number) {
        const pass = sim.course?.intercept?.number === number ? sim.course : null;
        this.history.forecast(contact.prediction, pass ? pass.arrival - time : 600, sim.reference.radiusKm, kmPerPixel);
      }
      const previous = priorFix(trail);
      if (!hull || !previous) continue;
      const [x, y] = subtract(p, project(previous));
      const { ship, plumes } = this.vessel(-number, { hull }, '#ff737c');
      ship.rotation.set(0, 0, Math.atan2(y, x));
      ship.position.set(...p);
      ship.scale.setScalar(kmPerPixel * 0.125);
      plumes.visible = false;
    }
    this.tags.finish();
    this.history.finish();
    // The 3D camera stays at the live ship while planning a future leg.
    const target = gravity.layout.indexOf(this.guidance.appending ? sim.course!.target : this.guidance.target);
    const name = gravity.layout.nodes[target].body.name;
    if (this.target.label.data !== name) this.target.label.data = name;
    this.target.place(subtract(gravity.position(target * 3), origin), this.origin, distance, camera, width, height);

    const course = this.guidance.appending ? sim.course : this.guidance.course;
    this.route.visible = this.layers.courses && !!course && (this.guidance.planning || sim.phase !== 'arrived');
    if (course && this.route.visible) {
      const geometry = this.route.geometry;
      let points = geometry.getAttribute('position');
      if (!(points instanceof BufferAttribute) || points.count < course.samples.length + 1) {
        geometry.dispose();
        points = new BufferAttribute(new Float32Array((course.samples.length + 1) * 3), 3);
        geometry.setAttribute('position', points);
      }
      // Keep the solved path in a fixed frame. Translate it as a whole
      // and upload just the vertex joining the ship to its remaining path.
      const local = [course.origin, course.target].every((id) => id === 'earth' || id === 'moon');
      const path = course.intercept ? course.originPath : local ? course.earthPath : null;
      const frame = course.intercept ? origin : local ? earth : null;
      const anchor = course.samples[0].position;
      if (course !== this.drawnCourse) {
        this.drawnCourse = course;
        this.firstPoint = 0;
        course.samples.forEach((point, i) => {
          const p = subtract(point.position, path?.[i] ?? anchor);
          points.setXYZ(i + 1, ...p);
        });
        points.clearUpdateRanges();
        points.addUpdateRange(0, 3 * (course.samples.length + 1));
      }
      const offset = this.route.position.fromArray(frame ?? anchor).sub(this.boom.fromArray(origin));
      while (this.firstPoint < course.samples.length && course.samples[this.firstPoint].elapsed <= sim.state.elapsed)
        this.firstPoint++;
      points.setXYZ(this.firstPoint, pos[0] - offset.x, pos[1] - offset.y, pos[2] - offset.z);
      points.addUpdateRange(3 * this.firstPoint, 3);
      points.needsUpdate = true;
      geometry.setDrawRange(this.firstPoint, course.samples.length + 1 - this.firstPoint);
    }
  }

  snapshot(): FlightSnapshot {
    return { ...this.fleet.snapshot(), camera: this.camera };
  }

  suspend() {
    this.tags.clear();
    this.group.removeFromParent();
    this.target.el.hidden = true;
  }

  dispose() {
    this.tags.clear();
    this.fleet.dispose();
    this.target.el.remove();
    this.group.removeFromParent();
    freeResources(this.group);
  }
}
