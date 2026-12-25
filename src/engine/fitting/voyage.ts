import type { Ship } from '../../lib/fitting/locker';
import type { Place } from '../../lib/fitting/recipes';
import { designFor, facilitiesFor, hasModule, type Port } from '../../lib/flight/ship-stations';
import { capitals } from '../capitals';
import { commandable, vesselFor } from '../vessel-roster';
import { frameFor } from './fleet-frames';

// The ships a captain of the voyage can refit, and what lies alongside them.

/** The worlds with a navy yard: a shipyard with a slipway for the largest work. */
const navyWorlds = ['earth', 'mars'];
/** Aurora first, then the leaders of the classes that sail under her flag. */
export const refitShips: readonly string[] = [
  'aurora',
  ...capitals.filter((ship) => !ship.unit && commandable(vesselFor(ship))).map((ship) => ship.hull),
];
export const refitShip = (id: string): Ship | undefined => (refitShips.includes(id) ? frameFor(id) : undefined);

/** What a berth can do: any dock takes the small work, a yard the rest. */
export function placeAt(port: Port | undefined): Place {
  if (!port) return 'none';
  if (designFor(port) === 'shipyard' && navyWorlds.includes(port.id)) return 'navy';
  return hasModule(port, 'slips') || hasModule(port, 'cradle') ? 'yard' : 'dock';
}
const rank: Place[] = ['none', 'dock', 'yard', 'navy'];
const best = (places: Place[]) => places.reduce((a, b) => (rank.indexOf(b) > rank.indexOf(a) ? b : a), 'none');

export type Lying = { berth?: Port; here?: string; away: readonly string[] };
/** What lies alongside a ship. Aurora uses her own berth. A ship of the fleet
 * is worked on by the yards of the world she keeps, while Aurora is there with the parts. */
export function placeOf(id: string, { berth, here, away }: Lying): Place {
  if (id === 'aurora') return placeAt(berth);
  const home = capitals.find((ship) => ship.hull === id && !ship.unit)?.id;
  return home && home === here && !away.includes(id) ? best(facilitiesFor(home).map(placeAt)) : 'none';
}
/** Why no work at all can be done on a ship now, or ''. */
export function awayIssue(id: string, { here, away }: Lying): string {
  if (id === 'aurora') return '';
  if (away.includes(id)) return 'She is out on orders. Wait for her to come home.';
  const home = capitals.find((ship) => ship.hull === id && !ship.unit)?.id;
  return home === here ? '' : 'She lies at another world. Bring Aurora there with the parts.';
}
