import { MeshBasicMaterial, Vector3, type Mesh } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';

import { buffersOf, type Shape } from '../plain-shape';
import { buildWindfall, shapesOf, type ShipParts } from './build';
import { assemble, calledAway, seatAt, TURN, workAt, type Ship } from './deck';
import { BELLS, POINTS, type SeatName } from './points';

const places = ({ parts }: Shape) => parts.find(({ name }) => name === 'position')!.array;
const seated = (holder: string): holder is SeatName => holder === 'drop' || holder === 'aft' || holder === 'fore';

describe('Windfall on the homepage', () => {
  let parts: ShipParts, ship: Ship;
  // The gantry is somewhere over her aft rack.
  const gantry = seatAt('drop').add(new Vector3(0, 3, 0));
  const pods = () => ship.root.children.slice(-3) as Mesh[];
  beforeAll(() => {
    parts = buildWindfall();
    ship = assemble(parts, new MeshBasicMaterial());
  }, 60_000);

  it('is the whole ship of the game, 24 long with her nose ahead', () => {
    const at = places(parts.hull);
    let ahead = Infinity,
      astern = -Infinity;
    for (let i = 2; i < at.length; i += 3) {
      ahead = Math.min(ahead, at[i]);
      astern = Math.max(astern, at[i]);
    }
    expect(ahead).toBeCloseTo(-12, 0);
    expect(astern).toBeCloseTo(12, 0);
    for (const [, , z] of BELLS) expect(z).toBeGreaterThan(10);
    for (const place of Object.values(POINTS)) expect(Math.abs(place[2])).toBeLessThan(13);
    // She has no more than a phone can draw, with everything that is on her.
    const triangles = shapesOf(parts).reduce(
      (sum, shape) => sum + (shape.index ? shape.index.length : places(shape).length / 3) / 3,
      0,
    );
    expect(triangles).toBeGreaterThan(20_000);
    expect(triangles).toBeLessThan(45_000);
  });

  it('comes across from the worker whole', () => {
    const sent = structuredClone(buildWindfall()),
      buffers = buffersOf(shapesOf(sent));
    expect(new Set(buffers).size).toBe(buffers.length);
    const moved = structuredClone(sent, { transfer: buffers as ArrayBuffer[] });
    for (const shape of shapesOf(moved)) {
      const at = Array.from(places(shape));
      expect(at.length).toBeGreaterThan(30);
      expect(at.every(Number.isFinite)).toBe(true);
    }
  });

  it('moves her pods from hand to hand without a jump', () => {
    const before = [new Vector3(), new Vector3()];
    let known = [false, false];
    for (let t = 0; t <= 2 * TURN; t += 0.05) {
      ship.work(t, gantry);
      const { pods: holders } = workAt(t);
      pods()
        .slice(0, 2)
        .forEach((pod, i) => {
          // How the gantry moves is in the plan of the dock.
          const own = holders[i] === 'hand' || seated(holders[i]);
          if (own && known[i])
            expect(pod.position.distanceTo(before[i]), `${holders[i]} at ${t.toFixed(2)} s`).toBeLessThan(0.35);
          before[i].copy(pod.position);
          known[i] = own;
        });
      // Both never have the same place.
      if (seated(holders[0])) expect(holders[0], `at ${t} s`).not.toBe(holders[1]);
      known = [...known];
    }
  });

  it('ends her work when she is called away, and flies with what was aboard', () => {
    for (let t = 0; t <= 2 * TURN; t += 0.1) {
      let last = calledAway(t, 0);
      expect(last).toBe(t);
      for (let hurry = 0.1; hurry <= 1; hurry += 0.1) {
        const now = calledAway(t, hurry);
        expect(Math.abs(now - last), `at ${t} s`).toBeLessThan(1.3);
        last = now;
      }
      const left = workAt(calledAway(t, 1));
      expect(left.pods, `at ${t} s`).not.toContain('hand');
      // Her arm lies folded, as it does in the film.
      ship.work(calledAway(t, 1), gantry);
      const folded = ship.root.children.map((part) => part.position.clone()),
        seen = pods().map((pod) => pod.visible);
      ship.stow(t);
      const arm = ship.root.children.length - 3;
      for (let i = 0; i < arm; i++) expect(ship.root.children[i].position.distanceTo(folded[i])).toBeLessThan(1e-6);
      pods()
        .slice(0, 2)
        .forEach((pod, i) => {
          expect(pod.visible).toBe(seen[i] && seated(left.pods[i]));
          if (pod.visible) expect(pod.position.distanceTo(folded[arm + i])).toBeLessThan(1e-6);
        });
    }
    ship.stow();
    expect(pods().every((pod) => pod.visible)).toBe(true);
  });
});
