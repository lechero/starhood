import { designFor, type Port } from '../flight/ship-stations';
import { FACTIONS, FAR_FACTION_IDS, FAR_FACTIONS } from '../world/factions';
import { portOf } from '../world/ports';
import { isFarTown } from './far-ports';
import type { TownId } from './types';

export const ownerIds = [
  'earth-accord', 'mars-commonwealth', 'selene', 'meridian', 'halden', 'occator', 'ironvale', 'ishtar', 'freehold',
  ...FAR_FACTION_IDS,
] as const;
export type OwnerId = (typeof ownerIds)[number];

export interface StationOwner {
  id: OwnerId;
  name: string;
  kind: 'government' | 'corporation';
  ink: string;
  greeting: string;
}

// The public registry supplies the names and flags. Ishtar and Pallas have
// locally owned facilities even though neither port answers to a superpower.
function charter(id: OwnerId, ink: string, greeting: string): StationOwner {
  const flag = id === 'ishtar' ? { name: 'Ishtar Co-operative', kind: 'company' }
    : id === 'freehold' ? { name: 'Freehold Shipbreakers', kind: 'company' } : id in FAR_FACTIONS ? FAR_FACTIONS[id as keyof typeof FAR_FACTIONS] : FACTIONS[id as keyof typeof FACTIONS];
  return { id, name: flag.name, kind: flag.kind === 'government' ? 'government' : 'corporation', ink, greeting };
}

export const owners: Record<OwnerId, StationOwner> = {
  'earth-accord': charter('earth-accord', '#82ccff', 'The Accord keeps a reserve for the inner ports. Bring us supplies and I’ll put your name on the priority list.'),
  'mars-commonwealth': charter('mars-commonwealth', '#ffa17f', 'Every dome files its shortages here. We pay a premium to keep the air on and the pumps running.'),
  selene: charter('selene', '#d2baff', 'Our next shift is already on the slips. If you brought what they need, I can beat the exchange price.'),
  meridian: charter('meridian', '#ffc276', 'A liner that waits for stores misses her slot. Bring me the missing pods and we both make money.'),
  halden: charter('halden', '#ffb482', 'The mines on Vesta and Psyche share a buying desk. Do good work at one and the other hears about it.'),
  occator: charter('occator', '#78ebe4', 'We can make fuel out of ice, Captain. Everything else has to come out here in a hold like yours.'),
  ironvale: charter('ironvale', '#97b7ff', 'An escort can’t break formation for stores. We pay extra to keep the patrols supplied.'),
  ishtar: charter('ishtar', '#efd681', 'The crews voted on this week’s orders. The co-op will pay you when your pods cross the lock.'),
  freehold: charter('freehold', '#9de7ba', 'Nobody owns the Freehold. We own this dock, and we pay on delivery.'),
  jovian: charter('jovian', '#ff9ec2', 'Everything here is made of ice or of somebody’s patience. Bring us the rest, and we pay in full.'),
  'titan-assembly': charter('titan-assembly', '#e9a94b', 'The Assembly voted money for stores this week. In the rain, by show of hands.'),
  longline: charter('longline', '#a8d65c', 'We fly the long way round for a living. Save us one trip, and we share what it would have cost.'),
  'far-wardens': charter('far-wardens', '#c4ccdd', 'We have little, and we pay with all of it. Put the pods by the lamp.'),
};

/** A station's owner is fixed by its berth, never by the selected destination.
 * Keep the main stop under the port flag. Private terminals and depots can
 * share a charter across worlds without changing local laws or market prices. */
export function ownerAt(town: TownId, port?: Port): StationOwner {
  const home = portOf(town);
  // Out there one flag pays for everything that turns round the world.
  if (port && !isFarTown(town) && port.id === home.bodyId && port.slot !== null && port.slot !== 0) {
    switch (designFor(port)) {
      case 'terminal': case 'logistics': return owners.meridian;
      case 'drydock': return owners.ironvale;
      case 'depot': return owners.selene;
      case 'research': if (town === 'shackleton') return owners['earth-accord'];
    }
  }
  if (town === 'ishtar') return owners.ishtar;
  if (town === 'pallas-freehold') return owners.freehold;
  const id = ownerIds.find(key => key === home.owner);
  if (!id) throw new Error('Missing station charter for ' + home.name);
  return owners[id];
}

/** The wardens are neither. They have a table. */
export const officeName = (owner: StationOwner) => owner.id === 'far-wardens' ? 'The wardens’ table' : owner.kind === 'government' ? 'Government office' : 'Corporate office';

/** The named client signs the manifest, even when the delivery ends elsewhere. */
export function ownerForClient(client: string) {
  if (client === 'The Ishtar co-operative') return 'ishtar';
  if (client === 'Ironvale') return 'ironvale';
  return ownerIds.find(id => owners[id].name === client);
}
