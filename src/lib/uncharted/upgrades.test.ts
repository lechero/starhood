import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recipes } from './bench';
import { jobBonus, loadingPace, runPoints, skill } from './crew';
import { castOffHold, massOf, tick } from './game';
import { reading } from './hunt';
import { readGame } from './save';
import { engineHeat, glowOf, HOT, thermalStep } from './thermal';
import { lateRows, lineRows } from './guide';
import { payBerth } from './harbour';
import { magpie } from './ship';
import { facts, lying, ok, refusal } from './test-kit';
import { HOUR, lineIds, type Game, type Hunt, type LineId } from './types';
import { depts, hoursOnSlip, lines, offerAt, offerOf, sheet, topOf } from './upgrades';
import { upgrade } from './yard';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');

describe('U11 and H9: sixteen lines, three tiers', () => {
  it('has a number, a price, hours and added mass in every cell', () => {
    expect(Object.keys(lines)).toEqual([...lineIds]);
    expect(lineIds).toHaveLength(16);
    for (const dept of depts) expect(lineIds.filter((id) => lines[id].dept === dept), dept).toHaveLength(4);
    for (const id of lineIds) {
      const line = lines[id];
      expect(line.steps).toHaveLength(4);
      for (let t = 0; t < 3; t++) {
        expect(line.steps[t + 1], id + ' tier ' + (t + 1)).toBeGreaterThanOrEqual(line.steps[t]);
        expect(line.price[t]).toBeGreaterThan(0);
        expect(line.mass[t]).toBeGreaterThan(0);
        expect(line.seen[t].length).toBeGreaterThan(3);
      }
      expect(line.steps[3]).toBeGreaterThan(line.steps[0]);
      expect(line.price[0]).toBeLessThan(line.price[1]);
      expect(line.price[1]).toBeLessThan(line.price[2]);
    }
    expect(hoursOnSlip).toEqual([6, 24, 72]);
  });
  it('starts each line at the number her record gives', () => {
    expect(lines.drive.steps[0]).toBe(magpie.drive.at(-1));
    expect(lines.tanks.steps[0] * 1000).toBe(magpie.tankKg);
    expect(lines.provisions.steps[0]).toBe(magpie.provisionsDays);
    expect(lines.frame.steps[0]).toBe(magpie.hullPoints);
    expect(lines.hold.steps[0]).toBe(magpie.pods);
    expect(lines.cabins.steps[0]).toBe(magpie.cabins);
    expect(lines.cradles.steps[0]).toBe(magpie.cradles);
    expect(lines.lines.steps[0]).toBe(magpie.fabricator.lines);
    expect(lines.tooling.steps[0]).toBe(magpie.fabricator.tooling);
    expect(lines.bunker.steps[0]).toBe(magpie.fabricator.bunkerKg);
  });
  it('prices a tier 1 at about one run and a tier 3 at about ten', () => {
    for (const id of lineIds) {
      expect(lines[id].price[0], id).toBeGreaterThanOrEqual(1_200);
      expect(lines[id].price[0], id).toBeLessThanOrEqual(2_000);
      expect(lines[id].price[2], id).toBeGreaterThanOrEqual(12_000);
      expect(lines[id].price[2], id).toBeLessThanOrEqual(20_000);
    }
  });
  it('fits a tier for its price and its hours, once, and she cannot cast off from the slip', () => {
    const game = { ...ok(payBerth(lying('highport'))), purse: 40_000 };
    const one = ok(upgrade(game, 'highport', 'tanks'));
    expect(game.purse - one.purse).toBe(1_500);
    expect(one.ledger[0]).toMatchObject({ kind: 'Refit', amount: -1_500 });
    expect(sheet(one).tankKg).toBe(15_000);
    expect(massOf(one).dryKg).toBe(8_300);
    expect(castOffHold(one)).toBe('On the slip: tanks: 6 hours more.');
    expect(castOffHold(tick(one, facts(5 * HOUR, 'earth', 'parked')))).toBe('On the slip: tanks: 1 hour more.');
    const free = tick(one, facts(6 * HOUR + 1, 'earth', 'parked'));
    expect(castOffHold(free)).toBeUndefined();
    const two = ok(upgrade(free, 'highport', 'tanks'));
    expect(castOffHold(two)).toMatch(/24 hours more/);
    const three = ok(upgrade(two, 'highport', 'tanks'));
    // Work queues on the slip: three days after the day already owed.
    expect(castOffHold(three)).toMatch(/4 days more/);
    expect(sheet(three).tankKg).toBe(22_000);
    expect(massOf(three).dryKg).toBe(8_000 + 300 + 600 + 900);
    expect(refusal(upgrade(three, 'highport', 'tanks'))).toContain('slip of our own');
    expect(refusal(upgrade({ ...three, upgrades: { bunker: 3 } }, 'highport', 'bunker'))).toContain('Fitted as far as it goes.');
    expect(three.tally.refits).toBe(3);
    expect(refusal(upgrade({ ...game, purse: 100 }, 'highport', 'drive'))).toContain('You are 1,800 cr short.');
  });
  it('says for each tier what it costs, how long it takes and what it adds', () => {
    const offer = offerOf({ upgrades: { provisions: 1 } }, 'highport', 'provisions');
    expect(offer).toMatchObject({ tier: 1, next: 2, price: 4_200, hours: 24, from: 160, to: 200, addsKg: 200, hold: undefined });
  });
  it('grows a line at a yard and nowhere else: the bench makes parts and craft, never a tier', () => {
    for (const id of Object.keys(recipes)) expect(lineIds as readonly string[]).not.toContain(id);
    for (const row of lateRows()) expect(guide, row).toContain(row);
    for (const row of lineRows()) {
      expect(row.endsWith('| a yard |')).toBe(true);
      expect(guide, row).toContain(row);
    }
  });
});

describe('the four lines that came later', () => {
  const wearing = (upgrades: Game['upgrades']): Game => ({ ...lying('highport'), upgrades });
  it('takes more out of a tonne with a course computer, and finds a way out of trouble', () => {
    const trims = [0, 1, 2, 3].map((tier) => massOf(wearing({ computer: tier as 0 })).trim!);
    expect(trims.map((t) => Math.round((t - trims[0]) * 100))).toEqual(lines.computer.steps);
    expect(runPoints(wearing({ computer: 3 })) - runPoints(wearing({}))).toBe(11);
  });
  it('is dark again sooner with better coolers, and seals her radiators again sooner in a hunt', () => {
    const plume = (tier: number) => sheet(wearing({ cooling: tier as 0 })).plume;
    const cooled = [0, 1, 2, 3].map((tier) => thermalStep(1, HOUR, 'coast', 0, plume(tier)));
    expect(cooled[0]).toBeCloseTo(Math.exp(-1), 9);
    for (let t = 1; t < 4; t++) expect(cooled[t]).toBeLessThan(cooled[t - 1]);
    // It takes the heat up as before.
    expect(thermalStep(0, HOUR, 'main', 1, plume(3))).toBe(thermalStep(0, HOUR, 'main', 1, plume(0)));
    expect(glowOf(3 * HOUR, 1, plume(3))).toBeLessThan(glowOf(3 * HOUR, 1, plume(0)) - HOUR / 2);
    expect(engineHeat(undefined, plume(3), 0)).toBeLessThan(HOT);
    const hunted = (tier: number) => ({ ...wearing({ cooling: tier as 0 }), hunt: { at: 0, until: HOUR, since: 0, turn: 1, km: 400_000, trail: 40, fix: 0, bank: 80, dark: false, burning: false, marks: [], log: [], meeting: { id: 'm', raider: 'Patient Margin' } } as unknown as Hunt });
    expect(reading(hunted(0))!.bank).toBe(-17);
    expect(reading(hunted(3))!.bank).toBe(-51);
    expect(reading(hunted(3))!.bankIn).toBeLessThan(reading(hunted(0))!.bankIn);
  });
  it('is paid more for a fare with a sick bay, and keeps its hands steady on short rations', () => {
    const bare = { ...wearing({}), crew: wearing({}).crew.filter((m) => m.station !== 'steward'), short: true };
    const bay = { ...bare, upgrades: { sickbay: 1 as const } };
    expect(jobBonus(bay, true) - jobBonus({ ...bare, short: false }, true)).toBeCloseTo(0.05);
    expect(jobBonus(bay)).toBeCloseTo(jobBonus({ ...bare, short: false }));
    expect(skill(bay, 'helm')).toBe(skill(bare, 'helm') + 1);
    expect(jobBonus({ ...bay, upgrades: { sickbay: 3 } }, true) - jobBonus(bay, true)).toBeCloseTo(0.15);
  });
  it('loads in a third of the time with the quickest arm', () => {
    expect(loadingPace(wearing({ arm: 3 })) / loadingPace(wearing({}))).toBeCloseTo(1 / 3);
  });
});

describe('the fourth tier, which money alone does not buy', () => {
  const late = lineIds.filter((id) => lines[id].late);
  const game = (id: LineId, more: Partial<Game> = {}): Game => ({ ...ok(payBerth(lying('highport'))), purse: 200_000, upgrades: { [id]: 3 }, ...more });
  const house = { name: 'X', founded: 0, account: 0, lines: [], books: [] } as unknown as Game['company'];
  const slip = [{ site: 'bluff', state: 'claimed', price: 0, gallery: { bays: [{ id: 'slip', since: 0, ready: 0 }], store: {} } }] as unknown as Game['deeds'];
  it('is on six lines, goes further than the third and costs more than any tier', () => {
    expect(late).toEqual(['tanks', 'provisions', 'frame', 'cabins', 'cooling', 'sickbay']);
    for (const id of late) {
      const line = lines[id], { step, price, needs, mass } = line.late!;
      expect(topOf(line)).toBe(4);
      expect(step).toBeGreaterThan(line.steps[3]);
      expect(price).toBeGreaterThan(20_000);
      expect(mass).toBeGreaterThan(line.mass[2]);
      expect(needs.rank || needs.slip || needs.goods, id).toBeTruthy();
      expect(offerAt({ upgrades: { [id]: 3 } }, { yard: 2, name: 'x' }, id).hold).toMatch(/Highport or Phobos/);
    }
  });
  it('asks for a slip of our own, for metal we bring, or for a name in the register', () => {
    expect(refusal(upgrade(game('tanks'), 'highport', 'tanks'))).toContain('slip of our own');
    expect(sheet(ok(upgrade(game('tanks', { deeds: slip }), 'highport', 'tanks'))).tankKg).toBe(30_000);
    expect(refusal(upgrade(game('frame'), 'highport', 'frame'))).toMatch(/16 metals and 4 heat tiles .*We have 0 and 0/);
    const hold = [{ goods: 'metals', pods: 20, cost: 2_000 }, { goods: 'ceramics', pods: 4, cost: 400 }] as Game['hold'];
    const prow = ok(upgrade(game('frame', { hold, hull: 130 }), 'highport', 'frame'));
    expect(prow).toMatchObject({ hull: 180, purse: 155_000, hold: [{ goods: 'metals', pods: 4, cost: 400 }], upgrades: { frame: 4 } });
    expect(castOffHold(prow)).toMatch(/5 days more/);
    expect(refusal(upgrade(game('cabins', { company: house, purse: 50_000 }), 'highport', 'cabins'))).toMatch(/“A house”.*“A shipper”/);
    expect(sheet(ok(upgrade(game('cabins', { company: house }), 'highport', 'cabins'))).cabins).toBe(16);
    expect(readGame(JSON.parse(JSON.stringify(prow)))).toEqual(JSON.parse(JSON.stringify(prow)));
  });
});
