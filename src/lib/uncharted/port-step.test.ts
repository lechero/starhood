import { describe, expect, it } from 'vitest';
import { tick } from './game';
import { buyProvisions, payBerth } from './harbour';
import { accept, board, load } from './jobs';
import { LOW_STORES, portStep } from './port-step';
import { LIMP_HULL } from './raiders';
import { stockUp } from './shakedown';
import { leaveStory } from './story';
import { facts, lying, ok } from './test-kit';
import { DAY, townIds, type Game, type PlaceId, type TownId } from './types';
import { towns } from './towns';

const free = (town: TownId, seed = 3): Game => leaveStory(lying(town, seed));
const step = (g: Game, place?: PlaceId, fuel = 4000) => portStep(g, place, fuel, () => board(g, g.call!.town, fuel));
/** A step the captain can act on: somewhere to go, something to press, or the next port. */
const leads = (s: ReturnType<typeof step>) => !!(s.door || s.pick || s.course || s.skip || s.local);

describe('Pip’s next step in port', () => {
  it('is never missing, at any counter of any port, rich or poor, on any day', () => {
    for (const town of townIds) for (let seed = 1; seed <= 6; seed++) for (const purse of [0, 40, 900, 60_000]) {
      const g = { ...free(town, seed), purse, at: seed * 3 * DAY };
      for (const place of [undefined, ...towns[town].places]) {
        const tip = step(g, place, seed * 1500);
        expect(leads(tip), [town, seed, purse, place, tip.text].join(' · ')).toBe(true);
        expect(tip.title && tip.text).toBeTruthy();
        // A key that leads to the counter she stands at leads nowhere.
        expect(tip.door, tip.text).not.toBe(place ?? 'nowhere');
      }
    }
  });
  it('says at the counter what it sent the captain there for', () => {
    const g = { ...free('shackleton'), purse: 9_000 };
    const away = step(g);
    expect(away).toMatchObject({ door: 'jobs', title: 'Find the next job' });
    const there = step(g, 'jobs');
    expect(board(g, 'shackleton', 4000).map(o => o.id)).toContain(there.pick);
  });
  it('goes from the dock to the harbour office to the course, one step at a time', () => {
    let g: Game = { ...free('shackleton'), purse: 20_000 };
    const job = board(g, 'shackleton').find(o => o.to === 'phobos-yard' && o.pods)!;
    g = ok(accept(g, job));
    expect(step(g)).toMatchObject({ door: 'jobs', title: expect.stringMatching(/^Load /) });
    expect(step(g, 'jobs').pick).toBe(job.id);
    g = ok(load(g, job.id));
    g = tick(g, facts(g.busy!.until + 1, 'moon', 'parked', 1, 4000));
    expect(step(g)).toMatchObject({ door: 'harbour', title: 'Stock up for Phobos Yard' });
    expect(step(g, 'harbour')).toMatchObject({ pick: 'bill' });
    g = ok(payBerth(ok(buyProvisions(g, 'shackleton'))));
    expect(step({ ...g, owed: 0 }, 'harbour', 12_000)).toMatchObject({ course: 'phobos-yard' });
  });
  it('sends a worn hull to the yard before the next crossing, and only while a point can be paid for', () => {
    const g = { ...free('shackleton'), purse: 5_000, hull: 20 };
    expect(step(g)).toMatchObject({ door: 'yard', title: 'Mend the hull' });
    expect(step(g, 'yard')).toMatchObject({ pick: 'repairs' });
    expect(step({ ...g, purse: 0 }).door).not.toBe('yard');
  });
  it('restocks low lockers once the berth is paid and no freight pays', () => {
    const g = { ...ok(payBerth({ ...free('shackleton'), purse: 5_000 })), provisions: 4 };
    const quiet = portStep(g, undefined, 4000, () => []);
    expect(quiet).toMatchObject({ door: 'harbour', text: expect.stringContaining('of food left') });
    expect(portStep(g, 'harbour', 4000, () => [])).toMatchObject({ pick: 'stores' });
    expect(LOW_STORES).toBeGreaterThan(1);
  });
  it('gives a way out of whatever holds her at a paid berth', () => {
    const paid = ok(payBerth({ ...free('shackleton'), purse: 5_000 }));
    const to = (g: Game, place?: PlaceId) => stockUp(g, place, 12_000, 'shackleton', 'phobos-yard', 'Lead');
    expect(to({ ...paid, hull: LIMP_HULL })).toMatchObject({ door: 'yard' });
    expect(to({ ...paid, busy: { what: 'Loading', until: paid.at + 3600 } as Game['busy'] })).toMatchObject({ skip: true });
    const wren = { ...paid.craft[0], away: { site: 'x', task: 'survey', since: 0, until: paid.at + 9 } } as unknown as Game['craft'][number];
    expect(to({ ...paid, craft: [wren] })).toMatchObject({ door: 'aboard', board: 'belt' });
  });
});
