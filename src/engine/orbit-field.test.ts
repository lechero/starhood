import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { AdmiralOrbit } from './admiral-orbit';
import { ShipSession } from './ship-session';
import { isRound, VesselBattle } from './vessel-battle';

const epoch = 2_461_400;
const length = (v: Vec3) => Math.hypot(...v);

function patrol() {
  const session = new ShipSession(() => {}, epoch);
  const orbit = new AdmiralOrbit(session.snapshot(true), session.ship);
  const game = new VesselBattle('eagle', orbit, true);
  game.assemble();
  // Everyone coasts, so the clock is free to take its longest strides.
  for (const unit of game.units) game.commands!.tasks.set(unit.id, { kind: 'Coast' });
  return { session, orbit, game };
}
// Where a contact is about Earth, in km.
function aboutEarth(orbit: AdmiralOrbit, game: VesselBattle, index: number) {
  const { state } = orbit.track(game.units[index], game.origin);
  const g = game.space!['gravity'];
  g.seek(state.elapsed);
  const earth = 3 * g.layout.indexOf('earth');
  return {
    position: subtract(state.position, g.position(earth)),
    velocity: subtract(state.velocity, g.velocity(earth, state.elapsed)),
  };
}

describe('One clock for a fight at orbit scale', () => {
  it('brings a coasting ship back to where she was after one orbit', () => {
    const { orbit, game } = patrol();
    const from = aboutEarth(orbit, game, 1);
    const r = length(from.position);
    const v = length(from.velocity);
    const mu = game.space!['gravity'].mu[game.space!['gravity'].layout.indexOf('earth')];
    const axis = 1 / (2 / r - (v * v) / mu);
    const period = 2 * Math.PI * Math.sqrt(axis ** 3 / mu);
    expect(period / 3600).toBeCloseTo(4.43, 1);
    const ticks = Math.round(period * 60);
    game.advance(ticks / 60);
    const to = aboutEarth(orbit, game, 1);
    // The Sun and the Moon move her by some kilometres in an orbit. That is
    // the real thing, so allow for it and no more.
    expect(length(subtract(to.position, from.position))).toBeLessThan(25);
    expect(length(to.position) / r).toBeCloseTo(1, 3);
  });

  it('flies the same as the voyage does when nobody burns', () => {
    const { session, orbit, game } = patrol();
    const { ship } = session;
    const start = orbit.state(game.units[1], game.origin);
    const g = game.space!['gravity'];
    game.advance(7200);
    const end = orbit.state(game.units[1], game.origin);
    const cursor = new (g.constructor as typeof import('../lib/flight/propagator').Propagator)(
      g.layout.system,
      ship.epoch,
    );
    const alone = cursor.coast(structuredClone(start), start.elapsed + 7200);
    // Measured at 11 cm in two hours: 3 cm from the long strides and the
    // rest from keeping metres about a moving origin.
    expect(length(subtract(end.position, alone.position))).toBeLessThan(5e-4);
  });

  it('gives the same fight at 1× and at 600×', { timeout: 120_000 }, () => {
    const fly = (frame: number) => {
      const { game } = patrol();
      const total = 600;
      for (let t = 0; t < total - 1e-9; t += frame) game.advance(frame);
      expect(game.now).toBeCloseTo(total, 6);
      return game.units.map((u) => [...u.position, ...u.velocity, u.deltaV]);
    };
    // Sixty frames a second at 1× would be 108,000 frames. A tenth of a
    // second each still cuts every stride in hundreds of looks.
    const slow = fly(0.1);
    const fast = fly(10);
    slow.forEach((unit, i) => unit.forEach((x, k) => expect(x).toBeCloseTo(fast[i][k], 5)));
  });

  it('shows a smooth picture between strides and keeps it through a save', () => {
    const { game } = patrol();
    const seen: Vec3[] = [];
    for (let i = 0; i < 40; i++) {
      game.advance(0.5);
      seen.push([...game.units[1].position]);
    }
    expect(game.time).toBe(0);
    expect(game.now).toBeCloseTo(20, 6);
    const steps = seen.slice(1).map((p, i) => length(subtract(p, seen[i])));
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(1);
    const before = [...game.units[1].position];
    game.checkpoint();
    game.units[1].position.forEach((x, i) => expect(x).toBeCloseTo(before[i], 6));
    expect(game.now).toBeCloseTo(20, 6);
  });

  it('holds twenty ships and forty rounds inside a frame', () => {
    const { game } = patrol();
    game.fighting = true;
    const at = (n: number, far: number): Vec3 => [far * Math.cos(n), far * Math.sin(n), 1e6 * (n % 5)];
    for (let i = 0; i < 18; i++) {
      const friendly = i % 2 > 0;
      const unit = game.create('S' + i, 'vigil', 'Ship', friendly, at(i, friendly ? 2e6 : 6e7), [0, 0, 0], 100);
      game.commands!.tasks.set(unit.id, { kind: 'Coast' });
      unit.nextFire = 1e9;
    }
    const foe = game.hostiles[0];
    for (let i = 0; i < 40; i++) {
      const shot = game.create('M' + i, 'Missiles', 'Missile', true, at(i, 3e6), [0, 0, 0], 1);
      shot.target = foe.id;
      shot.deltaV = 0;
    }
    expect(game.units.filter(isRound)).toHaveLength(40);
    game.advance(10);
    // Whole strides of six frames. The best of ten is the game's own cost,
    // whatever else the machine is doing.
    let cost = Infinity;
    for (let batch = 0; batch < 10; batch++) {
      const started = performance.now();
      for (let i = 0; i < 6; i++) game.advance(10);
      cost = Math.min(cost, (performance.now() - started) / 6);
    }
    // One frame at 600×. The measured figure goes on the card. This bound
    // only catches a change that makes it several times dearer.
    if (process.env.COST) console.log('600x frame, 20 ships and 40 rounds: ' + cost.toFixed(2) + ' ms');
    expect(cost).toBeLessThan(40);
  });
});
