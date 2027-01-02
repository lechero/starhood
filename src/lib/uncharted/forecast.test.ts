import { describe, expect, it } from 'vitest';
import { livingSol } from '../world/system';
import { planCourse, stationAt, type Order } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { beltSite, flightSystem } from '../flight/ship-belt';
import { engineOutlook, lineOutlook, nextTrip, outlook, tripOf, withEngine, withLine } from './forecast';
import { massOf } from './game';
import { fitEngine, upgrade } from './yard';
import { payBerth } from './harbour';
import { lying, ok } from './test-kit';
import { thermalProfile } from './thermal';
import { dateOf } from './towns';
import { DAY, engineIds, HOUR, lineIds, type Game, type Job } from './types';
import { lines, sheet, topOf } from './upgrades';

const game = (more: Partial<Game> = {}): Game => ({ ...lying('highport'), purse: 200_000, epoch: 2_461_423.5, at: 0, ...more });
const row = (o: ReturnType<typeof outlook>, label: string) => o.changes.find((c) => c.label.startsWith(label));

describe('what a refit means for the next trip', () => {
  it('looks at the trip she is about to make: her load, her orders, or the long haul', () => {
    const job = (to: string, loaded: boolean) => ({ id: to, from: 'highport', to, loaded }) as unknown as Job;
    expect(nextTrip(game({ jobs: [] }), 'highport')).toBe('occator');
    expect(nextTrip(game({ jobs: [] }), 'occator')).toBe('highport');
    expect(nextTrip(game({ jobs: [job('phobos-yard', false)] }), 'highport')).toBe('phobos-yard');
    expect(nextTrip(game({ jobs: [job('phobos-yard', false), job('occator', true)] }), 'highport')).toBe('occator');
    // A hop round the same world says nothing about an engine.
    expect(nextTrip(game({ jobs: [job('shackleton', true)] }), 'highport')).toBe('shackleton');
  });

  it('tells the days, the fuel and the hours in sight that the real planner then gives', () => {
    for (const id of engineIds) {
      const g = withEngine(game({ hold: [{ goods: 'basalt', pods: 30, cost: 0 }, { goods: 'deuterium', pods: 2, cost: 0 }] }), id),
        jd = dateOf(g)!, slot = beltSite('earth')?.slot ?? 0;
      const order = {
        epoch: jd, state: stationAt(new Propagator(livingSol, jd), 'earth', 0, [0, 0, 0], slot).state, origin: 'earth', target: 'ceres', drive: 1,
        longCoast: false, fuel: 12_000, mass: massOf(g), stationSlot: slot, constantDrive: true, destinationSlot: beltSite('ceres')?.slot,
      } as Order;
      const course = planCourse(flightSystem(order), order), trip = tripOf(g, 'highport', 'occator');
      expect(trip.days, id).toBeCloseTo((course.arrival - course.departure) / DAY, 0);
      expect(trip.fuelKg / course.fuelUsed, id).toBeGreaterThan(0.9);
      expect(trip.fuelKg / course.fuelUsed, id).toBeLessThan(1.1);
      const hot = thermalProfile(course, sheet(g).plume).visibleSeconds;
      expect(Math.abs(trip.hot - hot), id).toBeLessThan(0.5 * HOUR);
    }
  });

  it('puts the trade of an engine in one sentence, good or bad', () => {
    const g = game();
    expect(engineOutlook(g, 'highport', 'twins')).toMatchObject({ way: 'Ceres', line: undefined, changes: [] });
    expect(engineOutlook(g, 'highport', 'hotfoot').line).toMatch(/^Ceres in \d+ days in place of \d+, for \d\.\d\u00a0t more\.$/);
    expect(engineOutlook(g, 'highport', 'lantern').line).toMatch(/^Ceres in \d+ days in place of \d+, with \d\.\d\u00a0t less\.$/);
    expect(engineOutlook(g, 'highport', 'hush').line).toMatch(/^Ceres in the same \d+ days, for/);
    expect(row(engineOutlook(g, 'highport', 'hush'), 'Engines in sight')).toMatchObject({ to: 'not seen', good: true });
    expect(row(engineOutlook(g, 'highport', 'torch'), 'Engines in sight')!.good).toBe(false);
  });

  it('says for every line what it changes, and shows only what does', () => {
    const g = game(), says = (id: (typeof lineIds)[number], tier = 1) => lineOutlook(g, 'highport', id, tier);
    expect(row(says('hold'), 'A full hold pays')!.good).toBe(true);
    expect(row(says('cabins'), 'Full cabins pay')!.good).toBe(true);
    expect(row(says('sickbay'), 'Full cabins pay')!.good).toBe(true);
    expect(row(says('arm'), 'To fill her hold')!.good).toBe(true);
    expect(row(says('provisions'), 'Stores left after Ceres and back')!.good).toBe(true);
    expect(row(says('tanks'), 'Such trips on full tanks')!.good).toBe(true);
    expect(row(says('cooling'), 'Engines in sight')!.good).toBe(true);
    expect(row(says('computer'), 'Odds to outrun')!.good).toBe(true);
    expect(row(says('drive'), 'Flat out')!.good).toBe(true);
    expect(row(says('frame'), 'Odds in a fight')!.good).toBe(true);
    expect(row(says('mounts'), 'Odds in a fight')!.good).toBe(true);
    for (const id of lineIds)
      for (let tier = 1; tier <= topOf(lines[id]); tier++)
        for (const c of says(id, tier).changes) {
          expect(c.from, id + ' ' + c.label).not.toBe(c.to);
          expect(c.from + c.to, id + ' ' + c.label).not.toMatch(/NaN|undefined|Infinity/);
        }
  });

  it('speaks of the ship the yard then really makes', () => {
    const g = ok(payBerth(game()));
    expect(sheet(ok(upgrade(g, 'highport', 'tanks')))).toEqual(sheet(withLine(g, 'tanks', 1)));
    const fitted = ok(upgrade(g, 'highport', 'frame'));
    expect(fitted.hull).toBe(withLine(g, 'frame', 1).hull);
    expect(tripOf(ok(fitEngine(g, 'highport', 'lantern')), 'highport', 'occator').fuelKg).toBeCloseTo(tripOf(withEngine(g, 'lantern'), 'highport', 'occator').fuelKg, 6);
  });
});
