import { advanceCourse } from '../lib/flight/playback';
import { Vector3, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { fuelAt } from '../lib/flight/fuel';
import type { Station } from '../lib/flight/formation';
import { beltSite, berthAt, sitesIn } from '../lib/flight/ship-belt';
import { launchable } from '../lib/flight/controls';
import { alongBelt, beltReach } from '../lib/flight/belt-reaches';
import { voyageSol } from '../lib/flight/lagrange';
import { afterStop, matchesDeparture, onwardOrder, type Leg } from '../lib/flight/route';
import { type Course, type Order, type Result, type TransferTimes, canSchedule, norm, sampleCourse, transferTimes } from '../lib/flight/navigation';
import type { BurnPlan } from '../lib/flight/maneuvers';
import type { PassageOffer, PassagePlan } from '../lib/flight/passage';
import { Propagator, subtract } from '../lib/flight/propagator';
import { type FlightSimulation, driveAt, orient, phaseAt } from '../lib/flight/simulation';
import { Attitude } from '../lib/flight/attitude';
import { Solvers } from './solvers';
import { handheld } from './turns';

export type FlightCamera = 'map' | 'orbit' | 'chase';

/** Solve routes side by side, but leave a core each for the page and its 3D
 * view. Beyond four workers the selected route itself starts to slow down.
 * A phone has two fast cores, and they are for the page and what it draws. */
const plannerCount = () => Math.min(handheld() ? 2 : 4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));

/** Every answer has the page lay itself out again. A phone takes those nobody
 * asked for by name together, this often. */
const GATHER_MS = 350;

const noOffers: PassageOffer[] = [];
const noLegs: Course[] = [];
/** The world a chart key of a berth or a ship belongs to. */
const worldOf = (to: string) => to.split('/')[1];

/** Where she goes once she has docked at the world she is bound for. */
export interface Onward {
  world: string;
  to: string;
  name: string;
}
interface Draft {
  target: string;
  drive: number;
  longCoast: boolean;
  /** The station or the ship at that world she is bound for, by its chart key. */
  call?: string;
}

/** One set of workers per frozen departure and drive setting. Prioritize the
 * selected target and fill in the other routes for comparison while the clock
 * is held. */
export class Navigation {
  planning = false;
  private draft: Draft = { target: '', drive: 1, longCoast: false };
  /** The last leg of the course she is on: a ship or a station no transfer can
   * end at. It is plotted from the berth once she is in. */
  onward: Onward | undefined;
  /** What a chart key is called, for the last leg. The session knows. */
  nameOf: (to: string) => string | undefined = () => undefined;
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
    if (!this.planning) return this.sim.course?.drive ?? this.draft.drive;
    return this.bound ? this.draft.drive : this.driveTo(this.draft.target);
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
  /** The station or ship picked at the world she is plotted to. */
  get call() {
    return this.planning && !this.bound ? this.draft.call : undefined;
  }
  /** The numbered berth picked there, if a transfer can end at it. */
  private get slot() {
    return berthAt(this.draft.target, this.call);
  }
  /** Each running worker and the target it is solving. */
  private readonly workers = new Map<Worker, string>();
  private routes: Record<string, Result> = {};
  /** The transfers solved to a berth of the player's choosing, by its chart
   * key. The one in `routes` ends at whichever berth lies nearest. */
  private berths: Record<string, Result> = {};
  // Only the selected leg is being tuned. Don't replace a good route with
  // an unsolved order or contaminate the other entries in Destinations.
  private tuned?: Course;
  private manualBurns = false;
  private tuner?: Pick<Worker, 'terminate'>;
  /** The routes of the comparison list go first. Edits share what is left. */
  private readonly solvers = new Solvers(() => plannerCount() - this.workers.size);
  get scanConcurrency() {
    return Math.max(1, Math.min(3, plannerCount() - this.workers.size));
  }
  /** Whether the flights to every other place are solved beside the one picked. */
  private comparing = true;
  /** Whether a transfer that burns more than she carries is asked for again at
   * 1 G. The setting is the one of her last flight, which may have been a
   * shorter one, while every list reckons with 1 G. */
  eases = false;
  /** The worlds that are out of reach at the setting, and flown to at 1 G. */
  private readonly gentle = new Set<string>();
  /** The setting each worker was last asked to fly at. */
  private readonly flying = new WeakMap<Worker, number>();
  private driveTo(world: string) {
    return this.gentle.has(world) ? 1 : this.draft.drive;
  }
  /** The setting the flight picked was eased from. */
  private get easedFrom() {
    return !this.bound && !this.tuned && this.gentle.has(this.draft.target) ? this.draft.drive : undefined;
  }
  private adjustment?: { drive: number; timing?: TransferTimes; plan?: BurnPlan; approach?: Course['approach']; error?: string };
  // Use the same inertial reference as the solar map and job previews.
  rotatingChart = false;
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
    destination: string | Draft = sim.reference.id === 'earth' ? 'moon' : 'earth',
    private readonly constantDrive = false,
    private readonly departureReady: () => boolean = () => true,
  ) {
    this.previewGravity = new Propagator(sim.gravity.layout.system, sim.epoch);
    const site = this.constantDrive ? sitesIn(sim.gravity.layout.system) : launchable;
    this.sites = sim.gravity.layout.nodes.filter(({ body }) => site(body));
    this.siteOffsets = this.sites.map(({ index }) => index * 3);
    if (typeof destination === 'string') this.draft.target = destination;
    else this.draft = { ...destination };
    if (autoPlan) this.plan(this.target, this.draft.drive, this.draft.longCoast, this.draft.call);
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
    const result = this.chosen;
    return result && 'course' in result ? result.course : null;
  }
  /** The transfer to the world picked, ending at the berth picked there. A
   * berth with no clear course of its own is reached from the nearest one. */
  private get chosen(): Result | undefined {
    if (this.tuned) return { course: this.tuned };
    const nearest = this.routes[this.target];
    const { slot } = this;
    if (slot === undefined || (nearest && 'course' in nearest && nearest.course.slot === slot)) return nearest;
    const own = this.berths[this.call!];
    return own && 'error' in own ? nearest : own;
  }

  /** Scan the same order the editor will submit. Never infer the berth from
   * the target name or treat a free-falling ship as a parking orbit. */
  windowOrder(leg: Course) {
    if (!this.planning || this.forecasting || this.bound || this.tuner || this.adjustment?.error ||
        leg !== this.course || !this.constantDrive) return;
    const order = {
      ...this.sim.order(leg.target, leg.drive, leg.longCoast),
      constantDrive: true,
      destinationSlot: leg.slot,
      approach: leg.approach,
      timing: this.manualBurns ? this.adjustment?.timing ?? transferTimes(leg) : undefined,
      plan: leg.plan,
    };
    if (canSchedule(order) && matchesDeparture(leg, order)) return order;
  }

  schedule(leg: Course, delay: number) {
    const order = this.windowOrder(leg);
    if (!order) return;
    this.tune(order.drive, order.timing, order.plan, order.approach, delay);
  }

  /** Keep the exact destination slot, payload and departure state. A later
   * slider move or destination change invalidates even a queued reply. */
  tune(drive: number, timing?: TransferTimes, plan?: BurnPlan, arrival?: Course['approach'] | null, delay?: number) {
    const leg = this.course;
    if (!leg || !this.constantDrive || !this.planning || this.forecasting || this.bound) return;
    const approach = arrival === null ? undefined : arrival ?? (this.adjustment ? this.adjustment.approach : leg.approach);
    this.cancelTune();
    const order = this.adjusted(leg, drive, { timing, plan, approach, delay });
    const request = { drive, timing, plan, approach };
    this.adjustment = request;
    const finish = (result: Result) => {
      if (this.adjustment !== request) return;
      this.cancelTune();
      if ('error' in result) this.adjustment = { ...request, error: result.error };
      else if (leg === this.course && matchesDeparture(result.course, this.sim.order(leg.target, drive)) &&
          result.course.slot === leg.slot && result.course.target === leg.target) {
        this.tuned = result.course;
        this.manualBurns = !!timing;
        this.adjustment = request;
      }
      this.wake();
    };
    const solve = () => { this.tuner = { terminate: this.solvers.solve(order, 0, finish) }; };
    // Keep launch interlocked while dragging, without spinning up a worker
    // for every pointer event. A target change cancels the queued job too.
    if (plan && !this.solvers.known(order)) {
      const timer = setTimeout(solve, 100);
      this.tuner = { terminate: () => clearTimeout(timer) };
    } else solve();
    this.wake();
  }

  /** The shown flight with other settings, from the same frozen departure. */
  private adjusted(leg: Course, drive: number, { timing, plan, approach, delay }: {
    timing?: TransferTimes; plan?: BurnPlan; approach?: Course['approach']; delay?: number }): Order {
    return {
      ...this.sim.order(leg.target, drive, leg.longCoast),
      delay: delay ?? leg.schedule?.delay,
      constantDrive: true,
      destinationSlot: leg.slot,
      approach,
      timing,
      plan,
    };
  }

  /** Fly the shown trip another way, without touching the plot: at another
   * setting, on other burns, on another day. Returns a way to stop. */
  fly(leg: Course, { drive, plan, delay }: { drive: number; plan?: BurnPlan; delay: number }, done: (result: Result) => void) {
    if (!this.constantDrive || !this.planning || this.forecasting || this.bound) return () => {};
    return this.solvers.solve(this.adjusted(leg, drive, { plan, delay, approach: leg.approach }), 1, done);
  }

  /** Take a flight that `fly` found as the plot. False once she has another
   * load, other fuel or another place to go. */
  adopt(course: Course) {
    const leg = this.course;
    if (!leg || !this.constantDrive || !this.planning || this.forecasting || this.bound) return false;
    if (course.target !== leg.target || course.slot !== leg.slot || !matchesDeparture(course, this.sim.order(leg.target, course.drive)))
      return false;
    this.cancelTune();
    this.tuned = course;
    this.manualBurns = false;
    this.wake();
    return true;
  }

  /** Solve other burn plans for the shown flight ahead of time, side by side.
   * Choosing one of them then finds its course ready. Rows fill in as they
   * land. Returns a way to stop. */
  compare(leg: Course, plans: BurnPlan[], publish: (rows: (Result | undefined)[]) => void) {
    if (!this.constantDrive || !this.planning || this.forecasting || this.bound) return () => {};
    const rows: (Result | undefined)[] = plans.map(() => undefined);
    let telling: ReturnType<typeof setTimeout> | undefined;
    const tell = () => {
      clearTimeout(telling);
      telling = undefined;
      publish(rows.slice());
    };
    const stops = plans.map((plan, i) =>
      this.solvers.solve(this.adjusted(leg, leg.drive, { plan, approach: leg.approach }), 1, (result) => {
        rows[i] = result;
        if (rows.includes(undefined) && handheld()) telling ??= setTimeout(tell, GATHER_MS);
        else tell();
      }));
    return () => {
      clearTimeout(telling);
      stops.forEach((stop) => stop());
    };
  }

  private cancelTune() {
    this.tuner?.terminate();
    this.tuner = undefined;
    this.adjustment = undefined;
  }

  keepLastCourse() {
    this.cancelTune();
    this.wake();
  }

  private resetTune() {
    this.cancelTune();
    this.tuned = undefined;
    this.manualBurns = false;
  }

  setRotatingChart(value: boolean) {
    this.rotatingChart = value;
    this.wake();
  }
  /** Whether this is the plotted flight, or a leg of it. */
  holds(course: Course) {
    return !!this.flight?.includes(course);
  }

  append() {
    const stop = this.sim.route.at(-1);
    if (!stop || stop.course.intercept || stop.course.passage || stop.course.approach || this.sim.phase === 'arrived' || this.planning) return;
    this.stop = stop;
    this.plan(stop.course.target === 'earth' ? 'moon' : 'earth', stop.course.drive, stop.course.longCoast);
  }

  toggleRefuel() {
    if (!this.stop) return;
    this.stop = { ...this.stop, refuel: !this.stop.refuel };
    this.resetResults();
    this.plan(this.target, this.drive);
  }

  /** Plot a transfer to a world, and to one of its stations or ships if one is
   * named. Changing the drive keeps the place picked at the same world, and an
   * empty name lets go of it. */
  plan(
    target: string,
    drive: number,
    longCoast = this.longCoast,
    call = target === this.draft.target ? this.call : undefined,
  ) {
    const stop = this.stop;
    const origin = stop?.course.target ?? this.sim.reference.id;
    if (target === origin || !this.sites.some(({ body }) => body.id === target)) return;
    this.resetTune();
    drive = this.setting(drive);
    if (!this.planning || drive !== this.draft.drive || longCoast !== this.longCoast) this.resetResults();
    this.bound = '';
    this.scrub(0);
    this.sim.clock.paused = true;
    this.planning = true;
    this.draft = { target, drive, longCoast, call: call || undefined };
    this.solve();
  }

  /** Whoever asks for the setting of an eased flight means no change: the
   * next flight is asked for at the captain's own. */
  private setting(drive: number) {
    return this.planning && drive === this.drive ? this.draft.drive : drive;
  }

  /** Plot a flight to a ship or a station of the world she circles, by its
   * chart key. It is planned from the same frozen departure as the transfers,
   * so it sits beside them in the list and is previewed and executed alike. */
  plot(to: string, drive = this.drive) {
    if (this.stop || !this.offers || (this.sim.course && this.sim.phase !== 'arrived')) return false;
    this.resetTune();
    drive = this.setting(drive);
    if (!this.planning || drive !== this.draft.drive) this.resetResults();
    this.bound = to;
    this.scrub(0);
    this.sim.clock.paused = true;
    this.planning = true;
    this.draft = { ...this.draft, drive };
    this.solve();
    return true;
  }

  /** A world refused for want of fuel is asked for again at 1 G. False when
   * it has been, or when fuel is not the trouble. */
  private ease(world: string, answer: Result) {
    if (!this.eases || this.draft.drive <= 1 || this.gentle.has(world)) return false;
    if (!('error' in answer) || answer.needed === undefined) return false;
    this.gentle.add(world);
    // What was solved to a berth there was solved at the other setting.
    const { [world]: _, ...routes } = this.routes;
    this.routes = routes;
    this.berths = Object.fromEntries(Object.entries(this.berths).filter(([to]) => worldOf(to) !== world));
    return true;
  }

  /** The other flights are there to compare with, and to pick from on a chart.
   * While neither is on screen they can wait: they take many times the work of
   * the one picked, and are solved all over whenever her load or fuel changes. */
  compareAll(on: boolean) {
    if (on === this.comparing) return;
    this.comparing = on;
    if (on && this.planning) this.solve();
  }

  private solve() {
    const stop = this.stop;
    const origin = stop?.course.target ?? this.sim.reference.id;
    const { longCoast } = this.draft;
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
    const busy = (id: string) => [...this.workers.values()].includes(id);
    // The belt goes all the way round the Sun. Only the stretch she is in is compared, and whatever she picks.
    const far = (id: string) => !!beltReach(id) && id !== (this.bound || this.target) && !alongBelt(origin, id);
    const open = (id: string) => id !== origin && !this.routes[id] && !busy(id) && !far(id);
    const unflown = (to: string) => !this.flights[to] && !busy(to);
    // A berth picked at another world is solved on its own, beside the
    // transfer to that world. The pick can change while a worker runs.
    const berth = () => {
      const call = this.bound || this.slot === undefined ? undefined : this.call;
      return call && !this.berths[call] && !this.chosen && !busy(call) ? call : undefined;
    };
    const atBerth = (id: string) => id.includes('/') && !offered.some((offer) => offer.to === id);
    const settle = (id: string) => {
      const error = { error: 'Planner unavailable. Try changing the drive setting.' };
      if (atBerth(id)) this.berths = { ...this.berths, [id]: error };
      else if (offered.some((offer) => offer.to === id)) this.flights = { ...this.flights, [id]: error };
      else this.routes = { ...this.routes, [id]: error };
    };
    // The selected flight is solved first. After it one worker fills in the
    // transfers and the rest the passages, which are quick, so both lists
    // fill at once. A lone worker takes the transfers first, as it always has.
    const next = (passagesFirst: boolean) => {
      const call = berth();
      if (call) return call;
      if (this.bound ? unflown(this.bound) : open(this.target)) return this.bound || this.target;
      if (!this.comparing) return;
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
        const voyage = this.sim.gravity.layout.system === voyageSol;
        worker.postMessage({ passage: offer.order, target: offer.target, epoch: this.sim.epoch, voyage });
        return;
      }
      const world = atBerth(id) ? worldOf(id) : id;
      const drive = this.driveTo(world);
      this.flying.set(worker, drive);
      worker.postMessage({
        ...(stop
          ? onwardOrder(this.sim.epoch, stop, world, drive, longCoast)
          : this.sim.order(world, drive, longCoast)),
        constantDrive: this.constantDrive,
        destinationSlot: atBerth(id) ? berthAt(world, id) : this.constantDrive ? beltSite(world)?.slot : undefined,
      });
    };
    const wanted = (id: string) => this.comparing || id === (this.bound || this.target);
    // A worker can fail while solving a background alternative. Preserve
    // completed flights and let the other workers carry on. Without any left,
    // settle every remaining row in the comparison.
    const settleRest = () => {
      if (this.workers.size) return;
      const call = berth();
      if (call) settle(call);
      for (const { body } of this.sites) if (open(body.id) && wanted(body.id)) settle(body.id);
      for (const offer of offered) if (unflown(offer.to) && wanted(offer.to)) settle(offer.to);
    };
    const waiting =
      this.sites.filter(({ body }) => open(body.id) && wanted(body.id)).length +
      offered.filter((offer) => unflown(offer.to) && wanted(offer.to)).length +
      (berth() ? 1 : 0);
    // The workers already out take the next flight when they are done with theirs.
    const out = this.workers.size;
    const count = Math.min(plannerCount(), out + waiting);
    try {
      for (let i = out; i < count; i++) {
        const worker = new Worker(new URL('../lib/flight/navigation.worker.ts', import.meta.url), { type: 'module' });
        const passagesFirst = i > 0;
        const assign = (next: Worker) => hand(next, passagesFirst);
        worker.onmessage = ({ data }: MessageEvent<Result | PassagePlan>) => {
          const id = this.workers.get(worker);
          if (!id) return;
          const berthed = atBerth(id), world = berthed ? worldOf(id) : id;
          const picked = berthed || id === (this.bound || this.target);
          if (offered.some((offer) => offer.to === id)) this.flights = { ...this.flights, [id]: data as PassagePlan };
          // Eased while this one was out, or by what it says: it is flown again at 1 G.
          else if (this.flying.get(worker) !== this.driveTo(world) || this.ease(world, data as Result)) this.workers.delete(worker);
          else if (berthed) this.berths = { ...this.berths, [id]: data as Result };
          else this.routes = { ...this.routes, [id]: data as Result };
          assign(worker);
          this.tell(picked);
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

  private telling: ReturnType<typeof setTimeout> | undefined;
  /** The flight picked, and the last of the comparison, are told at once. */
  private tell(picked: boolean) {
    if (!picked && this.workers.size && handheld()) {
      this.telling ??= setTimeout(() => {
        this.telling = undefined;
        this.wake();
      }, GATHER_MS);
      return;
    }
    clearTimeout(this.telling);
    this.telling = undefined;
    this.wake();
  }

  stopWorker() {
    if (this.tuner) this.cancelTune();
    this.solvers.close();
    for (const worker of this.workers.keys()) worker.terminate();
    this.workers.clear();
  }

  togglePreview() {
    if (!this.course || !this.planning || !this.sim.clock.paused || this.tuner || this.adjustment?.error) return;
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
    this.resetTune();
    this.scrub(0);
    this.stopWorker();
    this.routes = {};
    this.berths = {};
    this.flights = {};
    this.gentle.clear();
    this.asked = undefined;
  }

  clear() {
    this.resetResults();
    this.stop = null;
    this.bound = '';
    this.planning = false;
    this.draft = { ...this.draft, call: undefined };
  }

  /** The last leg of the plotted course, where the transfer does not end at
   * the place picked. */
  get ahead(): Onward | undefined {
    if (this.tuned?.approach) return;
    const { call, slot, chosen } = this;
    if (!call || (slot !== undefined && !(chosen && 'course' in chosen && chosen.course.slot !== slot))) return;
    return { world: this.draft.target, to: call, name: this.nameOf(call) ?? 'her' };
  }

  execute(hold = false) {
    const course = this.course;
    if (!this.planning || !course || !this.departureReady() || this.tuner || this.adjustment?.error) return false;
    const legs = this.legs;
    const accepted = legs
      ? this.sim.embark(legs, hold)
      : this.stop
        ? this.sim.append(course, this.stop.refuel, hold)
        : this.sim.execute(course, hold);
    if (!accepted) return false;
    this.onward = this.ahead;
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

  /** Solve the course in hand again: her fuel or her load has changed. */
  replan() {
    if (!this.planning) return;
    this.resetResults();
    if (this.bound) this.plot(this.bound, this.drive);
    else this.plan(this.target, this.drive);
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

  snapshot(state = this.sim.state, station?: Station, inspectAt?: number) {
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
    if (this.planning && course && (this.progress > 0 || inspectAt !== undefined)) {
      const elapsed = inspectAt ?? (legs ? this.previewElapsed : now + this.progress * (course.arrival - now));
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
    const { chosen } = this;
    const selected = this.planning && this.bound ? this.flights[this.bound] : chosen;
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
      drive: this.tuned?.drive ?? this.drive,
      easedFrom: this.planning ? this.easedFrom : undefined,
      tuning: this.adjustment,
      manualBurns: this.manualBurns,
      solvingBurns: !!this.tuner,
      rotatingChart: this.rotatingChart,
      longCoast: this.longCoast,
      course,
      // The place picked at the world she is plotted to, and the leg left to
      // it after the berth: of the plot, or of the course she is on.
      call: course?.approach ? undefined : this.call,
      onward: this.planning ? this.ahead : this.onward,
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
      // The Δv in km/s of the flight her tank is too small for.
      needed: selected === chosen && chosen && 'error' in chosen ? chosen.needed : undefined,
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
