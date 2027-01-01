import { describe, expect, it } from 'vitest';
import { buyClaim, dig, listing, recall } from '~/lib/uncharted/claims';
import { newGame, tick } from '~/lib/uncharted/game';
import { payBerth } from '~/lib/uncharted/harbour';
import { facts, lying, ok } from '~/lib/uncharted/test-kit';
import { DAY, type Game } from '~/lib/uncharted/types';
import { fitDrill } from '~/lib/uncharted/yard';
import { cradleLooks } from './cradle-look';

describe('what hangs in her cradles', () => {
  const full = newGame(1);
  /** A ship of an older save, with a Wren and no Lark. */
  const game = { ...full, craft: full.craft.slice(0, 1) };
  const drilling = { ...game, craft: [{ ...game.craft[0], pack: 'drill' as const }] };

  it('shows a Wren and a Lark at the start, and the Lark gone while the captain is ashore', () => {
    expect(cradleLooks(full, 2, false)).toEqual(['empty', 'lark']);
    expect(cradleLooks(full, 2, true)).toEqual(['empty', 'away']);
    // Nobody hangs a cabin on the Wren while there is a Lark to fetch them.
    const cabins = [{ job: 'x', kind: 'clerk' as const, heads: 1 }];
    expect(cradleLooks({ ...full, cabins }, 2, false)).toEqual(['empty', 'lark']);
    expect(cradleLooks({ ...game, cabins }, 2, false)).toEqual(['cabin', undefined]);
  });
  it('shows the Wren in the first cradle and nothing in the second', () => {
    expect(cradleLooks(game, 2, false)).toEqual(['empty', undefined]);
    expect(cradleLooks(drilling, 2, false)).toEqual(['drill', undefined]);
  });
  it('shows her gone while the captain is ashore, with a drill pack on her or without', () => {
    // Why: the town says the shuttle is at the lock. Her cradle must not say she is still aboard.
    expect(cradleLooks(game, 2, true)).toEqual(['away', undefined]);
    expect(cradleLooks(drilling, 2, true)).toEqual(['away', undefined]);
  });
  it('leaves the Wren in her cradle when she returns while the captain is ashore by port launch', () => {
    const port = { ...lying('shackleton'), craft: game.craft };
    const captainAshore = { ...port, call: { ...port.call!, portLaunch: true } };
    expect(cradleLooks(captainAshore, 2, true)).toEqual(['empty', undefined]);
  });
  it('shows a craft gone while she digs at a claim, and only the first cradle goes ashore', () => {
    const away = { site: 'juling-shade', since: 0, until: 1, pods: 2, goods: 'ore' as never };
    const two = { ...game, craft: [game.craft[0], { ...game.craft[0], name: 'Wren Two', away }] };
    expect(cradleLooks(two, 2, false)).toEqual(['empty', 'away']);
    const second = { ...game, craft: [game.craft[0], { ...game.craft[0], name: 'Wren Two' }] };
    expect(cradleLooks(second, 2, true)).toEqual(['away', 'empty']);
  });
  it('follows a real dig: out of her cradle when she is sent, home when she is recalled or the hold is full', () => {
    // The game's own commands, not a craft marked by hand: a deed bought at Occator, a drill fitted, a dig begun.
    const rich: Game = { ...lying('occator', 7), craft: game.craft, purse: 200_000 };
    const id = listing(rich)[0].id;
    const held = ok(fitDrill(ok(payBerth(ok(buyClaim(rich, id)))), 'occator', 0));
    expect(cradleLooks(held, 2, false)).toEqual(['drill', undefined]);
    const out = ok(dig(held, 0, id));
    expect(cradleLooks(out, 2, false)).toEqual(['away', undefined]);
    expect(cradleLooks(ok(recall(out, 0)), 2, false)).toEqual(['drill', undefined]);
    // Left alone she digs until the hold is full, then she is back in her cradle.
    const full = tick(out, facts(out.at + 30 * DAY, 'ceres', 'parked', 2.77));
    expect(full.craft[0].away).toBeUndefined();
    expect(cradleLooks(full, 2, false)).toEqual(['drill', undefined]);
  });
});
