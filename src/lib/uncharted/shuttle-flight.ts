import { callers } from './captains';
import type { Manifest, PlannedRun, ShuttleTrip } from './types';

export type Trip = ShuttleTrip;
export const watchSeconds = 36;

// The first save format kept the names but no head count. Show one representative
// passenger or pod. Never requote a reservation from today's remaining offers.
export function manifestOf(trip: Trip): Omit<Manifest, 'captain'> & { captain?: string } {
  if (trip.manifest) return trip.manifest;
  const [from, to] = trip.route.split(' → ');
  const client = callers.find((c) => c.ship.name === from || c.ship.name === to);
  return {
    captain: client?.to,
    inbound: client?.ship.name === from,
    heads: trip.kind === 'Fare' ? 1 : 0,
    pods: trip.kind === 'Freight' ? 1 : 0,
  };
}

const stages = ['launch', 'approach', 'pickup', 'loaded', 'delivery', 'return', 'recovery'] as const;
const times = [0, .11, .26, .42, .61, .77, .89, 1];
/** The part of a round trip that is over when the boat begins to load, and when it has unloaded. */
const loads = times[2], unloaded = times[5];
/** What a run that begins where the boat unloads is spared, and what the run before it is. */
export const linkSaves = loads + 1 - unloaded;

/** Where a run loads and where it unloads, by chart key. The berth of the port is 'port'. */
export function endsOf(run: Pick<PlannedRun, 'manifest'>): readonly [from: string, to: string] {
  const { from, to, captain, inbound } = run.manifest;
  return from && to ? [from, to] : inbound ? [captain, 'port'] : ['port', captain];
}
/** How long a run takes of the seconds that a round trip would. */
export const linkedSeconds = (round: number) => Math.round(round * (1 - loads));
/** The second at which the boat has unloaded, and could go on without coming home. */
export function dropOf({ since, until, linked }: Pick<Trip, 'since' | 'until' | 'linked'>) {
  const round = (until - since) / (linked ? 1 - loads : 1);
  return Math.round(until - (1 - unloaded) * round);
}

// A single clock for the pilot, the load, and the watch on the bridge. Every
// frame can be reconstructed after a pause, a jump in time or a reload.
export function shuttleFlight(trip: Trip, now: number) {
  const progress = Math.max(0, Math.min(1, (now - trip.since) / (trip.until - trip.since)));
  // A run in a chain leaves out the cradle at one end or at both.
  const [start, end] = [trip.linked ? loads : 0, trip.onward ? unloaded : 1];
  const at = start + (end - start) * progress;
  const index = times.findLastIndex((time, i) => i < stages.length && time <= at);
  const phase = stages[index];
  const t = (at - times[index]) / (times[index + 1] - times[index]);
  const [from, to] = trip.route.split(' → ');
  const fare = trip.kind === 'Fare';
  const label = {
    launch: 'Leaving cradle',
    approach: 'Docking at ' + from,
    pickup: (fare ? 'Boarding at ' : 'Loading at ') + from,
    loaded: 'En route to ' + to,
    delivery: (fare ? 'Disembarking at ' : 'Unloading at ') + to,
    return: 'Returning to ship',
    recovery: 'Docking in cradle ' + (trip.cradle + 1),
  }[phase];
  return { phase, t, label, progress, ...manifestOf(trip) };
}
export type ShuttleFlight = ReturnType<typeof shuttleFlight>;
