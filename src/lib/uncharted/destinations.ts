import { beltSite } from '../flight/ship-belt';
import { facilityKey, orbitalPort } from '../flight/ship-stations';
import { callers, captainOf } from './captains';
import { towns } from './towns';
import { townIds, type Rumour } from './types';

/** Use real chart keys, including the fixed berths at belt worlds. */
export function destination(target?: string) {
  const who = captainOf(target);
  if (who) return { world: who.ship.id, stop: who.to, name: who.ship.name, captain: who };
  const town = townIds.find((id) => id === target);
  if (!town) return;
  const { world, name } = towns[town];
  const port = orbitalPort(world, beltSite(world)?.slot ?? 0);
  return { world, stop: facilityKey(port), name, captain: undefined };
}

/** Older saves kept only the spoken report. Recognise the original, fixed
 * captain reports and exchange ids, leaving ambiguous leads unplotted. */
export function rumourTarget(lead: Rumour, at: number) {
  if (lead.until <= at) return;
  if (lead.target) return lead.target;
  if (lead.lead === 'ship') {
    return callers.find(({ ship }) =>
      lead.text.includes(' on ' + ship.name + ' was offering ') ||
      lead.text.includes(' on ' + ship.name + '. They charge ') ||
      lead.text.startsWith(ship.name + ' has a full repair slip '))?.to;
  }
  if (lead.lead === 'port') return townIds.find((id) => lead.text.startsWith(towns[id].name + ' quoted '));
  if (lead.kind === 'price') return townIds.find((id) => lead.id.includes('>' + id + '@'));
}
