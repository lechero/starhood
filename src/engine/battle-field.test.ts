import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { OrbitalPorts } from './ship-ports';
import { BattleField, localField } from './battle-field';
import { VesselBattle, isRound } from './vessel-battle';

const mu = 3.986e14;
const r = 7e6;
const speed = Math.sqrt(mu / r);
const earth = () =>
  new BattleField({
    name: 'Earth',
    mu,
    radius: 6371000,
    position: [r, 0, 0],
    velocity: [0, speed, 0],
  });

it('captures the live body, radius, speed and orbit independently from the voyage', () => {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const status = new OrbitalPorts(J2000).snapshot(nav.snapshot());
  const initial = [...status.state.position];
  const field = localField(status, sim.gravity);
  const reading = field.reading;
  expect(reading.name).toBe('Earth');
  expect(reading.gravity).toBeCloseTo(2.12, 1);
  expect(reading.speed).toBeCloseTo(5.39, 1);
  expect(reading.period / 3600).toBeCloseTo(4.43, 1);
  field.advance(1);
  expect(status.state.position).toEqual(initial);
  expect(localField({ ...status, bodies: [] }, sim.gravity).reading.name).toBe('Open space');
});

it('subtracts shared free fall, stretching in the radial direction and compressing across it', () => {
  const field = earth();
  expect(field.tide([20, -100, 0], [20, -100, 0])).toEqual([0, 0, 0]);
  const radial = field.tide([1000, 0, 0], [0, 0, 0]);
  const cross = field.tide([0, 1000, 0], [0, 0, 0]);
  expect(radial[0]).toBeCloseTo(mu / r ** 2 - mu / (r + 1000) ** 2, 10);
  expect(cross[1]).toBeLessThan(0);
  expect(radial[0] / cross[1]).toBeCloseTo(-2, 2);
  for (let i = 0; i < 9000; i++) field.advance(1 / 60);
  expect(field.reading.altitude).toBeCloseTo(629, 6);
  expect(field.primary!.position[1]).toBeCloseTo(r * Math.sin((speed * 150) / r), 2);
});

it('changes relative tracks without spending drive Δv on ships, fighters or drifting ordnance', () => {
  function coast(field: BattleField) {
    const game = new VesselBattle('eagle', field);
    const fleet = game.commands!;
    fleet.select(game.units.map((u) => u.id));
    fleet.issue({ kind: 'Coast' });
    for (const unit of game.units) {
      unit.nextFire = Infinity;
      if (isRound(unit)) unit.ignition = 45;
    }
    const units = game.units.filter((u) => (u.friendly && u !== game.flag) || isRound(u));
    const start = units.map((u) => ({ dv: u.deltaV, x: u.position[0], vx: u.velocity[0] }));
    game.advance(12);
    return units.map((u, i) => {
      expect(u.deltaV).toBe(start[i].dv);
      expect(u.load).toBe(0);
      return u.position[0] - (start[i].x + 12 * start[i].vx);
    });
  }
  const drift = coast(new BattleField());
  const orbit = coast(earth());
  expect(orbit).toHaveLength(5);
  for (let i = 0; i < orbit.length; i++) {
    expect(drift[i]).toBeCloseTo(0, 6);
    expect(Math.abs(orbit[i])).toBeGreaterThan(0.01);
  }
});

it('keeps gravity and commands deterministic across clock rates', () => {
  const fast = new VesselBattle('eagle', earth());
  const slow = new VesselBattle('eagle', earth());
  for (const game of [fast, slow]) game.commands!.issue({ kind: 'Move', point: [3500, 3500, 0] });
  fast.advance(15);
  for (let i = 0; i < 120; i++) slow.advance(0.125);
  expect(fast.field?.reading).toEqual(slow.field?.reading);
  expect(fast.units).toEqual(slow.units);
});

it('predicts 30 seconds of relative coast without advancing the battle clock or touching its orbit', () => {
  const game = new VesselBattle('eagle', earth());
  const fleet = game.commands!;
  const vigil = game.units[1];
  fleet.select([vigil.id]);
  fleet.issue({ kind: 'Coast' });
  const initial = game.field!.reading;
  const { path, offset } = fleet.coast(vigil);
  expect(offset).toBeGreaterThan(1);
  expect(new BattleField().coast(vigil.position, vigil.velocity, game.origin).offset).toBeCloseTo(0);
  expect(game.time).toBe(0);
  expect(game.field!.reading).toEqual(initial);
  game.advance(30);
  expect(vigil.deltaV).toBe(1750);
  vigil.position.forEach((value, i) => expect(value).toBeCloseTo(path.at(-1)![i], 2));
});
