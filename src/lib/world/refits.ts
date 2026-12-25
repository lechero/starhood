// The parts on the captain's own ship, and what they are worth in a fight.
// Fights are settled by comparing sides (raids.ts), so a loadout comes down to
// a number on that scale. The rules of fitting are in lib/fitting; what the
// yards sell and do is in yard.ts.
import * as v from 'valibot';

import { addedStrength } from '../fitting/battle';
import { classShip } from '../fitting/class-frames';
import { partById } from '../fitting/components';
import type { Loadout } from '../fitting/hardpoints';
import { loadoutOf, mend, openLocker, type Locker, type Ship } from '../fitting/locker';
import { aboard } from './aboard';
import type { Career, OwnedShip } from './career';
import { PORT_IDS, type PortId } from './ports';
import { strengthOf } from './raids';
import { commissionStrength } from './service';

/** Work in hand on the captain's ship. The parts go on her when it is done, if she is still at the port. */
export interface YardWork {
  port: PortId;
  to: Loadout;
  /** Julian date. */
  done: number;
}

/** The captain's parts. Nothing is made in a career, so there are no drawings in it. */
export const lockerOf = (career: Pick<Career, 'locker'>): Locker => career.locker ?? { ...openLocker(), plans: [] };
/** A ship of the captain's as the fitting rules see her. */
export const fittingShip = (own: OwnedShip): Ship => classShip(own.class, own.id, own.name);
/** What is on the captain's own ship: the first of the fleet. */
export const fittedTo = (career: Career, own = career.ships[0]): Loadout =>
  loadoutOf(fittingShip(own), career.locker?.fits[own.id]);

/** The ship the captain is aboard, when she is their own. The lent ship takes no parts. */
const ownAboard = (career: Career) => career.ships.find((s) => s.id === aboard(career).fittedId);

/** What the captain's ship brings to a fight: the hull they are aboard and her parts, and a Commander's frigate. */
export function captainStrength(career: Career) {
  const own = ownAboard(career);
  const added = own ? addedStrength(fittingShip(own), fittedTo(career, own)) : 0;
  return strengthOf(aboard(career).hull) + added + commissionStrength(career);
}

/** Repairs after a lost fight: armor halves them. */
export function repairsFor(career: Career, repairs: number) {
  const own = ownAboard(career);
  const armored = own && Object.values(fittedTo(career, own).fit).some((id) => partById(id)?.family === 'armor');
  return armored ? Math.round(repairs / 2) : repairs;
}

// ── Saves ─────────────────────────────────────────────────────────────────

const key = v.pipe(v.string(), v.minLength(1), v.maxLength(64));
export const YardWorkSchema = v.object({
  port: v.picklist(PORT_IDS),
  to: v.object({
    fit: v.pipe(
      v.record(key, key),
      v.check((fit) => Object.keys(fit).length <= 600, 'too many mounts'),
    ),
    upgrades: v.optional(v.pipe(v.array(key), v.maxLength(8))),
  }),
  done: v.pipe(v.number(), v.finite(), v.minValue(2_400_000), v.maxValue(2_600_000)),
});

/** Refits by ship id, from before there were parts. Saves of that time still come in. */
export const OldRefitsSchema = v.pipe(
  v.record(v.pipe(v.string(), v.maxLength(40)), v.pipe(v.array(key), v.maxLength(8))),
  v.check((table) => Object.keys(table).length <= 50, 'too many ships'),
);
/** The part that stands for each of the four refits, and the mount it was bolted to. */
const partFor: Record<string, [mount: string, part: string]> = {
  'point-defence': ['defense', 'pdl-grid'],
  armour: ['belt', 'plating-light'],
  sensors: ['mast', 'sensor-suite'],
  missiles: ['bay', 'cells-m'],
};

/** A career's parts in line with today's catalog and hulls, and what had to change. */
export function mendParts(career: Career, old: v.InferOutput<typeof OldRefitsSchema> = {}) {
  const notes: string[] = [];
  const fits: Locker['fits'] = {};
  for (const [ship, refits] of Object.entries(old)) {
    const known = refits.filter((id) => Object.hasOwn(partFor, id));
    if (known.length < refits.length) notes.push('A refit this version does not know was left out.');
    if (known.length) fits[ship] = { fit: Object.fromEntries(known.map((id) => partFor[id])) };
  }
  const saved = career.locker ?? (Object.keys(fits).length ? { ...lockerOf(career), fits } : undefined);
  if (!saved) return { career, notes };
  const mended = mend(saved, (id) => {
    const own = career.ships.find((s) => s.id === id);
    return own && fittingShip(own);
  });
  return { career: { ...career, locker: mended.locker }, notes: [...notes, ...mended.notes] };
}
