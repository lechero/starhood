import { describe, expect, it } from 'vitest';
import { skill } from './crew';
import { atJupiter, bellWear, deepNeed, doseAt, RAIN_WEAR } from './deep-space';
import { lineCounsel } from './engine-words';
import { settleEngineering } from './engineering';
import { courseWarning, tick } from './game';
import { openGame } from './save';
import { pilotSkill } from './shuttle-roster';
import { facts, lying, ok } from './test-kit';
import { DAY, type Game } from './types';
import { sheet } from './upgrades';
import { upgrade } from './yard';

type Upgrades = Game['upgrades'];
const game = (upgrades: Upgrades = {}, more: Partial<Game> = {}): Game => ({ ...lying('highport'), epoch: 2_461_423.5, at: 0, upgrades, ...more });
/** She comes alongside at a world, from under way. */
const into = (g: Game, world: string) => tick({ ...g, inPort: false }, facts(g.at + DAY, world, 'parked', 5.2, 9_000));

describe('the last tiers for a long way out', () => {
  it('carries stores for 540 days with the long garden, for which the glass is ours', () => {
    const g = game({ provisions: 3 }, { purse: 90_000, call: { town: 'highport', since: 0, berthPaid: true, rounds: 0 } });
    expect('no' in upgrade(g, 'highport', 'provisions')).toBe(true);
    const done = ok(upgrade({ ...g, hold: [{ goods: 'glass', pods: 12, cost: 0 }, { goods: 'ice', pods: 8, cost: 0 }] }, 'highport', 'provisions'));
    expect(sheet(done).provisionsDays).toBe(540);
    expect(done.hold.reduce((n, lot) => n + lot.pods, 0)).toBe(0);
  });

  it('takes a dose at Jupiter, one skill point at every desk, until a port away from it', () => {
    expect(['jupiter', 'callisto', 'titan', 'ceres'].map(atJupiter)).toEqual([true, true, false, false]);
    const own = game(), at = into({ ...own, crew: [...own.crew, { ...own.crew[0], id: 'hand', station: 'pilot', skill: 3 }] }, 'callisto');
    expect(at.dose).toBe(true);
    expect(at.log.some((row) => /Jupiter did that/.test(JSON.stringify(row)))).toBe(true);
    const pilot = at.crew.find((m) => m.station === 'pilot')!;
    expect(skill(at, 'pilot')).toBe(pilot.skill - 1);
    expect(pilotSkill(at, pilot.id)).toBe(pilot.skill - 1);
    // An empty store on top of it costs nothing more, and the next berth in her space changes nothing.
    expect(skill({ ...at, short: true }, 'pilot')).toBe(pilot.skill - 1);
    expect(into(at, 'callisto').dose).toBe(true);
    const home = into(at, 'ceres');
    expect(home.dose).toBeUndefined();
    expect(skill(home, 'pilot')).toBe(pilot.skill);
  });

  it('keeps the dose out with a storm shelter, and says so before she leaves without one', () => {
    const ask = { from: 'ceres', to: 'callisto', seconds: 10 * DAY, fuelKg: 1, burn: 1 } as unknown as Parameters<typeof courseWarning>[1];
    const full = { provisions: 5_000, jobs: [] };
    expect(courseWarning(game({}, full), ask)).toMatch(/No storm shelter/);
    expect(courseWarning(game({ sickbay: 4 }, full), ask) ?? '').not.toMatch(/shelter/);
    expect(doseAt(game({ sickbay: 3 }), 'callisto')).toBe(true);
    expect(into(game({ sickbay: 4 }), 'callisto').dose).toBeUndefined();
  });

  it('spares the bells behind rain wings', () => {
    const wear = (upgrades: Upgrades) => {
      const before = game(upgrades, { inPort: false, fuel: 9_000, crew: [] });
      return settleEngineering(before, { ...before, fuel: 5_000, at: DAY }, DAY).engineering!.wear.drive!;
    };
    expect(bellWear(game({ cooling: 3 }))).toBe(1);
    expect(wear({ cooling: 4 }) / wear({ cooling: 3 })).toBeCloseTo(RAIN_WEAR, 1);
  });

  it('opens a save with a dose in it, and one from before there was such a thing', () => {
    expect(openGame(JSON.parse(JSON.stringify(game({ sickbay: 4 }, { dose: true }))))).toMatchObject({ dose: true, upgrades: { sickbay: 4 } });
    expect(openGame(JSON.parse(JSON.stringify(game()))).dose).toBeUndefined();
  });
});

describe('what the next trip asks of her', () => {
  const jupiter = { way: 'Callisto', world: 'callisto', days: 150 };
  it('names stores before the shelter, and the tier that is enough', () => {
    expect(deepNeed(game(), jupiter)).toMatchObject({ line: 'provisions', tier: 2 });
    expect(deepNeed(game({ provisions: 2 }), jupiter)).toMatchObject({ line: 'sickbay', tier: 4 });
    expect(deepNeed(game({ provisions: 2, sickbay: 4 }), jupiter)).toBeUndefined();
    expect(deepNeed(game({ provisions: 3 }), { way: 'Titania', world: 'titania', days: 400 })).toMatchObject({ line: 'provisions', tier: 4, why: 'Titania is 400 days away, and our stores last 260.' });
    // Farther than any garden: nothing a yard fits helps, so Pip does not sell it.
    expect(deepNeed(game({ provisions: 4 }), { way: 'Pluto', world: 'pluto', days: 900 })).toBeUndefined();
  });
  it('says nothing about it on the lanes of the belt', () => {
    for (const town of ['highport', 'phobos-yard', 'occator'] as const) expect(lineCounsel({ ...game(), ...lying(town), epoch: 2_461_423.5, at: 0, purse: 40_000 }, town).text).not.toMatch(/stores last|shelter/);
  });
  it('points at rain wings for an engine that eats its bells, once nothing else earns its price', () => {
    const upgrades: Upgrades = { hold: 3, cabins: 4, sickbay: 4, cooling: 3, provisions: 4, computer: 3, tanks: 4, arm: 3, drive: 3, lines: 3, tooling: 3 };
    const g = game(upgrades, { purse: 400_000, engines: { fitted: 'hotfoot', owned: ['twins', 'hotfoot'] }, hold: [{ goods: 'alloy', pods: 14, cost: 0 }] });
    expect(lineCounsel(g, 'highport')).toMatchObject({ pick: 'cooling', text: expect.stringMatching(/Hotfoot eats its own bells.*rain wings/) });
  });
});
