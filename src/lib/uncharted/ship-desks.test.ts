import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hires, officers, people } from './crew';
import { cutOut } from './faces';
import { newGame } from './game';
import { engineerSays } from './engine-desk';
import { PIP, companyAt, deskNames, deskOf, deskWord, facesAt, holed, pagesOf, podAt, roomAt, seatIds, seatTitle, speakerAt, waitsAt, type DeskId, type PageId } from './ship-desks';
import { HOUR, type Game, type Mate } from './types';
import { sheet } from './upgrades';

const pages = Object.values(pagesOf).flat();
const seats = seatIds;
const game = newGame(7);
const sight = { now: game.at, fuelKg: 9000 };
const hire = (id: string): Mate => {
  const { name, station, skill, wage } = people[id]!;
  return { id, name, station, skill, wage, work: 0 };
};
const word = (page: PageId, change: Partial<Game> = {}, more = {}) => deskWord({ ...game, ...change }, page, { ...sight, ...more });
const onDisk = (file: string) => join(process.cwd(), 'public', file);

describe('the desks of the ship', () => {
  it('hold every page once, and the first page opens with the desk', () => {
    expect(new Set(pages).size).toBe(pages.length);
    for (const [desk, own] of Object.entries(pagesOf)) for (const page of own) expect(deskOf(page)).toBe(desk);
    for (const desk of Object.keys(pagesOf) as DeskId[]) expect(deskNames[desk]).toBeTruthy();
  });

  it('are kept by the officer whose work it is, and by Pip for the story, the news and the surroundings', () => {
    const keeper = (page: PageId) => speakerAt(game, page).id;
    expect([keeper('helm'), keeper('tactical'), keeper('ship'), keeper('bench')]).toEqual(['junia-vale', 'dov-marchetti', 'mirela-castellan', 'mirela-castellan']);
    for (const page of ['ledger', 'hold', 'jobs', 'earn', 'belt'] as const) expect(keeper(page), page).toBe('sefa-lindqvist');
    for (const page of ['log', 'news', 'near'] as const) expect(keeper(page), page).toBe(PIP);
    expect(speakerAt(game, 'helm')).toMatchObject({ name: 'Junia Vale', role: 'Helm', skill: 2 });
  });

  it('go to somebody hired for the work', () => {
    for (const [station, page] of [['pilot', 'earn'], ['prospector', 'belt'], ['steward', 'crew']] as const) {
      const person = hires.find((p) => p.station === station)!;
      const more = { crew: [...game.crew, hire(person.id)] };
      expect(speakerAt(more, page).id, page).toBe(person.id);
      // The rest of the desk stays with its officer.
      expect(speakerAt(more, 'hold').id).toBe('sefa-lindqvist');
    }
  });

  it('know how long the shuttles have: to the burn, or to the next port', () => {
    const plan = [{}, {}] as Game['plan'];
    expect(word('earn')).toMatch(/Let’s send one out/);
    expect(word('earn', {}, { burn: game.at + 2 * HOUR })).toMatch(/^We burn in 2 hours\./);
    expect(word('earn', {}, { ahead: { to: 'Avendahl', left: 1800 } })).toMatch(/^Avendahl is 30 minutes off\. Book now/);
    expect(word('earn', { plan }, { ahead: { to: 'Shackleton Port', left: 1800 } })).toMatch(/^2 runs booked for when we reach Shackleton Port/);
  });

  it('say so when nobody works there, on the ring as well', () => {
    const empty = { ...game, crew: game.crew.filter((mate) => mate.station !== 'tactical') };
    expect(speakerAt(empty, 'tactical')).toEqual({ name: 'Nobody here', role: 'Tactical' });
    expect(facesAt(empty, 'tactical')).toEqual([]);
    expect(seatTitle(empty, 'tactical')).toContain('Empty desk');
    expect(deskWord(empty, 'tactical', sight)).toContain('This desk is empty');
    const nobody = { ...game, crew: [] };
    for (const page of pages) expect(deskWord(nobody, page, sight).length, page).toBeGreaterThan(10);
    for (const seat of seats) expect(seatTitle(nobody, seat), seat).toContain(' · ');
    expect(speakerAt(nobody, 'crew').name).toBe('Nobody here');
  });

  it('have one face in each pod of the ring, and two of the crew in their quarters', () => {
    for (const seat of seats) expect(facesAt(game, seat), seat).toHaveLength(seat === 'crew' ? 2 : 1);
    expect(facesAt(game, 'navigation')).toEqual([PIP]);
    // A hire without a pod of their own comes first.
    const steward = hires.find((p) => p.station === 'steward')!;
    expect(facesAt({ crew: [...game.crew, hire(steward.id)] }, 'crew')[0]).toBe(steward.id);
    expect(companyAt(game, 'crew')).toHaveLength(3);
    expect(companyAt(game, 'crew')).not.toContain(speakerAt(game, 'crew').id);
    expect(companyAt(game, 'hold')).toEqual([]);
  });

  it('light a lamp for what will not wait', () => {
    expect(seats.filter((seat) => waitsAt(game, seat))).toEqual([]);
    expect(waitsAt({ ...game, hull: 5 }, 'engineer')).toBe(true);
    expect(waitsAt({ ...game, short: true }, 'crew')).toBe(true);
  });

  it('light the engineer’s lamp while something aft waits for the captain, and say so on the ship’s page', () => {
    const heard = { ...game, engineering: { wear: {}, built: [], hum: { part: 'heard' as const, at: game.at, read: true } } };
    expect(seats.filter((seat) => waitsAt(heard, seat))).toEqual(['engineer']);
    expect(holed(heard)).toBe(false);
    expect(deskWord(heard, 'ship', sight)).toBe(engineerSays(heard));
    const quiet = { ...heard, engineering: { ...heard.engineering, hum: { part: 'told' as const, at: game.at, read: true } } };
    expect(waitsAt(quiet, 'engineer')).toBe(false);
  });
});

describe('what they say', () => {
  it('is what the page shows at this moment', () => {
    expect(word('helm', {}, { bound: { to: 'Shackleton Port', left: 27 * 3600 } })).toBe('We’re on course for Shackleton Port, 27 hours to go.');
    expect(word('helm', {}, { fuelKg: 900 })).toContain('0.9\u00a0t');
    expect(word('ship', { hull: sheet(game).hullPoints - 4 })).toContain((sheet(game).hullPoints - 4) + ' of ' + sheet(game).hullPoints);
    expect(word('hold', { hold: [] })).toContain('All ' + sheet(game).pods + ' pods are empty');
    expect(word('jobs', { jobs: [] })).toContain('three at a time');
    expect(word('ledger', { owed: 900, purse: 10 })).toContain('doesn’t cover it');
    expect(word('news', {}, { leads: 1 })).toBe('1 lead worth a look, Captain.');
    expect(word('near', { call: undefined }, { ships: 1 })).toBe('1 ship shares this orbit with us.');
    expect(word('near', { call: undefined }, { ships: 3 })).toBe('3 ships share this orbit with us.');
  });

  it('is a whole sentence on every page, with nothing left blank', () => {
    for (const page of pages) {
      const said = word(page);
      expect(said, page).toMatch(/[.!?]$/);
      expect(said, page).not.toMatch(/undefined|NaN|\[object/);
    }
  });
});

describe('their pictures', () => {
  it('are on disk: a pod for each seat and a room for each page', () => {
    for (const seat of seats) {
      const file = onDisk(podAt(seat));
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, file).toBeLessThan(20_000);
    }
    for (const page of pages) expect(existsSync(onDisk(roomAt(page))), page).toBe(true);
  });

  it('show everybody who can serve aboard, cut out of their room, in two sizes', () => {
    for (const { id } of [...officers, ...hires])
      for (const [small, most] of [[false, 60_000], [true, 30_000]] as const) {
        const file = onDisk(cutOut(id, small));
        expect(existsSync(file), file).toBe(true);
        expect(statSync(file).size, file).toBeLessThan(most);
        // An extended WebP with the alpha flag: without it the person brings a box along.
        const head = readFileSync(file).subarray(0, 21);
        expect(head.toString('latin1', 12, 16), file).toBe('VP8X');
        expect(head[20]! & 0x10, file).toBe(0x10);
      }
  });
});
