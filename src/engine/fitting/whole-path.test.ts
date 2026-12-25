import { Matrix4, MeshBasicMaterial, Vector3, type InstancedMesh } from 'three';
import * as v from 'valibot';
import { expect, it } from 'vitest';
import { addedStrength } from '../../lib/fitting/battle';
import { partById } from '../../lib/fitting/components';
import { duel } from '../../lib/fitting/duel';
import { fits, sizeMetres } from '../../lib/fitting/hardpoints';
import { loadoutOf, mend, openLocker, refit, stow, type Ship } from '../../lib/fitting/locker';
import { partRecipes } from '../../lib/fitting/recipes';
import {
  bill,
  industrySchema,
  openIndustry,
  order,
  partRecipeId,
  scrap,
  settle,
  settleFit,
  startFit,
  type Industry,
} from '../../lib/flight/ship-industry';
import { newSpeciesShip } from '../new-species/hulls';
import { mountParts } from './mount';
import { salvoPlan } from './salvo';
import { refitShip } from './voyage';

// The whole way of one part, from metal in the bunkers to scrap, in the order
// a player meets it. Every step has tests of its own beside its code. This one
// says that they still fit together.
const GUN = 'chain-gun';
const reload = (s: Industry): Industry => {
  const read = v.parse(industrySchema, JSON.parse(JSON.stringify(s)));
  return { ...read, locker: mend(read.locker, refitShip).locker };
};
/** How long the gun on a mount is, in metres, as it is drawn. */
const drawnLength = (ship: Ship, mount: string) => {
  const parts = mountParts(ship.frame, { fit: { [mount]: GUN } }, new MeshBasicMaterial(), { caps: false });
  const gun = parts.root.children.find((mesh) => mesh.name === 'Chain gun') as InstancedMesh;
  const seat = new Matrix4();
  gun.getMatrixAt(0, seat);
  parts.dispose();
  return (new Vector3().setFromMatrixScale(seat).x * partById(GUN)!.length * ship.frame.length) / 400;
};

it('takes a chain gun from metal to two ships, a fight and the scrap heap', () => {
  const vigil = refitShip('vigil')!,
    prize = newSpeciesShip('tns-omni-frigate')!;

  // Metal in the bunkers becomes a gun in the store.
  const recipe = partRecipeId(GUN);
  let s: Industry = openIndustry();
  s = { ...s, stores: { ...s.stores, ...partRecipes[GUN].cost } };
  s = settle(order(s, recipe), 2461400.5, bill(s, recipe).seconds, true);
  expect(s.locker.parts[GUN]).toBe(2);

  // One goes on her free deck ring.
  const armed = { fit: { ...vigil.standard.fit, deck: GUN } };
  expect(fits(vigil.frame, vigil.standard, 'deck', partById(GUN)!, partById)).toBe('');
  s = startFit(s, vigil, armed, 'dock');
  s = settleFit({ ...s, at: s.yard!.done }, refitShip);
  expect(loadoutOf(vigil, s.locker.fits.vigil)).toEqual(armed);
  expect(s.locker.parts[GUN]).toBe(1);

  // The same gun fits a ship of another people, from another story.
  expect(prize.standard.fit['deck-mount']).toBeUndefined();
  const theirs = { fit: { ...prize.standard.fit, 'deck-mount': GUN } };
  const locker = refit(prize, stow(openLocker(), GUN), theirs);
  expect(loadoutOf(prize, locker.fits[prize.id])).toEqual(theirs);
  expect(locker.parts[GUN]).toBeUndefined();

  // It is 8 m long on both, and fires from both.
  expect(drawnLength(vigil, 'deck')).toBeCloseTo(8);
  expect(drawnLength(prize, 'deck-mount')).toBeCloseTo(8);
  const rounds = (ship: Ship, loadout: Ship['standard']) =>
    salvoPlan(ship.frame, loadout).shots.filter((shot) => shot.family === 'gun').length;
  expect(rounds(vigil, armed)).toBeGreaterThan(rounds(vigil, vigil.standard));
  expect(rounds(prize, theirs)).toBeGreaterThan(rounds(prize, prize.standard));

  // It counts in a raid, and in a duel once she is close enough for it.
  expect(addedStrength(vigil, armed)).toBeGreaterThan(0);
  const fights = Array.from({ length: 100 }, (_, i) =>
    duel([{ ship: vigil, loadout: armed }, { ship: vigil }], 100, 'path-' + i),
  );
  expect(fights.filter(({ winner }) => winner === 0).length).toBeGreaterThan(60);

  // The page is loaded again, and the gun is still there.
  s = reload(s);
  expect(loadoutOf(vigil, s.locker.fits.vigil)).toEqual(armed);

  // Off again, and into the furnace for 40% of its metal.
  s = startFit(s, vigil, vigil.standard, 'dock');
  s = settleFit({ ...s, at: s.yard!.done }, refitShip);
  expect(s.locker.fits.vigil).toBeUndefined();
  expect(s.locker.parts[GUN]).toBe(2);
  const { metal } = s.stores;
  s = scrap(s, GUN);
  expect(s.stores.metal - metal).toBe(Math.floor(partRecipes[GUN].cost.metal! * 0.4));

  // And no frigate carries a battleship's gun.
  const valor = newSpeciesShip('tns-valor')!;
  const mega = partById('mac-mega')!;
  expect(mega.length).toBeGreaterThan(sizeMetres.L);
  const said = valor.frame.hardpoints.map((p) => fits(valor.frame, { fit: {} }, p.id, mega, partById));
  expect(new Set(said).has('')).toBe(false);
  expect(said).toContain('Too big: this is size XL and the mount takes up to M.');
});
