import { describe, expect, it } from 'vitest';
import { faces } from '~/lib/uncharted/faces';
import { looks } from './looks';

describe('the looks the portraits are taken from', () => {
  it('cover everybody in the table of faces, and nobody else', () => {
    expect(Object.keys(looks).sort()).toEqual(Object.keys(faces).sort());
  });

  it('are all different people', () => {
    // No two share hair, skin, outfit and what they carry.
    const seen = new Map<string, string>();
    for (const [id, look] of Object.entries(looks)) {
      const key = [look.hair.style, look.hair.paint, look.skin, look.outfit.paint, look.backdrop, ...look.kit].join(' ');
      expect(seen.get(key), id + ' looks like ' + seen.get(key)).toBeUndefined();
      seen.set(key, id);
    }
  });

  it('stay within what a bust can be', () => {
    for (const [id, look] of Object.entries(looks)) {
      expect(look.age, id).toBeGreaterThanOrEqual(18);
      expect(look.build, id).toBeGreaterThan(0.8);
      expect(look.build, id).toBeLessThan(1.4);
      expect(look.kit.length, id).toBeGreaterThan(0);
    }
  });
});
