import { sol } from '../../data/sol';
import { meanMotion } from '../astro/kepler';
import type { Body, StarSystem } from '../astro/types';

// The three belt bodies the living Sol docks at, besides Ceres. Osculating
// elements and sizes from JPL's Small-Body Database (epoch JD 2461200.5,
// 2026-Jun-14); masses are GM / G. The explorer at / keeps its own Sol.
const EPOCH = 2461200.5;
const G_KM = 6.6743e-20; // km³ kg⁻¹ s⁻²

function asteroid(
  id: string,
  name: string,
  radiusKm: number,
  gm: number,
  [a, e, i, node, peri, m0]: [number, number, number, number, number, number],
  extra: Pick<Body, 'color' | 'color2' | 'rotationHours' | 'poleRaDec' | 'note'>,
): Body {
  return {
    id,
    name,
    kind: 'dwarf-planet',
    parentId: 'sun',
    radiusKm,
    massKg: gm / G_KM,
    look: 'rocky',
    orbit: { epochJd: EPOCH, a, e, i, node, peri, m0, n: meanMotion(a), plane: 'system', quality: 'elements' },
    ...extra,
  };
}

export const BELT_BODIES: Body[] = [
  asteroid('vesta', 'Vesta', 261.4, 17.2882844, [2.361365965, 0.0902037438, 7.143925545, 103.701293265, 151.468647822, 81.190156077], {
    color: '#9a958c',
    color2: '#6f6a62',
    rotationHours: 5.3421276322,
    poleRaDec: [309.0611, 42.232386],
    note: 'The second most massive asteroid; the Rheasilvia basin covers its south pole.',
  }),
  asteroid('pallas', 'Pallas', 256.5, 13.63, [2.769559011, 0.2307000996, 34.932793219, 172.886619336, 310.969916165, 254.249652174], {
    color: '#8c8f93',
    color2: '#65686c',
    rotationHours: 7.8132214,
    poleRaDec: [33, -3],
    note: 'A steeply inclined orbit keeps Pallas far from the belt lanes most of the year.',
  }),
  asteroid('psyche', 'Psyche', 111, 1.601, [2.925720466, 0.1349324738, 3.098749116, 149.975385931, 230.032678275, 79.769395053], {
    color: '#a39b8e',
    color2: '#7d7466',
    rotationHours: 4.196,
    note: 'A metal-rich asteroid, possibly the exposed core of a shattered protoplanet.',
  }),
];

/** Sol as the living Sol sees it: the bundled system plus the belt ports' bodies. */
export const livingSol: StarSystem = { ...sol, bodies: [...sol.bodies, ...BELT_BODIES] };
