// The ports of the living Sol: where ships dock, refuel and find work. Each
// one belongs to a power. Its security is never set by hand: it follows from
// how fast a navy can get there and who guards it (see security.ts).
import type { FactionId, FarFactionId } from './factions';

export const PORT_IDS = [
  'highport',
  'shackleton',
  'phobos-yard',
  'ishtar',
  'terminator',
  'occator',
  'rheasilvia',
  'psyche-deep',
  'pallas-freehold',
] as const;
export type PortId = (typeof PORT_IDS)[number];

export type Service = 'fuel' | 'repair' | 'shipyard' | 'market' | 'contracts' | 'black market';

export interface Port {
  id: PortId;
  name: string;
  /** The body the port orbits, by id in the living Sol. */
  bodyId: string;
  /** Who runs the port. `null` for a port no power claims. */
  owner: FactionId | null;
  /** The government that licenses a company port, when there is one. */
  licensedBy?: FactionId;
  role: string;
  services: Service[];
}

export const PORTS: Record<PortId, Port> = {
  highport: {
    id: 'highport',
    name: 'Highport',
    bodyId: 'earth',
    owner: 'earth-accord',
    role: 'Earth Navy home, liner hub and the largest shipyard in Sol.',
    services: ['fuel', 'repair', 'shipyard', 'market', 'contracts'],
  },
  shackleton: {
    id: 'shackleton',
    name: 'Shackleton Port',
    bodyId: 'moon',
    owner: 'selene',
    licensedBy: 'earth-accord',
    role: 'Lunar industry: propellant, ship parts and a shipyard.',
    services: ['fuel', 'repair', 'shipyard', 'market', 'contracts'],
  },
  'phobos-yard': {
    id: 'phobos-yard',
    name: 'Phobos Yard',
    bodyId: 'mars',
    owner: 'mars-commonwealth',
    role: 'Mars Navy home and the Commonwealth’s manufacturing.',
    services: ['fuel', 'repair', 'shipyard', 'market', 'contracts'],
  },
  ishtar: {
    id: 'ishtar',
    name: 'Ishtar Aerostat',
    bodyId: 'venus',
    owner: 'independents',
    role: 'A floating co-op: atmosphere chemistry above the clouds of Venus.',
    services: ['fuel', 'market', 'contracts'],
  },
  terminator: {
    id: 'terminator',
    name: 'Terminator Foundry',
    bodyId: 'mercury',
    owner: 'earth-accord',
    role: 'A solar smelter on an Earth Accord charter, a long way from help.',
    services: ['fuel', 'repair', 'market', 'contracts'],
  },
  occator: {
    id: 'occator',
    name: 'Occator Exchange',
    bodyId: 'ceres',
    owner: 'occator',
    role: 'The belt’s hub and neutral market, with the cheapest fuel in Sol.',
    services: ['fuel', 'repair', 'market', 'contracts'],
  },
  rheasilvia: {
    id: 'rheasilvia',
    name: 'Rheasilvia Works',
    bodyId: 'vesta',
    owner: 'halden',
    role: 'Halden Ore’s mines and refinery.',
    services: ['fuel', 'repair', 'market', 'contracts'],
  },
  'psyche-deep': {
    id: 'psyche-deep',
    name: 'Psyche Deep',
    bodyId: 'psyche',
    owner: 'halden',
    role: 'A Halden claim on a metal world, and the raiders’ favourite hunting ground.',
    services: ['fuel', 'market'],
  },
  'pallas-freehold': {
    id: 'pallas-freehold',
    name: 'Pallas Freehold',
    bodyId: 'pallas',
    owner: null,
    role: 'Nobody’s port: the raider crews’ home and the black market.',
    services: ['fuel', 'repair', 'black market'],
  },
};

export const portList = () => PORT_IDS.map((id) => PORTS[id]);

// ── Beyond the belt ───────────────────────────────────────────────────────
// Only `/uncharted` goes there. The living Sol keeps its patrols, its prices
// and its careers between Mercury and Psyche, so these are a list of their own.
export const FAR_PORT_IDS = ['callisto', 'titan', 'titania', 'triton', 'pluto'] as const;
export type FarPortId = (typeof FAR_PORT_IDS)[number];
export interface FarPort extends Omit<Port, 'id' | 'owner' | 'licensedBy'> {
  id: FarPortId;
  owner: FarFactionId;
}
export const FAR_PORTS: Record<FarPortId, FarPort> = {
  callisto: {
    id: 'callisto',
    name: 'Valhalla Landing',
    bodyId: 'callisto',
    owner: 'jovian',
    role: 'The harbour of Jupiter’s moons, out where its radiation is bearable.',
    services: ['fuel', 'repair', 'market', 'contracts'],
  },
  titan: {
    id: 'titan',
    name: 'Kraken Harbour',
    bodyId: 'titan',
    owner: 'titan-assembly',
    role: 'The ferry down to the methane seas, and helium-3 from the clouds of Saturn.',
    services: ['fuel', 'repair', 'market', 'contracts'],
  },
  titania: {
    id: 'titania',
    name: 'Messina Station',
    bodyId: 'titania',
    owner: 'longline',
    role: 'A company pumping station at Uranus: helium-3 from the easiest giant to leave.',
    services: ['fuel', 'repair', 'market', 'contracts'],
  },
  triton: {
    id: 'triton',
    name: 'Cipango Dock',
    bodyId: 'triton',
    owner: 'longline',
    role: 'The dock of the long ships, over the geysers of Neptune’s large moon.',
    services: ['fuel', 'repair', 'market', 'contracts'],
  },
  pluto: {
    id: 'pluto',
    name: 'Tombaugh Halt',
    bodyId: 'pluto',
    owner: 'far-wardens',
    role: 'A lamp at the end of the map, and the people who keep it lit.',
    services: ['fuel', 'market', 'contracts'],
  },
};
/** A port of either list. */
export const portOf = (id: PortId | FarPortId): Port | FarPort => (id in FAR_PORTS ? FAR_PORTS[id as FarPortId] : PORTS[id as PortId]);
