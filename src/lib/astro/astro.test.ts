import { describe, expect, it } from 'vitest';

import { sol } from '../../data/sol';
import { AU_KM, DEG, J2000 } from './constants';
import { spinAxis } from './frames';
import { type Vec3, orbitPosition, periodDays, solveKepler } from './kepler';
import { SystemLayout } from './layout';
import { displayDistance, localScale, trueDistance } from './scale';
import { jdFromIso } from './time';
import type { Body } from './types';

const byId = (id: string): Body => {
  const b = sol.bodies.find((x) => x.id === id);
  if (!b) throw new Error(`no body ${id}`);
  return b;
};
const helio = (id: string, jd: number): Vec3 => orbitPosition(byId(id).orbit!, jd);
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const lon = (a: Vec3) => ((Math.atan2(a[1], a[0]) / DEG) % 360 + 360) % 360;
const angleBetween = (a: Vec3, b: Vec3) =>
  Math.acos(Math.min(1, Math.max(-1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (len(a) * len(b))))) / DEG;

describe('Kepler solver', () => {
  it('satisfies M = E − e·sin E across eccentricities', () => {
    for (const e of [0, 0.0167, 0.2, 0.5, 0.8, 0.9, 0.967, 0.995]) {
      for (let M = -Math.PI; M <= Math.PI; M += 0.05) {
        const E = solveKepler(M, e);
        expect(Math.abs(E - e * Math.sin(E) - M)).toBeLessThan(1e-10);
      }
    }
  });

  it('accepts mean anomalies outside one revolution', () => {
    expect(solveKepler(1 + 40 * Math.PI, 0.3)).toBeCloseTo(solveKepler(1, 0.3), 10);
  });
});

describe('planet positions (JPL approximate elements)', () => {
  it('puts Earth near perihelion at J2000', () => {
    const p = helio('earth', J2000);
    expect(len(p)).toBeCloseTo(0.9833, 3);
    expect(lon(p)).toBeCloseTo(100.38, 1);
  });

  it('reproduces the Mars close approach of 27 August 2003 (0.3727 AU)', () => {
    const jd = jdFromIso('2003-08-27T09:51:00Z');
    const d = len(sub(helio('mars', jd), helio('earth', jd)));
    expect(d).toBeGreaterThan(0.3712);
    expect(d).toBeLessThan(0.3742);
  });

  it('reproduces the Jupiter–Saturn great conjunction of 21 December 2020', () => {
    const jd = jdFromIso('2020-12-21T18:00:00Z');
    const earth = helio('earth', jd);
    const sep = angleBetween(sub(helio('jupiter', jd), earth), sub(helio('saturn', jd), earth));
    expect(sep).toBeLessThan(0.5);
  });

  it('gives each planet its sidereal period', () => {
    const years = (id: string) => periodDays(byId(id).orbit!) / 365.25;
    expect(years('earth')).toBeCloseTo(1.0, 3);
    expect(years('jupiter')).toBeCloseTo(11.86, 1);
    expect(years('neptune')).toBeCloseTo(164.8, 0);
  });
});

describe('the Moon', () => {
  /** Angle Sun–Earth–Moon in ecliptic longitude: 0 at new moon, 180 at full. */
  const elongation = (iso: string) => {
    const jd = jdFromIso(iso);
    const sun = (lon(helio('earth', jd)) + 180) % 360;
    const moon = lon(orbitPosition(byId('moon').orbit!, jd));
    return Math.abs(((moon - sun + 540) % 360) - 180);
  };

  it('is full during the lunar eclipse of 21 January 2000', () => {
    expect(elongation('2000-01-21T04:44:00Z')).toBeGreaterThan(176);
  });

  it('is new during the solar eclipse of 8 April 2024', () => {
    expect(elongation('2024-04-08T18:18:00Z')).toBeLessThan(4);
  });

  it('stays between perigee and apogee distance', () => {
    for (let d = 0; d < 60; d += 1.7) {
      const km = len(orbitPosition(byId('moon').orbit!, J2000 + d)) * AU_KM;
      expect(km).toBeGreaterThan(356_000);
      expect(km).toBeLessThan(407_000);
    }
  });
});

describe('spin axes', () => {
  const tilt = (id: string) => {
    const b = byId(id);
    return angleBetween(spinAxis(b.poleRaDec, b.rotationHours), [0, 0, 1]);
  };

  it('tilts Earth by the obliquity of the ecliptic', () => {
    expect(tilt('earth')).toBeCloseTo(23.44, 1);
  });

  it('lays Uranus on its side and turns Venus upside down', () => {
    expect(tilt('uranus')).toBeGreaterThan(96);
    expect(tilt('uranus')).toBeLessThan(99);
    expect(tilt('venus')).toBeGreaterThan(175);
  });
});

describe('scale model', () => {
  it('inverts display distance at every blend', () => {
    for (const blend of [0, 0.25, 0.7, 1]) {
      for (const d of [0.001, 0.39, 1, 30, 5_000, 100_000]) {
        const y = displayDistance(d, 0.1, blend);
        expect(trueDistance(y, 0.1, blend) / d).toBeCloseTo(1, 6);
      }
    }
  });

  it('preserves stellar distance ratios and reverses zoom across the system edge', () => {
    const edge = 115_000;
    for (const blend of [0, 0.25, 0.8, 1]) {
      const project = (au: number) => displayDistance(au, 0.08, blend, edge);
      expect(project(560_000) / project(280_000)).toBeCloseTo(2, 10);
      expect(project(edge)).toBe(displayDistance(edge, 0.08, blend));
      for (const d of [14, 100_000, edge - 1, edge, edge + 1, 270_000, 10_000_000]) {
        expect(trueDistance(project(d), 0.08, blend, edge) / d).toBeCloseTo(1, 9);
      }
    }
  });

  it('is true scale near the star and compresses outward in log mode', () => {
    expect(displayDistance(1e-4, 0.1, 1)).toBeCloseTo(1e-4, 6);
    expect(displayDistance(100_000, 0.1, 1)).toBeLessThan(2);
    expect(localScale(30, 0.1, 1)).toBeLessThan(localScale(1, 0.1, 1));
  });
});

describe('system layout', () => {
  const layout = new SystemLayout(sol);
  const at = (i: number): Vec3 => [layout.pos[i * 3], layout.pos[i * 3 + 1], layout.pos[i * 3 + 2]];
  const idx = (id: string) => layout.indexOf(id);

  it('orders parents before children', () => {
    for (const node of layout.nodes) expect(node.parent).toBeLessThan(node.index);
    expect(layout.nodes[0].body.id).toBe('sun');
    expect(layout.nodes[idx('moon')].depth).toBe(2);
  });

  it('draws the Moon at its true distance in linear, true-size mode', () => {
    layout.update(J2000, { distance: 0, size: 0 });
    const km = len(sub(at(idx('moon')), at(idx('earth')))) * AU_KM;
    expect(km).toBeGreaterThan(356_000);
    expect(km).toBeLessThan(407_000);
    expect(layout.radius[idx('earth')] * AU_KM).toBeCloseTo(6371, 0);
  });

  for (const distance of [0, 1]) {
    it(`keeps enlarged bodies from overlapping (${distance ? 'log' : 'linear'} distances)`, () => {
      // Sample a few decades so different alignments are covered.
      for (let k = 0; k < 40; k++) {
        layout.update(J2000 + k * 137.3, { distance, size: 1 });
        const planets = layout.nodes.filter((n) => n.depth === 1 && n.body.kind === 'planet');
        const sun = layout.radius[0];
        for (const p of planets) {
          const reach = Math.max(layout.radius[p.index], layout.moonSystemRadius(p.index));
          expect(len(at(p.index)) - reach).toBeGreaterThan(sun);
          for (const q of planets) {
            if (q.index <= p.index) continue;
            const other = Math.max(layout.radius[q.index], layout.moonSystemRadius(q.index));
            expect(len(sub(at(p.index), at(q.index)))).toBeGreaterThan(reach + other);
          }
          for (const c of p.children) {
            const gap = len(sub(at(c), at(p.index)));
            expect(gap).toBeGreaterThan(layout.radius[p.index] + layout.radius[c]);
          }
        }
        // Saturn's rings stay inside its innermost listed moon.
        const saturn = layout.nodes[idx('saturn')];
        const ringEdge = (layout.radius[saturn.index] * saturn.body.rings!.outerKm) / saturn.body.radiusKm;
        expect(len(sub(at(idx('mimas')), at(saturn.index)))).toBeGreaterThan(ringEdge);
      }
    });
  }

  it('anchors each orbit polyline on its body and closes the loop', () => {
    layout.update(J2000 + 1234.5, { distance: 1, size: 1 });
    const segments = 64;
    const out = new Float32Array((segments + 1) * 3);
    for (const id of ['earth', 'moon', 'halley', 'triton']) {
      layout.orbitPolyline(idx(id), segments, out);
      const scale = Math.max(1e-12, Math.hypot(out[96], out[97], out[98]));
      expect(Math.hypot(out[0], out[1], out[2]) / scale).toBeLessThan(1e-5);
      const last = segments * 3;
      expect(Math.hypot(out[last], out[last + 1], out[last + 2]) / scale).toBeLessThan(1e-5);
    }
  });

  it('sets the log knee from the innermost orbit', () => {
    const mercury = byId('mercury').orbit!;
    expect(layout.d0).toBeCloseTo((mercury.a * (1 - mercury.e)) / 4, 6);
    expect(layout.extentAu).toBe(100_000);
  });
});
