import { Box3, MeshBasicMaterial, Vector3, type Mesh } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';

import { buffersOf, type Shape } from '../plain-shape';
import { buildWindfall, shapesOf, type ShipParts } from './build';
import { assemble, seatAt, type Ship } from './deck';
import { BELLS, POINTS, SEATS, type SeatName } from './points';

const places = ({ parts }: Shape) => parts.find(({ name }) => name === 'position')!.array;

describe('Windfall on the homepage', () => {
  let parts: ShipParts, ship: Ship;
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

  it('flies with her arm folded and her racks full', () => {
    const seats = Object.keys(SEATS) as SeatName[],
      pods = ship.root.children.slice(-seats.length) as Mesh[];
    pods.forEach((pod, i) => expect(pod.position.distanceTo(seatAt(seats[i]))).toBeLessThan(1e-6));
    // Nothing of her sticks out: the film keeps its camera clear of a ship this big.
    const size = new Box3().setFromObject(ship.root).getSize(new Vector3());
    expect(size.z).toBeLessThan(25);
    expect(size.y).toBeLessThan(8);
    expect(size.x).toBeLessThan(13);
  });
});
