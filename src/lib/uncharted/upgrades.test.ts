import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recipes } from './bench';
import { castOffHold, massOf, tick } from './game';
import { lineRows } from './guide';
import { payBerth } from './harbour';
import { magpie } from './ship';
import { facts, lying, ok, refusal } from './test-kit';
import { HOUR, lineIds } from './types';
import { depts, hoursOnSlip, lines, offerOf, sheet } from './upgrades';
import { upgrade } from './yard';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');

describe('U11 and H9: twelve lines, three tiers', () => {
  it('has a number, a price, hours and added mass in every cell', () => {
    expect(Object.keys(lines)).toEqual([...lineIds]);
    expect(lineIds).toHaveLength(12);
    for (const dept of depts) expect(lineIds.filter((id) => lines[id].dept === dept), dept).toHaveLength(3);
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
    expect(refusal(upgrade(three, 'highport', 'tanks'))).toContain('Fitted as far as it goes.');
    expect(three.tally.refits).toBe(3);
    expect(refusal(upgrade({ ...game, purse: 100 }, 'highport', 'drive'))).toContain('You are 1,800 cr short.');
  });
  it('says for each tier what it costs, how long it takes and what it adds', () => {
    const offer = offerOf({ upgrades: { provisions: 1 } }, 'highport', 'provisions');
    expect(offer).toMatchObject({ tier: 1, next: 2, price: 4_200, hours: 24, from: 160, to: 200, addsKg: 200, hold: undefined });
  });
  it('grows a line at a yard and nowhere else: the bench makes parts and craft, never a tier', () => {
    for (const id of Object.keys(recipes)) expect(lineIds as readonly string[]).not.toContain(id);
    for (const row of lineRows()) {
      expect(row.endsWith('| a yard |')).toBe(true);
      expect(guide, row).toContain(row);
    }
  });
});
