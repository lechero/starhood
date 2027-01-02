import { expect, it } from 'vitest';
import { payBerth } from '~/lib/uncharted/harbour';
import { accept, firstOffers, load } from '~/lib/uncharted/jobs';
import { conversation, smallOf, stations } from '~/lib/uncharted/stations';
import { lying, ok } from '~/lib/uncharted/test-kit';
import { towns } from '~/lib/uncharted/towns';
import { podDeck, podHost, workWaiting } from './station-pods';

it('points every local pod and the owner at the same floor as the lift', () => {
  for (const station of stations) {
    for (const door of [...towns[station.town].places, 'office', 'lounge'] as const) {
      const floor = podDeck(station, door);
      expect(station.floors.find(row => row.number === floor)?.rooms).toContain(door);
    }
  }
  expect(podDeck(undefined, 'harbour')).toBeUndefined();
});

it('uses the local counter art without duplicating the same host on the ring', () => {
  for (const station of stations) {
    const town = towns[station.town];
    const visible = new Set<string>();
    for (const door of town.places) {
      const host = podHost(town, station, door);
      if (town.places.slice(0, town.places.indexOf(door)).some((before) => town.keepers[before] === town.keepers[door])) {
        expect(host).toBeUndefined();
      } else {
        const counter = conversation(station, door);
        // The same picture, at the size of a pod.
        expect(host?.portrait).toBe(counter && (counter.standing ? counter.portrait : smallOf(counter.portrait)));
        expect(visible.has(host!.portrait)).toBe(false);
        visible.add(host!.portrait);
      }
    }
    expect(podHost(town, station, 'office')).toBeUndefined();
    expect(podHost(town, station, 'lounge')).toBeUndefined();
  }
  expect(podHost(towns.highport, undefined, 'jobs')).toEqual({ portrait: '/uncharted/keepers/agent.webp', standing: true });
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
