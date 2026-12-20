import { sol } from '../data/sol';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { norm, stationOrbitAt, stationRadius, type Course } from '../lib/flight/navigation';
import { Propagator, subtract } from '../lib/flight/propagator';
import type { ShipStatus } from './ship-session';
import { shipMotion } from './ship-transit';
import { relativeMotion } from './ship-speed';

const ports: Record<string, [string, number, 'habitat' | 'relay' | 'depot']> = {
  mercury: ['Caloris', 0xffae54, 'relay'],
  venus: ['Vesper', 0xffba70, 'habitat'],
  earth: ['Meridian', 0x37bfff, 'habitat'],
  moon: ['Selene', 0xffa43e, 'relay'],
  mars: ['Ares', 0xf26944, 'depot'],
  jupiter: ['Jove', 0xeb9c63, 'depot'],
  saturn: ['Atlas', 0xfad171, 'habitat'],
  uranus: ['Caelus', 0x49ddd7, 'relay'],
  neptune: ['Triton', 0x719bff, 'depot'],
};

export function orbitalPort(id: string, slot: number | null) {
  const [base, color, type] = ports[id];
  const code = slot === null ? 'Yard' : String(slot + 1).padStart(2, '0');
  return { id, slot, name: base + ' ' + code, color, type };
}

export type Port = ReturnType<typeof orbitalPort>;
export interface LocalStation {
  port: Port;
  towardBody: Vec3;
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
    this.gravity = new Propagator(sol, epoch);
  }

  private origin(course: Course) {
    if (!this.origins.has(course)) {
      const first = course.samples[0];
      const port = stationOrbitAt(this.gravity, course.origin, first.elapsed, first.position);
      const offset = subtract(first.position, course.originPath[0]);
      const earth = this.gravity.layout.nodes[this.gravity.layout.indexOf('earth')].body;
      const yard =
        course.origin === 'earth' &&
        Math.abs(offset[2]) < 0.001 &&
        Math.abs(norm(offset) - stationRadius(earth)) < 0.001;
      // A replan in open space has no departure station. The initial
      // ecliptic parking orbit has its own yard outside the numbered slots.
      this.origins.set(
        course,
        yard
          ? orbitalPort('earth', null)
          : norm(subtract(port.position, first.position)) < 0.001
            ? orbitalPort(course.origin, port.slot)
            : null,
      );
    }
    return this.origins.get(course);
  }

  private orbit(s: ShipStatus, local: LocalStation) {
    const id = local.port.id;
    const host = s.bodies.find((b) => b.body.id === id)!;
    const radius = stationRadius(host.body);
    const speed = Math.sqrt(this.gravity.mu[this.gravity.layout.indexOf(id)] / radius);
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
    return { host: host.body, radius, speed, period: (TAU * radius) / speed, slots };
  }

  private destination(s: ShipStatus, course: Course) {
    const target = s.bodies.find((b) => b.body.id === course.target)!;
    const orbit = stationOrbitAt(this.gravity, course.target, s.state.elapsed, s.state.position, course.slot);
    const velocity = orbit.orbitalVelocity.map((v, i) => v + target.velocity[i]) as Vec3;
    return {
      port: orbitalPort(course.target, course.slot),
      position: orbit.position,
      ...relativeMotion(s.state, orbit.position, velocity),
    };
  }

  private local(s: ShipStatus, flight: Course | null | undefined, phase: ShipStatus['phase']): LocalStation | null {
    if (phase === 'coasting' || phase === 'flipping') return null;
    const arriving = phase === 'braking' || phase === 'arrived';
    const port =
      phase === 'parked'
        ? orbitalPort('earth', null)
        : flight && (arriving ? orbitalPort(flight.target, flight.slot) : this.origin(flight));
    if (!port) return null;
    const host = s.bodies.find((b) => b.body.id === port.id)!;
    const { state } = s;
    let offset: Vec3 = [0, 0, 0];
    let speed = 0;
    if (flight && (phase === 'braking' || phase === 'accelerating')) {
      const velocity = subtract(state.velocity, host.velocity);
      if (port.slot !== null) {
        const berth = stationOrbitAt(this.gravity, port.id, state.elapsed, state.position, port.slot);
        offset = subtract(berth.position, state.position);
        speed = norm(subtract(velocity, berth.orbitalVelocity));
      } else {
        // The launch yard continues around Earth from the ignition point.
        const i = flight.samples.findIndex((sample) => sample.elapsed === flight.departure);
        if (i < 0) return null;
        const start = subtract(flight.samples[i].position, flight.originPath[i]);
        const radius = stationRadius(host.body);
        const rate = Math.sqrt(this.gravity.mu[this.gravity.layout.indexOf(port.id)] / radius ** 3);
        const theta = Math.atan2(start[1], start[0]) + (state.elapsed - flight.departure) * rate;
        speed = norm(subtract(velocity, [-radius * rate * Math.sin(theta), radius * rate * Math.cos(theta), 0]));
        offset = subtract(
          [radius * Math.cos(theta), radius * Math.sin(theta), 0],
          subtract(state.position, host.position),
        );
      }
    }
    const range = norm(offset);
    if (range >= 3000) return null;
    return { port, range, speed, offset, towardBody: subtract(subtract(host.position, state.position), offset) };
  }

  snapshot(s: ShipStatus) {
    // A proposed replan must not replace the berth that is actually nearby.
    const flight = s.planning && !s.preview ? s.route[s.legIndex]?.course : s.course;
    const destination = s.course && this.destination(s, s.course);
    const local = this.local(s, flight, s.preview || s.phase);
    const motion = shipMotion(s, flight, local);
    const orbit = local && this.orbit(s, local);
    return { ...s, heading: motion.heading, motion, local, orbit, destination };
  }
}

export type DeckStatus = ReturnType<OrbitalPorts['snapshot']>;
