import { expect, it } from 'vitest';
import { payBerth } from '~/lib/uncharted/harbour';
import { highportAdvice } from '~/lib/uncharted/highport';
import { accept, board, cancel, estimate, firstOffers, jobHold, jobSpace, load, settlement } from '~/lib/uncharted/jobs';
import { readCard } from '~/lib/uncharted/story';
import { lying, ok } from '~/lib/uncharted/test-kit';
import { contractInfo, counterAction, jobTab } from './job-board';

it('follows Pip from the first two postings to loading, reserving each space only once', () => {
  let game = ok(payBerth(readCard(lying())));
  const view = () => jobTab(game.jobs, 'highport', highportAdvice(game, 'jobs', () => board(game, 'highport'))?.pick);
  const [survey, machinery] = firstOffers;
  expect(view()).toBe('postings');
  game = ok(accept(game, machinery));
  expect(jobSpace(game)).toEqual({ pods: 8, cabins: 4 });
  expect(jobHold(game, { ...machinery, pods: 9 })).toContain('you have 8');
  expect(view()).toBe('postings');
  game = ok(accept(game, survey));
  expect(view()).toBe('hand');
  expect(counterAction(game.jobs[0], 'highport')).toBe('load');
  expect(jobSpace(game)).toEqual({ pods: 8, cabins: 0 });
  game = ok(load(game, machinery.id));
  expect(jobSpace(game)).toEqual({ pods: 8, cabins: 0 });
  game = ok(cancel(game, survey.id));
  expect(jobSpace(game)).toEqual({ pods: 8, cabins: 4 });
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
