import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { random } from '../world/random';
import { loose, partById } from './components';
import { faults, frameOf, type Loadout, type MountRow } from './hardpoints';
import {
  changesTo,
  forget,
  keep,
  loadoutOf,
  lockerSchema,
  mend,
  openLocker,
  refit,
  refitIssue,
  stow,
  storeUsed,
  type Locker,
  type Ship,
} from './locker';

const rows: MountRow[] = [
  { id: 'keel', name: 'Keel gun', size: 'L', mount: 'fixed', at: [100, 0, -9], part: 'mac', builtIn: true },
  { id: 'deck', name: 'Deck gun', size: 'S', mount: 'turret', at: [40, 12, 9], mirror: true, part: 'chain-gun' },
  { id: 'nose', name: 'Nose', size: 'M', mount: 'turret', at: [120, 0, 9] },
  { id: 'hold', name: 'Hold', size: 'M', mount: 'bay', at: [-20, 0, 9] },
  { id: 'core', name: 'Reactor room', size: 'M', mount: 'internal', at: [-60, 0, 0], part: 'reactor-m' },
  { id: 'belt', name: 'Belt', size: 'M', mount: 'external', at: [-20, 0, 12], count: 2, step: [-30, 0, 0] },
];
const make = (id: string): Ship => ({ id, hull: 'vigil', ...frameOf('Vigil', 720, rows, partById) });
const ship = make('vigil');
const put = (locker: Locker, id: string, mount: string, part: string | null, on = ship) => {
  const now = loadoutOf(on, locker.fits[on.id]);
  const fit = { ...now.fit };
  if (part) fit[mount] = part;
  else delete fit[mount];
  return { ...now, fit } as Loadout;
};
/** Parts the player made, wherever they are now. A ship's own are left out. */
function owned(locker: Locker, ships: Ship[]) {
  const all = { ...locker.parts };
  for (const s of ships)
    for (const [mount, id] of Object.entries(loadoutOf(s, locker.fits[s.id]).fit))
      if (id !== s.standard.fit[mount]) all[id] = (all[id] ?? 0) + 1;
  return all;
}

describe('the parts store and the ships', () => {
  it('saves nothing for a ship as built', () => {
    expect(changesTo(ship, ship.standard)).toBeUndefined();
    expect(loadoutOf(ship)).toEqual(ship.standard);
  });

  it('takes a part from the store, and gives it back', () => {
    const start = stow(openLocker(), 'mac-mini');
    const to = put(start, 'vigil', 'nose', 'mac-mini');
    expect(refitIssue(ship, openLocker(), to)).toBe('Not in store: Mini-MAC.');
    expect(refitIssue(ship, start, to)).toBe('');
    const fitted = refit(ship, start, to);
    expect(fitted.parts).toEqual({});
    expect(fitted.fits).toEqual({ vigil: { fit: { nose: 'mac-mini' } } });
    const back = refit(ship, fitted, put(fitted, 'vigil', 'nose', null));
    expect(back).toEqual(start);
  });

  it('keeps her own parts by her side, so nobody can strip her', () => {
    const bare = refit(ship, openLocker(), put(openLocker(), 'vigil', 'deck-port', null));
    expect(bare.parts).toEqual({});
    expect(bare.fits.vigil).toEqual({ fit: { 'deck-port': null } });
    const again = put(bare, 'vigil', 'deck-port', 'chain-gun');
    expect(refitIssue(ship, bare, again)).toBe('');
    expect(refit(ship, bare, again).fits).toEqual({});
  });

  it('leaves the hull’s own gun alone', () => {
    expect(refitIssue(ship, openLocker(), put(openLocker(), 'vigil', 'keel', null))).toBe('This is part of the hull.');
  });

  it('says when nothing more fits in the store', () => {
    const fitted = refit(
      ship,
      stow(openLocker(), 'mac-mini'),
      put(stow(openLocker(), 'mac-mini'), '', 'nose', 'mac-mini'),
    );
    const full = stow(fitted, 'chain-gun', 30);
    expect(storeUsed(full.parts)).toBe(60);
    expect(refitIssue(ship, full, put(full, 'vigil', 'nose', null))).toContain('No room in the store');
  });

  it('neither makes nor loses a part, whatever is swapped', () => {
    const roll = random('locker');
    const ships = [ship, make('wayfarer')];
    let locker = openLocker();
    for (const part of loose) locker = stow(locker, part.id, 1 + Math.floor(roll() * 3));
    const before = owned(locker, ships);
    let done = 0;
    for (let i = 0; i < 4000; i++) {
      const on = ships[Math.floor(roll() * ships.length)];
      const point = on.frame.hardpoints[Math.floor(roll() * on.frame.hardpoints.length)];
      const pick = roll() < 0.3 ? null : loose[Math.floor(roll() * loose.length)].id;
      const to = put(locker, on.id, point.id, pick, on);
      if (refitIssue(on, locker, to, 1e6)) continue;
      locker = refit(on, locker, to);
      done++;
      expect(owned(locker, ships)).toEqual(before);
      expect(faults(on.frame, loadoutOf(on, locker.fits[on.id]), partById)).toEqual([]);
      for (const n of Object.values(locker.parts)) expect(n).toBeGreaterThan(0);
    }
    expect(done).toBeGreaterThan(200);
    expect(v.parse(lockerSchema, JSON.parse(JSON.stringify(locker)))).toEqual(locker);
  });

  it('keeps a fit under a name, and forgets it', () => {
    const one = keep(openLocker(), ' Raider ', 'vigil', { fit: { nose: 'mac-mini' } });
    expect(one.kept).toEqual([{ name: 'Raider', hull: 'vigil', changes: { fit: { nose: 'mac-mini' } } }]);
    expect(keep(one, 'Raider', 'vigil', { fit: {} }).kept).toHaveLength(1);
    expect(forget(one, 'Raider').kept).toEqual([]);
  });
});

describe('a locker from another version', () => {
  it('drops what it does not know, and says so', () => {
    const { locker, notes } = mend(
      { ...openLocker(), parts: { 'chain-gun': 2, 'death-ray': 1 }, fits: { vigil: { fit: { nose: 'old-gun' } } } },
      () => ship,
    );
    expect(locker.parts).toEqual({ 'chain-gun': 2 });
    expect(locker.fits).toEqual({});
    expect(notes).toEqual(['Left out, unknown to this version: death-ray, old-gun.']);
  });

  it('brings a part home from a mount that is gone', () => {
    const { locker, notes } = mend({ ...openLocker(), fits: { vigil: { fit: { chin: 'pdl' } } } }, () => ship);
    expect(locker.parts).toEqual({ pdl: 1 });
    expect(notes[0]).toContain('its mount is gone');
  });

  it('puts a ship back to standard when her frame no longer carries the fit', () => {
    const { locker, notes } = mend({ ...openLocker(), fits: { vigil: { fit: { nose: 'cells-m' } } } }, () => ship);
    expect(locker.parts).toEqual({ 'cells-m': 1 });
    expect(locker.fits).toEqual({});
    expect(notes[0]).toContain('standard fit');
  });
});
