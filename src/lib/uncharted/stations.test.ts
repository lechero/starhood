import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { facilitiesFor, facilityKey, orbitalPort } from '../flight/ship-stations';
import { composeStation, conversation, moduleArt, stationAt, stations } from './stations';
import { towns } from './towns';

describe('orbital deck plans', () => {
  for (const [world, town, count] of [['earth', towns.highport, 15], ['moon', towns.shackleton, 12]] as const) {
    it('serves every ' + world + ' berth and support site with the local counters and keepers', () => {
      const ports = facilitiesFor(world);
      expect(ports).toHaveLength(count);
      for (const port of ports) {
        const to = facilityKey(port);
        const here = (port.slot ?? -1) < 8 ? stationAt(town.id, { berth: port }) :
          stationAt(town.id, { passage: { state: 'keeping', to } });
        expect(here?.key, port.name).toBe(to);
        expect(here).toEqual(composeStation(port));
        expect(here!.floors.length).toBeGreaterThan(1);
        expect(here!.floors.flatMap((f) => f.rooms).sort()).toEqual([...town.places, 'airlock'].sort());
        expect(here!.floors.every((f) => f.rooms.length === 1 || f.rooms.length === 2)).toBe(true);
        expect(stationAt(town.id, { passage: { state: 'underway', to } })).toBeUndefined();
        for (const place of town.places) {
          const contact = conversation(here!, place)!;
          expect(contact.speaker).toBe(town.keepers[place]);
          expect(contact.background).toMatch(new RegExp('/(' + world + '|hub)-' + place + '.webp$'));
          expect(contact.portrait).toContain('/' + contact.speaker + '.webp');
        }
      }
    });
  }

  it('varies the arrangement across the network without shifting on a return visit', () => {
    expect(stations).toHaveLength(27);
    expect(new Set(stations.map((station) => JSON.stringify(station.floors))).size).toBe(stations.length);
    expect(new Set(stations.map((station) => station.floors.length)).size).toBeGreaterThan(1);
  });

  it('joins each populated floor to the one lift and never drops or duplicates a door', () => {
    for (let count = 1; count <= 6; count++) {
      const { floors } = composeStation(orbitalPort('moon', 2), count);
      expect(floors.map((f) => f.number)).toEqual(Array.from({ length: count }, (_, i) => count - i));
      expect(floors.every((f) => f.rooms.length > 0)).toBe(true);
      expect(floors.flatMap((f) => f.rooms).sort()).toEqual([...towns.shackleton.places, 'airlock'].sort());
    }
    for (const count of [0, 1.5, 7]) expect(() => composeStation(orbitalPort('earth', null), count)).toThrow(RangeError);
  });

  it('uses the live berth even with a course laid and ignores ships and other worlds', () => {
    const berth = orbitalPort('earth', null);
    expect(stationAt('highport', { berth, passage: { state: 'underway', to: 'station/earth/4' } })?.name).toBe('Meridian Yard');
    expect(stationAt('shackleton', { berth })).toBeUndefined();
    expect(stationAt('highport', { passage: { state: 'keeping', to: 'fleet/defender' } })).toBeUndefined();
    expect(stationAt('phobos-yard', { berth: orbitalPort('mars', 0) })).toBeUndefined();
  });

  it('reuses speakers and interiors independently and can change a pose without moving rooms', () => {
    const bars = stations.map((station) => conversation(station, 'bar')!);
    expect(new Set(bars.filter((b) => b.speaker === 'tin-aguiar').map((b) => b.background)).size).toBe(2);
    expect(new Set(bars.filter((b) => b.background.endsWith('hub-bar.webp')).map((b) => b.speaker)).size).toBe(2);
    const earth = stations.find((s) => s.world === 'earth')!;
    const reply = conversation(earth, 'bar', true)!;
    expect(reply.background).toBe(conversation(earth, 'bar')!.background);
    expect(reply.portrait).not.toBe(conversation(earth, 'bar')!.portrait);
  });

  it('ships every reusable layer and keeps the sprites transparent', () => {
    const files = new Set<string>();
    for (const station of stations) {
      for (const size of ['.webp', '-small.webp']) expect(readFileSync(join('public', station.vista + size)).length).toBeGreaterThan(0);
      for (const bay of station.floors.flatMap((f) => f.rooms)) {
        files.add(moduleArt(station.world, bay));
        if (bay === 'airlock') continue;
        const contact = conversation(station, bay)!;
        files.add(contact.background);
        files.add(contact.portrait);
        files.add(conversation(station, bay, true)!.portrait);
      }
    }
    for (const dir of ['modules', 'speakers', 'interiors']) {
      const root = '/uncharted/' + dir + '/';
      const names = readdirSync(join('public', root)).map((file) => root + file);
      expect(names.sort()).toEqual([...files].filter((file) => file.startsWith(root)).sort());
      for (const file of names) {
        const data = readFileSync(join('public', file));
        expect(data.toString('ascii', 8, 12)).toBe('WEBP');
        if (dir !== 'interiors') {
          expect(data.toString('ascii', 12, 16), file).toBe('VP8X');
          expect(data[20] & 16, file).toBe(16);
        }
        if (dir === 'modules') expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]).toEqual([480, 300]);
      }
    }
  });
});
