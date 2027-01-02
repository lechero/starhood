import { expect, it } from 'vitest';
import { TURRET_RANGE } from '../../lib/flight/ranges';
import { duel, openSpace } from '../battle-trials';
import type { Vec3 } from '../../lib/astro/kepler';
import { turretFire, turretsOn } from './turrets';

function gunship(model: 'cobra' | 'eagle' = 'cobra') {
  const { game } = duel(openSpace(), [9e6, 0, 0]);
  const at = game.flag.position;
  const by = game.create(
    'Cobra 1',
    model as never,
    'Fighter',
    true,
    [at[0] + 2e6, at[1], at[2]],
    [...game.flag.velocity],
    2000,
  );
  const round = (off: number, name = 'M01') => {
    const from: Vec3 = [by.position[0] + off, by.position[1], by.position[2]];
    const r = game.create(name, 'Missiles', 'Missile', false, from, [...by.velocity], 1);
    r.age = 60;
    return r;
  };
  return { game, by, round };
}
const sure = () => 0;
const never = () => 1;
const seen = () => true;

it('has turrets on a gunship and on nothing else', () => {
  expect(turretsOn('cobra')).toBeGreaterThan(1);
  expect(turretsOn('eagle')).toBe(0);
  const { game, round } = gunship('eagle');
  round(5000);
  expect(turretFire(game.units, 10, sure, seen)).toEqual([]);
});
it('takes a round that comes near, whoever it was meant for', () => {
  const { game, by, round } = gunship();
  const near = round(20_000);
  near.target = game.flag.id;
  const far = round(1000 * TURRET_RANGE + 5000, 'M02');
  const shots = turretFire(game.units, 10, sure, seen);
  expect(shots.map((s) => [s.by, s.round, s.hit])).toEqual([[by, near, true]]);
  expect(near.hp).toBe(0);
  expect(far.hp).toBe(1);
});
it('needs a moment between two bursts, and can miss', () => {
  const { game, round } = gunship();
  const near = round(20_000);
  expect(turretFire(game.units, 10, never, seen).every((s) => !s.hit)).toBe(true);
  expect(near.hp).toBe(1);
  expect(turretFire(game.units, 10.5, sure, seen)).toEqual([]);
  expect(turretFire(game.units, 12, sure, seen)).toHaveLength(1);
});
it('takes darts one at a time and leaves alone what she cannot see', () => {
  const { game, round } = gunship();
  const wave = round(20_000, 'Darts 01');
  wave.shot = { bay: 'x', module: 'bay-swarm', count: 12, odds: 0.3, seen: 1 };
  expect(turretFire(game.units, 10, sure, () => false)).toEqual([]);
  const shots = turretFire(game.units, 10, sure, seen);
  expect(shots.length).toBe(turretsOn('cobra'));
  expect(wave.shot.count).toBe(12 - shots.length);
  expect(wave.hp).toBe(1);
});
it('works in a live fight without an order', () => {
  const { game, by, round } = gunship();
  const m = round(40_000);
  m.target = by.id;
  m.velocity = [by.velocity[0] - 2000, by.velocity[1], by.velocity[2]];
  game.tracks.acquire(m, () => 0);
  for (let i = 0; i < 40 && m.hp; i++) game.advance(0.5);
  expect(m.hp).toBe(0);
  expect(by.hp).toBeGreaterThan(0);
});
