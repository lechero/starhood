import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { AdmiralOrbit } from './admiral-orbit';
import { castOf, exerciseById } from './battle-scenarios';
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

const allies = [
  { name: 'Shackleton', hull: 'defender', hp: 110, health: 0.5, post: [6000, 0, 200] as [number, number, number] },
  { name: 'Clavius', hull: 'scout', hp: 45, health: 1, post: [-7000, 900, -300] as [number, number, number] },
];
const find = (game: VesselBattle, name: string) => game.units.find((u) => u.name === name)!;

it('opens with each ship at her own station and with the hull she has left', () => {
  const game = carrier();
  game.scenario = { hostiles: [{ name: 'Hollow Crown', hull: 'wayfarer', hp: 90, health: 0.75 }], allies };
  game.engage();
  const shackleton = find(game, 'Shackleton');
  expect(shackleton.hp).toBe(55);
  expect(shackleton.maxHp).toBe(110);
  expect(rangeTo(shackleton, game.flag)).toBeCloseTo(Math.hypot(6000, 0, 200), 0);
  expect(find(game, 'Hollow Crown')).toMatchObject({ hp: 67.5, maxHp: 90 });
  // What is left of each is read back afterwards, and through a save.
  shackleton.hp = 22;
  expect(game.standing('Shackleton')).toBeCloseTo(0.2);
  expect(game.standing('Tranquility')).toBeUndefined();
  const again = carrier();
  again.resume(structuredClone(game.checkpoint()));
  expect(again.standing('Shackleton')).toBeCloseTo(0.2);
  expect(find(again, 'Shackleton').place).toEqual([6000, 0, 200]);
  again.units = again.units.filter((u) => u.name !== 'Clavius');
  expect(again.standing('Clavius')).toBe(0);
});

it('assembles the task force once, and lets go of a ship sent elsewhere before the fight', () => {
  const game = carrier();
  game.scenario = { allies };
  game.assemble();
  const ships = () => game.units.filter((u) => u.friendly && u.kind === 'Ship').map((u) => u.name);
  expect(ships()).toEqual(['Aurora', 'Vigil', 'Shackleton', 'Clavius']);
  game.scenario = { allies: allies.slice(0, 1) };
  game.engage();
  expect(ships()).toEqual(['Aurora', 'Vigil', 'Shackleton']);
  expect(game.standing('Clavius')).toBeUndefined();
});

it('says how each ship came out of a fight that is over, when the ships have left the plot', () => {
  const game = carrier();
  game.scenario = { hostiles: [{ name: 'Rust Heron', hull: 'wayfarer', hp: 90, health: 0.6 }], allies };
  game.engage('Close pass', 1);
  for (let i = 0; i < 400 && !game.result; i++) game.advance(0.5);
  expect(game.result).toBe('Sector clear');
  expect(game.units.some((u) => u.name === 'Shackleton')).toBe(false);
  expect(game.standing('Shackleton')).toBeCloseTo(0.5);
  expect(game.standing('Clavius')).toBe(1);
});

it('does not take a ship of the story for the one of the same name in a scenario', () => {
  const game = carrier();
  game.scenario = { allies };
  game.assemble();
  expect(find(game, 'Shackleton')).toMatchObject({ hp: 55, maxHp: 110 });
  game.scenario = castOf(exerciseById('battle-line')!)!;
  const own = game.scenario.allies!.find((ship) => ship.name === 'Shackleton')!;
  game.engage();
  expect(game.units.filter((u) => u.name === 'Shackleton')).toHaveLength(1);
  expect(find(game, 'Shackleton')).toMatchObject({ hp: own.hp, maxHp: own.hp, place: undefined });
  expect(find(game, 'Shackleton').rack?.guns).toBe(own.guns);
  // The rest of the task force goes, and all of the scenario's ships come.
  expect(game.units.some((u) => u.name === 'Clavius')).toBe(false);
  expect(game.allied).toEqual(game.scenario.allies!.map((ship) => ship.name));
});
