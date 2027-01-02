import type { OwnerId } from '../../lib/uncharted/owners';
import type { Port } from '../../lib/flight/ship-stations';

// Who runs the station Windfall is at. The page says it here and the pier reads
// it, as with company-look.ts: apart from the model, so the page does not load it.

/** Who runs a station, as its sign says it. `seal` is a path in a box of 24. */
export interface Host { id: OwnerId; name: string; place: string; ink: string; seal: string }
let hosts: ((port: Port) => Host | undefined) | undefined;
/** The page says it here, and the pier reads it. Nothing until a game has. */
export function showHost(next?: (port: Port) => Host | undefined) {
  hosts = next;
}
export const hostOf = (port: Port) => hosts?.(port);
