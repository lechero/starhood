import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { partById } from '../fitting/components';
import { faults } from '../fitting/hardpoints';
import { battleKit, capacity, driveOf, lift, openIndustry, pace, settle } from '../flight/ship-industry';
import { parseShipSave, restoreShip } from '../flight/ship-save';
import { parseCareer } from '../world/career';
import { captainStrength, fittedTo, fittingShip, repairsFor } from '../world/refits';

// Three saves written by the version before there were parts (f13dcfb, 25
// December 2026). They were made for this test and are nobody's own. The
// numbers are what that version made of them. Do not write the files again:
// what matters is that they are old.
const read = (name: string) => readFileSync(join(import.meta.dirname, name + '.json'), 'utf8');

it('lands a flight that was under way, and finds one gun in her new store', () => {
  const save = parseShipSave(read('flight-under-way'));
  const ship = restoreShip(save, save.atMs + 60_000);
  expect(ship.phase).toBe('arrived');
  expect(ship.course?.target).toBe('moon');
  expect(ship.fuel).toBeCloseTo(19213.8977, 3);
  expect(save.industry!.locker).toEqual(openIndustry().locker);
  expect(battleKit(save.industry!)).toEqual({ Missiles: 12, Torpedoes: 6, reach: 1 });
});

it('keeps bunkers, tiers and the queue of a flight that had worked on her ship', () => {
  const save = parseShipSave(read('flight-with-refits'));
  const s = save.industry!;
  expect(battleKit(s)).toEqual({ Missiles: 20, Torpedoes: 10, reach: 1.15 });
  expect([capacity(s), lift(s), pace(s), driveOf(s, 'scout')]).toEqual([5000, 600, 1.5, 5]);
  const later = settle(s, save.epoch, save.elapsed + 30 * 86_400);
  expect(later.queue).toEqual([]);
  expect(later.craft).toEqual({ scout: 2, harvester: 1 });
  expect(later.stores).toEqual({ ice: 370, basalt: 650, hydrate: 450, metal: 680, pgm: 55 });
});

it('turns the four refits of a captain into parts that are worth the same', () => {
  const parsed = parseCareer(JSON.parse(read('career-with-refits')));
  if (!parsed.ok) throw Error(parsed.error);
  const { career } = parsed;
  expect(career.credits).toBe(42_000);
  expect(captainStrength(career)).toBe(4);
  expect(repairsFor(career, 1001)).toBe(501);
  const fit = fittedTo(career);
  for (const id of ['pdl-grid', 'plating-light', 'sensor-suite', 'cells-m'])
    expect(Object.values(fit.fit), id).toContain(id);
  expect(faults(fittingShip(career.ships[0]).frame, fit, partById)).toEqual([]);
});
