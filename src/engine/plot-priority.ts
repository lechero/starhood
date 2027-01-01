// Who matters on the Fleet plot. A captain looks at it for a second: a few
// contacts are written out in full, and the rest keep their mark and their name.
import type { Origin, Report } from '../lib/flight/orbit-sensors';
import type { Authority } from './vessel-roster';
import type { Pass } from './plot-motion';

/** How a contact stands to her. It has a sign of its own shape, so it is read without its colour. */
export type Standing = 'friend' | 'neutral' | 'unknown' | 'hostile';
export const standingNames: Record<Standing, string> = {
  friend: 'Friend', neutral: 'Neutral', unknown: 'No network ID', hostile: 'Hostile',
};

/**
 * The navies that keep the peace are friends, and everyone else with an ID is
 * neutral. A ship that only her own sensors have found, and that no station
 * vouches for, is not known.
 */
export function standingOf(authority: Authority, report?: Pick<Report, 'source' | 'via'>): Standing {
  if (authority === 'hostile') return 'hostile';
  if (report && !report.via && !told.has(report.source)) return 'unknown';
  return authority === 'allied' ? 'neutral' : 'friend';
}
// Her transponder says who she is, here or by way of the network.
const told = new Set<Origin>(['IFF', 'Radio', 'Chart']);

export interface Weighed {
  key: string;
  km: number;
  /** In km/s, and less than nothing while they draw apart. */
  closing: number;
  standing: Standing;
  pass?: Pass;
  picked?: boolean;
  /** One of hers to command. */
  ours?: boolean;
}

/** What a contact is worth, higher first. It is made of logarithms, so it moves slowly and without steps. */
export function weight({ km, closing, standing, pass, picked, ours }: Weighed) {
  if (picked) return Infinity;
  // The sooner and the nearer she comes, the more she matters.
  const soon = pass ? 2.2 / (1 + pass.seconds / 1800) : 0;
  const nearest = Math.log10(Math.max(1, pass ? Math.min(km, pass.km * 1.5) : km));
  return (
    6 - nearest +
    soon +
    (closing > 0.02 ? 0.25 : 0) +
    (standing === 'hostile' ? 4 : standing === 'unknown' ? 0.8 : 0) +
    (ours ? 0.6 : 0)
  );
}

/** How many contacts are written out in full, by the room there is. */
export const strongRoom = (width: number, height: number) =>
  Math.min(width, height) < 420 || width < 620 ? 2 : width * height < 700_000 ? 3 : 4;

// Another has to be worth this much more before she takes the place of one that is written out.
const HOLD = 0.35;
/**
 * The contacts that are written out. `last` is who was: two that are worth about
 * the same do not change places from one picture to the next.
 */
export function strongest(contacts: readonly Weighed[], room: number, last: ReadonlySet<string> = new Set()) {
  const worth = (p: Weighed) => weight(p) + (last.has(p.key) ? HOLD : 0);
  return new Set(
    [...contacts].sort((a, b) => worth(b) - worth(a) || a.key.localeCompare(b.key)).slice(0, room).map((p) => p.key),
  );
}

/** Contacts that stand together on the view, under the one that matters most. */
export function gather<T extends { key: string; x: number; y: number }>(
  marks: readonly T[],
  apart: number,
  last: ReadonlyMap<string, string> = new Map(),
) {
  const groups: { lead: T; members: T[] }[] = [];
  for (const mark of marks) {
    const near = groups.find(({ lead }) => {
      // One that was with her stays until there is clearly room for both.
      const reach = last.get(mark.key) === lead.key ? apart * 1.35 : apart;
      return Math.hypot(mark.x - lead.x, mark.y - lead.y) < reach;
    });
    if (near) near.members.push(mark);
    else groups.push({ lead: mark, members: [mark] });
  }
  return groups;
}
