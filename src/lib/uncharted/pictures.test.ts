import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { portPictures, roomPicture, roomPictures, townOfInk, type Picture } from './pictures';
import { dressOf } from './port-kit';
import { placeName, towns } from './towns';
import { townIds } from './types';

const onDisk = (file: string) => join(process.cwd(), 'public', file);
const every = (): [string, Picture][] => [...Object.entries(portPictures), ...Object.entries(roomPictures)];

describe('the pictures of the towns', () => {
  it('have an arrival view for every port, and for nothing else', () => {
    expect(Object.keys(portPictures).sort()).toEqual([...townIds].sort());
  });

  it('have a room for every place a town has, and for no place it has not', () => {
    const wanted = townIds.flatMap((id) => towns[id].places.map((place) => `${id}-${place}`)).sort();
    expect(Object.keys(roomPictures).sort()).toEqual(wanted);
    for (const id of townIds) for (const place of towns[id].places) expect(roomPicture(id, place), `${id}-${place}`).toBeDefined();
    expect(roomPicture('highport', 'claims')).toBeUndefined();
  });

  it('have both sizes on disk, each within its weight', () => {
    for (const [id, picture] of Object.entries(portPictures)) {
      expect(picture.file).toBe(`/uncharted/ports/${id}.webp`);
      expect(picture.small).toBe(`/uncharted/ports/${id}-small.webp`);
    }
    expect(new Set(Object.values(roomPictures).map((picture) => picture!.file)).size).toBe(17);
    for (const id of townIds) for (const place of towns[id].places) {
      const room = roomPicture(id, place)!;
      expect(room.file).toBe(`/uncharted/rooms/${dressOf[id]}-${place}.webp`);
      expect(room.small).toBe(`/uncharted/rooms/${dressOf[id]}-${place}-small.webp`);
    }
    for (const [id, picture] of every()) {
      const limit = picture.file.includes('/ports/') ? 250_000 : 180_000;
      for (const file of [picture.file, picture.small]) expect(existsSync(onDisk(file)), `${id}: ${file}`).toBe(true);
      expect(statSync(onDisk(picture.file)).size, picture.file).toBeLessThanOrEqual(limit);
      expect(statSync(onDisk(picture.small)).size, picture.small).toBeLessThan(statSync(onDisk(picture.file)).size);
    }
  });

  it('keep the rooms under 4 MB together, and leave no file without a row', () => {
    const named = new Set(every().flatMap(([, picture]) => [picture.file, picture.small]));
    let rooms = 0;
    for (const folder of ['ports', 'rooms'])
      for (const name of readdirSync(onDisk('/uncharted/' + folder))) {
        // The stations round the far worlds: far-ports.test.ts.
        if (name === 'stations') continue;
        const file = `/uncharted/${folder}/${name}`;
        expect(named.has(file), file).toBe(true);
        if (folder === 'rooms') rooms += statSync(onDisk(file)).size;
      }
    expect(rooms).toBeLessThan(4_000_000);
  });

  it('find a port by its colour, because no two ports wear the same', () => {
    expect(new Set(townIds.map((id) => towns[id].ink)).size).toBe(townIds.length);
    for (const id of townIds) expect(townOfInk(towns[id].ink)).toBe(id);
    expect(townOfInk('#123456')).toBeUndefined();
  });

  it('say what each picture shows in one sentence that names the port', () => {
    for (const [id, picture] of every()) {
      const alt = picture.alt;
      expect(alt.length, id).toBeGreaterThan(40);
      expect(alt.endsWith('.'), id).toBe(true);
      // One sentence: no full stop, question mark or line break before the end.
      expect(/[.?!\n]/.test(alt.slice(0, -1)), alt).toBe(false);
      expect(alt, id).not.toMatch(/undefined|\s{2}/);
    }
    for (const id of townIds) {
      expect(portPictures[id].alt, id).toContain(towns[id].name);
      for (const place of towns[id].places) {
        const alt = roomPicture(id, place)!.alt;
        expect(alt.startsWith(`${placeName(towns[id], place)} at ${towns[id].name}:`), alt).toBe(true);
      }
    }
  });
});
