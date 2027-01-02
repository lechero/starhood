import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { facilitiesFor, facilityKey, orbitalPort } from '../flight/ship-stations';
import { composeStation, conversation, moduleArt, stationAt, stationFiles, stations } from './stations';
import { towns } from './towns';
import { FAR_FACTION_IDS } from '../world/factions';
import { ownerAt, ownerIds, owners } from './owners';
import { homesOf } from './powers';
import { townIds } from './types';

describe('orbital deck plans', () => {
  for (const id of townIds) {
    const town = towns[id];
    const world = town.world;
    it('serves every ' + world + ' berth and support site with the local counters and keepers', () => {
      const ports = facilitiesFor(world);
      const plans = stations.filter((s) => s.town === id);
      expect(new Set(plans.map((s) => JSON.stringify(s.floors))).size).toBe(ports.length);
      for (const port of ports) {
        const to = facilityKey(port);
        const here = (port.slot ?? -1) < 8 ? stationAt(town.id, { berth: port }) :
          stationAt(town.id, { passage: { state: 'keeping', to } });
        expect(here?.key, port.name).toBe(to);
        expect(here).toEqual(composeStation(port));
        expect(here!.floors.length).toBeGreaterThan(1);
        expect(here!.floors.flatMap((f) => f.rooms).sort()).toEqual([...town.places, 'office', 'lounge', 'airlock'].sort());
        expect(here!.owner).toBe(ownerAt(id, port));
        expect(conversation(here!, 'office')?.speaker).toBe(town.keepers[here!.owner.kind === 'government' ? 'harbour' : 'exchange']);
        expect(town.places.map(place => moduleArt(here!, place))).not.toContain(moduleArt(here!, 'office'));
        expect(moduleArt(here!, 'lounge')).toBe(moduleArt(here!, 'bar'));
        expect(conversation(here!, 'lounge')).toBeUndefined();
        expect(here!.floors.every((f) => f.rooms.length === 1 || f.rooms.length === 2)).toBe(true);
        expect(stationAt(town.id, { passage: { state: 'underway', to } })).toBeUndefined();
        for (const place of town.places) {
          const contact = conversation(here!, place)!;
          expect(contact.speaker).toBe(town.keepers[place]);
          if (world === 'earth' || world === 'moon') expect(contact.background).toMatch(new RegExp('/(' + world + '|hub)-' + place + '.webp$'));
          else expect(contact.background).toBeUndefined();
          expect(contact.portrait).toContain('/' + contact.speaker + '.webp');
        }
      }
    });
  }

  it('keeps each cutaway within the same phone budget as its street', () => {
    for (const station of stations) {
      // A picture two rooms share is fetched once.
      const files = new Set([station.vista.small, ...station.floors.flatMap((f) => f.rooms.map((bay) => moduleArt(station, bay)))]);
      expect([...files].reduce((sum, file) => sum + statSync(join('public', file)).size, 0), station.name).toBeLessThan(500_000);
    }
  });

  it('joins each populated floor to the one lift and never drops or duplicates a door', () => {
    for (let count = 1; count <= 8; count++) {
      const { floors } = composeStation(orbitalPort('moon', 2), count);
      expect(floors.map((f) => f.number)).toEqual(Array.from({ length: count }, (_, i) => count - i));
      expect(floors.every((f) => f.rooms.length > 0)).toBe(true);
      expect(floors.flatMap((f) => f.rooms).sort()).toEqual([...towns.shackleton.places, 'office', 'lounge', 'airlock'].sort());
    }
    for (const count of [0, 1.5, 9]) expect(() => composeStation(orbitalPort('earth', null), count)).toThrow(RangeError);
  });

  it('distinguishes a port flag from its private terminals and shares charters between stations', () => {
    expect(new Set(stations.map(s => s.owner.id))).toEqual(new Set(ownerIds.filter((id) => homesOf(id).length || !FAR_FACTION_IDS.some((far) => far === id))));
    expect(ownerAt('highport', orbitalPort('earth', null))).toBe(owners['earth-accord']);
    expect(ownerAt('phobos-yard', orbitalPort('mars', 0))).toBe(owners['mars-commonwealth']);
    expect(ownerAt('shackleton', orbitalPort('moon', 0))).toBe(owners.selene);
    expect(ownerAt('highport', orbitalPort('earth', 4))).toBe(owners.meridian);
    expect(ownerAt('shackleton', orbitalPort('moon', 1))).toBe(owners.meridian);
    expect(ownerAt('highport', orbitalPort('moon', 1))).toBe(owners['earth-accord']);
    for (const id of townIds) expect(['government', 'corporation']).toContain(ownerAt(id).kind);
  });

  it('uses the live berth even with a course laid and ignores ships and other worlds', () => {
    const berth = orbitalPort('earth', null);
    expect(stationAt('highport', { berth, passage: { state: 'underway', to: 'station/earth/4' } })?.name).toBe('Meridian Yard');
    expect(stationAt('shackleton', { berth })).toBeUndefined();
    expect(stationAt('highport', { passage: { state: 'keeping', to: 'fleet/defender' } })).toBeUndefined();
    expect(stationAt('phobos-yard', { berth: orbitalPort('mars', 0) })?.name).toBe('Ares 01');
  });

  it('reuses speakers and interiors independently and can change a pose without moving rooms', () => {
    const bars = stations.map((station) => conversation(station, 'bar')!);
    expect(new Set(bars.filter((b) => b.speaker === 'tin-aguiar').map((b) => b.background)).size).toBe(2);
    expect(new Set(bars.filter((b) => b.background?.endsWith('hub-bar.webp')).map((b) => b.speaker)).size).toBe(2);
    const earth = stations.find((s) => s.world === 'earth')!;
    const reply = conversation(earth, 'bar', true)!;
    expect(reply.background).toBe(conversation(earth, 'bar')!.background);
    expect(reply.portrait).not.toBe(conversation(earth, 'bar')!.portrait);
  });

  it('ships every reusable layer and keeps the sprites transparent', () => {
    for (const file of stationFiles()) {
      const data = readFileSync(join('public', file));
      expect(data.toString('ascii', 8, 12)).toBe('WEBP');
      if (file.includes('/modules/') || file.includes('/speakers/') || file.includes('/pods/')) {
        expect(data.toString('ascii', 12, 16), file).toBe('VP8X');
        expect(data[20] & 16, file).toBe(16);
      }
      if (file.includes('/modules/')) expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]).toEqual([480, 300]);
    }
  });
});
