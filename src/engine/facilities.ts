import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { DeckStatus } from './ship-ports';
import { subtract } from '../lib/flight/propagator';
import { facilitiesFor, supportSites } from '../lib/flight/ship-stations';

export * from '../lib/flight/ship-stations';

export const supportRadius = 1.41;
type Ring = ReturnType<DeckStatus['orbitFor']>;

// A quarter turn in the local equatorial plane. Preserve the orbital
// radius for both numbered berths and the outer support ring.
export function orbitQuarter(ring: Ring, [x, y, z]: Vec3): Vec3 {
  const [a, b, c] = ring.slots[0],
    [d, e, f] = ring.slots[2];
  const r2 = ring.radius * ring.radius;
  const u = (x * a + y * b + z * c) / r2,
    v = (x * d + y * e + z * f) / r2;
  return ring.slots[2].map((n, i) => u * n - v * ring.slots[0][i]) as Vec3;
}

// Earth's yard circles in the ecliptic at the ring's own radius and rate,
// or lies wherever the ship parked at it holds her orbit.
export function yardOffset(
  s: Pick<DeckStatus, 'state' | 'departure'>,
  ring: Pick<Ring, 'period' | 'radius' | 'position'> & { host: { id: string } },
): Vec3 {
  const theta = Math.PI / 3 + (TAU * (s.state.elapsed % ring.period)) / ring.period;
  return s.departure?.port.id === ring.host.id && s.departure.port.slot === null
    ? subtract(s.departure.position, ring.position)
    : [ring.radius * Math.sin(theta), -ring.radius * Math.cos(theta), 0];
}

// A support site on its outer circle, as a ship on hers: where it is from
// the world, the same a quarter turn on, and how long it takes to go round.
// Slot zero and two form the rotating basis of the local equator.
export function supportContact(ring: Pick<Ring, 'period' | 'slots'> & { host: { id: string } }, slot: number, seconds: number) {
  const sites = supportSites(ring.host.id);
  if (!sites || slot < 8 || slot >= 8 + sites.length) return;
  const period = ring.period * supportRadius ** 1.5;
  const turn = (span: number) => (TAU * (seconds % span)) / span;
  const phase = turn(period) - turn(ring.period) + 0.4 + (TAU * (slot - 8)) / sites.length;
  const at = (t: number) =>
    ring.slots[0].map((x, i) => supportRadius * (x * Math.cos(t) + ring.slots[2][i] * Math.sin(t))) as Vec3;
  return { offset: at(phase), tangent: at(phase + Math.PI / 2), period };
}

export function facilityPositions(s: DeckStatus, ring: Ring) {
  const id = ring.host.id;
  const ports = facilitiesFor(id);
  const seconds = s.state.elapsed;
  return ports.map((port) => {
    const slot = port.slot;
    let offset: Vec3;
    if (slot === null) offset = yardOffset(s, ring);
    else if (slot < 8) offset = ring.slots[slot];
    else offset = supportContact(ring, slot, seconds)!.offset;
    return { port, offset };
  });
}
