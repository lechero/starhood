import { advanceCourse } from '../lib/flight/playback';
import { Vector3, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { fuelAt } from '../lib/flight/fuel';
import type { Station } from '../lib/flight/formation';
import { beltSite, shipSite } from '../lib/flight/ship-belt';
import { launchable } from '../lib/flight/controls';
import { afterStop, onwardOrder, type Leg } from '../lib/flight/route';
import { type Course, type Result, norm, sampleCourse } from '../lib/flight/navigation';
import type { PassageOffer, PassagePlan } from '../lib/flight/passage';
import { Propagator, subtract } from '../lib/flight/propagator';
import { type FlightSimulation, driveAt, orient, phaseAt } from '../lib/flight/simulation';
import { Attitude } from '../lib/flight/attitude';

export type FlightCamera = 'map' | 'orbit' | 'chase';

/** Solve routes side by side, but leave a core each for the page and its 3D
 * view. Beyond four workers the selected route itself starts to slow down. */
const plannerCount = () => Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));

const noOffers: PassageOffer[] = [];
const noLegs: Course[] = [];

/** One set of workers per frozen departure and drive setting. Prioritize the
 * selected target and fill in the other routes for comparison while the clock
 * is held. */
export class Navigation {
  planning = false;
  private draft = { target: '', drive: 1, longCoast: false };
  private stop: Leg | null = null;
  /** The ship or station a plotted passage is bound for, by its chart key.
   * Empty while the plot is to another world. */
  private bound = '';
  /** Who she could fly to round the world she circles, from the frozen
   * departure. The session knows where the ships and the stations are. */
  offers: (() => PassageOffer[]) | undefined;
  private asked: PassageOffer[] | undefined;
  private flights: Record<string, PassagePlan> = {};

  /** A passage never leaves the world she circles, so that world is its target. */
  get target() {
    if (this.planning) return this.bound ? this.sim.reference.id : this.draft.target;
    return this.sim.course?.target ?? this.draft.target;
  }
  /** The ship or station being plotted to, if the plot is a passage. */
  get passage() {
    return this.planning ? this.bound : '';
  }
  get drive() {
    return this.planning ? this.draft.drive : (this.sim.course?.drive ?? this.draft.drive);
  }
  get longCoast() {
    return this.planning ? this.draft.longCoast : (this.sim.course?.longCoast ?? this.draft.longCoast);
  }
  get appending() {
    return this.stop !== null;
  }
  get forecasting() {
    return this.appending || this.previewPlaying || this.progress > 0;
  }
  /** Each running worker and the target it is solving. */
  private readonly workers = new Map<Worker, string>();
  private routes: Record<string, Result> = {};
  private readonly sites;
  private readonly siteOffsets;
  private readonly previewGravity: Propagator;
  private readonly previewAttitude = new Attitude(0);
  private progress = 0;
  previewPlaying = false;

  constructor(
    private readonly sim: FlightSimulation,
    private readonly wake: () => void,
    autoPlan = true,
    destination: string | { target: string; drive: number; longCoast: boolean } = sim.reference.id === 'earth'
      ? 'moon'
      : 'earth',
    private readonly constantDrive = false,
    private readonly departureReady: () => boolean = () => true,
  ) {
    this.previewGravity = new Propagator(sim.gravity.layout.system, sim.epoch);
    this.sites = sim.gravity.layout.nodes.filter(({ body }) =>
      this.constantDrive ? shipSite(body) : launchable(body),
    );
    this.siteOffsets = this.sites.map(({ index }) => index * 3);
    if (typeof destination === 'string') this.draft.target = destination;
    else this.draft = { ...destination };
    if (autoPlan) this.plan(this.target, this.draft.drive, this.draft.longCoast);
  }

  /** The legs of the plotted passage, once it is solved. */
  private get legs() {
    const plan = this.planning && this.bound ? this.flights[this.bound] : undefined;
    return plan && 'legs' in plan ? plan.legs : undefined;
  }
  /** The whole plotted flight: the legs of a passage, or the one course to a world. */
  get flown() {
    return this.flight;
  }
  private get flight(): readonly Course[] | undefined {
    if (this.planning && this.bound) return this.legs;
    const course = this.course;
    return course ? [course] : undefined;
  }

  /** The plotted course. A passage of several legs gives the leg the preview is on. */
  get course() {
    if (!this.planning) return this.sim.course;
    if (this.bound) {
      const legs = this.legs;
      if (!legs) return null;
      // An instant on the joint of two legs belongs to the later one.
      const at = this.previewElapsed + 1e-6;
      return legs.find((leg) => at < leg.arrival) ?? legs.at(-1)!;
    }
    const result = this.routes[this.target];
    return result && 'course' in result ? result.course : null;
  }
  /** Whether this is the plotted flight, or a leg of it. */
  holds(course: Course) {
    return !!this.flight?.includes(course);
  }

  append() {
    const stop = this.sim.route.at(-1);
    if (!stop || stop.course.intercept || stop.course.passage || this.sim.phase === 'arrived' || this.planning) return;
    this.stop = stop;
    this.plan(stop.course.target === 'earth' ? 'moon' : 'earth', stop.course.drive, stop.course.longCoast);
  }

  toggleRefuel() {
    if (!this.stop) return;
    this.stop = { ...this.stop, refuel: !this.stop.refuel };
    this.resetResults();
    this.plan(this.target, this.drive);
  }

  plan(target: string, drive: number, longCoast = this.longCoast) {
    const stop = this.stop;
    const origin = stop?.course.target ?? this.sim.reference.id;
    if (target === origin || !this.sites.some(({ body }) => body.id === target)) return;
    if (!this.planning || drive !== this.drive || longCoast !== this.longCoast) this.resetResults();
    this.bound = '';
    this.scrub(0);
    this.sim.clock.paused = true;
    this.planning = true;
    this.draft = { target, drive, longCoast };
    this.solve();
  }

  /** Plot a flight to a ship or a station of the world she circles, by its
   * chart key. It is planned from the same frozen departure as the transfers,
   * so it sits beside them in the list and is previewed and executed alike. */
  plot(to: string, drive = this.drive) {
    if (this.stop || !this.offers || (this.sim.course && this.sim.phase !== 'arrived')) return false;
    if (!this.planning || drive !== this.drive) this.resetResults();
    this.bound = to;
    this.scrub(0);
    this.sim.clock.paused = true;
    this.planning = true;
    this.draft = { ...this.draft, drive };
    this.solve();
    return true;
  }

  private solve() {
    const stop = this.stop;
    const origin = stop?.course.target ?? this.sim.reference.id;
    const { drive, longCoast } = this.draft;
    // Whoever is in reach round this world is asked once for each frozen
    // departure. A refusal needs no planner.
    if (!this.asked) {
      this.asked = stop ? [] : (this.offers?.() ?? []);
      for (const offer of this.asked)
        if ('error' in offer) this.flights = { ...this.flights, [offer.to]: { error: offer.error } };
    }
    const offered = this.asked;
    if (this.bound && !offered.some((offer) => offer.to === this.bound))
      this.flights = { ...this.flights, [this.bound]: { error: 'Nothing there to fly to.' } };
    if (this.workers.size) return;
    const busy = (id: string) => [...this.workers.values()].includes(id);
    const open = (id: string) => id !== origin && !this.routes[id] && !busy(id);
    const unflown = (to: string) => !this.flights[to] && !busy(to);
    const settle = (id: string) => {
      const error = { error: 'Planner unavailable. Try changing the drive setting.' };
      if (offered.some((offer) => offer.to === id)) this.flights = { ...this.flights, [id]: error };
      else this.routes = { ...this.routes, [id]: error };
    };
    // The selected flight is solved first. After it one worker fills in the
    // transfers and the rest the passages, which are quick, so both lists
    // fill at once. A lone worker takes the transfers first, as it always has.
    const next = (passagesFirst: boolean) => {
      if (this.bound ? unflown(this.bound) : open(this.target)) return this.bound || this.target;
      const world = this.sites.find(({ body }) => open(body.id))?.body.id;
      const flight = offered.find((offer) => unflown(offer.to))?.to;
      return passagesFirst ? (flight ?? world) : (world ?? flight);
    };
    const hand = (worker: Worker, passagesFirst: boolean) => {
      const id = next(passagesFirst);
      if (!id) {
        this.workers.delete(worker);
        worker.terminate();
        return;
      }
      this.workers.set(worker, id);
      const offer = offered.find((item) => item.to === id);
      if (offer && 'order' in offer) {
        worker.postMessage({ passage: offer.order, target: offer.target, epoch: this.sim.epoch });
        return;
      }
      worker.postMessage({
        ...(stop ? onwardOrder(this.sim.epoch, stop, id, drive, longCoast) : this.sim.order(id, drive, longCoast)),
        constantDrive: this.constantDrive,
        destinationSlot: this.constantDrive ? beltSite(id)?.slot : undefined,
      });
    };
    // A worker can fail while solving a background alternative. Preserve
    // completed flights and let the other workers carry on. Without any left,
    // settle every remaining row in the comparison.
    const settleRest = () => {
      if (this.workers.size) return;
      for (const { body } of this.sites) if (open(body.id)) settle(body.id);
      for (const offer of offered) if (unflown(offer.to)) settle(offer.to);
    };
    const waiting =
      this.sites.filter(({ body }) => open(body.id)).length + offered.filter((offer) => unflown(offer.to)).length;
    const count = Math.min(plannerCount(), waiting);
    try {
      for (let i = 0; i < count; i++) {
        const worker = new Worker(new URL('../lib/flight/navigation.worker.ts', import.meta.url), { type: 'module' });
        const passagesFirst = i > 0;
        const assign = (next: Worker) => hand(next, passagesFirst);
        worker.onmessage = ({ data }: MessageEvent<Result | PassagePlan>) => {
          const id = this.workers.get(worker);
          if (!id) return;
          if (offered.some((offer) => offer.to === id)) this.flights = { ...this.flights, [id]: data as PassagePlan };
          else this.routes = { ...this.routes, [id]: data as Result };
          assign(worker);
          this.wake();
        };
        worker.onerror = () => {
          const id = this.workers.get(worker);
          if (!id) return;
          this.workers.delete(worker);
          worker.terminate();
          settle(id);
          settleRest();
          this.wake();
        };
        assign(worker);
      }
    } catch {
      settleRest();
    }
  }

  stopWorker() {
    for (const worker of this.workers.keys()) worker.terminate();
    this.workers.clear();
  }

  togglePreview() {
    if (!this.course || !this.planning || !this.sim.clock.paused) return;
    if (this.progress >= 1) this.progress = 0;
    this.previewPlaying = !this.previewPlaying;
  }

  get previewElapsed() {
    const legs = this.flight;
    if (!legs) return this.sim.state.elapsed;
    const start = legs[0].samples[0].elapsed;
    return start + (legs.at(-1)!.arrival - start) * this.progress;
  }

  advancePreview(dt: number, rate = 0) {
    const legs = this.flight;
    const course = this.course;
    if (!this.previewPlaying || !legs || !course) return 0;
    const start = legs[0].samples[0].elapsed;
    const end = legs.at(-1)!.arrival;
    const now = this.previewElapsed;
    // Each leg plays on its own time map. The last one ends the preview.
    const elapsed = rate ? Math.min(end, now + dt * rate) : advanceCourse(course, now, dt);
    this.progress = (elapsed - start) / (end - start);
    if (elapsed >= end) this.previewPlaying = false;
    return elapsed - now;
  }

  scrub(value: number) {
    this.previewPlaying = false;
    this.progress = this.planning && this.course ? Math.min(1, Math.max(0, value)) : 0;
  }

  // The ship or station she flew to and holds on. Back at the yard she is
  // at a berth again, and keeps company with nobody.
  private kept() {
    const met = this.sim.route.at(-1)?.course.passage;
    return met && !met.to.endsWith('/yard') ? met : undefined;
  }

  private resetResults() {
    this.scrub(0);
    this.stopWorker();
    this.routes = {};
    this.flights = {};
    this.asked = undefined;
  }

  clear() {
    this.resetResults();
    this.stop = null;
    this.bound = '';
    this.planning = false;
  }

  execute(hold = false) {
    const course = this.course;
    if (!this.planning || !course || !this.departureReady()) return false;
    const legs = this.legs;
    const accepted = legs
      ? this.sim.embark(legs, hold)
      : this.stop
        ? this.sim.append(course, this.stop.refuel, hold)
        : this.sim.execute(course, hold);
    if (!accepted) return false;
    this.clear();
    return true;
  }

  // The departure time hasn't changed but a dispatched hull is no longer
  // a local destination, or has come back. Keep the solved world transfers.
  refreshPassages() {
    if (!this.planning || this.forecasting) return;
    this.stopWorker();
    this.flights = {};
    this.asked = undefined;
    this.solve();
  }

  refuel() {
    if (!this.sim.refuel() || !this.planning) return;
    this.resetResults();
    if (this.bound) this.plot(this.bound, this.drive);
    else this.plan(this.target, this.drive);
  }

  discard() {
    this.clear();
  }

  snapshot(state = this.sim.state, station?: Station) {
    const {
      reference,
      phase,
      clock: { paused, rate },
    } = this.sim;
    let { gravity, attitude, burn } = this.sim;
    const course = this.course;
    const legs = this.legs;
    const now = this.stop?.course.arrival ?? state.elapsed;
    const fuel = this.stop ? afterStop(this.stop) : this.sim.fuel;
    let preview = null;
    // Inspect a future instant without advancing the live clock or its ephemeris.
    if (this.planning && course && this.progress > 0) {
      const elapsed = legs ? this.previewElapsed : now + this.progress * (course.arrival - now);
      state = sampleCourse(course, elapsed);
      gravity = this.previewGravity;
      gravity.seek(state.elapsed);
      attitude = this.previewAttitude;
      orient(attitude, course, state.elapsed);
      burn = driveAt(course, state.elapsed);
      preview = phaseAt(course, state.elapsed);
    } else if (this.planning) {
      burn = 0;
      if (this.stop) {
        gravity = this.previewGravity;
        state = sampleCourse(this.stop.course, now);
        gravity.seek(now);
        attitude = this.previewAttitude;
        orient(attitude, this.stop.course, now);
      }
    }
    if (station && (preview || this.appending)) state = station.state(state, gravity);
    const jd = gravity.layout.jd;
    const target = gravity.layout.indexOf(this.target);
    const delta = subtract(gravity.position(target * 3), state.position);
    const velocities = gravity.velocities(this.siteOffsets, state.elapsed);
    const targetVelocity =
      velocities[this.siteOffsets.indexOf(target * 3)] ?? gravity.velocity(target * 3, state.elapsed);
    const velocity = subtract(state.velocity, targetVelocity);
    const selected = this.planning && this.bound ? this.flights[this.bound] : this.routes[this.target];
    return {
      jd,
      phase,
      preview,
      previewPlaying: this.previewPlaying,
      now,
      fleetTime: this.sim.state.elapsed,
      freeFlight: preview
        ? undefined
        : this.sim.freeFlight && { ...this.sim.freeFlight, pose: attitude.orientation.clone() },
      appending: this.appending,
      plannedRefuel: this.stop?.refuel ?? false,
      route:
        this.sim.route.at(-1)?.course.intercept && !this.sim.course
          ? []
          : this.stop
            ? [...this.sim.route.slice(0, -1), this.stop, ...(course ? [{ course, refuel: false }] : [])]
            : this.sim.route,
      legIndex: this.stop ? this.sim.route.length : this.sim.legIndex,
      // The ship she flew to and now holds station on, clear of every berth.
      keeping: (!this.sim.course && this.kept()) || null,
      paused,
      rate,
      burn,
      reference: this.stop?.course.target ?? reference.id,
      state,
      fuel: preview && course ? fuelAt(course, state.elapsed) : fuel,
      liveFuel: this.sim.fuel,
      heading: attitude.heading,
      angles: attitude.angles(),
      planning: this.planning,
      target: this.target,
      drive: this.drive,
      longCoast: this.longCoast,
      course,
      options: this.routes,
      // The ships and stations in reach round this world, and the flights
      // solved to them so far.
      offers: (this.planning && this.asked) || noOffers,
      flights: this.flights,
      // The one plotted to, with its legs once they are solved and the leg
      // the preview is on.
      plot:
        this.planning && this.bound
          ? {
              to: this.bound,
              name: this.asked?.find((offer) => offer.to === this.bound)?.name ?? '',
              legs: legs ?? noLegs,
              leg: legs && course ? legs.indexOf(course) : 0,
            }
          : null,
      error: selected && 'error' in selected ? selected.error : '',
      range: norm(delta),
      relativeSpeed: norm(velocity),
      speed: norm(state.velocity),
      altitude: norm(delta) - gravity.layout.nodes[target].body.radiusKm,
      bodies: this.sites.map(({ body, index }, i) => ({
        body,
        position: gravity.position(index * 3),
        velocity: velocities[i],
      })),
    };
  }
}

/** A directional marker remains on the edge when the target is behind the camera. */
export class FlightMarker {
  readonly el = document.createElement('div');
  private readonly vector = new Vector3();

  readonly label = document.createTextNode('');

  constructor(host: HTMLElement) {
    this.el.className = 'sh-flight-marker';
    this.el.append(document.createElement('i'), this.label);
    this.el.hidden = true;
    host.append(this.el);
  }

  place(
    position: Vec3 | null,
    origin: Vec3,
    distance: number,
    camera: PerspectiveCamera,
    width: number,
    height: number,
  ) {
    this.el.hidden = !position;
    if (!position) return;
    const [x, y, z] = subtract(position, origin);
    const p = this.vector.set(x, z, -y).divideScalar(distance).applyMatrix4(camera.matrixWorldInverse);
    const behind = p.z >= 0;
    p.z = -Math.max(1e-6, Math.abs(p.z));
    p.applyMatrix4(camera.projectionMatrix);
    const dx = (p.x * width) / 2;
    const dy = (-p.y * height) / 2;
    const padX = Math.max(50, width / 2 - 50);
    const padY = Math.max(50, height / 2 - (height <= 545 ? 66 : dy < 0 ? 92 : 150));
    const ratio = Math.max(Math.abs(dx) / padX, Math.abs(dy) / padY);
    const edge = behind || ratio > 1;
    const k = edge ? 1 / Math.max(ratio, 1e-9) : 1;
    this.el.toggleAttribute('data-edge', edge);
    this.el.style.setProperty('--bearing', Math.atan2(dy, dx) + 'rad');
    this.el.style.transform = `translate(${width / 2 + dx * k}px,${height / 2 + dy * k}px)`;
  }
}
