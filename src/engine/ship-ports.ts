import type { Berth, DockAssignments } from '../lib/flight/ship-docking';
import { isLagrange, voyageSol } from '../lib/flight/lagrange';
import { orbitalPort, portFamily, type Port } from '../lib/flight/ship-stations';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { norm, stationOrbitAt, stationRadius, type Course } from '../lib/flight/navigation';
import { Propagator, subtract, type State } from '../lib/flight/propagator';
import { holdAt } from '../lib/flight/intercept';
import type { ShipStatus } from './ship-session';
import { shipMotion } from './ship-transit';
import { berthState, departureSlot } from './ship-berth';
import { relativeMotion } from './ship-speed';

export { orbitalPort, type Port };

export interface LocalStation {
  port: Port;
  dock?: Berth;
  towardBody: Vec3;
  tangent: Vec3;
  offset: Vec3;
  range: number;
  speed: number;
}

// A separate cursor lets previews and restored departures inspect a berth
// at another time without touching guidance or the live flight.
export class OrbitalPorts {
  private readonly gravity: Propagator;
  private readonly origins = new WeakMap<Course, Port | null>();

  constructor(epoch: number) {
    // It only looks up where things are. A deck that does not know the balance
    // points never asks for one.
    this.gravity = new Propagator(voyageSol, epoch);
  }

  private origin(course: Course) {
    if (!this.origins.has(course)) {
      const slot = departureSlot(this.gravity, course);
      this.origins.set(course, slot === undefined ? null : orbitalPort(course.origin, slot));
    }
    return this.origins.get(course);
  }

  // The rings asked for at one instant: a deck asks for the same few again and
  // again while it draws one picture.
  private asked: { elapsed: number; from: Vec3; rings: Map<string, ReturnType<OrbitalPorts['orbit']>> } | undefined;

  // The ring of a world at an instant of the flight, whatever the deck is
  // looking at. A planner reads a ship's orbit from it.
  ringAt(id: string, elapsed: number, from: Vec3) {
    if (this.asked?.elapsed !== elapsed || this.asked.from !== from) this.asked = { elapsed, from, rings: new Map() };
    const known = this.asked.rings.get(id);
    if (known) return known;
    const index = this.gravity.layout.indexOf(id);
    this.gravity.seek(elapsed);
    const host = {
      body: this.gravity.layout.nodes[index].body,
      position: this.gravity.position(3 * index),
      velocity: this.gravity.velocity(3 * index, elapsed),
    };
    const ring = this.orbit({ state: { elapsed, position: from }, bodies: [host] }, id);
    this.asked.rings.set(id, ring);
    return ring;
  }

  private orbit(s: { state: Pick<State, 'elapsed' | 'position'>; bodies: ShipStatus['bodies'] }, id: string) {
    const host = s.bodies.find((b) => b.body.id === id)!;
    const radius = stationRadius(host.body);
    const index = this.gravity.layout.indexOf(id);
    const mu = this.gravity.mu[index];
    const speed = Math.sqrt(mu / radius);
    // The other seven stations are evenly phased on this same circular
    // orbit. Rotate the first station using its actual tangential velocity.
    const first = stationOrbitAt(this.gravity, id, s.state.elapsed, s.state.position, 0);
    const origin = subtract(first.position, host.position);
    const slots = Array.from({ length: 8 }, (_, slot) => {
      const angle = (TAU * slot) / 8;
      return origin.map(
        (x, i) => x * Math.cos(angle) + ((first.orbitalVelocity[i] * radius) / speed) * Math.sin(angle),
      ) as Vec3;
    });
    return {
      host: host.body,
      family: portFamily(id),
      mu,
      moons: this.gravity.layout.nodes[index].children.flatMap((i) => {
        const { body, basis } = this.gravity.layout.nodes[i];
        return isLagrange(body) ? [] : [{ body, basis, relative: subtract(this.gravity.position(i * 3), host.position) }];
      }),
      position: host.position,
      velocity: host.velocity,
      radius,
      speed,
      period: (TAU * radius) / speed,
      slots,
    };
  }

  private station(s: ShipStatus, c: Course, port: Port) {
    const host = s.bodies.find((b) => b.body.id === port.id)!;
    const { position, velocity } = berthState(
      this.gravity,
      c,
      port.id,
      port.slot,
      s.state.elapsed,
      host.position,
      host.velocity,
    );
    return { port, position, ...relativeMotion(s.state, position, velocity) };
  }

  // The point a passage to a ship was solved to, as it is now: a place on
  // her circle, astern of her. It is no berth, so it has no port.
  private meeting(s: ShipStatus, c: Course) {
    const host = s.bodies.find((b) => b.body.id === c.target)!;
    const { position, velocity } = holdAt(c, s.state.elapsed, host.position, host.velocity);
    return { name: c.passage?.name ?? '', position, ...relativeMotion(s.state, position, velocity) };
  }

  private local(s: ShipStatus, flight: Course | null | undefined, phase: ShipStatus['phase']): LocalStation | null {
    const from = s.freeFlight?.fromSlot;
    if (from === undefined && (phase === 'coasting' || phase === 'flipping')) return null;
    // A passage is flown on the drive from one orbit to another. She is at
    // a berth only once she has docked, and never while she keeps company.
    // A leg that ends on a hold ends at no berth either.
    if (flight?.passage ? phase !== 'arrived' || !!flight.intercept : s.keeping) return null;
    const arriving = phase === 'braking' || phase === 'arrived';
    if (arriving && flight?.approach) return null;
    const port =
      from !== undefined
        ? orbitalPort(s.reference, from)
        : phase === 'parked'
          ? orbitalPort('earth', null)
          : flight && (arriving ? orbitalPort(flight.target, flight.slot) : this.origin(flight));
    if (!port) return null;
    const host = s.bodies.find((b) => b.body.id === port.id)!;
    const { state } = s;
    let offset: Vec3 = [0, 0, 0];
    let tangent = subtract(state.velocity, host.velocity);
    let speed = 0;
    if (from !== undefined) {
      const station = berthState(this.gravity, undefined, port.id, from, state.elapsed, host.position, host.velocity);
      offset = subtract(station.position, state.position);
      tangent = subtract(station.velocity, host.velocity);
      speed = norm(subtract(station.velocity, state.velocity));
    } else if (flight && (phase === 'braking' || phase === 'accelerating')) {
      const station = this.station(s, flight, port);
      offset = subtract(station.position, state.position);
      tangent = subtract(tangent, station.velocity);
      speed = station.speed;
    }
    const range = norm(offset);
    if (range >= 3000) return null;
    return {
      port,
      range,
      speed,
      offset,
      tangent,
      towardBody: subtract(subtract(host.position, state.position), offset),
    };
  }

  snapshot(s: ShipStatus, dockFor?: (port: Port) => Berth) {
    // A proposed replan must not replace the berth that is actually nearby.
    const flight = s.planning && !s.preview ? s.route[s.legIndex]?.course : s.course;
    const meeting = s.course?.intercept ? this.meeting(s, s.course) : null;
    const destination =
      s.course && !meeting && !s.course.approach ? this.station(s, s.course, orbitalPort(s.course.target, s.course.slot)) : null;
    const local = this.local(s, flight, s.preview || s.phase);
    if (local && dockFor) local.dock = dockFor(local.port);
    const origin = s.course && this.origin(s.course);
    const departure =
      s.course && origin
        ? this.station(s, s.course, origin)
        : !s.course && local && local.range === 0
          ? {
              port: local.port,
              position: s.state.position,
              ...relativeMotion(s.state, s.state.position, s.state.velocity),
            }
          : null;
    const motion = shipMotion(s, flight, local);
    // On a passage, and in company, she circles a world at no berth of it.
    const circled = local?.port.id ?? (flight?.passage ? flight.target : s.keeping ? s.reference : undefined);
    const orbit = circled === undefined ? null : this.orbit(s, circled);
    // Inspect a remote station ring without changing the live reference.
    let inspected = orbit;
    const orbitFor = (id: string) => {
      if (orbit?.host.id === id) return orbit;
      if (inspected?.host.id !== id) inspected = this.orbit(s, id);
      return inspected;
    };
    return { ...s, heading: motion.heading, motion, local, orbit, orbitFor, departure, destination, meeting };
  }
}

export type ModelSky = Pick<DeckStatus, 'jd' | 'reference'> & { bodies: Pick<DeckStatus['bodies'][number], 'body'>[] };
// Aurora's flight to a ship or a station of the world she circles, or the
// ship she keeps company with: its chart key, its name, and how far off it is.
export type Passage = {
  to: string;
  name: string;
  state: 'underway' | 'keeping';
  /** Final approach under way, or clamps locked once keeping station. */
  hardDock?: boolean;
  // Under way: when she lights the drive, and when she is there.
  departure?: number;
  arrival?: number;
  range?: number;
};
export type DeckStatus = ReturnType<OrbitalPorts['snapshot']> & {
  // What the charts write beside the player's ship. Left out, she is Aurora.
  shipName?: string;
  merchantFleet?: boolean;
  watch?: import('../lib/flight/orbit-sensors').OrbitWatch;
  // What another ship than Aurora weighs, for what her tank is worth.
  mass?: import('../lib/flight/fuel').MassProfile;
  docks?: DockAssignments;
  berth?: Port;
  passage?: Passage;
  escortFix?: State;
  escortDeltaV?: number;
  escortHost?: string;
  patrols?: import('./fleet-intercepts').Patrol[];
  // The ships of a story that sail under Aurora's orders.
  force?: import('./task-force').TaskForce;
};
