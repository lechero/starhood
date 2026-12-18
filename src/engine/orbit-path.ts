import { AU_KM, TAU } from '../lib/astro/constants';
import { elementsAt, perifocalBasis, pointAtE, type Vec3 } from '../lib/astro/kepler';
import type { Body } from '../lib/astro/types';

export function orbit(body: Body, jd: number) {
  const elements = elementsAt(body.orbit!, jd);
  const p: Vec3 = [0, 0, 0];
  const q: Vec3 = [0, 0, 0];
  perifocalBasis(elements, p, q);
  elements.a *= AU_KM;
  return Array.from({ length: 241 }, (_, i) => {
    const point: Vec3 = [0, 0, 0];
    pointAtE(elements, p, q, (i / 240) * TAU, point, 0);
    return point;
  });
}
