import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { guestsAt } from '~/lib/uncharted/lounge';
import { ownerAt } from '~/lib/uncharted/owners';
import { pagesOf, type PageId } from '~/lib/uncharted/ship-desks';
import { stations, type Door } from '~/lib/uncharted/stations';
import { lying } from '~/lib/uncharted/test-kit';
import { towns } from '~/lib/uncharted/towns';
import { townIds } from '~/lib/uncharted/types';
import { counterPage, deskPage, deskRow, isDesk, orders, type DeskKey, type RingPage } from './ring-options';

const read = (file: string) => readFileSync('src/components/uncharted/' + file + '.tsx', 'utf8');
/** Where the pods of a ring lead to. */
const counters: Record<Exclude<Door, 'lounge'>, string> = {
  harbour: 'Harbour', exchange: 'Exchange', yard: 'Shipyard', bar: 'Bar', jobs: 'JobBoard', claims: 'ClaimsOffice', office: 'OwnerOffice',
};
const visit = (town: (typeof townIds)[number], door: Door) => {
  const game = lying(town), station = stations.find((one) => one.town === town);
  return counterPage(game, door, {
    town: towns[town], station, owner: station?.owner ?? ownerAt(town), guests: station ? guestsAt(game, station.key) : [], fuel: 4_000, offers: 3,
  });
};
function sound(page: RingPage) {
  const { items } = page;
  expect(page.title && page.sub && page.word).toBeTruthy();
  expect(new Set(items.map((item) => item.key)).size).toBe(items.length);
  for (const item of items) {
    expect(item.label.length, item.label).toBeLessThan(20);
    for (const file of [item.thing, item.scene, ...(item.faces ?? [])]) if (file) expect(existsSync('public' + file), file).toBe(true);
  }
}

it('leads every pod of a department to a tab or a section of its counter', () => {
  for (const town of townIds) for (const door of [...towns[town].places, 'office'] as const) {
    const page = visit(town, door);
    sound(page);
    expect(page.items.length).toBeGreaterThan(1);
    const source = read(counters[door as keyof typeof counters]);
    for (const { key } of page.items) expect(source, door + ' ' + key).toMatch(new RegExp(`id: '${key}'|data-part="${key}"|'${key}'`));
  }
});

it('sits every captain in port round the lounge, and the joint work beside them', () => {
  for (const { town } of stations) {
    const page = visit(town, 'lounge');
    sound(page);
    expect(page.items.at(-1)!.key).toBe('joint');
    expect(page.items.slice(0, -1).every((item) => item.key.startsWith('guest/') && item.faces?.length === 1)).toBe(true);
  }
});

const aboard = { fuel: 4_000, stick: true, work: true, belt: true, ships: ['fleet/escort'] };

it('says the same on the gold key of every room, and only a list is no room', () => {
  const words = [
    ...townIds.flatMap((town) => [...towns[town].places, 'office' as const].map((door) => visit(town, door).word)),
    ...stations.map(({ town }) => visit(town, 'lounge').word),
    ...deskRow.map((desk) => deskPage(lying(), desk, aboard).word),
  ];
  expect(new Set(words)).toEqual(new Set(['Step in']));
  expect(deskPage(lying(), 'near', aboard).word).toBe('See them all');
});

it('leads every pod of a crew desk to a page, and to a section that is on it', () => {
  const game = lying(), pages = read('ShipPages') + read('ShipStatus');
  for (const desk of Object.keys(pagesOf).filter(isDesk)) {
    const page = deskPage(game, desk, aboard);
    sound(page);
    for (const { key } of page.items) {
      if (Object.values<string>(orders).includes(key)) continue;
      const [to, part] = key.split('/') as [PageId, string];
      expect(pagesOf[desk], key).toContain(to);
      // A mate or a ship by name, and the status at the top of its page.
      if (!part || to === 'crew' || to === 'near' || part === 'status') continue;
      expect(pages, key).toMatch(new RegExp(`(data-)?part="${part}"`));
    }
  }
  expect(isDesk('engineer') && isDesk('near')).toBe(true);
  // The company is a pod of Operations, and has no ring of its own.
  expect(isDesk('company') || isDesk('harbour') || isDesk('navigation') || isDesk('toString') || isDesk(undefined)).toBe(false);
});

it('leaves no page of a desk without a pod', () => {
  const game = lying();
  for (const desk of deskRow) {
    const led = new Set(deskPage(game, desk, aboard).items.map(({ key }) => key.split('/')[0]));
    for (const page of pagesOf[desk]) expect(led.has(page), page).toBe(true);
  }
});

it('has the company among the pods of Operations once there is ground to enter one for, on one turn of the ring', () => {
  const game = lying('occator'), deed = { site: 'ceres/1', day: 0, price: 900, taken: 0, state: 'held' as const };
  const pods = (at: typeof game) => deskPage(at, 'operations', aboard).items;
  expect(pods(game).some((item) => item.key === 'company/')).toBe(false);
  const owner = { ...game, deeds: [deed] }, entered = { ...owner, company: { name: 'Norgate & Niece', since: 0, account: 200, day: 0, lines: [], weeks: [], news: [], made: 0 } };
  for (const at of [owner, entered]) {
    expect(pods(at).some((item) => item.key === 'company/')).toBe(true);
    expect(pods(at).length).toBeLessThanOrEqual(8);
    sound(deskPage(at, 'operations', aboard));
  }
  const pod = (at: typeof game) => pods(at).find((item) => item.key === 'company/')!;
  expect([pod(owner).note, pod(entered).note, pod(entered).waits]).toEqual(['Not yet', '200 cr', false]);
  // An account in debt lights the pod and its desk.
  const debt = { ...entered, company: { ...entered.company, account: -300 } };
  expect([pod(debt).note, pod(debt).waits]).toEqual(['1 call', true]);
  // The registrar's own pod is there until the company is.
  const counter = (at: typeof game) => counterPage(at, 'claims', { town: towns.occator, owner: ownerAt('occator'), guests: [], fuel: 4_000, offers: 3 }).items.map((item) => item.key);
  expect([counter(owner).includes('register'), counter(entered).includes('register')]).toEqual([true, false]);
});

it('leads aft from the engineer’s ring, and lights that pod alone while the hum waits for an answer', () => {
  const game = lying(), heard = { ...game, engineering: { wear: {}, built: [], hum: { part: 'heard' as const, at: game.at, read: true } } };
  const lit = (at: typeof game) => deskPage(at, 'engineer', aboard).items.filter((item) => item.waits).map((item) => item.key);
  expect(deskPage(game, 'engineer', aboard).items[0].key).toBe(orders.aft);
  expect([lit(game), lit(heard), lit({ ...game, hull: 1 })]).toEqual([[], [orders.aft], ['ship/status']]);
  // Every order that is not a page has its own answer in the frame.
  const frame = read('Frame');
  for (const order of Object.keys(orders)) expect(frame, order).toContain('ringOrders.' + order);
});

it('shows an empty desk as empty, and what will not wait with a light', () => {
  const game = lying(), alone = { ...game, crew: [], hull: 1 };
  expect(deskPage(alone, 'helm', aboard).sub).toBe('Nobody here');
  const waiting = (desk: DeskKey, more = {}) => deskPage(alone, desk, { ...aboard, ...more }).items.filter((item) => item.waits).map((item) => item.key);
  expect(waiting('tactical')).toEqual(['tactical/hull']);
  expect(waiting('helm', { fuel: 10 })).toEqual(['helm/fuel']);
  const stick = (ready: boolean) => deskPage(game, 'helm', { ...aboard, stick: ready }).items.find((item) => item.key === orders.stick)!.off;
  expect([stick(true), stick(false)]).toEqual([false, true]);
});
