import { magpie } from '~/lib/uncharted/ship';
import { expect, it } from 'vitest';
import { berthFor, dismiss, hire, hires, payOff } from '~/lib/uncharted/crew';
import { buy, quoteSell, sell, stow } from '~/lib/uncharted/goods';
import { lying, ok } from '~/lib/uncharted/test-kit';
import { towns } from '~/lib/uncharted/towns';
import { townIds } from '~/lib/uncharted/types';
import { dealQuote } from './deal-quote';

it('quotes the actual purchase at every exchange, including partial loads and the next price', () => {
  for (const town of townIds) {
    const game = { ...lying(town), hold: stow([], 'food', magpie.pods - 7), purse: 50000 };
    for (const goods of towns[town].sells) {
      const offer = dealQuote(game, town, goods, 10, false);
      expect(offer.pods).toBe(7);
      expect(offer.total).toBeGreaterThan(7 * offer.unit);
      const full = ok(buy(game, town, goods, offer.pods));
      expect(game.purse - full.purse).toBe(offer.total);
      const next = dealQuote(full, town, goods, 1, false);
      expect(next.unit).toBeGreaterThan(offer.unit);
      expect(next.off).toBe('Hold full');
      expect(dealQuote({ ...game, purse: offer.total - 1 }, town, goods, 10, false).off).toBe('1 cr short');
    }
  }
});

it('limits sales to personal cargo and prices the selected part of a lot', () => {
  const freight = stow([], 'ice', 9, 0, 'contract');
  const game = { ...lying(), hold: stow(freight, 'ice', 4, 301) };
  const partial = dealQuote(game, 'highport', 'ice', 1, true);
  expect(partial.margin).toBe(quoteSell(game, 'highport', 'ice', 1)! - 75);
  const all = dealQuote(game, 'highport', 'ice', 20, true);
  expect(all.pods).toBe(4);
  const sold = ok(sell(game, 'highport', 'ice', all.pods));
  expect(sold.purse - game.purse).toBe(all.total);
  expect(sold.hold).toEqual(freight);
  expect(dealQuote(sold, 'highport', 'ice', 1, true)).toMatchObject({ pods: 0, off: 'None to sell' });
});

it('distinguishes officer replacements from free bunks and quotes the actual release payment', () => {
  const start = lying();
  const full = ok(hire(ok(hire(start, 'highport', 'marguerite-zeller')), 'highport', 'tobias-renkema'));
  expect(berthFor(full, hires.find(p => p.station === 'pilot')!).full).toBe(true);
  const captain = hires.find(p => p.id === 'caspian-oyelaran')!;
  expect(berthFor(full, captain)).toMatchObject({ replaces: { id: 'junia-vale' }, full: false });
  const hired = { ...ok(hire(full, 'highport', captain.id)), owed: 113 };
  expect(hired.crew.some(m => m.id === 'junia-vale')).toBe(false);
  const mate = hired.crew.find(m => m.id === captain.id)!;
  const released = ok(dismiss(hired, 'highport', mate.id));
  expect(payOff(hired, mate)).toBe(hired.purse - released.purse);
  expect(payOff(hired, mate)).toBeGreaterThan(0);
});
