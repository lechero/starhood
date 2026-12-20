import { describe, expect, it } from 'vitest';

import { sol } from '../../data/sol';
import { AU_KM, DEG, SECONDS_PER_DAY } from './constants';
import { inclination, orbitNormal } from './frames';
import reference from './horizons.test.json';
import { elementsAt, periodDays, type Vec3 } from './kepler';
import { SystemLayout } from './layout';

// Independent Horizons VECTORS, geometric J2000 ecliptic, relative to each
// body's own parent. The middle sample also has the unit pole from r × v.
// See docs/sol-orbits.md for targets, dates and time scales.
const dates = [
  2455197.5 - 66.184 / SECONDS_PER_DAY,
  2461458.433333333 - 69.184 / SECONDS_PER_DAY,
  2466154.5 - 69.184 / SECONDS_PER_DAY,
];
const layout = new SystemLayout(sol);
const at = (id: string) => layout.nodes[layout.indexOf(id)];
const unit = (v: ArrayLike<number>): Vec3 => {
  const d = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / d, v[1] / d, v[2] / d];
};
const normal = (id: string) => {
  const node = at(id);
  return orbitNormal(elementsAt(node.body.orbit!, dates[1]), node.basis);
};

describe('Sol orbit catalog', () => {
  it('covers every orbiter with Horizons or a published satellite solution', () => {
    const ids = [...Object.keys(reference), 'dysnomia', 'hiiaka', 'namaka'];
    expect(sol.bodies.filter((b) => b.parentId).map((b) => b.id).sort()).toEqual(ids.sort());
    for (const id of ids) {
      const o = at(id).body.orbit!;
      expect(o.quality).toBe('elements');
      expect(o.source).toBeTruthy();
      expect(o.a * (1 - o.e) * AU_KM).toBeGreaterThan(layout.nodes[at(id).parent].body.radiusKm);
    }
  });

  it('tracks parent-relative directions and distances in 2010, 2027 and 2040', () => {
    for (const [k, jd] of dates.entries()) {
      layout.updatePositions(jd);
      for (const [id, sample] of Object.entries(reference)) {
        const offset = at(id).index * 3;
        const actual = layout.rel.subarray(offset, offset + 3);
        const expected = sample.km[k];
        const angle = inclination(unit(actual), unit(expected));
        const ratio = Math.hypot(...actual) * AU_KM / Math.hypot(...expected);
        const limit = at(id).body.parentId === 'uranus' ? 0.25 : 1;
        expect(angle, id + ' direction at JD ' + jd).toBeLessThan(limit);
        expect(Math.abs(ratio - 1), id + ' radius at JD ' + jd).toBeLessThan(id === 'moon' ? 0.025 : 0.003);
      }
    }
  });

  it('draws each path in the observed plane and direction at both display scales', () => {
    for (const scale of [0, 1]) {
      layout.update(dates[1], { distance: scale, size: scale });
      const path = new Float32Array(65 * 3);
      for (const [id, sample] of Object.entries(reference)) {
        layout.orbitPolyline(at(id).index, 64, path);
        // Vertex zero sits on the body. Two chords in traversal order
        // distinguish a correctly tilted orbit going the wrong way.
        const [x, y, z] = path.subarray(48, 51);
        const [u, v, w] = path.subarray(96, 99);
        const plotted = unit([y * w - z * v, z * u - x * w, x * v - y * u]);
        expect(inclination(plotted, normal(id)), id).toBeLessThan(0.001);
        expect(inclination(plotted, unit(sample.pole)), id).toBeLessThan(0.3);
      }
    }
  });

  it('keeps Uranian moons close to the equator and nearly perpendicular to the ecliptic', () => {
    const pole = at('uranus').axis;
    expect(inclination(pole, normal('uranus'))).toBeCloseTo(97.77, 1);
    for (const id of ['ariel', 'umbriel', 'titania', 'oberon', 'miranda']) {
      const axis = normal(id);
      expect(inclination(axis, [0, 0, 1])).toBeCloseTo(97.7, 0);
      const tilt = inclination(axis, pole);
      if (id === 'miranda') expect(tilt).toBeCloseTo(4.43, 2);
      else expect(tilt).toBeLessThan(0.21);
    }
    expect(inclination(normal('triton'), at('neptune').axis)).toBeGreaterThan(150);
    expect(inclination(normal('charon'), at('pluto').axis)).toBeLessThan(0.1);
  });

  it('matches the published orbit poles of the three distant moons', () => {
    // Holler et al. (2021), Table 2, combined solution.
    const [x, y, z] = normal('dysnomia');
    expect(Math.atan2(y, x) / DEG).toBeCloseTo(49.12, 2);
    expect(Math.asin(z) / DEG).toBeCloseTo(28.41, 2);
    // Proudfoot et al. (2024), Table 2, HST-only.
    expect(inclination(normal('hiiaka'), [0, 0, 1])).toBeCloseTo(77.394, 3);
    expect(inclination(normal('namaka'), [0, 0, 1])).toBeCloseTo(69.005, 3);
    expect(inclination(normal('hiiaka'), normal('namaka'))).toBeCloseTo(13.2, 0);
  });

  it('reports sidereal periods even with fast apsidal or retrograde motion', () => {
    const period = (id: string) => periodDays(at(id).body.orbit!);
    expect(period('moon')).toBeCloseTo(27.32166, 4);
    expect(period('io')).toBeCloseTo(1.769138, 5);
    expect(period('rhea')).toBeCloseTo(4.517503, 5);
    expect(period('triton')).toBeCloseTo(5.876854, 5);
  });
});
