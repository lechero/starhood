import { expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { UMBRELLA_RANGE } from '../lib/flight/ranges';
import { duel, openSpace } from './battle-trials';
import { CloseDefense } from './close-defense';
import type { Unit } from './vessel-battle';

// What ships and fighters do about the rounds out of the bays of small craft.
// Missiles of ships are covered by the battles in vessel-battle.test.ts.

function inbound(at: 'ship' | 'craft', off: number, shot: Partial<NonNullable<Unit['shot']>> = {}, torpedo = false) {
  const { game } = duel(openSpace(), [9e6, 0, 0]);
  const ship = game.flag;
  const place = (x: number, y = 0): Vec3 => [ship.position[0] + x, ship.position[1] + y, ship.position[2]];
  const picket = game.create('Picket', 'eagle', 'Fighter', true, place(0, off), [...ship.velocity], 24);
  const shell = torpedo ? 'Torpedoes' : 'Missiles';
  const round = game.create(
    'A01',
    shell,
    torpedo ? 'Torpedo' : 'Missile',
    false,
    place(9000, off),
    [...ship.velocity],
    1,
  );
  round.velocity[0] -= 5000;
  round.age = 30;
  round.target = at === 'ship' ? ship.id : picket.id;
  round.shot = { bay: 'x', module: 'bay-rack', count: 1, odds: 0.5, ...shot };
  const defense = new CloseDefense();
  const units = [ship, picket, round];
  const step = (time: number, roll = 0) =>
    defense.step(
      units,
      time,
      () => roll,
      () => true,
      () => true,
    );
  return { ship, picket, round, defense, step };
}

it('takes darts out of a wave one by one', () => {
  const { round, step } = inbound('ship', 0, { count: 12 });
  const shots = step(10).filter((s) => s.hit);
  expect(shots.length).toBeGreaterThan(0);
  expect(round.shot!.count).toBe(12 - shots.length);
  expect(round.hp).toBe(1);
});
it('sends several interceptors at a wave, and one at a missile', () => {
  const wave = inbound('ship', 0, { count: 12 });
  for (const time of [10, 10.1, 10.2]) wave.step(time, 1);
  expect(wave.defense.engaged(wave.ship)).toBeGreaterThan(1);
  const single = inbound('ship', 0);
  for (const time of [10, 10.1, 10.2]) single.step(time, 1);
  expect(single.defense.engaged(single.ship)).toBe(1);
});
it('finds a cold torpedo with guns only, and seldom', () => {
  const { ship, round, defense, step } = inbound('ship', 0, { seen: 0.3 }, true);
  step(10, 1);
  expect(defense.engaged(ship)).toBe(0);
  // A throw that stops a torpedo in plain sight.
  expect(step(20, 0.3).some((s) => s.hit)).toBe(false);
  expect(step(30, 0.05).some((s) => s.hit)).toBe(true);
  expect(round.hp).toBe(0);
});
it('leaves the missiles of a dogfight to the craft, unless they come in under the guns of a ship', () => {
  const far = inbound('craft', 1000 * UMBRELLA_RANGE + 20_000);
  expect(far.step(10)).toEqual([]);
  const near = inbound('craft', 1000 * UMBRELLA_RANGE - 20_000);
  const shots = near.step(10);
  expect(shots.length).toBeGreaterThan(0);
  expect(shots.every((s) => s.by === near.ship)).toBe(true);
});
