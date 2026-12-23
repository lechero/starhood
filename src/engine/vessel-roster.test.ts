import { describe, expect, it } from 'vitest';
import { capitals } from './capitals';
import { aurora, charted, commandable, readiness, rosterFor, stationKeys } from './vessel-roster';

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
    expect(under).toEqual(['Vigil', 'Wayfarer', 'Defender', 'Intrepid', 'FTL scout']);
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
    expect(open('Vigil')).toEqual(['helm', 'tactical', 'flight']);
    expect(open('FTL scout')).toEqual(['helm']);
    expect(open('Avendahl')).toEqual(['tactical', 'flight']);
    expect(open('Karuzara')).toEqual(['flight']);
    expect(open('Ton-Emora')).toEqual(['tactical', 'flight']);
  });

  it('says why a station is closed', () => {
    const note = (name: string, key: string) => readiness(named(name)).find((station) => station.key === key)!.note;
    expect(note('Avendahl', 'helm')).toBe('Takaran command holds her helm');
    expect(note('Ton-Emora', 'helm')).toBe('Hostile. Track her, she takes no orders');
    expect(note('FTL scout', 'tactical')).toBe('Unarmed');
    expect(note('Vigil', 'port')).toBe('Holds orbit. No berth assigned');
    expect(note('Vigil', 'tactical')).toBe('Foredeck point defense');
  });

  it('charts each hull on the orbit the fleet views draw', () => {
    const chart = charted('earth');
    expect(chart('vigil')).toEqual({ kind: 'circle', from: 0, radius: 1.13, angle: -1.84 });
    expect(chart('aurora')).toBeUndefined();
    expect(charted('mars')('vigil')).toBeUndefined();
  });
});
