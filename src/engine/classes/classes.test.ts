import { describe, expect, it } from 'vitest';
import { classes, displayDesign, isWarship, registry, type Class } from '../../lib/flight/registry';
import { racks, type Detail, type VisibleDesign } from '../../lib/flight/ship-model';
import { HULLS, MODULES, type Module } from '../../lib/flight/shipyard';
import { classHull } from './index';

const paint = (hull: Class) => parseInt(registry[hull].paint.slice(1), 16);
const build = (hull: Class, detail: Detail = 'display', fit: Partial<VisibleDesign> = {}) => {
  const design = { ...displayDesign(hull, registry[hull].hold), ...fit };
  return classHull(design, paint(hull), detail, racks(design));
};
const triangles = (hull: Class, detail: Detail = 'display', fit: Partial<VisibleDesign> = {}) =>
  build(hull, detail, fit).colors.length;
// The merchants whose hold is carried in the open, where the load shows.
const laden: Class[] = ['Hauler', 'Bulk freighter', 'Tanker', 'Courier', 'Prospector', 'Liner', 'Magpie'];

describe('the class hulls', () => {
  it('carries a unit normal and a glow at each corner of each triangle', () => {
    for (const hull of classes) {
      const { vertices, normals, glow, colors } = build(hull);
      expect(normals.length).toBe(vertices.length);
      expect(glow.length * 3).toBe(vertices.length);
      expect(colors.length * 9).toBe(vertices.length);
      for (let i = 0; i < normals.length; i += 3)
        expect(Math.hypot(normals[i], normals[i + 1], normals[i + 2])).toBeCloseTo(1, 2);
      expect(glow.every((v) => v >= 0 && Number.isFinite(v))).toBe(true);
      // Lamps, glass and the drive beds are lit on every hull.
      expect(glow.some((v) => v > 1)).toBe(true);
    }
  });

  it('keeps each hull inside the box its chart symbol is framed on, with the bells at the outlet', () => {
    for (const hull of classes)
      for (const detail of ['symbol', 'flight', 'display'] as const) {
        const { vertices } = build(hull, detail);
        const reach = [0, 0, 0],
          aft = [Infinity];
        for (let i = 0; i < vertices.length; i += 3) {
          aft[0] = Math.min(aft[0], vertices[i]);
          for (let j = 0; j < 3; j++) reach[j] = Math.max(reach[j], Math.abs(vertices[i + j]));
        }
        expect(aft[0], hull + ' outlet').toBeCloseTo(-118, 1);
        expect(reach[0], hull + ' length').toBeLessThanOrEqual(121);
        expect(reach[1], hull + ' beam').toBeLessThanOrEqual(56);
        expect(reach[2], hull + ' height').toBeLessThanOrEqual(34);
      }
  });

  it('holds the drive axes and the running lights still through every detail and fit', () => {
    for (const hull of classes) {
      const { engines, lights } = build(hull);
      expect(engines).toEqual([...engines].sort((a, b) => a - b));
      expect(engines.map((y) => 0 - y).reverse()).toEqual(engines);
      // Red to port and green to starboard, a matched pair.
      expect(lights.length).toBe(2);
      const [starboard, port] = [...lights].sort((a, b) => a[1] - b[1]);
      expect(port[1]).toBeGreaterThan(0);
      expect(starboard).toEqual([port[0], -port[1], port[2]]);
      const cases: [Detail, Partial<VisibleDesign>][] = [
        ['symbol', {}],
        ['flight', {}],
        ['display', { load: 0 }],
        ['display', { battery: undefined, module: undefined }],
      ];
      if (isWarship(hull))
        for (const battery of HULLS[hull].mounts)
          for (const module of Object.keys(MODULES) as Module[]) cases.push(['display', { battery, module }]);
      for (const [detail, fit] of cases) {
        const other = build(hull, detail, fit);
        expect(other.engines, hull).toEqual(engines);
        expect(other.lights, hull).toEqual(lights);
      }
    }
  });

  it('spends more on the inspected hull than on the flight model, and least on the chart symbol', () => {
    for (const hull of classes) {
      const [symbol, flight, display] = (['symbol', 'flight', 'display'] as const).map((d) => triangles(hull, d));
      expect(symbol, hull + ' symbol').toBeLessThan(2600);
      expect(flight, hull + ' flight').toBeLessThan(8000);
      expect(display, hull + ' display').toBeLessThan(22000);
      expect(display, hull + ' display').toBeGreaterThan(8000);
      expect(flight).toBeGreaterThan(symbol);
      expect(display).toBeGreaterThan(flight);
    }
  });

  it('shows each battery and module a warship mounts, and none on a bare contact', () => {
    for (const hull of classes.filter(isWarship)) {
      const bare = triangles(hull, 'display', { battery: undefined, module: undefined });
      const seen = new Set<number>([bare]);
      for (const battery of HULLS[hull].mounts) {
        const fitted = triangles(hull, 'display', { battery, module: undefined });
        expect(fitted, hull + ' ' + battery).toBeGreaterThan(bare);
        seen.add(fitted);
      }
      for (const module of Object.keys(MODULES) as Module[]) {
        const fitted = triangles(hull, 'display', { battery: undefined, module });
        expect(fitted, hull + ' ' + module).toBeGreaterThan(bare);
        seen.add(fitted);
      }
      // Each fit is its own equipment, not one part repainted.
      expect(seen.size, hull).toBe(1 + HULLS[hull].mounts.length + Object.keys(MODULES).length);
    }
  });

  it('shows the load a merchant carries, on the chart as well as up close', () => {
    for (const hull of laden)
      for (const detail of ['symbol', 'display'] as const) {
        const empty = triangles(hull, detail, { load: 0 }),
          half = triangles(hull, detail, { load: registry[hull].hold / 2 }),
          full = triangles(hull, detail, { load: registry[hull].hold });
        expect(half, hull + ' ' + detail).toBeGreaterThan(empty);
        expect(full, hull + ' ' + detail).toBeGreaterThan(half);
      }
  });

  it('draws an unidentified contact in the tint it is given, not in the operator’s paint', () => {
    for (const hull of classes) {
      const design = { hull },
        own = classHull(design, paint(hull), 'symbol', 0)!,
        hostile = classHull(design, 0xff737c, 'symbol', 0)!;
      expect(hostile.vertices).toEqual(own.vertices);
      expect(hostile.colors).not.toEqual(own.colors);
    }
  });
});
