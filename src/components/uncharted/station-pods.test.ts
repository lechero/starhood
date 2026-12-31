import { expect, it } from 'vitest';
import { payBerth } from '~/lib/uncharted/harbour';
import { accept, firstOffers, load } from '~/lib/uncharted/jobs';
import { stations } from '~/lib/uncharted/stations';
import { lying, ok } from '~/lib/uncharted/test-kit';
import { towns } from '~/lib/uncharted/towns';
import { podDeck, workWaiting } from './station-pods';

it('points every local pod and the owner at the same floor as the lift', () => {
  for (const station of stations) {
    for (const door of [...towns[station.town].places, 'office'] as const) {
      const floor = podDeck(station, door);
      expect(station.floors.find(row => row.number === floor)?.rooms).toContain(door);
    }
  }
  expect(podDeck(undefined, 'harbour')).toBeUndefined();
});

it('lights doors for work at this stop and clears them after service', () => {
  const game = lying();
  expect(workWaiting(game, 'highport', 'harbour', false)).toBe(true);
  const paid = ok(payBerth(game));
  expect(workWaiting(paid, 'highport', 'harbour', false)).toBe(false);
  const job = firstOffers[1];
  const signed = ok(accept(paid, job));
  expect(workWaiting(signed, 'highport', 'jobs', false)).toBe(true);
  const loaded = ok(load(signed, job.id));
  expect(workWaiting(loaded, 'highport', 'jobs', false)).toBe(false);
  expect(workWaiting(loaded, 'shackleton', 'jobs', false)).toBe(true);
  expect(workWaiting(loaded, 'highport', 'office', true)).toBe(true);
  expect(workWaiting(loaded, 'highport', 'office', false)).toBe(false);
  expect(workWaiting({ ...paid, hull: 1 }, 'highport', 'yard', false)).toBe(true);
});
