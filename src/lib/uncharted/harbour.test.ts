import { describe, expect, it } from 'vitest';
import { castOffHold, massOf, tick } from './game';
import { buyFuel, buyProvisions, cleanName, crossingSupplies, daysAboard, fuelQuote, gentlerCrossing, payBerth, payCrew, provisionsQuote, rename, RENAME_FEE } from './harbour';
import { book, LEDGER_ROWS, OPENING_PURSE } from './money';
import { balance, DEC_2026, facts, lying, ok, refusal } from './test-kit';
import { DAY, townIds } from './types';
import { towns } from './towns';

describe('U7: every cost is booked once', () => {
  it('books fuel, stores, the berth and wages as one row each, and the purse is the sum of the ledger', () => {
    let game = lying('highport');
    const rows = () => game.ledger.length;
    game = ok(buyFuel(game, 'highport', 2_000));
    expect(game.ledger[0]).toMatchObject({ kind: 'Fuel', amount: -180 });
    expect(rows()).toBe(1);
    game = ok(buyProvisions(game, 'highport', 12));
    expect(game.ledger[0]).toMatchObject({ kind: 'Provisions', amount: -100 });
    expect(daysAboard(game)).toBe(12);
    game = ok(payBerth(game));
    expect(game.ledger[0]).toMatchObject({ kind: 'Berth', amount: -30 });
    expect(refusal(payBerth(game))).toMatch(/paid for this call/);
    game = tick(game, facts(2 * DAY, 'earth', 'parked'));
    expect(game.owed).toBeCloseTo(68, 5);
    game = ok(payCrew(game));
    expect(game.ledger[0]).toMatchObject({ kind: 'Wages', amount: -68 });
    expect(game.owed).toBe(0);
    expect(refusal(payCrew(game))).toMatch(/Nobody is owed/);
    expect(rows()).toBe(4);
    expect(game.purse).toBe(balance(game));
    expect(game.purse).toBe(OPENING_PURSE - 180 - 100 - 30 - 68);
  });
  it('fills exactly the affordable kilograms at a fractional per-kg rate', () => {
    const game = { ...lying('occator'), purse: 17 };
    const q = fuelQuote(game, 'occator', 0, 250);
    expect(q).toMatchObject({ perTonne: 68, kg: 250, cost: 17, partial: false });
    expect(ok(buyFuel(game, 'occator', q.kg)).purse).toBe(0);
  });
  it('shows the same fuel estimate after a tank upgrade and keeps the optional stores reserve separate', () => {
    const game = lying('highport');
    const trip = crossingSupplies(game, 'highport', 'shackleton');
    expect(trip).toEqual({ days: 2, fuelKg: 960, minimum: 3, stores: 5 });
    expect(crossingSupplies({ ...game, upgrades: { tanks: 3 } }, 'highport', 'shackleton')).toEqual(trip);
    const quote = provisionsQuote(game, 'highport', trip.stores);
    const paid = ok(buyProvisions(game, 'highport', trip.stores));
    expect(daysAboard(paid)).toBe(trip.stores);
    expect(game.purse - paid.purse).toBe(quote.cost);
  });
  it('finds the fastest economy setting her fuel covers, and none when even the gentlest falls short', () => {
    const game = { ...lying('highport'), epoch: DEC_2026 };
    const ask = (fuel: number, below = 1) => gentlerCrossing(game, massOf(game), 'highport', 'phobos-yard', below, fuel);
    expect(ask(12_000)?.drive).toBe(0.75);
    const tight = ask(3_800)!;
    expect(tight.drive).toBeLessThan(0.75);
    expect(tight.fuelKg).toBeLessThan(3_800);
    // Each refusal at a low setting leaves only the lower ones, so the offer comes to an end.
    expect(ask(12_000, tight.drive)!.drive).toBeLessThan(tight.drive);
    expect(ask(12_000, 0.05)).toBeUndefined();
    expect(ask(2_000)).toBeUndefined();
  });
  it('can pay the first credit as soon as the displayed wage rounds up', () => {
    const game = lying('highport');
    expect(refusal(payCrew({ ...game, owed: 0.49 }))).toContain('Nobody is owed');
    const paid = ok(payCrew({ ...game, owed: 0.5 }));
    expect(paid.owed).toBe(0);
    expect(paid.purse).toBe(game.purse - 1);
    expect(paid.ledger[0]).toMatchObject({ kind: 'Wages', amount: -1 });
  });
  it('refuses a purchase with what is missing', () => {
    const poor = { ...lying('highport'), purse: 10 };
    expect(refusal(buyFuel(poor, 'highport', 1_000))).toContain('You are 80 cr short.');
    expect(refusal(payBerth(poor))).toContain('You are 20 cr short.');
    expect(refusal(buyProvisions({ ...poor, purse: 1 }, 'highport'))).toMatch(/1 cr short for a day of stores/);
    // A quote never asks for more than the purse holds, and says when it is only part.
    const q = fuelQuote(poor, 'highport', 400);
    expect(q.cost).toBeLessThanOrEqual(10);
    expect(q.partial).toBe(true);
    expect(provisionsQuote(poor, 'highport').partial).toBe(true);
    expect(poor.ledger).toHaveLength(0);
  });
  it('sells fuel and stores at each port’s own price', () => {
    for (const id of townIds) {
      const game = lying(id);
      expect(game.purse - ok(buyFuel(game, id, 1_000)).purse).toBe(towns[id].fuelPerTonne);
      const stores = ok(buyProvisions(game, id, 12));
      expect(game.purse - stores.purse).toBe(10 * 5 * towns[id].provisionsPerHeadDay);
    }
  });
  it('counts wages by the day wherever she is, and stores only under way', () => {
    const game = lying('highport');
    const port = tick(game, facts(3 * DAY, 'earth', 'parked'));
    expect(port.owed).toBeCloseTo(3 * 34, 5);
    expect(port.provisions).toBe(game.provisions);
    const paid = ok(payBerth(ok(buyProvisions(port, 'highport', 12))));
    const out = tick(paid, facts(3 * DAY + 60, 'earth', 'burning'));
    const later = tick(out, facts(4 * DAY + 60, 'earth', 'coasting'));
    expect(later.provisions).toBeCloseTo(out.provisions - 5, 3);
    expect(later.owed).toBeGreaterThanOrEqual(0);
    // A clock that runs back charges nothing and owes nothing less than zero.
    expect(tick(later, facts(DAY, 'earth', 'coasting')).owed).toBe(later.owed);
  });
  it('will not cast off while the crew is owed more than the purse holds', () => {
    const game = ok(payBerth(lying('highport')));
    const owing = { ...tick(game, facts(2 * DAY, 'earth', 'parked')), purse: 10 };
    expect(castOffHold(owing)).toBe('The crew is owed 68 cr and will not cast off until they are paid.');
    const part = ok(payCrew(owing));
    expect(part.purse).toBe(0);
    expect(part.owed).toBe(58);
    expect(castOffHold(part)).toMatch(/owed 58 cr/);
    expect(refusal(payCrew(part))).toMatch(/purse is empty/);
    expect(castOffHold(ok(payCrew({ ...part, purse: 58 })))).toBeUndefined();
  });
  it('keeps 200 rows of the ledger, the newest first', () => {
    let game = lying('highport');
    for (let i = 1; i <= 250; i++) game = book(game, 'Trade', 'row ' + i, 1);
    expect(game.ledger).toHaveLength(LEDGER_ROWS);
    expect(LEDGER_ROWS).toBe(200);
    expect(game.ledger[0].text).toBe('row 250');
    expect(game.purse).toBe(OPENING_PURSE + 250);
  });
});

describe('C8: her name', () => {
  it('changes free once, then for 50 cr', () => {
    const game = lying('highport');
    const once = ok(rename(game, 'Second Wind'));
    expect(once.name).toBe('Second Wind');
    expect(once.purse).toBe(game.purse);
    const twice = ok(rename(once, 'Third Time'));
    expect(once.purse - twice.purse).toBe(RENAME_FEE);
    expect(RENAME_FEE).toBe(50);
    expect(twice.ledger[0]).toMatchObject({ kind: 'Papers', amount: -50 });
    expect(refusal(rename({ ...twice, purse: 20 }, 'Fourth'))).toContain('You are 30 cr short.');
    expect(refusal(rename(twice, 'Third Time'))).toMatch(/her name already/);
  });
  it('takes 2 to 24 characters of letters, digits, spaces, a hyphen and an apostrophe, trimmed', () => {
    expect(cleanName('  Second   Wind ')).toEqual({ name: 'Second Wind' });
    expect(cleanName('Ab')).toEqual({ name: 'Ab' });
    expect(cleanName('A'.repeat(24))).toEqual({ name: 'A'.repeat(24) });
    expect(cleanName("Mary-Ann's 2")).toEqual({ name: "Mary-Ann's 2" });
    expect(cleanName('Zoë Åse')).toEqual({ name: 'Zoë Åse' });
    expect(cleanName(' A ')).toEqual({ no: 'A name needs at least 2 characters.' });
    expect(cleanName('A'.repeat(25))).toEqual({ no: 'A name can be 24 characters at most.' });
    for (const bad of ['Wind!', 'a_b', 'x<y>', 'Wind.', 'A/B', 'two\u0000'])
      expect(cleanName(bad), bad).toEqual({ no: 'Letters, digits, spaces, a hyphen and an apostrophe only.' });
    expect(refusal(rename(lying('highport'), 'Wind!'))).toMatch(/Letters, digits/);
  });
});
