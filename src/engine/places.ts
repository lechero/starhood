import { berthAt } from '../lib/flight/ship-belt';
import { designs, designFor, facilitiesFor, facilityKey, type Port } from '../lib/flight/ship-stations';
import { fleetKey, orbitalFleet, type Capital } from './capitals';
import type { DeckStatus } from './ship-ports';
import { sailsWith } from './task-force';
import { authorityFor } from './vessel-roster';

// What there is to fly to at a world: its stations and the ships that keep an
// orbit there. A transfer ends at a numbered berth. For a named station or a
// ship she docks at the nearest berth first and flies the last leg from it.

export interface Place {
  // Its chart key, as a passage and an inspector know it.
  to: string;
  name: string;
  kind: 'station' | 'ship';
  note: string;
  // What it is there for, in a sentence.
  about: string;
  color: number;
  // Whether a transfer can end there.
  direct: boolean;
  hostile?: boolean;
  port?: Port;
  ship?: Capital;
}

type Census = Pick<DeckStatus, 'escortFix' | 'escortHost' | 'patrols' | 'force'>;
export function placesAt(world: string, s: Census): Place[] {
  return [
    ...facilitiesFor(world).map((port): Place => {
      const to = facilityKey(port);
      const design = designs[designFor(port)];
      return {
        to,
        name: port.name,
        kind: 'station',
        note: design.name,
        about: design.role,
        color: port.color,
        direct: berthAt(world, to) !== undefined,
        port,
      };
    }),
    ...orbitalFleet(world, s)
      // The ships in formation go where Aurora goes, and one out on an
      // intercept will not be there when she comes in.
      .filter((ship) => !sailsWith(s.force, ship))
      .filter((ship) => ship.unit || !s.patrols?.some((patrol) => patrol.ship.hull === ship.hull))
      .map((ship): Place => ({
        to: fleetKey(ship),
        name: ship.name,
        kind: 'ship',
        note: ship.faction + ' ' + ship.kind,
        about: ship.role,
        color: ship.color,
        direct: false,
        hostile: authorityFor(ship) === 'hostile',
        ship,
      })),
  ];
}

/** How a world's row sums up what is there. */
export function placeCount(places: readonly Pick<Place, 'kind'>[]) {
  const ships = places.filter((place) => place.kind === 'ship').length;
  const stations = places.length - ships;
  return [
    stations && stations + (stations === 1 ? ' station' : ' stations'),
    ships && ships + (ships === 1 ? ' ship' : ' ships'),
  ]
    .filter(Boolean)
    .join(' · ');
}
