import { expect, it } from 'vitest';
import { musterLead } from '~/lib/uncharted/convoys';
import { payBerth } from '~/lib/uncharted/harbour';
import { highportAdvice } from '~/lib/uncharted/highport';
import { accept, board, cancel, estimate, firstOffers, jobHold, jobSpace, load, settlement } from '~/lib/uncharted/jobs';
import { readCard } from '~/lib/uncharted/story';
import { lying, ok } from '~/lib/uncharted/test-kit';
import { contractInfo, counterAction, jobTab, localWindow } from './job-board';

it('follows Pip from the first two postings to loading, reserving each space only once', () => {
  let game = ok(payBerth(readCard(lying())));
  const view = () => jobTab(game.jobs, 'highport', highportAdvice(game, 'jobs', () => board(game, 'highport'))?.pick);
  const [survey, machinery] = firstOffers;
  expect(view()).toBe('postings');
  game = ok(accept(game, machinery));
  expect(jobSpace(game)).toEqual({ pods: 20, cabins: 4 });
  expect(jobHold(game, { ...machinery, pods: 21 })).toContain('you have 20');
  expect(view()).toBe('postings');
  game = ok(accept(game, survey));
  expect(view()).toBe('hand');
  expect(counterAction(game.jobs[0], 'highport')).toBe('load');
  expect(jobSpace(game)).toEqual({ pods: 20, cabins: 0 });
  game = ok(load(game, machinery.id));
  expect(jobSpace(game)).toEqual({ pods: 20, cabins: 0 });
  game = ok(cancel(game, survey.id));
  expect(jobSpace(game)).toEqual({ pods: 20, cabins: 4 });
});

it('offers delivery at the right port and keeps ship contracts for hard docking', () => {
  const cargo = { ...firstOffers[1], taken: 0, loaded: true };
  expect(counterAction(cargo, 'highport')).toBeUndefined();
  expect(counterAction(cargo, 'shackleton')).toBe('deliver');
  expect(jobTab([cargo], 'shackleton')).toBe('hand');
  expect(counterAction({ ...cargo, recipient: 'ship' }, 'shackleton')).toBeUndefined();
  expect(jobTab([], 'shackleton')).toBe('postings');
});

it('quotes a posting before signing and the actual payout with a tip and advance on delivery', () => {
  const game = lying();
  const offer = { ...firstOffers[0], advance: 100 };
  const quote = estimate(game, offer);
  expect(contractInfo(game, 'highport', offer)).toMatchObject({ action: 'accept', quote, pay: quote.pay });
  const signed = ok(accept(game, offer));
  expect(contractInfo(signed, 'highport', signed.jobs[0]).action).toBe('load');
  const job = { ...signed.jobs[0], loaded: true };
  const arrived = lying('shackleton');
  const due = settlement(arrived, job);
  expect(due.tip).toBeGreaterThan(0);
  expect(contractInfo(arrived, 'shackleton', job)).toMatchObject({
    action: 'deliver', due, pay: due.base + due.tip - 100, quote: undefined,
  });
  expect(contractInfo(arrived, 'shackleton', { ...job, recipient: 'ship' }).due).toBeUndefined();
});

it('shows clock time across midnight and checks the chosen pilot against the next convoy stop', () => {
  const ship = lying('shackleton');
  const now = 97500;
  const utc = 23 * 3600 + 15 * 60;
  const convoy = { from: 'shackleton', to: 'phobos-yard', depart: now + 3300 + musterLead } as const;
  const reserved = { ...ship, at: now, convoy };
  expect(localWindow(ship, now, utc, 1800)).toEqual({ time: '11:45 PM', tomorrow: false, convoy: undefined });
  expect(localWindow(reserved, now, utc, 3000)).toEqual({
    time: '12:05 AM', tomorrow: true, convoy: { label: 'Convoy muster', margin: 300 },
  });
  expect(localWindow(reserved, now, utc, 3600).convoy?.margin).toBe(-300);
  expect(localWindow({ ...reserved, at: now + 3300 }, now + 3300, utc, 3600).convoy)
    .toEqual({ label: 'Convoy departure', margin: musterLead - 3600 });
});
