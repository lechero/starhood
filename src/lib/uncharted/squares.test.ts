import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { squareArt, stallArt } from './squares';
import { keepers, towns } from './towns';
import { townIds } from './types';

const onDisk = (file: string) => join(process.cwd(), 'public', file);

describe('the streets ashore', () => {
  it('places every working counter on the right painting and leaves room for the label', () => {
    for (const id of townIds) {
      const art = squareArt[id];
      expect(art.alt).toContain(towns[id].name);
      expect(art.file).toBe(`/uncharted/towns/${id}.webp`);
      expect(art.small).toBe(`/uncharted/towns/${id}-small.webp`);
      expect(statSync(onDisk(art.file)).size).toBeLessThan(400_000);
      expect(statSync(onDisk(art.small)).size).toBeLessThan(150_000);
      expect(Object.keys(art.spots).sort()).toEqual([...towns[id].places].sort());
      for (const place of towns[id].places) {
        const [x, y] = art.spots[place]!;
        expect(x, id).toBeGreaterThanOrEqual(10);
        expect(x, id).toBeLessThanOrEqual(90);
        expect(y, id).toBeGreaterThanOrEqual(20);
        expect(y, id).toBeLessThanOrEqual(88);
      }
    }
  });

  it('shows each keeper only once per street, with a ship marking a shared workshop', () => {
    const used = new Set<string>();
    for (const town of Object.values(towns)) {
      const present = new Set<string>();
      for (const place of town.places) {
        const file = stallArt(town, place);
        if (!file) {
          expect(place).toBe('yard');
          expect(town.keepers.yard).toBe(town.keepers.harbour);
          continue;
        }
        expect(file).toBe(`/uncharted/keepers/${town.keepers[place]}.webp`);
        expect(present.has(file), town.name).toBe(false);
        present.add(file);
        used.add(file);
      }
    }
    const files = Object.keys(keepers).map((id) => id + '.webp').sort();
    expect(readdirSync(onDisk('/uncharted/keepers')).sort()).toEqual(files);
    for (const name of files) {
      const path = '/uncharted/keepers/' + name;
      expect(used.has(path), name).toBe(true);
      const sprite = readFileSync(onDisk(path));
      expect(sprite.length, name).toBeLessThan(60_000);
      // The WebP extended header carries the alpha flag in bit 4.
      expect(sprite.toString('ascii', 8, 16), name).toBe('WEBPVP8X');
      expect(sprite[20] & 0x10, name).toBe(0x10);
    }
  });
});
