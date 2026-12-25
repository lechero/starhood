import { describe, expect, it } from 'vitest';
import { berth, dockIssue, parked, type Room } from '../lib/fitting/berths';
import { partById } from '../lib/fitting/components';
import { capitals, craft } from './capitals';
import { newSpecies, newSpeciesCraft, newSpeciesHulls, sizeOfHull, type NewSpeciesHull } from './new-species-fleet';

const metres = (hull: NewSpeciesHull) => newSpecies[hull].metres;
const room = (hull: NewSpeciesHull): Room => [newSpecies[hull].metres, newSpecies[hull].beam, newSpecies[hull].height];
const bulk = (hull: NewSpeciesHull) => room(hull).reduce((v, n) => v * n, 1);
const hold = (part: string): Room => {
  const effect = partById(part)!.effect;
  if (effect.kind !== 'hold') throw new Error(part + ' holds nothing');
  return effect.room;
};

// One test for each comparison the book makes. When the author gives a real
// length, change it in the table and these say what else has to move.
describe('the size ladder of The New Species', () => {
  it('keeps Thanatos at twice any battleship the Republic knew', () => {
    for (const hull of ['tns-ninel', 'tns-omni-battleship'] as const)
      expect(metres('tns-thanatos')).toBeGreaterThanOrEqual(2 * metres(hull));
  });

  it('makes a battleship twice as long as Thanatos and half as thick', () => {
    expect(metres('tns-tripoli')).toBe(2 * metres('tns-thanatos'));
    expect(newSpecies['tns-tripoli'].beam).toBe(newSpecies['tns-thanatos'].beam / 2);
    expect(newSpecies['tns-tripoli'].height).toBe(newSpecies['tns-thanatos'].height / 2);
  });

  it('makes the fleet carrier the longest carrier, and longer than a battleship', () => {
    for (const hull of ['tns-thanatos', 'tns-omni-carrier', 'tns-hss-aurora', 'tns-tripoli', 'tns-lacedaemon'] as const)
      expect(metres('tns-leviathan')).toBeGreaterThan(metres(hull));
    expect(metres('tns-tripoli')).toBeGreaterThan(0.8 * metres('tns-leviathan'));
  });

  it('gives a fleet flagship a little more length than a battleship', () => {
    const ratio = metres('tns-lacedaemon') / metres('tns-tripoli');
    expect(ratio).toBeGreaterThan(1);
    expect(ratio).toBeLessThanOrEqual(1.1);
  });

  it('orders the small ships as the crews see them', () => {
    expect(metres('tns-valor')).toBeGreaterThan(metres('tns-lowelana'));
    expect(metres('tns-valor')).toBeLessThan(1.5 * metres('tns-lowelana'));
    expect(metres('tns-omni-destroyer')).toBeGreaterThan(metres('tns-valor'));
    expect(metres('tns-lowelana')).toBeGreaterThan(metres('tns-corvette'));
    expect(metres('tns-liberty')).toBe(1.5 * metres('tns-republic-destroyer'));
    expect(metres('tns-scout')).toBe(metres('tns-corvette') / 2);
    expect(metres('tns-omni-disruptor')).toBeLessThanOrEqual(metres('tns-corvette'));
    expect(room('tns-armstrong')).toEqual(room('tns-valor'));
  });

  it('puts cruisers between destroyers and battleships', () => {
    const between = (low: NewSpeciesHull, hull: NewSpeciesHull, high: NewSpeciesHull) => {
      expect(metres(hull)).toBeGreaterThan(1.5 * metres(low));
      expect(metres(hull)).toBeLessThan(0.6 * metres(high));
    };
    between('tns-omni-destroyer', 'tns-omni-cruiser', 'tns-omni-battleship');
    between('tns-liberty', 'tns-gont-cruiser', 'tns-tripoli');
    expect(metres('tns-omni-battleship')).toBeLessThan(metres('tns-tripoli'));
    expect(newSpecies['tns-omni-carrier'].beam / metres('tns-omni-carrier')).toBeGreaterThan(
      1.2 * (newSpecies['tns-omni-battleship'].beam / metres('tns-omni-battleship')),
    );
  });

  it('gives Thanatos guns that are longer than Lowelana', () => {
    expect(partById('mac-heavy')!.length).toBeGreaterThan(metres('tns-lowelana'));
  });

  it('has room for every ship a carrier is said to hold', () => {
    const share = (carrier: NewSpeciesHull, load: [NewSpeciesHull, number][]) =>
      load.reduce((sum, [hull, n]) => sum + n * bulk(hull), 0) / bulk(carrier);
    expect(
      share('tns-thanatos', [
        ['tns-valor', 10],
        ['tns-et-21', 100],
      ]),
    ).toBeLessThan(0.1);
    expect(
      share('tns-leviathan', [
        ['tns-liberty', 30],
        ['tns-et-21', 500],
      ]),
    ).toBeLessThan(0.1);
    expect(share('tns-hss-aurora', [['tns-liberty', 8]])).toBeLessThan(0.1);
    expect(share('tns-omni-carrier', [['tns-omni-frigate', 24]])).toBeLessThan(0.1);
    // The docks and hangars themselves, with space to walk round.
    expect(dockIssue(hold('ship-dock'), room('tns-valor'))).toBe('');
    expect(dockIssue(hold('ship-dock'), room('tns-lowelana'))).toBe('');
    expect(dockIssue(hold('ship-dock'), room('tns-omni-frigate'))).toBe('');
    expect(dockIssue(hold('ship-dock-xl'), room('tns-liberty'))).toBe('');
    expect(dockIssue(hold('ship-dock'), room('tns-liberty'))).toBe('The dock is 190 m long. She needs 330 m.');
    const folded: Room = [16, 7, 4];
    expect(parked(hold('fighter-bay'), folded)).toBeGreaterThanOrEqual(50);
    expect(parked(hold('fighter-bay'), room('tns-et-21'))).toBeLessThan(50);
    expect(parked(hold('fighter-deck'), folded)).toBeGreaterThanOrEqual(200);
    expect(parked(hold('shuttle-bay'), room('tns-drop-shuttle'))).toBe(2);
    expect(berth(20)).toBe(30);
    expect(berth(200)).toBeCloseTo(220);
  });

  it('keeps the whole fleet off every live chart and says how each size is known', () => {
    const live = new Set<string>([...capitals, ...craft].map((ship) => ship.hull));
    for (const hull of newSpeciesHulls) {
      expect(hull).toMatch(/^tns-[a-z0-9-]+$/);
      expect(live.has(hull)).toBe(false);
      const size = sizeOfHull(hull);
      expect(size.metres).toBeGreaterThanOrEqual(Math.max(size.beam, size.height));
      // The book states no length, so no row may claim one.
      expect(size.basis).not.toBe('stated');
      expect(size.why).toMatch(/\.$/);
      expect(size.role).toMatch(/^[A-Z].*\.$/);
      expect(size.at).toMatch(/^ch \d+, \d/);
    }
    expect(newSpecies['tns-hss-aurora'].name).toBe('HSS Aurora');
    for (const hull of newSpeciesCraft) expect(metres(hull)).toBeLessThan(30);
  });
});
