import { beltReaches } from './belt-reaches';
import { comets } from './comets';
import { farReaches } from './far-reaches';
import { farDesigns, farNetworks } from './far-stations';
import { lagrangePoints } from './lagrange';
import { mines } from './ship-belt';
import { hubs } from './ship-traffic';

// Every station a flight can call at: its name, its hull kit and its place
// round a world. The engine draws them and the economy trades in them.
type PortRow = [string, number, 'habitat' | 'relay' | 'depot' | 'mining'];
const ports: Record<string, PortRow> = {
  ...Object.fromEntries(mines.map((m) => [m.id, [m.name, m.color, 'mining'] as PortRow])),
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
// The stations at the balance points and round the belt. They are a list of their own: the
// trade, the contracts and the encyclopedia go by `stationWorlds`, and know the worlds.
const buoyed = [...lagrangePoints, ...beltReaches, ...farReaches, ...comets];
const pointPorts: Record<string, PortRow> = Object.fromEntries([
  ...buoyed.map((p) => [p.id, [p.family, parseInt(p.color.slice(1), 16), 'depot'] as PortRow]),
  // And those beyond the belt: far-stations.ts.
  ...farNetworks.map((p) => [p.id, [p.family, p.color, 'depot'] as PortRow]),
]);
const rowOf = (id: string) => ports[id] ?? pointPorts[id];

export function orbitalPort(id: string, slot: number | null) {
  const [base, color, type] = rowOf(id);
  const code = slot === null ? 'Yard' : String(slot + 1).padStart(2, '0');
  return { id, slot, name: base + ' ' + code, color, type };
}

export type Port = ReturnType<typeof orbitalPort>;
/** What the numbered stations of a world are called. */
export const portFamily = (id: string) => rowOf(id)[0];
export const stationWorlds = Object.keys(ports);
/** The same, with the balance points and the reaches of the belt that one game sails to. */
export const portWorlds = [...stationWorlds, ...buoyed.map((p) => p.id), ...farNetworks.map((p) => p.id)];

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
  // These only make sense where nothing pulls: see lagrange.ts.
  roadstead: {
    name: 'Mooring field',
    role: 'Long-stay berths for ships between owners, cargoes and launch windows.',
    modules: ['moorings', 'solar', 'watchhouse'],
  },
  bunker: {
    name: 'Filling station',
    role: 'Six cryogenic spheres in the shade of a foil parasol. Hydrogen and water by the tonne.',
    modules: ['spheres', 'parasol'],
  },
  freeyard: {
    name: 'Free-space yard',
    role: 'An open frame for hulls too big to build round a world. It mends small ones too.',
    modules: ['frame', 'solar', 'watchhouse'],
  },
  torus: {
    name: 'Torus',
    role: 'A wheel a mile across with farms under glass, lit by its own mirror.',
    modules: ['torus', 'mirror', 'watchhouse'],
  },
  deepwatch: {
    name: 'Deep relay',
    role: 'A telescope and a relay behind five sheets of foil, where it never gets warm.',
    modules: ['shield', 'eye'],
  },
  raft: {
    name: 'Raft town',
    role: 'Old hulls lashed together until somebody opened a canteen.',
    modules: ['raft', 'solar'],
  },
  collider: {
    name: 'Collider hall',
    role: 'Two beams cross in a detector ten decks high. The ring that feeds them goes on to the next hall.',
    modules: ['injector', 'detector'],
  },
  helios: {
    name: 'Sun observatory',
    role: 'Telescopes that look at the Sun past a black disc, and radiators to stay cool behind it.',
    modules: ['radiators', 'heliographs'],
  },
  sunfarm: {
    name: 'Sunflower farm',
    role: 'Glasshouses set out like the seeds of a sunflower, so that none stands in the light of another.',
    modules: ['sunflower', 'packhouse'],
  },
  shiplot: {
    name: 'Used ships',
    role: 'Old ships on a jetty with a price on each, and a cabin with the lights on.',
    modules: ['forecourt', 'solar', 'watchhouse'],
  },
  mothballs: {
    name: 'Laid-up fleet',
    role: 'Row upon row of hulls with their lamps out and their bells capped, waiting for a buyer.',
    modules: ['rows'],
  },
  hullworks: {
    name: 'Hull works',
    role: 'An old hull goes in at one end, is cut open in the middle, and comes out as something else.',
    modules: ['cutters', 'solar'],
  },
  buoy: {
    name: 'Survey buoy',
    role: 'A lamp, a clock and a mooring line. It keeps the place, and nobody is in.',
    modules: ['beacon'],
  },
  ...farDesigns,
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
// What lies at each balance point, in the order of the ring. The first berth is
// what the place is there for.
const pointSlots: Record<string, Design[]> = {
  'earth-moon-l1': ['bunker', 'roadstead', 'bunker', 'bunker', 'torus', 'bunker', 'bunker', 'terminal'],
  'earth-moon-l2': ['deepwatch', 'roadstead', 'relay', 'deepwatch', 'bunker', 'research', 'deepwatch', 'roadstead'],
  // One ring runs through all eight of these: see collider-ring.ts.
  'earth-moon-l3': ['collider', 'collider', 'collider', 'collider', 'collider', 'collider', 'collider', 'collider'],
  'earth-moon-l4': ['shiplot', 'roadstead', 'shiplot', 'roadstead', 'bunker', 'shiplot', 'raft', 'rescue'],
  'earth-moon-l5': ['freeyard', 'torus', 'hullworks', 'foundry', 'roadstead', 'freeyard', 'bunker', 'torus'],
  'sun-earth-l1': ['helios', 'research', 'helios', 'torus', 'helios', 'relay', 'helios', 'habitat'],
  'sun-earth-l2': ['bunker', 'deepwatch', 'bunker', 'roadstead', 'bunker', 'deepwatch', 'bunker', 'collider'],
  'sun-earth-l4': ['mothballs', 'mothballs', 'shiplot', 'mothballs', 'raft', 'mothballs', 'mothballs', 'shiplot'],
  'sun-earth-l5': ['hullworks', 'freeyard', 'hullworks', 'mothballs', 'hullworks', 'bunker', 'hullworks', 'raft'],
  'sun-venus-l4': ['sunfarm', 'sunfarm', 'torus', 'sunfarm', 'bunker', 'sunfarm', 'terminal', 'sunfarm'],
  'sun-mars-l5': ['freeyard', 'bunker', 'raft', 'roadstead', 'bunker', 'freeyard', 'roadstead', 'relay'],
  'sun-jupiter-l4': ['raft', 'bunker', 'raft', 'roadstead', 'deepwatch', 'raft', 'bunker', 'raft'],
  'sun-jupiter-l5': ['raft', 'bunker', 'roadstead', 'raft', 'freeyard', 'raft', 'bunker', 'raft'],
  // The four camps of the belt. Round the other reaches there are buoys and nothing else.
  'ahead-60': ['raft', 'bunker', 'roadstead', 'raft', 'terminal', 'raft', 'bunker', 'research'],
  'astern-60': ['freeyard', 'bunker', 'terminal', 'roadstead', 'foundry', 'bunker', 'terminal', 'relay'],
  'ahead-120': ['bunker', 'deepwatch', 'bunker', 'raft', 'bunker', 'roadstead', 'bunker', 'relay'],
  'astern-120': ['raft', 'bunker', 'raft', 'freeyard', 'raft', 'roadstead', 'raft', 'bunker'],
};
for (const { id } of buoyed) networks[id] = { slots: pointSlots[id] ?? ['buoy'] };
for (const { id, slots } of farNetworks) networks[id] = { slots };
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
    portWorlds.flatMap((id) => facilitiesFor(id).map((port) => [facilityKey(port), port] as const)),
  );
  return directory.get(key);
}
