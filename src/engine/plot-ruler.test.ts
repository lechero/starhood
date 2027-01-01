import { expect, it } from 'vitest';
import { AU_KM } from '../lib/astro/constants';
import { PLOT_LIMIT_KM, PLOT_OPEN_KM, plotRuler } from './plot-ruler';

const reaches = [1, 4, 5, 32, 128, 512, 2500, 10_000, PLOT_LIMIT_KM, 460_000, 5_000_000, PLOT_OPEN_KM];

it('puts her at the middle and the reach at the rim, with every range between in its order', () => {
  expect(PLOT_LIMIT_KM).toBe(25_000);
  expect(PLOT_OPEN_KM).toBe(AU_KM);
  for (const reach of reaches) {
    const ruler = plotRuler(reach);
    expect(ruler.share(0)).toBe(0);
    expect(ruler.share(reach)).toBeCloseTo(1, 9);
    let last = 0;
    for (let km = reach / 1e6; km < reach * 4; km *= 1.7) {
      expect(ruler.share(km)).toBeGreaterThan(last);
      last = ruler.share(km);
      expect(ruler.km(last) / km).toBeCloseTo(1, 6);
      expect(ruler.bend(km) * km).toBeCloseTo(last * ruler.sceneKm, 6);
    }
  }
});

it('is even up to the formation and for what is near her on any plot', () => {
  for (const reach of [1, 2.5, 4])
    for (const km of [0.1, 1, 3]) expect(plotRuler(reach).share(km)).toBeCloseTo(km / reach, 9);
  // On the widest plot at a world, ships of one wing keep their distances to within a few percent.
  const wide = plotRuler(PLOT_LIMIT_KM);
  expect(wide.share(8) / wide.share(4)).toBeGreaterThan(1.95);
});

it('gives the last decades the same room, so that ships a world apart are told apart', () => {
  const wide = plotRuler(PLOT_LIMIT_KM);
  const near = wide.share(5000) - wide.share(2500);
  const far = wide.share(20_000) - wide.share(10_000);
  expect(far / near).toBeGreaterThan(0.95);
  expect(far / near).toBeLessThan(1.1);
  // On an even scale all that is within a tenth of the reach would share a tenth of the plot.
  expect(wide.share(PLOT_LIMIT_KM / 10)).toBeGreaterThan(0.5);
});

it('bends little by little as it opens', () => {
  for (let reach = 1; reach < PLOT_OPEN_KM; reach *= 1.01) {
    const [a, b] = [plotRuler(reach), plotRuler(reach * 1.01)];
    expect(b.sceneKm).toBeGreaterThan(a.sceneKm);
    expect(b.sceneKm / a.sceneKm).toBeLessThan(1.011);
    for (const part of [0.01, 0.1, 0.5])
      expect(Math.abs(b.share(reach * part) - a.share(reach * part))).toBeLessThan(0.01);
  }
});
