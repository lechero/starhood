import { partById, type Component } from '../../lib/fitting/components';
import { fits, mates } from '../../lib/fitting/hardpoints';
import type { Ship } from '../../lib/fitting/locker';
import { libraryHulls, libraryShip } from '../library-hulls';
import { isBlackShip } from '../black-ship-fleet';
import { frameFor, framed } from './fleet-frames';

// Any part on any ship that has the hardpoint. This asks the fitting rules
// about every pair, for a test and for the table in docs/black-ship/fitting.md.

export const fleets = ['starhood', 'new-species', 'black-ship'] as const;
export type Fleet = (typeof fleets)[number];
export const everyShip: readonly { id: string; fleet: Fleet; ship: Ship }[] = [
  ...framed.map((id) => ({ id, fleet: 'starhood' as const, ship: frameFor(id)! })),
  ...libraryHulls.map((id) => ({
    id,
    fleet: isBlackShip(id) ? ('black-ship' as const) : ('new-species' as const),
    ship: libraryShip(id)!,
  })),
];

export type Answer = {
  id: string;
  fleet: Fleet;
  /** Mounts where the part fits as the ship stands, with that one mount cleared first. */
  fits: string[];
  /** Mounts of the right kind and size. */
  takes: number;
  /** Why not, in the words of the fitting screen. Empty when it fits somewhere. */
  why: string;
};
export function answers(part: Component): Answer[] {
  return everyShip.map(({ id, fleet, ship: { frame, standard } }) => {
    const free = frame.hardpoints.filter((point) => !point.builtIn);
    const able = free.filter((point) => mates(frame, point, part) === '');
    const said = able.map((point) => {
      const { [point.id]: _, ...fit } = standard.fit;
      return { point, issue: fits(frame, { ...standard, fit }, point.id, part, partById) };
    });
    const good = said.filter((s) => !s.issue).map((s) => s.point.id);
    const why = good.length
      ? ''
      : (said[0]?.issue ?? (free[0] ? mates(frame, free[0], part) : 'Nothing on this ship can be changed.'));
    return { id, fleet, fits: good, takes: able.length, why };
  });
}

/** Parts that need a mount which almost no hull has, and why. */
export const rare: Record<string, string> = {
  'particle-xl': 'Only a few hulls have a gun along the spine that comes out.',
  'pulse-beam': 'It is as long as a frigate: a spine mount in a ship of 1,500 m or more.',
  'pulse-beam-turret': 'It needs a ship of 5,000 m.',
  'shell-xl': 'Two hulls have an outside mount of size XL that comes off.',
  'skin-xl': 'Two hulls have an outside mount of size XL that comes off.',
  'berth-xl': 'For a station with an outside mount of size XL.',
  'berth-l': 'Every other universe builds her large bays into the hull.',
  'shuttle-hall': 'For a station with a hall of size XL.',
  'pod-rack': 'Every other universe builds her large bays into the hull.',
  'mining-drones': 'Every other universe builds her large bays into the hull.',
};
