import type { StarSystem } from '../lib/astro/types';
import { launchable } from '../lib/flight/controls';
import { Propagator } from '../lib/flight/propagator';
import { FlightClock, FlightSimulation, driveAt, orient } from '../lib/flight/simulation';
import { Attitude } from '../lib/flight/attitude';
import { Navigation } from './guidance';
import { Opposition } from './opposition';
import { type Pulse, type Signal, readSensors, recharge, transmit } from '../lib/flight/sensors';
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
}

/** One live clock, independent confirmed orders and a single active planning
 * worker. Inactive drafts stay valid only while time is frozen. */
export class Fleet {
  private readonly opposition: Opposition;
  readonly clock: FlightClock = new FlightClock(
    (from, to) => this.advanceOpposition(from, to),
    () => this.opposition.combat.active && this.clock.ships.size > 0,
  );
  readonly ships: Vessel[] = [];
  selected: Vessel;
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
      (id, t, g) => this.ships[id - 1].simulation.stateAt(t, g).velocity,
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
    this.selected.guidance.stopWorker();
    this.selected = next;
    const { guidance, simulation } = next;
    // Selection during live playback must never stop the other ships.
    if (this.clock.paused && (guidance.planning || !simulation.course)) guidance.plan(guidance.target, guidance.drive);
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
    const { id, simulation, guidance } = prior;
    this.opposition.combat.resetShip(id);
    this.group = null;
    guidance.clear();
    this.clock.ships.delete(simulation);
    for (const ship of this.ships) {
      ship.pulse?.echoes.delete(id);
      ship.pulse?.heardBy.delete(id);
    }
    const ship = this.create(simulation.launchSite, id);
    this.ships[id - 1] = ship;
    this.selected = ship;
    ship.guidance.plan(ship.guidance.target, 1);
    this.opposition.observe(this.clock.elapsed, this.signals());
  }

  get underway() {
    return this.ships.filter(({ simulation }) => simulation.course && simulation.phase !== 'arrived').length;
  }

  private run() {
    if ((!this.underway && !this.opposition.combat.active) || !this.alive(this.selected.id)) return;
    // A computed course starts at an exact position and time. Only committed
    // courses may survive a clock advance, never stale worker responses.
    for (const { guidance } of this.ships) if (guidance.planning) guidance.discard();
    this.clock.paused = false;
  }

  togglePause() {
    if (!this.clock.paused) this.clock.paused = true;
    else if (!this.selected.guidance.planning || (this.opposition.combat.active && !this.selected.guidance.forecasting))
      this.run();
  }

  execute(hold: boolean) {
    if (this.alive(this.selected.id) && this.selected.guidance.execute(true) && !hold) this.run();
  }

  private alive(id: number) {
    return this.opposition.combat.unit(id).hull > 0;
  }

  targetHostile(number: number) {
    if (
      !this.alive(this.selected.id) ||
      this.selected.guidance.forecasting ||
      !this.opposition.tracks.some((t) => t.number === number)
    )
      return false;
    this.selected.lock = number;
    return true;
  }

  service() {
    return (
      !this.selected.guidance.forecasting &&
      this.selected.simulation.phase === 'arrived' &&
      this.opposition.combat.service(this.selected.id)
    );
  }

  toggleDefense(mode: 'pd' | 'evade') {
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

  get liveState() {
    const { id, simulation } = this.selected;
    return this.opposition.combat.unit(id).defense.state(simulation.state);
  }

  relativePosition() {
    const { id, simulation } = this.selected;
    return this.opposition.combat.unit(id).defense.position(simulation.relativePosition(), this.clock.elapsed);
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
      this.group = this.group ? null : new Set([this.selected.id]);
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
      (id) => this.ships[id - 1].simulation.state.velocity,
    );
  }

  cancelSalvo(number: number) {
    return !this.selected.guidance.forecasting && this.opposition.combat.cancelSalvo(number, this.clock.elapsed);
  }

  private signals(t = this.clock.elapsed, gravity?: Propagator) {
    return this.ships
      .filter((ship) => this.alive(ship.id))
      .map(({ id, simulation, pulse }) => {
        const { defense } = this.opposition.combat.unit(id);
        if (!gravity || t === this.clock.elapsed)
          return defense.signal({ id, position: simulation.state.position, burn: simulation.burn, pulse }, t);
        const course = simulation.courseAt(t);
        const position = simulation.positionAt(t, gravity);
        return defense.signal({ id, position, burn: course ? driveAt(course, t) : 0, pulse }, t);
      });
  }

  private advanceOpposition(from: number, to: number) {
    const burns: number[] = [];
    for (const { simulation } of this.ships) {
      for (const { course: c } of simulation.route) {
        if (c.arrival <= from || c.samples[0].elapsed > to) continue;
        for (const t of [(c.departure + c.cutoff) / 2, (c.brake + c.arrival) / 2]) {
          if (t > from && t <= to) burns.push(t);
        }
      }
    }
    this.opposition.advance(to, burns, (t, g) => this.signals(t, g));
    for (const ship of this.ships) {
      if (!this.alive(ship.id) && this.clock.ships.delete(ship.simulation)) {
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
    if (!this.alive(this.selected.id) || this.selected.guidance.forecasting || recharge(this.selected.pulse, elapsed))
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
    const status = this.selected.guidance.snapshot(this.liveState);
    const signals = this.signals();
    const live = new Map(signals.map((ship) => [ship.id, ship]));
    if (
      !status.preview &&
      !status.appending &&
      this.opposition.combat.unit(this.selected.id).defense.active(this.clock.elapsed)
    )
      status.burn = live.get(this.selected.id)?.burn ?? 0;
    const ships = this.ships.map(({ id, name, colour, simulation: sim, guidance, pulse }) => {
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
        position = sim.stateAt(t, this.previewGravity).position;
        const leg = sim.courseAt(t);
        if (leg) {
          orient(this.previewAttitude, leg, t);
          heading = this.previewAttitude.heading;
          burn = driveAt(leg, t);
        } else heading += ((t - this.clock.elapsed) * 2 * Math.PI) / sim.period;
      }
      return {
        id,
        name,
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
    return {
      ...status,
      ships,
      selected: this.selected.id,
      underway: this.underway,
      sensors,
      hostiles: this.opposition.tracks,
      salvo: this.salvoPlan(signals),
      combat,
    };
  }

  dispose() {
    for (const ship of this.ships) ship.guidance.clear();
    this.clock.ships.clear();
  }
}
