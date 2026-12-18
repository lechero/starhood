import type { StarSystem } from '../lib/astro/types';
import { launchable } from '../lib/flight/controls';
import { Propagator } from '../lib/flight/propagator';
import { FlightClock, FlightSimulation, driveAt, orient } from '../lib/flight/simulation';
import { Attitude } from '../lib/flight/attitude';
import { Navigation } from './guidance';

const names = ['Aster', 'Vega', 'Lyra', 'Orion', 'Nova', 'Atlas', 'Echo', 'Cygnus'];
const colours = ['#7fe7ff', '#c4a4ff', '#7bf4bd', '#ff96af', '#ffd182', '#9aafff', '#fd98ec', '#b9ed75'];

interface Vessel {
  id: number;
  name: string;
  colour: string;
  simulation: FlightSimulation;
  guidance: Navigation;
}

/** One live clock, independent confirmed orders and a single active planning
 * worker. Inactive drafts stay valid only while time is frozen. */
export class Fleet {
  readonly clock = new FlightClock();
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
    this.selected.guidance.plan(this.selected.guidance.target, 1);
  }

  private create(site: string, id: number): Vessel {
    // Separate ships around the parking orbit, even with a common launch site.
    const heading = Math.PI / 3 + (id - 1) * Math.PI * (3 - Math.sqrt(5));
    const simulation = new FlightSimulation(this.system, site, this.epoch, this.clock, heading);
    const guidance = new Navigation(simulation, this.wake, false);
    if (id > 1 && site === 'earth') guidance.target = 'mars';
    return {
      id,
      simulation,
      guidance,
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
  }

  restart() {
    const { id, simulation, guidance } = this.selected;
    guidance.clear();
    this.clock.ships.delete(simulation);
    const ship = this.create(simulation.launchSite, id);
    this.ships[id - 1] = ship;
    this.selected = ship;
    ship.guidance.plan(ship.guidance.target, 1);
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

  snapshot() {
    const status = this.selected.guidance.snapshot();
    const ships = this.ships.map(({ id, name, colour, simulation: sim, guidance }) => {
      const course = sim.course;
      let position = sim.state.position;
      let heading = sim.attitude.heading;
      let burn = sim.burn;
      if (id === this.selected.id) {
        position = status.state.position;
        heading = status.heading;
        burn = status.burn;
      } else if (status.preview) {
        const t = status.state.elapsed;
        position = sim.stateAt(t, this.previewGravity).position;
        if (course) {
          orient(this.previewAttitude, course, t);
          heading = this.previewAttitude.heading;
          burn = driveAt(course, t);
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
        fuel: sim.fuel,
        reference: sim.reference.id,
        phase: sim.phase,
        draft: guidance.planning,
        target: guidance.target,
        drive: guidance.drive,
        queued: !!course && course.samples[0].elapsed === this.clock.elapsed && this.clock.paused,
        remaining: course ? Math.max(0, course.arrival - this.clock.elapsed) : 0,
      };
    });
    return { ...status, ships, selected: this.selected.id, underway: this.underway };
  }

  dispose() {
    for (const ship of this.ships) ship.guidance.clear();
    this.clock.ships.clear();
  }
}
