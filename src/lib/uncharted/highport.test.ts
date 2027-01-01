import { magpie } from './ship';
import { expect, it } from 'vitest';
import { castOffHold, tick, wentAshore } from './game';
import { stow } from './goods';
import { departureBill, payBerth, payCrew, settleBill } from './harbour';
import { highportAdvice } from './highport';
import { accept, board, cancel, load, loadAll } from './jobs';
import { officeAdvice } from './shakedown';
import { leaveStory, readCard } from './story';
import { facts, lying, ok } from './test-kit';
import { cr, HOUR, type Game, type PlaceId } from './types';

const start = () => wentAshore(readCard(lying()));
const tip = (g: Game, place?: PlaceId) => highportAdvice(g, place, () => board(g, 'highport', 400));

it('starts with the work: the job board first, and the docking fee on the one bill at the end', () => {
  const g = start();
  expect(tip(g)).toMatchObject({ door: 'jobs', text: expect.stringContaining('two jobs for the Moon') });
  expect(tip(g, 'harbour')?.door).toBe('jobs');
  expect(tip(g, 'jobs')?.pick).toBe('first-machinery');
  expect(g.call?.berthPaid).toBe(false);
  // A captain who pays at once hears the same.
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
  expect(tip(g, 'jobs')).toMatchObject({ pick: first, text: expect.stringContaining('Load both') });
  for (const id of [first, other]) {
    expect(tip(g, 'jobs')).toMatchObject({ pick: id, text: expect.stringMatching(id === first ? /Load both/ : /Load it/) });
    g = ok(load(g, id));
    expect(tip(g, 'jobs')).toBeUndefined();
    g = tick(g, facts(g.busy!.until + 1, 'earth', 'parked', 1, 400));
  }
  expect(tip(g, 'jobs')?.door).toBe('harbour');
  expect(tip(g, 'harbour')).toBeUndefined();
});

it('gets from the berth to a ship ready for the Moon in two counters, one load and one bill', () => {
  let g = start();
  for (const id of ['first-machinery', 'first-survey']) g = ok(accept(g, board(g, 'highport', 400).find(o => o.id === id)!));
  g = ok(loadAll(g));
  expect(g.busy).toMatchObject({ what: 'Loading both jobs' });
  g = tick(g, facts(g.busy!.until + 1, 'earth', 'parked', 1, 400));
  expect(tip(g, 'jobs')?.door).toBe('harbour');
  const bill = departureBill(g, 'shackleton', 400)!;
  expect(officeAdvice(g, 400, 'shackleton')).toMatchObject({ pick: 'bill', text: expect.stringMatching(/fees, wages, fuel and food/) });
  expect(officeAdvice(g, 400, 'shackleton')?.text).toContain(cr(bill.total));
  // Deep in debt with the hold part full, the job paid in advance still fits, and it clears her.
  const poor = { ...g, purse: 10, owed: 3000 };
  expect(officeAdvice(poor, 400, 'shackleton')).toMatchObject({ door: 'jobs', text: expect.stringContaining('pays up front') });
  const advance = board(poor, 'highport', 400).find(o => o.advance)!;
  expect(tip(poor)?.door).toBe('jobs');
  expect(tip(poor, 'jobs')).toMatchObject({ pick: advance.id, text: expect.stringContaining('We owe') });
  const lent = ok(accept(poor, advance));
  expect(tip(lent, 'jobs')?.text).toContain('Load it');
  expect(castOffHold(ok(payCrew(ok(payBerth(lent)))))).toBeUndefined();
  const paid = ok(settleBill(g, bill));
  expect(officeAdvice(paid, 400 + bill.kg, 'shackleton')).toMatchObject({ course: 'shackleton' });
  // A few hours later the crew is owed a little again. That is no reason to go back.
  const later = tick(paid, facts(paid.at + 3 * HOUR, 'earth', 'parked', 1, 400 + bill.kg));
  expect(later.owed).toBeGreaterThan(paid.owed);
  expect(officeAdvice(later, 400 + bill.kg, 'shackleton')?.course).toBe('shackleton');
});

it('skips unavailable work and stays out of other counters, ports and free play', () => {
  const paid = ok(payBerth(start()));
  const full = { ...paid, hold: stow([], 'food', magpie.pods, 0) };
  expect(tip(full, 'jobs')?.pick).toBe('first-survey');
  expect(tip(full, 'jobs')?.text).not.toContain('both');
  expect(tip(paid, 'bar')).toBeUndefined();
  expect(tip(leaveStory(paid))).toBeUndefined();
  expect(tip(lying())).toBeUndefined();
  expect(tip(readCard(lying('shackleton')))).toBeUndefined();
});
