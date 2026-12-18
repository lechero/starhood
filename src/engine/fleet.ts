import type { StarSystem } from '../lib/astro/types';
import { launchable } from '../lib/flight/controls';
import { Propagator } from '../lib/flight/propagator';
import { FlightClock, FlightSimulation, driveAt, orient } from '../lib/flight/simulation';
import { Attitude } from '../lib/flight/attitude';
import { Navigation } from './guidance';
import { Opposition } from './opposition';
import { type Pulse, readSensors, recharge, transmit } from '../lib/flight/sensors';

const names = ['Aster', 'Vega', 'Lyra', 'Orion', 'Nova', 'Atlas', 'Echo', 'Cygnus'];
const colours = ['#7fe7ff', '#c4a4ff', '#7bf4bd', '#ff96af', '#ffd182', '#9aafff', '#fd98ec', '#b9ed75'];

interface Vessel {
  id: number;
  name: string;
  colour: string;
  simulation: FlightSimulation;
  guidance: Navigation;
  pulse: Pulse | null;
}

/** One live clock, independent confirmed orders and a single active planning
 * worker. Inactive drafts stay valid only while time is frozen. */
export class Fleet {
  private readonly opposition: Opposition;
  readonly clock = new FlightClock((from, to) => this.advanceOpposition(from, to));
  readonly ships: Vessel[] = [];
  selected: Vessel;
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
    this.opposition = new Opposition(system, epoch, site);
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
      name: names[id - 1] ?? 'Ship ' + id,
      colour: colours[(id - 1) % colours.length],
    };
  }

  select(id: number) {
    const next = this.ships.find((ship) => ship.id === id);
    if (!next || next === this.selected) return;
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

  restart() {
    const { id, simulation, guidance } = this.selected;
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
    if (!this.underway) return;
    // A computed course starts at an exact position and time. Only committed
    // courses may survive a clock advance, never stale worker responses.
    for (const { guidance } of this.ships) if (guidance.planning) guidance.discard();
    this.clock.paused = false;
  }

  togglePause() {
    if (!this.clock.paused) this.clock.paused = true;
    else if (!this.selected.guidance.planning) this.run();
  }

  execute(hold: boolean) {
    if (this.selected.guidance.execute(true) && !hold) this.run();
  }

  private signals(t = this.clock.elapsed, gravity?: Propagator) {
    return this.ships.map(({ id, simulation, pulse }) => {
      if (!gravity || t === this.clock.elapsed)
        return { id, position: simulation.state.position, burn: simulation.burn, pulse };
      const course = simulation.courseAt(t);
      return { id, position: simulation.positionAt(t, gravity), burn: course ? driveAt(course, t) : 0, pulse };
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
  }

  pulse() {
    const { elapsed } = this.clock;
    if (this.selected.guidance.forecasting || recharge(this.selected.pulse, elapsed)) return false;
    const signals = this.signals();
    this.selected.pulse = transmit(signals[this.selected.id - 1], this.opposition.receivers(signals), elapsed);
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
    const status = this.selected.guidance.snapshot();
    const ships = this.ships.map(({ id, name, colour, simulation: sim, guidance, pulse }) => {
      const course = sim.course;
      let position = sim.state.position;
      let heading = sim.attitude.heading;
      let burn = sim.burn;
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
    const signals = this.signals();
    const sensors = readSensors(signals[this.selected.id - 1], signals, this.clock.elapsed);
    return {
      ...status,
      ships,
      selected: this.selected.id,
      underway: this.underway,
      sensors,
      hostiles: this.opposition.tracks,
    };
  }

  dispose() {
    for (const ship of this.ships) ship.guidance.clear();
    this.clock.ships.clear();
  }
}
