import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { orbitalPort, type Port, type DeckStatus } from './ship-ports';
import { subtract } from '../lib/flight/propagator';
import { hubs } from '../lib/flight/ship-traffic';

// Hull kits are independent of the transfer solver's eight numbered slots.
// Change the module recipe once or select another design for a single berth.
export const designs = {
  rescue: {
    name: 'Rescue station',
    role: 'Emergency coordination, isolation wards and rapid response launches.',
    modules: ['wards', 'solar'],
  },
  logistics: {
    name: 'Freight pier',
    role: 'Inbound freighter control, bonded warehouses and automated cargo handling.',
    modules: ['containers', 'gantry'],
  },
  mining: {
    name: 'Mining port',
    role: 'Ore collection, refining and transfers for belt crews.',
    modules: ['wheel', 'solar'],
  },
  habitat: {
    name: 'Habitat',
    role: 'Passenger transfers and long-stay orbital quarters.',
    modules: ['wheel', 'gardens', 'solar'],
  },
  relay: { name: 'Relay', role: 'Deep-space communications and approach tracking.', modules: ['array', 'solar'] },
  depot: {
    name: 'Propellant depot',
    role: 'Cryogenic storage, refueling and service tenders.',
    modules: ['tanks', 'solar'],
  },
  shipyard: {
    name: 'Shipyard',
    role: 'Twin construction slips and assembly cranes for new hulls.',
    modules: ['wheel', 'slips', 'solar'],
  },
  foundry: {
    name: 'Industrial yard',
    role: 'Paired construction slips with tank farms for commissioning new drives.',
    modules: ['slips', 'tanks', 'solar'],
  },
  drydock: {
    name: 'Drydock',
    role: 'A heavy repair cradle for drive swaps and hull refits.',
    modules: ['cradle', 'tanks'],
  },
  research: {
    name: 'Observatory',
    role: 'Aperture synthesis, surface imaging and sample analysis.',
    modules: ['array', 'gardens'],
  },
  terminal: {
    name: 'Freight terminal',
    role: 'Modular cargo racks and transfer berths for freighters.',
    modules: ['containers', 'solar'],
  },
} as const;
export type Design = keyof typeof designs;
export type StationModule = (typeof designs)[Design]['modules'][number];

type Site = { name: string; design: Design; color: number };
type Network = { slots: Design[]; support?: Site[] };
// Refineries, freight piers and survey posts share an outer support
// orbit. Only the original eight slots belong to the flight solver.
function beltNetwork(refinery: string, pier: string, survey: string): Network {
  return {
    slots: ['mining'],
    support: [
      { name: refinery, design: 'mining', color: 0xffa456 },
      { name: pier, design: 'mining', color: 0x5adfd2 },
      { name: survey, design: 'mining', color: 0xb6b8ff },
    ],
  };
}
const networks: Record<string, Network> = {
  vesta: beltNetwork('Marcia Works', 'Aelia Wharf', 'Dawn Array'),
  ceres: beltNetwork('Ahuna Iceworks', 'Piazzi Wharf', 'Hamak Array'),
  pallas: beltNetwork('Pallas Still', 'Freehold Wharf', 'Athena Array'),
  psyche: beltNetwork('Psyche Smelter', 'Ferrum Wharf', 'Eros Array'),
  earth: {
    slots: ['habitat', 'relay', 'depot', 'drydock', 'terminal', 'research', 'shipyard', 'habitat'],
    support: [
      { name: 'Forge Yard', design: 'foundry', color: 0xff9f50 },
      { name: 'Kepler Array', design: 'research', color: 0xbba1ff },
      { name: 'Horizon Dock', design: 'drydock', color: 0x5de7d1 },
      { name: 'Atlas Exchange', design: 'terminal', color: 0xf7cb63 },
    ],
  },
  moon: {
    slots: ['relay', 'terminal', 'research', 'depot', 'drydock', 'relay', 'terminal', 'habitat'],
    support: [
      { name: 'Tycho Yard', design: 'shipyard', color: 0xffac55 },
      { name: 'Far Side', design: 'research', color: 0xc2adff },
    ],
  },
  mercury: {
    slots: ['relay', 'depot', 'research', 'terminal'],
    support: [
      { name: 'Daybreak', design: 'research', color: 0xffbb60 },
      { name: 'Kiln Point', design: 'foundry', color: 0xff885c },
    ],
  },
  venus: {
    slots: ['habitat', 'research', 'relay', 'depot'],
    support: [
      { name: 'Vesper Reach', design: 'habitat', color: 0xf9a788 },
      { name: 'Ishtar Pier', design: 'logistics', color: 0xffc963 },
    ],
  },
  mars: { slots: ['terminal', 'habitat', 'depot', 'shipyard', 'research', 'depot', 'relay', 'drydock'] },
  jupiter: {
    slots: ['depot', 'relay', 'terminal', 'research'],
    support: [
      { name: 'Io Forge', design: 'foundry', color: 0xff9556 },
      { name: 'Amalthea', design: 'logistics', color: 0xffcd6b },
    ],
  },
  saturn: {
    slots: ['habitat', 'terminal', 'relay', 'shipyard'],
    support: [
      { name: 'Cassini Yard', design: 'drydock', color: 0x8ddbef },
      { name: 'Shepherd', design: 'habitat', color: 0x91edc6 },
    ],
  },
  uranus: {
    slots: ['relay', 'research', 'depot', 'relay'],
    support: [
      { name: 'Miranda Quay', design: 'logistics', color: 0x7cead5 },
      { name: 'Ariel Array', design: 'research', color: 0xa28bff },
    ],
  },
  neptune: {
    slots: ['depot', 'relay', 'research', 'drydock'],
    support: [
      { name: 'Nereid Lab', design: 'research', color: 0x93d9ff },
      { name: 'Proteus', design: 'depot', color: 0x65efbd },
    ],
  },
};
for (const hub of hubs) {
  const support = (networks[hub.world].support ??= []);
  support.push(
    { name: hub.rescue, design: 'rescue', color: 0xff6875 },
    { name: hub.pier, design: 'logistics', color: 0xffbd62 },
  );
}
export function designFor(port: Port): Design {
  const network = networks[port.id];
  if (port.type === 'mining') return 'mining';
  if (port.slot === null) return 'shipyard';
  if (!network) return 'relay';
  return network.support?.[port.slot - 8]?.design ?? network.slots[port.slot % network.slots.length];
}
export const hasModule = (port: Port, part: StationModule) =>
  (designs[designFor(port)].modules as readonly StationModule[]).includes(part);

export function facilitiesFor(id: string): Port[] {
  const ports = Array.from({ length: 8 }, (_, slot) => orbitalPort(id, slot));
  for (const [index, site] of (networks[id]?.support ?? []).entries()) {
    ports.push({ ...orbitalPort(id, index + 8), name: site.name, color: site.color });
  }
  if (id === 'earth') ports.unshift(orbitalPort(id, null));
  return ports;
}
export function facilityKey(port: Port) {
  return 'station/' + port.id + '/' + (port.slot ?? 'yard');
}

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
  const sites = networks[ring.host.id]?.support;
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
