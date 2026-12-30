import { expect, it } from 'vitest';
import { tick, wentAshore } from './game';
import { stow } from './goods';
import { payBerth } from './harbour';
import { highportAdvice } from './highport';
import { accept, board, cancel, load } from './jobs';
import { leaveStory, readCard } from './story';
import { facts, lying, ok } from './test-kit';
import type { Game, PlaceId } from './types';

const start = () => wentAshore(readCard(lying()));
const tip = (g: Game, place?: PlaceId) => highportAdvice(g, place, () => board(g, 'highport', 400));

it('points to the actual berth charge before recommending jobs, even if the captain went to Jobs first', () => {
  const g = start();
  expect(tip(g)).toMatchObject({ door: 'harbour', text: expect.stringContaining('30 cr') });
  expect(tip(g, 'jobs')?.door).toBe('harbour');
  expect(tip(g, 'harbour')?.text).toContain('3,970 cr');
  expect(tip({ ...g, crew: [] })?.text).toContain('60 cr');
  expect(tip({ ...g, purse: 10 })?.text).toContain('20 cr short');
  expect(g.purse).toBe(4000);
  expect(g.call?.berthPaid).toBe(false);
  const paid = ok(payBerth(g));
  expect(paid.purse).toBe(3970);
  expect(tip(paid, 'harbour')?.door).toBe('jobs');
  expect(tip(paid, 'jobs')?.pick).toBe('first-machinery');
});

it.each(['first-machinery', 'first-survey'])('follows either signing order, cancellation and both loads starting with %s', (first) => {
  let g = ok(payBerth(start()));
  const other = first === 'first-survey' ? 'first-machinery' : 'first-survey';
  const sign = (id: string) => ok(accept(g, board(g, 'highport', 400).find(o => o.id === id)!));
  g = sign(first);
  expect(tip(g, 'jobs')?.pick).toBe(other);
  g = sign(other);
  expect(tip(ok(cancel(g, first)), 'jobs')?.pick).toBe(first);
  for (const id of [first, other]) {
    expect(tip(g, 'jobs')).toMatchObject({ pick: id, text: expect.stringContaining('Load it') });
    g = ok(load(g, id));
    expect(tip(g, 'jobs')?.text).toContain('Wait it out');
    g = tick(g, facts(g.busy!.until + 1, 'earth', 'parked', 1, 400));
  }
  expect(tip(g, 'jobs')?.door).toBe('harbour');
  expect(tip(g, 'harbour')).toBeUndefined();
});

it('skips unavailable work and stays out of other counters, ports and free play', () => {
  const paid = ok(payBerth(start()));
  const full = { ...paid, hold: stow([], 'food', 20, 0) };
  expect(tip(full, 'jobs')?.pick).toBe('first-survey');
  expect(tip(full, 'jobs')?.text).not.toContain('both');
  expect(tip(paid, 'bar')).toBeUndefined();
  expect(tip(leaveStory(paid))).toBeUndefined();
  expect(tip(lying())).toBeUndefined();
  expect(tip(readCard(lying('shackleton')))).toBeUndefined();
});
