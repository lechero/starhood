import { mines } from './ship-belt';
import { hubs } from './ship-traffic';

// Every station a flight can call at: its name, its hull kit and its place
// round a world. The engine draws them and the economy trades in them.
const ports: Record<string, [string, number, 'habitat' | 'relay' | 'depot' | 'mining']> = {
  ...Object.fromEntries(mines.map((m) => [m.id, [m.name, m.color, 'mining'] as [string, number, 'mining']])),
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
/** What the numbered stations of a world are called. */
export const portFamily = (id: string) => ports[id][0];
export const stationWorlds = Object.keys(ports);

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

export const supportSites = (id: string): readonly Site[] | undefined => networks[id]?.support;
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

let directory: Map<string, Port> | undefined;
/** The station a chart key names, if there is one. */
export function stationOf(key: string) {
  directory ??= new Map(
    stationWorlds.flatMap((id) => facilitiesFor(id).map((port) => [facilityKey(port), port] as const)),
  );
  return directory.get(key);
}
