import { expect, it } from 'vitest';
import { jungFighter } from './canon-craft';
import { fighters } from './capitals';
import { jungFighterGeometry, jungFrame } from './jung-fighter';
import { rms, slice } from './station-slice';

const { unit, origin, waterline } = jungFrame;
const x = (s: number) => (origin - s) * unit;

it('keeps the Jung fighter body on the measured stations', () => {
  const mesh = jungFighterGeometry(true);
  const off: number[][] = [[], [], []];
  // Skip the muzzle, where a pixel of line work decides the reading.
  jungFighter.stations.slice(1).forEach((station, i) => {
    const [half, crown, keel] = slice(mesh, x((i + 1) * 25 + 0.7));
    [half / unit, crown / unit + waterline, keel / unit + waterline].forEach((v, k) => off[k].push(v - station[k]));
  });
  // Thousandths, so 10 is one percent of the length.
  const [half, crown, keel] = off.map(rms);
  expect(half).toBeLessThan(10);
  expect(crown).toBeLessThan(10);
  expect(keel).toBeLessThan(10);
  mesh.dispose();
});

it('gives the Jung fighter the drawn wings, canards and fins', () => {
  const mesh = jungFighterGeometry();
  const { wing, kink, canard, fin } = jungFighter;
  for (const a of Object.values(mesh.attributes)) expect(a.array.every(Number.isFinite)).toBe(true);
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  // Muzzle to fin tips is the whole measured length.
  expect((max.x - min.x) / unit).toBeCloseTo(1000, 0);
  expect(max.y + min.y).toBeCloseTo(0, 3);
  expect(max.y / unit).toBeCloseTo(wing[3][1], 0);
  expect(max.z / unit + waterline).toBeCloseTo(fin[3][2], 0);
  // The canards are the widest thing ahead of the cockpit.
  expect(slice(mesh, x(220))[0] / unit).toBeCloseTo(canard[2][1], 0);
  const p = mesh.attributes.position;
  const points = Array.from({ length: p.count }, (_, i) => [p.getY(i) / unit, p.getZ(i) / unit + waterline]);
  // Only the wing reaches out to the break. It droops there from its root,
  // then rises to the tip.
  const low = Math.max(...points.filter(([y]) => Math.abs(y - kink[0]) < 5).map(([, z]) => z));
  expect(Number.isFinite(low)).toBe(true);
  expect(low).toBeLessThan(wing[0][2] - 10);
  expect(low).toBeLessThan(wing[2][2] - 10);
  // The fins lean outboard: their tips stand clear of their roots.
  const tips = points.filter(([y, z]) => y > 0 && z > 200).map(([y]) => y);
  expect(tips.length).toBeGreaterThan(0);
  expect(Math.min(...tips)).toBeGreaterThan(fin[0][1] + 10);
  expect(mesh.index!.count / 3).toBeLessThan(3000);
  mesh.dispose();
});

it('sizes the Jung fighter for one pilot', () => {
  const { metres, scale, stations, canopy } = jungFighter;
  expect(scale).toBe('inferred');
  expect(stations).toHaveLength(38);
  const width = (2 * canopy.half * metres) / 1000,
    length = ((canopy.aft - canopy.fore) * metres) / 1000;
  expect(width).toBeGreaterThan(0.9);
  expect(width).toBeLessThan(1.2);
  expect(length).toBeGreaterThan(2.5);
  expect(length).toBeLessThan(3.5);
  expect(fighters.find((c) => c.hull === 'jung')!.span).toBe(metres);
});
