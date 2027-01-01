import { expect, it } from 'vitest';
import type { Game } from '~/lib/uncharted/types';
import { accountName, accounts, daysPaid } from './purse-accounts';

const row = (kind: Game['ledger'][number]['kind'], amount: number) => ({ at: 0, kind, text: '', amount }) as Game['ledger'][number];

it('sums each account, the largest first, with the largest bar full', () => {
  const sums = accounts([row('Berth', -30), row('Fuel', -90), row('Fuel', -110), row('Freight', 1000), row('Berth', -20)]);
  expect(sums.list.map((one) => [one.kind, one.amount, one.share])).toEqual([
    ['Freight', 1000, 1],
    ['Fuel', -200, 0.2],
    ['Berth', -50, 0.05],
  ]);
  expect([sums.came, sums.went]).toEqual([1000, 250]);
  expect(accountName('Berth')).toBe('Docking fees');
});

it('has nothing to show before the first booking', () => {
  expect(accounts([])).toEqual({ list: [], came: 0, went: 0 });
});

it('counts the days the purse pays the crew for, after what it owes them', () => {
  const crew = [{ wage: 20 }, { wage: 14 }] as Game['crew'];
  expect(daysPaid({ crew, purse: 4000, owed: 0 })).toBe(117);
  expect(daysPaid({ crew, purse: 4000, owed: 600 })).toBe(100);
  expect(daysPaid({ crew, purse: 10, owed: 600 })).toBe(0);
  expect(daysPaid({ crew: [], purse: 10, owed: 0 })).toBeUndefined();
});
