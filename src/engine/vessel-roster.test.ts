import { describe, expect, it } from 'vitest';
import { capitals } from './capitals';
import { aurora, berthsFor, charted, commandable, particulars, readiness, rosterFor, stationKeys } from './vessel-roster';

const roster = rosterFor('earth');
const named = (name: string) => roster.find((vessel) => vessel.name === name)!;
const open = (name: string) =>
  readiness(named(name))
    .filter((station) => station.ready)
    .map((station) => station.key);

describe('vessel roster', () => {
  it('lists the flagship first, then every hull at the host', () => {
    expect(roster[0]).toBe(aurora);
    expect(roster.slice(1).map((vessel) => vessel.id)).toEqual(capitals.map((ship) => ship.hull));
    expect(rosterFor('mars')).toEqual([aurora]);
    expect(new Set(roster.map((vessel) => vessel.id)).size).toBe(roster.length);
  });

  it('puts EDF and Alliance hulls under the flag and leaves the rest alone', () => {
    const under = roster.filter(commandable).map((vessel) => vessel.name);
    expect(under).toEqual(['Vigil', 'Wayfarer', 'Defender', 'Intrepid', 'FTL scout', 'Aurora EV-01']);
    expect(named('Avendahl').authority).toBe('allied');
    expect(named('Karuzara').authority).toBe('allied');
    expect(named('Ton-Emora').authority).toBe('hostile');
    expect(commandable(aurora)).toBe(false);
  });

  it('gives every commandable hull a drive and a reserve', () => {
    for (const vessel of roster.filter(commandable)) {
      expect(vessel.drive!.g).toBeGreaterThan(0);
      expect(vessel.drive!.deltaV).toBeGreaterThan(5);
    }
    expect(named('Avendahl').drive).toBeUndefined();
  });

  it('opens every station on the flagship', () => {
    expect(open('Aurora')).toEqual([...stationKeys]);
  });

  it('opens only what another hull can do', () => {
    expect(open('Vigil')).toEqual([...stationKeys]);
    expect(open('FTL scout')).toEqual(['helm', 'tactical', 'systems', 'port']);
    expect(open('Avendahl')).toEqual(['tactical', 'flight', 'systems']);
    expect(open('Karuzara')).toEqual(['tactical', 'flight', 'systems']);
    expect(open('Ton-Emora')).toEqual(['tactical', 'flight', 'systems']);
  });

  it('writes a card for every hull, with a drive only where she reports one', () => {
    const card = (name: string) => Object.fromEntries(particulars(named(name)));
    expect(card('Vigil')).toEqual({
      Class: 'Screen frigate',
      Flag: 'Alliance · Under your flag',
      Length: '720 m',
      Battery: 'Foredeck point defense',
      'Flight deck': 'Yes',
      Thrust: '0.95 g',
      'Orbit reserve': '24.0 km/s',
    });
    expect(card('FTL scout').Battery).toBe('Unarmed');
    expect(card('FTL scout')['Flight deck']).toBe('None');
    // Three hulls have no published length. Their cards say so.
    expect(card('Aurora EV-01')).toMatchObject({ Length: '490 m · inferred', Battery: 'Unarmed', 'Flight deck': 'None' });
    expect(card('FTL scout').Length).toBe('90 m · inferred');
    expect(card('Defender').Length).toBe('2,954 m');
    expect(card('Karuzara')['Flight deck']).toBe('Falcons');
    expect(card('Ton-Emora').Flag).toBe('Jung · Hostile');
    expect(card('Avendahl').Thrust).toBeUndefined();
    for (const vessel of roster) expect(particulars(vessel).every(([, value]) => value.length > 0)).toBe(true);
  });

  it('says why a station is closed', () => {
    const note = (name: string, key: string) => readiness(named(name)).find((station) => station.key === key)!.note;
    expect(note('Avendahl', 'helm')).toBe('Takaran command holds her helm');
    expect(note('Ton-Emora', 'helm')).toBe('Hostile. Track her, she takes no orders');
    expect(note('FTL scout', 'tactical')).toBe('Unarmed. Contacts only');
    expect(note('Vigil', 'port')).toBe('Call at a station for reaction mass');
    expect(note('Avendahl', 'port')).toBe('Holds orbit. No berth assigned');
    expect(note('Vigil', 'tactical')).toBe('Foredeck point defense');
  });

  it('knows the fleet tender', () => {
    expect(roster.filter((vessel) => vessel.tender).map((vessel) => vessel.name)).toEqual(['Wayfarer']);
    const card = Object.fromEntries(particulars(named('Wayfarer')));
    expect(card.Stores).toBe('Reaction mass for ships in company');
    expect(Object.fromEntries(particulars(named('Vigil'))).Stores).toBeUndefined();
    const port = (name: string) => readiness(named(name)).find((station) => station.key === 'port')!;
    expect(port('Wayfarer')).toMatchObject({ ready: true, note: 'Supply ships in company, and call at a station' });
    expect(port('Vigil').note).toBe('Call at a station for reaction mass');
  });

  it('tells the commander what to do where a station is closed', () => {
    const at = (name: string, key: string) => readiness(named(name)).find((station) => station.key === key)!;
    // A hull that takes no orders can still be met: Tactical lists who can go.
    expect(at('Avendahl', 'helm')).toMatchObject({ ready: false, turn: 'tactical' });
    expect(at('Avendahl', 'helm').advice).toContain('a ship under your flag can be sent to her');
    expect(at('Ton-Emora', 'port')).toMatchObject({ ready: false, turn: 'tactical' });
    expect(at('Defender', 'flight')).toMatchObject({ ready: false, advice: 'She carries no craft of her own.' });
    expect(at('Defender', 'flight').turn).toBeUndefined();
    // An open station needs no advice, and the station it points to is open.
    for (const vessel of roster)
      for (const station of readiness(vessel)) {
        if (station.ready) expect(station.advice).toBeUndefined();
        else expect(station.advice).toBeTruthy();
        if (station.turn) expect(readiness(vessel).find((other) => other.key === station.turn)!.ready).toBe(true);
      }
  });

  it('charts each hull on the orbit the fleet views draw', () => {
    const chart = charted('earth');
    expect(chart('vigil')).toEqual({ kind: 'circle', from: 0, radius: 1.13, angle: -1.84 });
    expect(chart('aurora')).toBeUndefined();
    expect(charted('mars')('vigil')).toBeUndefined();
  });

  it('charts the eight stations of the ring, an eighth of a turn apart', () => {
    const chart = charted('earth');
    const berths = berthsFor('earth');
    expect(berths.map((berth) => berth.name)).toEqual(Array.from({ length: 8 }, (_, i) => 'Meridian 0' + (i + 1)));
    expect(chart(berths[0].id)).toEqual({ kind: 'circle', from: 0, radius: 1, angle: 0 });
    expect(chart(berths[2].id)).toEqual({ kind: 'circle', from: 0, radius: 1, angle: Math.PI / 2 });
    expect(chart('port:8')).toBeUndefined();
  });
});
