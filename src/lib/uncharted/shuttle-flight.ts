import { callers } from './captains';
import type { Manifest, ShuttleTrip } from './types';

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

// A single clock for the pilot, the load, and the watch on the bridge. Every
// frame can be reconstructed after a pause, a jump in time or a reload.
export function shuttleFlight(trip: Trip, now: number) {
  const progress = Math.max(0, Math.min(1, (now - trip.since) / (trip.until - trip.since)));
  const index = times.findLastIndex((start, i) => i < stages.length && start <= progress);
  const phase = stages[index];
  const t = (progress - times[index]) / (times[index + 1] - times[index]);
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
