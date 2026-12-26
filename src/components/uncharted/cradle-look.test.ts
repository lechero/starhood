import { describe, expect, it } from 'vitest';
import { newGame } from '~/lib/uncharted/game';
import { cradleLooks } from './cradle-look';

describe('what hangs in her cradles', () => {
  const game = newGame(1);
  const drilling = { ...game, craft: [{ ...game.craft[0], pack: 'drill' as const }] };

  it('shows the Wren in the first cradle and nothing in the second', () => {
    expect(cradleLooks(game, 2, false)).toEqual(['empty', undefined]);
    expect(cradleLooks(drilling, 2, false)).toEqual(['drill', undefined]);
  });
  it('shows her gone while the captain is ashore, with a drill pack on her or without', () => {
    // Why: the town says the shuttle is at the lock. Her cradle must not say she is still aboard.
    expect(cradleLooks(game, 2, true)).toEqual(['away', undefined]);
    expect(cradleLooks(drilling, 2, true)).toEqual(['away', undefined]);
  });
  it('shows a craft gone while she digs at a claim, and only the first cradle goes ashore', () => {
    const away = { site: 'juling-shade', since: 0, until: 1, pods: 2, goods: 'ore' as never };
    const two = { ...game, craft: [game.craft[0], { ...game.craft[0], name: 'Wren Two', away }] };
    expect(cradleLooks(two, 2, false)).toEqual(['empty', 'away']);
    const second = { ...game, craft: [game.craft[0], { ...game.craft[0], name: 'Wren Two' }] };
    expect(cradleLooks(second, 2, true)).toEqual(['away', 'empty']);
  });
});
