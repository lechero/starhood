import { describe, expect, it } from 'vitest';
import { faces } from '~/lib/uncharted/faces';
import { towns } from '~/lib/uncharted/towns';
import { farTownIds } from '~/lib/uncharted/types';
import { looks } from './looks';

describe('the looks the portraits are taken from', () => {
  it('cover everybody in the table of faces, and nobody else', () => {
    // The keepers beyond the belt are made from painted ones: scripts/uncharted-far-people.ts.
    const far = new Set<string>(farTownIds.flatMap((id) => Object.values(towns[id].keepers).filter((who) => who !== undefined)));
    expect(Object.keys(looks).sort()).toEqual(Object.keys(faces).filter((id) => !far.has(id) || id in looks).sort());
    expect(Object.keys(faces).filter((id) => !(id in looks))).toHaveLength(13);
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
