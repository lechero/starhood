import { describe, expect, it } from 'vitest';

import { sol } from '../../data/sol';
import { LIGHT_SECOND_AU } from './constants';
import { SystemLayout } from './layout';
import { LIGHT_MONTH_AU, lightRings } from './light-time';
import { createMeasure } from './relation';
import { jdFromIso } from './time';

const measure = createMeasure(sol);
const jd = jdFromIso('2026-12-26T00:00:00Z');

describe('one body measured from another', () => {
  it('finds Mars from the Earth: distance, light time and the tilt between the two orbits', () => {
    const r = measure.relation('earth', 'mars', jd)!;
    expect(r.distanceAu).toBeGreaterThan(0.37);
    expect(r.distanceAu).toBeLessThan(2.68);
    expect(r.lightSeconds).toBeCloseTo(r.distanceAu / LIGHT_SECOND_AU, 6);
    // Mars's orbit is tilted 1.85° to the Earth's.
    expect(r.planesDeg).toBeGreaterThan(1.8);
    expect(r.planesDeg).toBeLessThan(1.9);
    // Seen from the Earth, Mars never strays far from the Earth's own plane.
    expect(Math.abs(r.latitudeDeg!)).toBeLessThan(7);
    expect(r.elongationDeg).toBeGreaterThan(0);
    expect(r.elongationDeg).toBeLessThan(180);
    // An outer planet always shows most of its lit side.
    expect(r.lit).toBeGreaterThan(0.83);
    // One lap of the Earth past Mars: 780 days.
    expect(r.cycleDays).toBeGreaterThan(775);
    expect(r.cycleDays).toBeLessThan(785);
  });

  it('says whether they are closing, and agrees with the distance a day either side', () => {
    const r = measure.relation('earth', 'mars', jd)!;
    const before = measure.relation('earth', 'mars', jd - 1)!.distanceAu;
    const after = measure.relation('earth', 'mars', jd + 1)!.distanceAu;
    expect(Math.sign(r.rangeRateKmS)).toBe(Math.sign(after - before));
    // Two months before the opposition of February 2027 the Earth is catching Mars up.
    expect(r.rangeRateKmS).toBeLessThan(0);
    expect(Math.abs(r.rangeRateKmS)).toBeLessThan(60);
  });

  it('finds the close approach of February 2027', () => {
    const { closest, farthest } = measure.approaches('earth', 'mars', jd)!;
    // Mars was closest on 20 February 2027, at 0.678 AU.
    expect(Math.abs(closest.jd - jdFromIso('2027-02-20T00:00:00Z'))).toBeLessThan(4);
    expect(closest.au).toBeGreaterThan(0.66);
    expect(closest.au).toBeLessThan(0.7);
    expect(farthest.au).toBeGreaterThan(2.3);
    expect(farthest.jd).toBeGreaterThan(closest.jd);
    expect(farthest.jd).toBeLessThan(jd + 785);
  });

  it('treats a moon and its planet as one revolution', () => {
    const r = measure.relation('earth', 'moon', jd)!;
    expect(r.lightSeconds).toBeGreaterThan(1.18);
    expect(r.lightSeconds).toBeLessThan(1.36);
    expect(r.cycleDays).toBeGreaterThan(27);
    expect(r.cycleDays).toBeLessThan(28);
    // The Moon's orbit leans about 5° on the Earth's.
    expect(r.planesDeg).toBeGreaterThan(4.9);
    expect(r.planesDeg).toBeLessThan(5.4);
    const { closest, farthest } = measure.approaches('earth', 'moon', jd)!;
    expect(closest.au / LIGHT_SECOND_AU).toBeGreaterThan(1.18);
    expect(farthest.au / LIGHT_SECOND_AU).toBeLessThan(1.36);
    expect(farthest.au).toBeGreaterThan(closest.au * 1.05);
    // The Moon strays up to about 5° off the Earth's orbit; the Earth cannot leave the Moon's.
    expect(Math.abs(r.latitudeDeg!)).toBeLessThan(5.4);
    expect(measure.relation('moon', 'earth', jd)!.latitudeDeg).toBeNull();
  });

  it('has no angles to give for the Sun, and nothing for a body measured from itself', () => {
    const r = measure.relation('sun', 'earth', jd)!;
    expect(r.elongationDeg).toBeNull();
    expect(r.lit).toBeNull();
    expect(r.planesDeg).toBeNull();
    expect(r.distanceAu).toBeGreaterThan(0.98);
    expect(r.distanceAu).toBeLessThan(1.02);
    expect(r.cycleDays).toBeCloseTo(365.26, 0);
    expect(measure.relation('earth', 'earth', jd)).toBeNull();
    expect(measure.relation('earth', 'nowhere', jd)).toBeNull();
  });
});

describe('the surroundings of a body on the map', () => {
  const layout = new SystemLayout(sol);
  const earth = layout.indexOf('earth');
  const moon = layout.indexOf('moon');
  const mars = layout.indexOf('mars');
  const out = [0, 0, 0];
  const moonOrbit = sol.bodies.find((b) => b.id === 'moon')!.orbit!;

  it('draws every ring true at true scale', () => {
    layout.update(jd, { distance: 0, size: 0 });
    const around = layout.surroundings(earth);
    // The Moon's whole orbit is close surroundings; the Sun is not.
    expect(around.reachAu).toBeGreaterThan(moonOrbit.a * (1 + moonOrbit.e));
    expect(around.reachAu).toBeLessThan(0.01);
    for (const r of lightRings(LIGHT_MONTH_AU)) {
      expect(around.near(r) / r).toBeCloseTo(1, 9);
      around.far(0, r, 0, out);
      expect(out[0]).toBeCloseTo(0, 9);
      expect(out[1] / r).toBeCloseTo(1, 9);
    }
    // A ring as wide as the Earth is far from the Sun passes through the Sun.
    const e = earth * 3;
    around.far(-layout.abs[e], -layout.abs[e + 1], -layout.abs[e + 2], out);
    expect(Math.hypot(out[0] + layout.pos[e], out[1] + layout.pos[e + 1], out[2] + layout.pos[e + 2])).toBeLessThan(
      1e-9,
    );
  });

  for (const blend of [
    { distance: 1, size: 0 },
    { distance: 1, size: 1 },
    { distance: 0, size: 1 },
    { distance: 0.5, size: 0.5 },
  ]) {
    it(`passes rings through what lies that far away (log ${blend.distance}, enlarged ${blend.size})`, () => {
      layout.update(jd, blend);
      const around = layout.surroundings(earth);
      const [e, m, s] = [earth * 3, moon * 3, mars * 3];
      // Close in, a ring at the Moon's distance is as wide as the Moon's orbit is drawn.
      expect(around.near(moonOrbit.a) / moonOrbit.a).toBeCloseTo(layout.orbitScale[moon], 9);
      for (let r = LIGHT_SECOND_AU / 4, last = 0; r < around.reachAu; r *= 1.2) {
        expect(around.near(r)).toBeGreaterThan(last);
        last = around.near(r);
      }
      // Everything the moons' scale covers lies inside the extent, the drawn Earth included.
      expect(around.extent).toBeGreaterThanOrEqual(layout.radius[earth]);
      expect(around.extent).toBeGreaterThanOrEqual(
        Math.hypot(layout.pos[m] - layout.pos[e], layout.pos[m + 1] - layout.pos[e + 1]),
      );
      // Far out, a ring as wide as Mars is distant passes through Mars as drawn.
      around.far(
        layout.abs[s] - layout.abs[e],
        layout.abs[s + 1] - layout.abs[e + 1],
        layout.abs[s + 2] - layout.abs[e + 2],
        out,
      );
      for (let c = 0; c < 3; c++) expect(out[c] + layout.pos[e + c]).toBeCloseTo(layout.pos[s + c], 9);

      // From the Moon, the ring at the Earth's distance passes through the Earth as drawn.
      const fromMoon = layout.surroundings(moon);
      const away = Math.hypot(layout.rel[m], layout.rel[m + 1], layout.rel[m + 2]);
      expect(fromMoon.reachAu).toBeGreaterThan(away);
      expect(fromMoon.near(away)).toBeCloseTo(
        Math.hypot(
          layout.pos[m] - layout.pos[e],
          layout.pos[m + 1] - layout.pos[e + 1],
          layout.pos[m + 2] - layout.pos[e + 2],
        ),
        9,
      );
    });
  }

  it('gives the primary no close surroundings: every ring round it is on the system map', () => {
    layout.update(jd, { distance: 1, size: 1 });
    const around = layout.surroundings(0);
    expect(around.reachAu).toBe(0);
    around.far(5, 0, 0, out);
    expect(out[0]).toBeCloseTo(layout.display(5), 9);
  });
});
