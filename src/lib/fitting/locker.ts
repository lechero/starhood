import * as v from 'valibot';
import { partById, upgradeIssue, upgrades } from './components';
import { faults, type Frame, type Loadout } from './hardpoints';
import { firstPlans, terms } from './recipes';

// The player's parts: a store aboard, what each ship has in place of her
// standard parts, the drawings that are known and the fits that were kept.
//
// Only differences are saved, so most ships save nothing. A ship's own parts
// stay with her: what comes off waits at her side and goes back on for free.
// It never enters the store, so nobody can strip a ship for material.

/** Mounts that differ from the standard. Null is a mount left empty. */
export type Changes = { fit: Record<string, string | null>; upgrades?: string[] };
export type Kept = { name: string; hull: string; changes: Changes };
export type Locker = {
  parts: Record<string, number>;
  fits: Record<string, Changes>;
  plans: string[];
  kept: Kept[];
};
/** A ship as the fitting rules see her. The id is her own, and sisters share a hull. */
export type Ship = { id: string; hull: string; frame: Frame; standard: Loadout };

export const openLocker = (parts: Locker['parts'] = {}): Locker => ({
  parts,
  fits: {},
  plans: [...firstPlans],
  kept: [],
});
export const STORE = 60;
export const storeUsed = (parts: Locker['parts']) =>
  Object.entries(parts).reduce((sum, [id, n]) => sum + n * terms[partById(id)!.size].slots, 0);

// ── Loadouts ────────────────────────────────────────────────────────────
/** What is on her now. */
export function loadoutOf(ship: Ship, changes?: Changes): Loadout {
  const fit = { ...ship.standard.fit };
  for (const [mount, part] of Object.entries(changes?.fit ?? {}))
    if (part) fit[mount] = part;
    else delete fit[mount];
  const software = changes?.upgrades ?? ship.standard.upgrades;
  return software?.length ? { fit, upgrades: software } : { fit };
}
/** How a loadout differs from her standard one. */
export function changesTo(ship: Ship, loadout: Loadout): Changes | undefined {
  const fit: Changes['fit'] = {};
  for (const { id } of ship.frame.hardpoints)
    if (loadout.fit[id] !== ship.standard.fit[id]) fit[id] = loadout.fit[id] ?? null;
  const software = loadout.upgrades?.length ? { upgrades: loadout.upgrades } : {};
  return Object.keys(fit).length || loadout.upgrades?.length ? { fit, ...software } : undefined;
}
/** Every mount where two loadouts of one ship differ. */
export const differing = (ship: Ship, from: Loadout, to: Loadout) =>
  ship.frame.hardpoints.filter(({ id }) => from.fit[id] !== to.fit[id]).map(({ id }) => id);

/** Parts to take from the store and parts that come back to it. Her own are in neither. */
export function exchange(ship: Ship, from: Loadout, to: Loadout) {
  const change: Record<string, number> = {};
  for (const id of differing(ship, from, to)) {
    const own = ship.standard.fit[id];
    const [off, on] = [from.fit[id], to.fit[id]];
    if (off && off !== own) change[off] = (change[off] ?? 0) + 1;
    if (on && on !== own) change[on] = (change[on] ?? 0) - 1;
  }
  return change;
}
/** The parts a yard gang handles: everything that goes on, and what leaves a mount empty. */
export const handled = (ship: Ship, from: Loadout, to: Loadout) =>
  differing(ship, from, to).map((id) => to.fit[id] ?? from.fit[id]);

const shifted = (parts: Locker['parts'], change: Record<string, number>, sign = 1) => {
  const next = { ...parts };
  for (const [id, n] of Object.entries(change)) {
    next[id] = (next[id] ?? 0) + sign * n;
    if (!next[id]) delete next[id];
  }
  return next;
};
/** Why a loadout cannot be put on her with what is in store, or ''. */
export function refitIssue(ship: Ship, locker: Locker, to: Loadout, store = STORE): string {
  const from = loadoutOf(ship, locker.fits[ship.id]);
  const [wrong] = faults(ship.frame, to, partById);
  if (wrong) return wrong;
  if (ship.frame.hardpoints.some((p) => p.builtIn && to.fit[p.id] !== ship.standard.fit[p.id]))
    return 'This is part of the hull.';
  for (const id of to.upgrades ?? []) {
    const upgrade = upgrades.find((u) => u.id === id);
    if (!upgrade) return 'This software is not known here.';
    if (!locker.plans.includes(id) && !ship.standard.upgrades?.includes(id))
      return `${upgrade.name} is not aboard yet.`;
    const issue = upgradeIssue(upgrade, Object.values(to.fit));
    if (issue) return issue;
  }
  const parts = shifted(locker.parts, exchange(ship, from, to));
  const missing = Object.entries(parts).filter(([, n]) => n < 0);
  if (missing.length)
    return `Not in store: ${missing.map(([id, n]) => `${n < -1 ? `${-n} × ` : ''}${partById(id)!.name}`).join(', ')}.`;
  if (storeUsed(parts) > store) return 'No room in the store for what comes off. Scrap something first.';
  return '';
}
/** Put a loadout on her. Check `refitIssue` first: this trusts the answer. */
export function refit(ship: Ship, locker: Locker, to: Loadout): Locker {
  const from = loadoutOf(ship, locker.fits[ship.id]);
  const { [ship.id]: _, ...others } = locker.fits;
  const changes = changesTo(ship, to);
  return {
    ...locker,
    parts: shifted(locker.parts, exchange(ship, from, to)),
    fits: changes ? { ...others, [ship.id]: changes } : others,
  };
}
export const stow = (locker: Locker, id: string, count = 1): Locker => ({
  ...locker,
  parts: shifted(locker.parts, { [id]: count }),
});
export const learn = (locker: Locker, id: string): Locker =>
  locker.plans.includes(id) ? locker : { ...locker, plans: [...locker.plans, id] };

// ── Fits with a name ────────────────────────────────────────────────────
export const KEPT = 12;
export function keep(locker: Locker, name: string, hull: string, changes: Changes): Locker {
  const kept = [
    { name: name.trim().slice(0, 40), hull, changes },
    ...locker.kept.filter((k) => k.name !== name.trim()),
  ];
  return { ...locker, kept: kept.slice(0, KEPT) };
}
export const forget = (locker: Locker, name: string): Locker => ({
  ...locker,
  kept: locker.kept.filter((k) => k.name !== name),
});

// ── Saves ───────────────────────────────────────────────────────────────
const key = v.pipe(v.string(), v.minLength(1), v.maxLength(64));
const changesSchema = v.object({
  fit: v.pipe(
    v.record(key, v.nullable(key)),
    v.check((fit) => Object.keys(fit).length <= 600, 'too many mounts'),
  ),
  upgrades: v.optional(v.pipe(v.array(key), v.maxLength(8))),
});
/** Reads a locker of any age. Parts this version does not know are left out, and `mend` says so. */
export const lockerSchema = v.object({
  parts: v.pipe(
    v.record(key, v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(999))),
    v.check((parts) => Object.keys(parts).length <= 200, 'too many parts'),
  ),
  fits: v.pipe(
    v.record(key, changesSchema),
    v.check((fits) => Object.keys(fits).length <= 60, 'too many ships'),
  ),
  plans: v.pipe(v.array(key), v.maxLength(200)),
  kept: v.optional(
    v.pipe(
      v.array(v.object({ name: v.pipe(v.string(), v.maxLength(40)), hull: key, changes: changesSchema })),
      v.maxLength(KEPT),
    ),
    () => [],
  ),
});

/** Bring a saved locker in line with today's catalog and hulls. Parts from a
 * mount that is gone return to the store. Says what it had to change. */
export function mend(saved: Locker, shipOf: (id: string) => Ship | undefined): { locker: Locker; notes: string[] } {
  const notes: string[] = [];
  const lost = new Set<string>();
  const known = (id: string) => {
    if (partById(id)) return true;
    lost.add(id);
    return false;
  };
  const parts: Locker['parts'] = {};
  for (const [id, n] of Object.entries(saved.parts)) if (known(id)) parts[id] = n;
  let locker: Locker = { ...saved, parts, fits: {} };
  for (const [id, changes] of Object.entries(saved.fits)) {
    const ship = shipOf(id);
    const fit: Changes['fit'] = {};
    for (const [mount, part] of Object.entries(changes.fit)) {
      const point = ship?.frame.hardpoints.find((p) => p.id === mount);
      if (part && !known(part)) continue;
      if (point && !point.builtIn) fit[mount] = part;
      else if (part) {
        locker = stow(locker, part);
        notes.push(`${partById(part)!.name} came back to the store: its mount is gone.`);
      }
    }
    const software = changes.upgrades?.filter((key) => upgrades.some((u) => u.id === key));
    if (!ship || (!Object.keys(fit).length && !software?.length)) continue;
    locker = { ...locker, fits: { ...locker.fits, [id]: software?.length ? { fit, upgrades: software } : { fit } } };
    // A frame may offer less than it did. Then her own parts go back on.
    const now = loadoutOf(ship, locker.fits[id]);
    if (faults(ship.frame, now, partById).length) {
      locker = refit(ship, locker, ship.standard);
      notes.push(`${ship.frame.name} is back to her standard fit. Her other parts are in the store.`);
    }
  }
  if (lost.size) notes.push(`Left out, unknown to this version: ${[...lost].join(', ')}.`);
  return { locker, notes };
}
