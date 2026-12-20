import { expect, it } from 'vitest';
import { parse } from 'valibot';
import { terminals } from '../economy/traffic';
import { mines } from './ship-belt';
import { miningSchema, operate, survey, type Mining } from './ship-mining';

it.each(mines)('uses the Living Sol berth for $id', (site) => {
  expect(terminals.find((t) => t.body === site.id)).toMatchObject({ slot: site.slot, name: site.name });
});

it('keeps unsold fractions on site, survives repeated pauses and cannot exhaust a deposit twice', () => {
  const data: Mining = {};
  const site = mines[3];
  operate(data, site, 0, 'start');
  operate(data, site, 900, 'sell');
  operate(data, site, 900, 'stop');
  expect(survey(data, site, 1800)).toMatchObject({ stored: 0.5, credits: 192, active: false });
  expect(survey(data, mines[0], 1800)).toMatchObject({ stored: 0, credits: 192 });
  for (let i = 1; i <= 5; i++) {
    operate(data, site, i * 100000, 'start');
    operate(data, site, i * 100000 + 99999, 'sell');
  }
  expect(survey(data, site, 600000)).toMatchObject({ remaining: 0, stored: 0, credits: site.bid * site.reserve });
  expect(operate(data, site, 600000, 'start')).toBe(false);
  expect(parse(miningSchema, data)).toEqual(data);
});

it('rejects invalid quantities, oversized bins and duplicated sale proceeds', () => {
  for (const [extracted, sold] of [
    [-1, 0],
    [1, 2],
    [251, 0],
    [1001, 1000],
    [1, 0.5],
  ]) {
    expect(() => parse(miningSchema, { psyche: { extracted, sold, started: null } })).toThrow();
  }
});
