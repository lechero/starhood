import { Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { classLengths } from '../data/starhood/classes';
import { magpie } from '../lib/uncharted/ship';
import { anyShip } from './any-ship';
import { mates, shipOf, usualMate } from './company';
import { entryOf } from './encyclopedia';
import { classPage } from './encyclopedia-links';

describe('a class with a stated length', () => {
  it('is a ship on the scale stage, beside Aurora until the reader picks another', () => {
    const page = entryOf(classPage('Magpie'))!;
    // The length on her page is the length on her ship sheet.
    expect(page.metres).toBe(magpie.metres);
    expect(shipOf(page)).toEqual({ sol: 'Magpie' });
    expect(usualMate(page)?.id).toBe('aurora');
    expect(mates(page).length).toBeGreaterThan(50);
  });

  it('leaves a class without one as it was: no length and no scale view', () => {
    for (const hull of ['Courier', 'Cutter'] as const) {
      const page = entryOf(classPage(hull))!;
      expect(page.metres, hull).toBeUndefined();
      expect(shipOf(page), hull).toBeUndefined();
      expect(mates(page), hull).toEqual([]);
    }
    expect(Object.keys(classLengths)).toEqual(['Magpie']);
  });

  it('is moored at the length her page states', async () => {
    const ship = (await anyShip({ sol: 'Magpie' }, new Texture()))!;
    ship.mesh.computeBoundingBox();
    const { min, max } = ship.mesh.boundingBox!;
    expect(((max.x - min.x) * ship.metres) / 400).toBeCloseTo(140, 6);
    ship.dispose();
  });
});
