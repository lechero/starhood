import { describe, expect, it } from 'vitest';
import { craftIds, craftPlans, readyCraft } from '~/engine/craft/plans';
import { spotLink, spotOf } from './place';

describe('the addresses of the carrier', () => {
  it('reads back every address it writes', () => {
    for (const spot of [
      { deck: 'ship' as const },
      { deck: 'gallery' as const },
      ...readyCraft.map((craft) => ({ deck: 'gallery' as const, craft })),
    ])
      expect(spotOf(new URL(spotLink(spot), 'http://x').search)).toEqual(spot);
  });
  it('opens the gallery for a craft that is not finished or not known', () => {
    for (const id of [...craftIds.filter((id) => !craftPlans[id].ready), 'nobody', '__proto__'])
      expect(spotOf('?craft=' + id)).toEqual({ deck: 'gallery' });
  });
});
