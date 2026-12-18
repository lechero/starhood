import type { StarSystem } from '../lib/astro/types';
import { FORMATIONS, type Shape, launchable } from '../lib/flight/controls';
import { Propagator, subtract } from '../lib/flight/propagator';
import { type Formation, Station, offsetOf, slots } from '../lib/flight/formation';
import { FlightClock, FlightSimulation, driveAt, orient } from '../lib/flight/simulation';
import { Attitude } from '../lib/flight/attitude';
import { Navigation } from './guidance';
import { Opposition } from './opposition';
import { planIntercept, localLimit } from '../lib/flight/intercept';
import { orbitalEstimate } from '../lib/flight/prediction';
import type { Course } from '../lib/flight/navigation';
import { type Pulse, type Signal, readSensors, recharge, transmit } from '../lib/flight/sensors';
import type { Design } from '../lib/flight/shipyard';
import { MAX_WAVES } from '../lib/flight/salvo';

const names = ['Aster', 'Vega', 'Lyra', 'Orion', 'Nova', 'Atlas', 'Echo', 'Cygnus'];
const colours = ['#7fe7ff', '#c4a4ff', '#7bf4bd', '#ff96af', '#ffd182', '#9aafff', '#fd98ec', '#b9ed75'];

interface Vessel {
  id: number;
  name: string;
  colour: string;
  simulation: FlightSimulation;
  guidance: Navigation;
  pulse: Pulse | null;
  lock: number | null;
  home: string;
  formation?: Formation;
  station?: Station;
}

/** One live clock, independent confirmed orders and a single active planning
 * worker. Inactive drafts stay valid only while time is frozen. */
export class Fleet {
  private readonly opposition: Opposition;
  readonly clock: FlightClock = new FlightClock(
    (from, to) => this.advanceOpposition(from, to),
    () => (this.watching || this.opposition.combat.active) && this.clock.ships.size > 0,
    () => this.rally(),
  );
  readonly ships: Vessel[] = [];
  selected: Vessel;
  private interceptDraft: {
    number: number;
    ship: number;
    drive: number;
    separation: number;
    error: string;
    canObserve: boolean;
    course?: Course;
  } | null = null;
  private readonly passes = new WeakMap<Course, { number: number; range: number | null; planned: number }>();
  private nextFormation = 1;
  private watching = false;
  private group: Set<number> | null = null;
  private waves = 2;
  private sync = true;
  private readonly previewGravity: Propagator;
  private readonly previewAttitude = new Attitude(0);

  constructor(
    private readonly system: StarSystem,
    site: string,
    private readonly epoch: number,
    private readonly wake: () => void,
  ) {
    this.previewGravity = new Propagator(system, epoch);
    this.selected = this.create(site, 1);
    this.ships.push(this.selected, this.create(site, 2));
    this.opposition = new Opposition(
      system,
      epoch,
      site,
      (id) => this.ships[id - 1].name,
      (id, t, g) => this.stationState(this.ships[id - 1], t, g).velocity,
    );
    this.opposition.observe(0, this.signals());
    this.selected.guidance.plan(this.selected.guidance.target, 1);
  }

  private create(site: string, id: number): Vessel {
    // Separate ships around the parking orbit, even with a common launch site.
    const heading = Math.PI / 3 + (id - 1) * Math.PI * (3 - Math.sqrt(5));
    const simulation = new FlightSimulation(this.system, site, this.epoch, this.clock, heading);
    const guidance = new Navigation(simulation, this.wake, false, id > 1 && site === 'earth' ? 'mars' : undefined);
    return {
      id,
      home: site,
      simulation,
      guidance,
      pulse: null,
      lock: null,
      name: names[id - 1] ?? 'Ship ' + id,
      colour: colours[(id - 1) % colours.length],
    };
  }

  select(id: number) {
    const next = this.ships.find((ship) => ship.id === id);
    if (!next || !this.alive(id) || next === this.selected) return;
    this.group = null;
    this.interceptDraft = null;
    this.selected.guidance.previewPlaying = false;
    if (next.simulation === this.selected.simulation) {
      this.selected = next;
      return;
    }
    this.selected.guidance.stopWorker();
    this.selected = next;
    const { guidance, simulation } = next;
    // Selection during live playback must never stop the other ships.
    if (this.clock.paused && !this.assembling && (guidance.planning || (!simulation.course && !next.formation)))
      guidance.plan(guidance.target, guidance.drive);
  }

  private members(vessel = this.selected) {
    return vessel.formation ? this.ships.filter((s) => s.formation === vessel.formation) : [vessel];
  }

  private rally() {
    let last: Station | undefined;
    for (const { station } of this.ships) {
      if (station && station.end > this.clock.elapsed && (!last || station.end > last.end)) last = station;
    }
    return last;
  }

  get assembling() {
    return this.members().some((s) => (s.station?.end ?? 0) > this.clock.elapsed);
  }

  private joinBlock(ship: Vessel) {
    if (!this.alive(ship.id)) return 'Disabled';
    if (ship.formation && ship.formation !== this.selected.formation) return ship.formation.name;
    if (ship.guidance.forecasting) return 'Reset preview';
    if ((ship.station?.end ?? 0) > this.clock.elapsed) return 'Assembling';
    if (ship.simulation.reference.id !== this.selected.simulation.reference.id) return 'Different body';
    if (!['parked', 'arrived'].includes(ship.simulation.phase)) return 'Has orders';
    if (this.opposition.combat.active) return 'In combat';
    return '';
  }

  /** One simulation and planner per shared trajectory. Each vessel keeps
   * its own combat, sensor and station-keeping state. */
  form(ids: number[], shape: Shape, name = '') {
    const previous = this.selected.formation;
    const lead = previous ? this.ships[previous.leader - 1] : this.selected;
    const existing = this.members();
    const roster = new Set([...existing.map((s) => s.id), ...ids]);
    const ships = [lead, ...this.ships.filter((s) => s !== lead && roster.has(s.id))];
    if (
      !FORMATIONS.includes(shape) ||
      ships.length <= existing.length ||
      ships.length !== roster.size ||
      ships.some((s) => this.joinBlock(s))
    )
      return false;
    this.clock.paused = true;
    this.group = null;
    this.cancelIntercept();
    const id = previous?.id ?? this.nextFormation++;
    const formation = { id, name: name.trim().slice(0, 18) || previous?.name || 'Fleet ' + id, leader: lead.id, shape };
    const sim = lead.simulation;
    const centre = sim.relativePosition();
    const body = 3 * sim.gravity.layout.indexOf(sim.reference.id);
    const offsets = slots(ships.length, shape, sim.attitude.heading);
    sim.refuel();
    ships.forEach((s, i) => {
      s.guidance.clear();
      s.station = new Station(
        this.clock.elapsed,
        body,
        centre,
        s.simulation.relativePosition(),
        offsetOf(s.station),
        offsets[i],
      );
      s.formation = formation;
      if (s.simulation !== sim) {
        this.clock.ships.delete(s.simulation);
        s.simulation = sim;
        s.guidance = lead.guidance;
      }
    });
    this.opposition.observe(this.clock.elapsed, this.signals());
    return true;
  }

  reshape(shape: Shape) {
    const formation = this.selected.formation;
    if (
      !formation ||
      !FORMATIONS.includes(shape) ||
      formation.shape === shape ||
      this.assembling ||
      this.selected.guidance.planning ||
      this.opposition.combat.active
    )
      return false;
    this.clock.paused = true;
    this.cancelIntercept();
    const ships = this.members().sort((a, b) => Number(b.id === formation.leader) - Number(a.id === formation.leader));
    const sim = this.selected.simulation;
    const offsets = slots(ships.length, shape, sim.attitude.heading);
    const body = 3 * sim.gravity.layout.indexOf(sim.reference.id);
    const centre = sim.relativePosition();
    ships.forEach((s, i) => {
      s.station = new Station(this.clock.elapsed, body, centre, centre, offsetOf(s.station), offsets[i]);
    });
    formation.shape = shape;
    return true;
  }

  /** Detach onto the current trajectory. No teleport, refill or recall
   * of in-flight missiles, including when a leader is disabled. */
  private detach(ship: Vessel) {
    const formation = ship.formation;
    if (!formation) return;
    const others = this.members(ship).filter((s) => s !== ship);
    ship.formation = undefined;
    ship.simulation = ship.simulation.fork();
    ship.guidance = new Navigation(ship.simulation, this.wake, false, ship.guidance.target);
    if (others.length === 1) others[0].formation = undefined;
    else if (others.length && formation.leader === ship.id) formation.leader = others[0].id;
  }

  split(disband = false) {
    if (!this.selected.formation || this.selected.guidance.forecasting || this.assembling) return false;
    this.clock.paused = true;
    this.group = null;
    this.cancelIntercept();
    if (!disband) this.selected.guidance.stopWorker();
    const ships = disband ? this.members().filter((s) => s !== this.selected) : [this.selected];
    for (const ship of ships) this.detach(ship);
    this.opposition.observe(this.clock.elapsed, this.signals());
    return true;
  }

  add(site: string) {
    if (!this.system.bodies.some((b) => b.id === site && launchable(b))) return;
    this.clock.paused = true;
    const ship = this.create(site, this.ships.length + 1);
    this.ships.push(ship);
    this.select(ship.id);
    this.opposition.observe(this.clock.elapsed, this.signals());
  }

  restart(restore = this.selected.id) {
    const prior = this.ships.find((ship) => ship.id === restore);
    if (!prior || (prior !== this.selected && this.alive(restore))) return;
    this.selected.guidance.stopWorker();
    this.detach(prior);
    const { id, simulation, guidance } = prior;
    this.interceptDraft = null;
    this.opposition.combat.resetShip(id);
    this.opposition.resetFriendly(id);
    this.group = null;
    guidance.clear();
    this.clock.ships.delete(simulation);
    for (const ship of this.ships) {
      ship.pulse?.echoes.delete(id);
      ship.pulse?.heardBy.delete(id);
    }
    const ship = this.create(prior.home, id);
    this.ships[id - 1] = ship;
    this.selected = ship;
    ship.guidance.plan(ship.guidance.target, 1);
    this.opposition.observe(this.clock.elapsed, this.signals());
  }

  get underway() {
    return this.ships.filter(({ simulation }) => simulation.course && simulation.phase !== 'arrived').length;
  }

  private run() {
    this.interceptDraft = null;
    if (
      (!this.watching && !this.underway && !this.opposition.combat.active && !this.rally()) ||
      !this.alive(this.selected.id)
    )
      return;
    // A computed course starts at an exact position and time. Only committed
    // courses may survive a clock advance, never stale worker responses.
    for (const { guidance } of this.ships) if (guidance.planning) guidance.discard();
    this.clock.paused = false;
  }

  /** Listening watch can advance parked orbits without a flight order. */
  watch(run: boolean) {
    const ready = run && this.alive(this.selected.id) && !this.selected.guidance.forecasting;
    // A watch provides a clock for parked ships. Never cap an existing
    // transfer at the combat rate just because it was resumed on radar.
    this.watching = ready && !this.underway && !this.rally();
    if (ready) this.run();
    else this.clock.paused = true;
  }

  endWatch() {
    if (!this.watching) return;
    this.watching = false;
    if (!this.underway && !this.opposition.combat.active && !this.rally()) this.clock.paused = true;
  }

  togglePause() {
    this.watching = false;
    if (!this.clock.paused) this.clock.paused = true;
    else if (!this.selected.guidance.planning || (this.opposition.combat.active && !this.selected.guidance.forecasting))
      this.run();
  }

  execute(hold: boolean) {
    if (!this.assembling && this.alive(this.selected.id) && this.selected.guidance.execute(true) && !hold) this.run();
  }

  alive(id: number) {
    return this.opposition.combat.unit(id).hull > 0;
  }

  targetHostile(number: number) {
    if (
      !this.alive(this.selected.id) ||
      this.selected.guidance.forecasting ||
      !this.opposition.tracks.some((t) => t.number === number)
    )
      return false;
    this.interceptDraft = null;
    this.selected.lock = number;
    return true;
  }

  private prediction() {
    return this.observations.find((report) => report.number === this.selected.lock)?.prediction ?? null;
  }

  private interceptBlock() {
    const { simulation: sim, lock, guidance } = this.selected;
    if (lock === null) return 'Lock a live contact first.';
    const report = this.opposition.tracks.find((t) => t.number === lock && t.live);
    if (!report) return 'Contact lost. A live track is required.';
    if (!this.alive(this.selected.id) || guidance.forecasting) return 'Return to a live ship.';
    if (this.assembling) return 'Finish assembling the formation first.';
    if (sim.course && !sim.course.intercept && sim.phase !== 'arrived') return 'Finish the existing route first.';
    const centre = sim.gravity.position(3 * sim.gravity.layout.indexOf(sim.reference.id));
    if (Math.hypot(...subtract(report.position, centre)) > localLimit(sim.reference.radiusKm))
      return 'Outside the local intercept area.';
    return '';
  }

  prepareIntercept(drive = 2, separation = 1000) {
    this.clock.paused = true;
    const { id, lock, simulation: sim } = this.selected;
    const track = this.prediction();
    const blocked = this.interceptBlock();
    const error = blocked || (!track ? 'Collect at least 5 seconds of continuous fixes.' : '');
    const order = { number: lock ?? 0, ship: id, drive, separation, canObserve: !blocked && !track };
    if (error || !track) {
      this.interceptDraft = { ...order, error };
      return;
    }
    const result = planIntercept(this.previewGravity, {
      ...order,
      track,
      body: this.previewGravity.layout.indexOf(sim.reference.id),
      start: sim.state,
      fuel: sim.fuel,
      slots: this.members().map((ship) => offsetOf(ship.station)),
    });
    this.interceptDraft = { ...order, error: '', ...result };
  }

  observeIntercept() {
    const draft = this.interceptDraft;
    if (!draft || !this.clock.paused || this.interceptBlock() || this.prediction()) return;
    const rate = this.clock.rate;
    this.clock.rate = 50;
    this.watch(true);
    for (let i = 0; i < 2; i++) this.clock.advance(0.1);
    this.clock.rate = rate;
    this.watch(false);
    this.prepareIntercept(draft.drive, draft.separation);
  }

  cancelIntercept() {
    this.interceptDraft = null;
  }

  commitIntercept() {
    const draft = this.interceptDraft;
    const { id, lock, simulation } = this.selected;
    if (
      !draft?.course ||
      id !== draft.ship ||
      lock !== draft.number ||
      !this.clock.paused ||
      this.interceptBlock() ||
      !this.prediction()
    )
      return false;
    if (!simulation.execute(draft.course, true)) return false;
    this.interceptDraft = null;
    this.watching = false;
    this.run();
    return true;
  }

  private get refitBlock() {
    const { id, simulation, guidance } = this.selected;
    if (!this.alive(id)) return 'Ship disabled';
    if (guidance.forecasting) return 'Reset preview';
    if (this.opposition.combat.active) return 'In combat';
    if (this.assembling || !['arrived', 'parked'].includes(simulation.phase)) return 'Dock to refit';
    return '';
  }

  refit(design: Design) {
    if (this.refitBlock || !this.opposition.combat.refit(this.selected.id, design)) return false;
    this.clock.paused = true;
    this.opposition.observe(this.clock.elapsed, this.signals());
    return true;
  }

  design(id: number) {
    return this.opposition.combat.unit(id).fit.design;
  }

  silent() {
    const { id, guidance } = this.selected;
    if (!this.alive(id) || guidance.forecasting) return false;
    const unit = this.opposition.combat.unit(id);
    unit.silent = !unit.silent;
    this.opposition.observe(this.clock.elapsed, this.signals());
    return true;
  }

  service() {
    return (
      !this.selected.guidance.forecasting &&
      this.selected.simulation.phase === 'arrived' &&
      this.opposition.combat.service(this.selected.id)
    );
  }

  toggleDefense(mode: 'pd' | 'evade' | 'cover') {
    const { id, guidance } = this.selected;
    if (!this.alive(id) || guidance.forecasting) return false;
    const { defense } = this.opposition.combat.unit(id);
    defense[mode] = !defense[mode];
    return true;
  }

  evade() {
    const { id, guidance } = this.selected;
    if (guidance.forecasting) return false;
    const signals = this.signals();
    const ship = signals.find((s) => s.id === id);
    if (!ship || !this.opposition.combat.evade(this.clock.elapsed, ship)) return false;
    this.opposition.observe(this.clock.elapsed, this.signals());
    return true;
  }

  private stationState(ship: Vessel, time?: number, gravity = ship.simulation.gravity) {
    const base = time === undefined ? ship.simulation.state : ship.simulation.stateAt(time, gravity);
    return ship.station?.state(base, gravity) ?? base;
  }

  get observations() {
    const { simulation, guidance } = this.selected;
    const frame = this.previewGravity.layout.indexOf(simulation.reference.id);
    return this.opposition.observations.map((o) => ({
      ...o,
      prediction:
        !guidance.forecasting &&
        o.hull &&
        o.trail.latest.time === this.clock.elapsed &&
        Math.hypot(...subtract(o.trail.latest.position, simulation.state.position)) < 500000
          ? orbitalEstimate(o.trail, true, this.previewGravity, frame)
          : null,
    }));
  }
  friendlyTrail(id: number) {
    return this.opposition.friendlyTrail(id);
  }

  get liveState() {
    return this.opposition.combat.unit(this.selected.id).defense.state(this.stationState(this.selected));
  }

  relativePosition(ship = this.selected) {
    const { simulation } = ship;
    const g = simulation.gravity;
    const actual = this.opposition.combat
      .unit(ship.id)
      .defense.position(this.stationState(ship).position, this.clock.elapsed);
    return subtract(actual, g.position(3 * g.layout.indexOf(simulation.reference.id)));
  }

  fireBattery() {
    const { id, lock, guidance, simulation } = this.selected;
    if (lock === null || guidance.forecasting) return false;
    const g = simulation.gravity;
    return this.opposition.combat.fireBattery(
      id,
      lock,
      this.liveState,
      g.position(g.layout.indexOf('earth') * 3),
      (target) => this.opposition.trackedVelocity(target, this.clock.elapsed),
    );
  }

  launchMissile() {
    const { id, lock, guidance, simulation } = this.selected;
    if (lock === null || guidance.forecasting) return false;
    const g = simulation.gravity;
    return this.opposition.combat.fire(id, lock, this.liveState, g.position(g.layout.indexOf('earth') * 3));
  }

  /** Group orders use the command ship's contact without replacing any
   * other ship's lock, navigation draft, or confirmed itinerary. */
  editSalvo(action: 'toggle' | 'all' | 'sync' | 'waves' | 'member', value?: number) {
    if (this.selected.guidance.forecasting || !this.alive(this.selected.id)) return;
    if (action === 'toggle') {
      this.group = this.group ? null : new Set(this.members().map((s) => s.id));
      return;
    }
    if (
      action === 'member' &&
      value !== undefined &&
      this.ships.some((ship) => ship.id === value && this.alive(value))
    ) {
      this.group ??= new Set([this.selected.id]);
      if (!this.group.delete(value)) this.group.add(value);
      return;
    }
    if (!this.group) return;
    if (action === 'sync') this.sync = !this.sync;
    if (action === 'waves' && value && Number.isInteger(value) && value >= 1 && value <= MAX_WAVES) this.waves = value;
    if (action === 'all') {
      const { clear, members } = this.salvoPlan(this.signals())!;
      this.group = new Set(clear ? [] : members.filter((m) => !m.blocked).map((m) => m.id));
    }
  }

  private salvoPlan(signals: Signal[]) {
    if (!this.group || this.selected.guidance.forecasting) return null;
    return this.opposition.combat.plan(
      this.group,
      this.selected.lock,
      this.clock.elapsed,
      signals,
      this.waves,
      this.sync,
    );
  }

  launchSalvo() {
    const { lock, simulation, guidance } = this.selected;
    if (!this.group || lock === null || guidance.forecasting) return false;
    const g = simulation.gravity;
    return this.opposition.combat.order(
      this.group,
      lock,
      this.clock.elapsed,
      this.signals(),
      this.waves,
      this.sync,
      g.position(g.layout.indexOf('earth') * 3),
      (id) => this.stationState(this.ships[id - 1]).velocity,
    );
  }

  cancelSalvo(number: number) {
    return !this.selected.guidance.forecasting && this.opposition.combat.cancelSalvo(number, this.clock.elapsed);
  }

  private signals(t = this.clock.elapsed, gravity?: Propagator) {
    return this.ships
      .filter((ship) => this.alive(ship.id))
      .map(({ id, simulation, pulse, station, formation }) => {
        const { defense, silent, fit, exposedUntil } = this.opposition.combat.unit(id);
        const live = !gravity || t === this.clock.elapsed;
        const g = live ? simulation.gravity : gravity;
        const base = live ? simulation.state.position : simulation.positionAt(t, g);
        const position = station?.position(base, t, g) ?? base;
        const course = simulation.courseAt(t);
        const burn =
          station && t > station.start && t < station.end
            ? 1
            : live
              ? simulation.burn
              : course
                ? driveAt(course, t)
                : 0;
        return defense.signal(
          {
            id,
            position,
            burn,
            pulse,
            quiet: silent && t >= exposedUntil ? fit.quiet : undefined,
            fleet: formation?.id,
          },
          t,
        );
      });
  }

  private advanceOpposition(from: number, to: number) {
    const burns: number[] = [];
    for (const simulation of this.clock.ships) {
      for (const { course: c } of simulation.route) {
        if (c.arrival <= from || c.samples[0].elapsed > to) continue;
        for (const t of [(c.departure + c.cutoff) / 2, (c.brake + c.arrival) / 2]) {
          if (t > from && t <= to) burns.push(t);
        }
      }
    }
    this.opposition.advance(to, burns, (t, g) => this.signals(t, g));
    // Record the formation centre's separation using a live fix only.
    for (const sim of this.clock.ships) {
      const course = sim.route.at(-1)?.course;
      if (!course?.intercept || course.arrival !== to) continue;
      const { number, separation } = course.intercept;
      const track = this.opposition.tracks.find((t) => t.number === number && t.live && t.time === to);
      const range = track ? Math.hypot(...subtract(track.position, sim.state.position)) : null;
      this.passes.set(course, { number, range, planned: separation });
    }
    for (const ship of this.ships) {
      if (!this.alive(ship.id) && this.clock.ships.has(ship.simulation)) {
        this.detach(ship);
        this.clock.ships.delete(ship.simulation);
        ship.station = undefined;
        this.group?.delete(ship.id);
        ship.guidance.clear();
        ship.simulation.route = [];
        ship.lock = null;
      }
    }
    if (!this.alive(this.selected.id)) {
      this.group = null;
      this.selected = this.ships.find((ship) => this.alive(ship.id)) ?? this.selected;
    }
  }

  pulse() {
    const { elapsed } = this.clock;
    if (
      !this.alive(this.selected.id) ||
      this.opposition.combat.unit(this.selected.id).silent ||
      this.selected.guidance.forecasting ||
      recharge(this.selected.pulse, elapsed)
    )
      return false;
    const signals = this.signals();
    this.selected.pulse = transmit(
      signals.find((s) => s.id === this.selected.id)!,
      this.opposition.receivers(signals),
      elapsed,
    );
    this.opposition.observe(elapsed, this.signals());
    return true;
  }

  setRefuel(index: number, enabled: boolean) {
    if (this.selected.guidance.planning) return false;
    this.clock.paused = true;
    return this.selected.simulation.setRefuel(index, enabled);
  }

  removeLast() {
    if (this.selected.guidance.planning) return;
    this.clock.paused = true;
    this.selected.simulation.removeLast();
  }

  snapshot() {
    const status = this.selected.guidance.snapshot(this.liveState, this.selected.station);
    const { formation, station } = this.selected;
    const members = this.members();
    const assembling = Math.max(0, ...members.map((s) => (s.station?.end ?? 0) - this.clock.elapsed));
    const signals = this.signals();
    const live = new Map(signals.map((ship) => [ship.id, ship]));
    if (
      !status.preview &&
      !status.appending &&
      (assembling || this.opposition.combat.unit(this.selected.id).defense.active(this.clock.elapsed))
    )
      status.burn = live.get(this.selected.id)?.burn ?? 0;
    const ships = this.ships.map((ship) => {
      const { id, name, colour, simulation: sim, guidance, pulse } = ship;
      const course = sim.course;
      let position = live.get(id)?.position ?? sim.state.position;
      let heading = sim.attitude.heading;
      let burn = live.get(id)?.burn ?? 0;
      if (id === this.selected.id) {
        position = status.state.position;
        heading = status.heading;
        burn = status.burn;
      } else if (status.preview || status.appending) {
        const t = status.state.elapsed;
        const base = sim === this.selected.simulation ? status.state : sim.stateAt(t, this.previewGravity);
        const centre =
          sim === this.selected.simulation && station ? subtract(base.position, station.offset) : base.position;
        position = ship.station?.position(centre, t, this.previewGravity) ?? centre;
        const leg = sim === this.selected.simulation ? status.course : sim.courseAt(t);
        if (leg) {
          orient(this.previewAttitude, leg, t);
          heading = this.previewAttitude.heading;
          burn = driveAt(leg, t);
        } else heading += ((t - this.clock.elapsed) * 2 * Math.PI) / sim.period;
      }
      return {
        id,
        name,
        fleet: ship.formation?.id,
        fleetName: ship.formation?.name,
        lead: ship.formation?.leader === id,
        joinBlock: this.joinBlock(ship),
        shipClass: this.design(id).hull,
        design: this.design(id),
        trail: this.opposition.friendlyTrail(id),
        pd: this.opposition.combat.unit(id).defense.snapshot(this.clock.elapsed),
        hull: this.opposition.combat.unit(id).hull,
        colour,
        position,
        heading,
        burn,
        course,
        route: sim.route,
        legIndex: sim.legIndex,
        fuel: sim.fuel,
        lastPulse: pulse?.time ?? null,
        reference: sim.reference.id,
        phase: sim.phase,
        draft: guidance.planning,
        target: guidance.target,
        drive: guidance.drive,
        queued: !!course && sim.route[0].course.samples[0].elapsed === this.clock.elapsed && this.clock.paused,
        remaining: course ? Math.max(0, course.arrival - this.clock.elapsed) : 0,
      };
    });
    const observer = live.get(this.selected.id) ?? {
      id: this.selected.id,
      position: status.state.position,
      burn: 0,
      pulse: null,
    };
    const sensors = readSensors(observer, signals, this.clock.elapsed);
    const combat = this.opposition.combat.snapshot(
      this.selected.id,
      this.selected.lock,
      this.clock.elapsed,
      observer.position,
      this.selected.guidance.forecasting,
      this.previewGravity,
    );
    const last = this.selected.simulation.route.at(-1)?.course;
    const observations = this.observations;
    return {
      ...status,
      prediction: observations.find((o) => o.number === this.selected.lock)?.prediction ?? null,
      interceptDraft: this.interceptDraft,
      pass: last ? (this.passes.get(last) ?? null) : null,
      watching: this.watching,
      ships,
      formation: formation ? { ...formation, count: members.length } : null,
      assembling,
      rallying: !!this.rally(),
      refitBlock: this.refitBlock,
      cover: this.opposition.combat.escorts(this.clock.elapsed, observer, signals).map((ship) => ship.id),
      selected: this.selected.id,
      underway: this.underway,
      sensors,
      hostiles: this.opposition.tracks,
      observations,
      solution: this.selected.guidance.forecasting ? null : this.opposition.solution(combat.target, status.state),
      patrols: this.opposition.observedGroups,
      salvo: this.salvoPlan(signals),
      combat,
    };
  }

  dispose() {
    for (const ship of this.ships) ship.guidance.clear();
    this.clock.ships.clear();
  }
}
