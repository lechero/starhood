import { expect, it } from 'vitest';
import { duel } from '../../lib/fitting/duel';
import { faults } from '../../lib/fitting/hardpoints';
import { learn, loadoutOf } from '../../lib/fitting/locker';
import { partById } from '../../lib/fitting/components';
import {
  openIndustry,
  order,
  orderIssue,
  partRecipeId,
  settle,
  settleFit,
  startFit,
  withLocker,
  type Industry,
} from '../../lib/flight/ship-industry';
import { refitShip } from '../fitting/voyage';
import { blackShipShip } from './hulls';

// One Hawk pod all the way: the drawing, the material, the hours at the bench,
// the store, the gang in the yard, the ship, and a shot that hurts.
it('takes a Hawk pod from a drawing to a hit', () => {
  const epoch = 2461400.5,
    id = partRecipeId('hawk-pod'),
    aurora = refitShip('aurora')!;
  let shop: Industry = {
    ...openIndustry(),
    stores: { ice: 5000, basalt: 5000, hydrate: 5000, metal: 5000, pgm: 5000 },
  };
  shop = { ...shop, tiers: { ...shop.tiers, tooling: 3 } };
  expect(orderIssue(shop, id, 'navy')).toBe('Needs the drawings');

  shop = withLocker(shop, learn(shop.locker, 'hawk-pod'));
  expect(orderIssue(shop, id, 'navy')).toBeUndefined();
  const before = shop.stores.metal;
  shop = settle(order(shop, id, 'navy'), epoch, 60 * 86_400);
  expect(shop.locker.parts['hawk-pod']).toBe(1);
  expect(shop.stores.metal).toBeLessThan(before);

  const mount = aurora.frame.hardpoints.find(
    (p) =>
      !p.builtIn && !faults(aurora.frame, { fit: { ...aurora.standard.fit, [p.id]: 'hawk-pod' } }, partById).length,
  )!;
  const wish = { ...aurora.standard, fit: { ...aurora.standard.fit, [mount.id]: 'hawk-pod' } };
  shop = startFit(shop, aurora, wish, 'navy');
  expect(shop.yard).toBeTruthy();
  expect(settleFit(shop, refitShip).yard).toBeTruthy();
  shop = settleFit({ ...shop, at: shop.yard!.done }, refitShip);
  expect(shop.yard).toBeNull();
  const fitted = loadoutOf(aurora, shop.locker.fits.aurora);
  expect(fitted.fit[mount.id]).toBe('hawk-pod');
  expect(shop.locker.parts['hawk-pod'] ?? 0).toBe(0);

  // The pod is the only weapon left on her, and a pirate still loses.
  const others = Object.entries(fitted.fit).filter(([, part]) => {
    const kind = partById(part)!.effect.kind;
    return part === 'hawk-pod' || (kind !== 'gun' && kind !== 'launcher');
  });
  const loadout = { fit: Object.fromEntries(others) };
  const foe = { ship: blackShipShip('tbs-pirate-gunship')! };
  expect(duel([{ ship: aurora, loadout }, foe], 2_000, 'hawk').winner).toBe(0);
  delete loadout.fit[mount.id];
  expect(duel([{ ship: aurora, loadout }, foe], 2_000, 'hawk').winner).not.toBe(0);
});
