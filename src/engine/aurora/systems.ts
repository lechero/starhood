import { manifest, systems, type SystemId } from '../../lib/flight/aurora/manifest';
import { check, distribute, type Grid, type Load } from '../../lib/flight/aurora/grid';
import { decks, stations } from './interior/layout';
import { findRoom, type InteriorFocus } from './interior/navigation';
import { duration, type Flights, type Craft } from './sortie';
import type { Weapon } from './exercise';

// Shared circuits feed multiple compartments. Register by name so moving
// a room between levels cannot silently change its breaker.
const circuits: Partial<Record<SystemId, string>> = {
  bridge: 'Projection|Command briefing|Captain’s quarters|Ready room|XO quarters',
  repair:
    'Port lockers|Stbd lockers|Port maintenance|Starboard maintenance|Tool crib|Parts archive|Rescue gear|Backup gear',
  cooling: 'Port exchangers|Stbd exchangers',
  bus: 'Main engineering|Starboard systems|Electronics',
  ops: 'Port control|Starboard control|Port ready room|Starboard ready room|CAG quarters|CAG office|Deputy CAG quarters|Deputy CAG|Flight ramp|Pilots',
  eagles: 'Starboard fighter bay|Port launch tubes|Starboard launch tubes|Port tow garage|Starboard tow garage',
  petrels: 'Flight apron',
  fab: 'Machine shop',
  rails: 'Quad mount 2|Quad mount 3|Quad mount 4',
  tubes: 'Stbd torpedoes|Port magazine|Stbd magazine',
  missiles: 'Port missile bank|Starboard missile bank|Missile racks|Missile ramp|Port ordnance|Starboard ordnance',
  tracking: 'Tactical projection|Combat control|Port tracking|Stbd tracking|Arms locker|Dispatch',
  pd: 'Stbd mini rails',
  armor: 'Security office|Security chief|Marines|Port shelter|Stbd shelter|Safe haven|Escape lock|Rescue lock',
  dock: 'Port transfer|Stbd transfer|Port lift|Starboard lift|Port EVA|Stbd EVA|Suit service',
  medical: 'Medical lift|Medical lock|Triage|Trauma|Surgery|Recovery|Pharmacy|Imaging|Isolation|Dental',
  habitat:
    'Pantry|Galley|Captain’s mess|Break room|Engineering berths|On-call cabins|Science berths|Port berths|Guest cabins|Personnel|Starboard berths|Lounge|Classroom|Training hall|Simulators|Main galley|Cold stores',
  air: 'Primary air|Reserve air|Atmosphere lab',
  water: 'Washrooms|Laundry|Water reserve|Waste handling',
  computer: 'Backup core|Data lab',
  lab: 'Flight lab|Clean room|Geology|Science briefing|Research library|Botany|Sample vault',
  cargo:
    'Port freight lock|Stbd freight lock|Cargo hold 1|Cargo hold 2|Cargo hold 3|Cargo hold 4|Vehicle bay|Inspection',
  feed: 'Stbd propellant',
};
export const roomSystem = new Map<string, SystemId>();
for (const id of systems) {
  for (const name of [manifest[id].room, ...(circuits[id]?.split('|') ?? [])])
    if (!roomSystem.has(name)) roomSystem.set(name, id);
}
export const seatSystem: Record<string, SystemId> = {
  CO: 'bridge',
  HELM: 'attitude',
  NAV: 'nav',
  TAC: 'tracking',
  SCI: 'lab',
  SENS: 'sensors',
  ECM: 'ecm',
  SYS: 'bus',
  'COM 1': 'comms',
  'COM 2': 'comms',
  'COM 3': 'comms',
  'AUX P': 'petrels',
  'AUX S': 'eagles',
};
export function circuitAt(f: InteriorFocus): SystemId {
  if (f.level === 'room') return roomSystem.get(decks[f.deck].rooms[f.room].name)!;
  if (f.level === 'station') return seatSystem[stations[f.station].code];
  return f.level === 'bridge' ? 'bridge' : 'bus';
}
export const locationOf = (id: SystemId): InteriorFocus =>
  id === 'bridge' ? { level: 'bridge' } : findRoom(manifest[id].room);
export const battery: Record<Weapon, SystemId> = {
  Railguns: 'rails',
  Defense: 'pd',
  Torpedoes: 'tubes',
  Missiles: 'missiles',
  Plasma: 'plasma',
  Flak: 'rails',
};
export function activeLoads(flights: Flights, burn: number, weapon?: Weapon): Load {
  return {
    eagles: flights.eagles.time < duration.eagles,
    petrels: flights.petrels.time < duration.petrels,
    burn,
    weapon: weapon && battery[weapon],
  };
}
export function flightHold(g: Grid, load: Load, craft: Craft) {
  const next = { ...load, [craft]: true };
  const required: Craft[] = [];
  if (next.eagles) required.push('eagles');
  if (next.petrels) required.push('petrels');
  return check(distribute(g, next), ['ops', ...required]);
}
export function weaponHold(g: Grid, load: Load, weapon: Weapon) {
  const id = battery[weapon];
  return check(distribute(g, { ...load, weapon: id }), [id]);
}
