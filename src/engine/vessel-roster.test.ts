import { describe, expect, it } from 'vitest';
import { capitals, fleetFor } from './capitals';
import {
  aurora,
  berthsFor,
  charted,
  commandable,
  particulars,
  readiness,
  rosterFor,
  stationKeys,
  vesselFor,
} from './vessel-roster';

const roster = rosterFor('earth');
// The Jung line lies off Neptune and its pickets off Uranus. A hostile hull is
// on the roster of the world she circles, and on no roster of Earth's.
const line = rosterFor('neptune');
const pickets = rosterFor('uranus');
const afloat = [...roster, ...line.slice(1), ...pickets.slice(1)];
const named = (name: string) => afloat.find((vessel) => vessel.name === name)!;
const open = (name: string) =>
  readiness(named(name))
    .filter((station) => station.ready)
    .map((station) => station.key);

describe('vessel roster', () => {
  it('lists the flagship first, then every hull at the host', () => {
    const hosts = { earth: roster, neptune: line, uranus: pickets };
    for (const [host, listed] of Object.entries(hosts)) {
      expect(listed[0]).toBe(aurora);
      expect(listed.length).toBeGreaterThan(1);
      expect(listed.slice(1).map((vessel) => vessel.id)).toEqual(fleetFor(host).map((ship) => ship.hull));
    }
    expect(rosterFor('mars')).toEqual([aurora]);
    // Every hull in `capitals` is on the roster of one world, and of one only.
    const listed = afloat.slice(1).map((vessel) => vessel.id);
    expect(listed.toSorted()).toEqual(capitals.map((ship) => ship.hull).toSorted());
    expect(new Set(afloat.map((vessel) => vessel.id)).size).toBe(afloat.length);
  });

  it('lists the lunar squadron at the Moon and gives a sister no orders of her own', () => {
    const lunar = rosterFor('moon');
    expect(lunar[0]).toBe(aurora);
    expect(lunar.slice(1).map((vessel) => vessel.name)).toEqual(fleetFor('moon').map((ship) => ship.name));
    expect(lunar.length).toBeGreaterThan(4);
    for (const vessel of lunar.slice(1)) {
      // The order book and the drive tables are kept by class, for the class leaders at Earth.
      expect(commandable(vessel)).toBe(false);
      expect([vessel.registry, vessel.drive, vessel.tender]).toEqual([undefined, undefined, false]);
      expect(particulars(vessel).every(([, value]) => value.length > 0)).toBe(true);
      expect(vesselFor(vessel.capital!)).toEqual(vessel);
      // Her leader keeps what she had.
      const lead = roster.find((one) => one.id === vessel.id)!;
      expect(lead.name).not.toBe(vessel.name);
      expect(lead.metres).toBe(vessel.metres);
    }
    expect(lunar.some((vessel) => vessel.id === 'defender')).toBe(true);
    expect(commandable(roster.find((one) => one.id === 'defender')!)).toBe(true);
  });

  it('keeps every hostile hull away from Earth, out at Neptune and Uranus', () => {
    expect(roster.filter((vessel) => vessel.authority === 'hostile')).toEqual([]);
    const jung = capitals.filter((ship) => ship.faction === 'Jung');
    expect(jung.length).toBeGreaterThan(0);
    for (const ship of jung) expect(['neptune', 'uranus'], ship.name).toContain(ship.id);
    const hostile = line.filter((vessel) => vessel.authority === 'hostile');
    expect(hostile.length).toBeGreaterThan(0);
    expect(hostile.map((vessel) => vessel.name)).toContain('Ton-Emora');
  });

  it('puts EDF and Alliance hulls under the flag and leaves the rest alone', () => {
    const under = roster.filter(commandable).map((vessel) => vessel.name);
    expect(under).toEqual(['Vigil', 'Wayfarer', 'Defender', 'Intrepid', 'FTL scout', 'Aurora EV-01', 'Simurgh']);
    expect(named('Avendahl').authority).toBe('allied');
    expect(named('Karuzara').authority).toBe('allied');
    expect(line).toContain(named('Ton-Emora'));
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
    for (const vessel of afloat) expect(particulars(vessel).every(([, value]) => value.length > 0)).toBe(true);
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
    for (const vessel of afloat)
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
    // A hull is charted round the world she circles, and round no other.
    expect(charted('neptune')('ton-emora')).toEqual({ kind: 'circle', from: 0, radius: 1.71, angle: -0.71 });
    expect(chart('ton-emora')).toBeUndefined();
    expect(charted('neptune')('vigil')).toBeUndefined();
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
