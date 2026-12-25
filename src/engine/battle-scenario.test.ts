import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { AdmiralOrbit } from './admiral-orbit';
import { ShipSession } from './ship-session';
import { rangeTo, VesselBattle } from './vessel-battle';

// A carrier battle as Admiral fights it: on her own orbit, with her deck.
function carrier() {
  const session = new ShipSession(() => {}, J2000);
  return new VesselBattle('eagle', new AdmiralOrbit(session.snapshot(true), session.ship), true);
}

it('meets the named raiders with the task force and the pickets beside her', () => {
  const game = carrier();
  game.scenario = {
    hostiles: [
      { name: 'Hollow Crown', hull: 'wayfarer', hp: 90 },
      { name: 'Jung gunboat', hull: 'jung-gunboat', hp: 60 },
    ],
    allies: [
      { name: 'Shackleton', hull: 'defender', hp: 110 },
      { name: 'Tranquility', hull: 'wayfarer', hp: 80 },
    ],
    pickets: 1,
    message: 'Defend Ahuna Mons',
    tag: 'raid:3',
  };
  game.engage();
  const ships = (friendly: boolean) =>
    game.units.filter((u) => u.kind === 'Ship' && u.friendly === friendly).map((u) => u.name + '/' + u.model);
  expect(ships(false)).toEqual(['Hollow Crown/wayfarer', 'Jung gunboat/jung-gunboat']);
  expect(ships(true)).toEqual(['Aurora/aurora', 'Vigil/vigil', 'Shackleton/defender', 'Tranquility/wayfarer']);
  expect(game.units.filter((u) => u.name.startsWith('Picket'))).toHaveLength(2);
  expect(game.units.some((u) => u.name === 'Rook')).toBe(false);
  expect(game.message).toBe('Defend Ahuna Mons');
  // The task force keeps its own places beside her, and a Jung crew fights
  // its own way.
  const [, , shackleton, tranquility] = game.units.filter((u) => u.friendly && u.kind === 'Ship');
  expect(rangeTo(shackleton, tranquility)).toBeGreaterThan(4000);
  expect(game.hostiles.filter((u) => u.kind === 'Ship').map((u) => u.mind!.habit)).toEqual(['pirate', 'jung']);
  // Nobody is told where the raid is until somebody has found it.
  expect(game.targets).toEqual([]);
  // The cast survives a save: every hull is one the charts know.
  const again = carrier();
  again.resume(structuredClone(game.checkpoint()));
  expect(again.units.map((u) => u.name)).toEqual(game.units.map((u) => u.name));
  expect(again.cast).toBe('raid:3');
});

it('fights the exercise when nobody casts one', () => {
  const game = carrier();
  game.engage();
  expect(game.units.filter((u) => !u.friendly && u.kind === 'Ship').map((u) => u.name)).toEqual(['Rook', 'Talon']);
  expect(game.cast).toBe('');
});
