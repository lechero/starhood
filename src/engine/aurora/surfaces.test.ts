import { Vector3, type BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { HullBuilder, gold, navy, pearl } from './mesh';
import { block, body, bubble, coarse, spin, wing } from './surfaces';

const built = (draw: (b: HullBuilder) => void) => {
  const b = new HullBuilder();
  draw(b);
  const mesh = b.geometry();
  mesh.computeBoundingBox();
  return mesh;
};
const triangles = (mesh: BufferGeometry) => mesh.index!.count / 3;
const hull = (b: HullBuilder) =>
  body(
    b,
    [
      [-4, 0.6, 0.5, -0.4],
      [0, 1.2, 0.9, -0.7],
      [3, 0.4, 0.3, -0.2],
    ],
    (x, up) => (up > 0.7 ? gold : x > 1 ? navy : pearl),
    { n: 26, aft: 0.5, fore: 0.8 },
  );

it('shades a painted shell as one surface', () => {
  const mesh = built(hull);
  const { position, normal, color } = mesh.attributes;
  // Vertices that share a place were split only to carry two paints.
  const seen = new Map<string, number>();
  let split = 0;
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(5)).join();
    const other = seen.get(key);
    if (other === undefined) {
      seen.set(key, i);
      continue;
    }
    split++;
    const a = new Vector3().fromBufferAttribute(normal, i),
      c = new Vector3().fromBufferAttribute(normal, other);
    expect(a.distanceTo(c)).toBeLessThan(1e-5);
  }
  expect(split).toBeGreaterThan(20);
  const paints = new Set(Array.from({ length: color.count }, (_, i) => color.getX(i).toFixed(3)));
  expect(paints.size).toBe(3);
  for (const a of [position, normal, color]) expect(a.array.every(Number.isFinite)).toBe(true);
  mesh.dispose();
});

it('holds a body to its knots and its rounded ends', () => {
  const mesh = built(hull),
    { min, max } = mesh.boundingBox!;
  expect(min.x).toBeCloseTo(-4.5, 6);
  expect(max.x).toBeCloseTo(3.8, 6);
  expect(max.y).toBeCloseTo(1.2, 6);
  expect(min.y).toBeCloseTo(-1.2, 6);
  expect(max.z).toBeCloseTo(0.9, 6);
  expect(min.z).toBeCloseTo(-0.7, 6);
  mesh.dispose();
});

it('builds a coarse craft to the same size through fewer points', () => {
  const draw = (b: HullBuilder) => {
    hull(b);
    bubble(
      b,
      [
        [-1, 0, 0, 0.8],
        [0, 0.5, 0.6, 0.8],
        [1.5, 0, 0, 0.6],
      ],
      navy,
    );
    spin(
      b,
      [-4.4, 2, 0],
      [
        [0.5, 0],
        [0.7, 1],
        [0, 1.4],
      ],
      gold,
      { n: 22 },
    );
    block(b, 0, -2, 0, 2, 0.5, 0.4, pearl);
  };
  const fine = built(draw),
    rough = coarse(0.45, () => built(draw));
  expect(triangles(rough)).toBeLessThan(triangles(fine) * 0.5);
  for (const axis of ['x', 'y', 'z'] as const) {
    expect(rough.boundingBox!.min[axis]).toBeCloseTo(fine.boundingBox!.min[axis], 5);
    expect(rough.boundingBox!.max[axis]).toBeCloseTo(fine.boundingBox!.max[axis], 5);
  }
  // The setting ends with the build.
  expect(triangles(built(draw))).toBe(triangles(fine));
  fine.dispose();
  rough.dispose();
});

it('draws a wing through its ribs with a rounded tip beyond the last', () => {
  const ribs = [
    { le: [2, 1, 0] as [number, number, number], te: [-1, 1, 0] as [number, number, number], t: 0.4 },
    { le: [0, 5, 0.5] as [number, number, number], te: [-1.5, 5, 0.5] as [number, number, number], t: 0.2 },
  ];
  const round = built((b) =>
      wing(b, ribs, (_, chord, upper) => (chord < 0.1 ? gold : upper ? pearl : navy), { tip: 0.3 }),
    ),
    square = built((b) => wing(b, ribs, pearl, { tip: 0, end: navy, root: navy, up: [0, 0, 1] }));
  // Leading and trailing edges run through the rib points.
  expect(square.boundingBox!.max.x).toBeCloseTo(2, 2);
  expect(square.boundingBox!.min.x).toBeCloseTo(-1.5, 2);
  expect(square.boundingBox!.max.y).toBeCloseTo(5, 2);
  expect(round.boundingBox!.max.y).toBeGreaterThan(5.25);
  expect(round.boundingBox!.max.y).toBeLessThan(5.32);
  // The section is as deep as the rib says, about its chord line.
  expect(square.boundingBox!.min.z).toBeCloseTo(-0.2, 2);
  expect(square.boundingBox!.max.z).toBeCloseTo(0.5 + 0.1, 2);
  round.dispose();
  square.dispose();
});

it('keeps a rounded fitting inside its box', () => {
  const mesh = built((b) => block(b, 1, 2, 3, 2, 0.8, 0.4, gold, { glow: 1.5 })),
    { min, max } = mesh.boundingBox!;
  expect([min.x, max.x]).toEqual([0, 2].map((v) => expect.closeTo(v, 5)));
  expect([min.y, max.y]).toEqual([1.6, 2.4].map((v) => expect.closeTo(v, 5)));
  expect([min.z, max.z]).toEqual([2.8, 3.2].map((v) => expect.closeTo(v, 5)));
  expect(Array.from(mesh.attributes.glow.array).every((v) => v === 1.5)).toBe(true);
  mesh.dispose();
});
