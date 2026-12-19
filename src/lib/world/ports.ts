// The ports of the living Sol: where ships dock, refuel and find work. Each
// one belongs to a power. Its security is never set by hand: it follows from
// how fast a navy can get there and who guards it (see security.ts).
import type { FactionId } from './factions';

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
