/**
 * Sol, curated and bundled so the home view renders without a request.
 * The database is seeded from this same object (see src/server/db/seed.ts).
 *
 * Sources
 * - Planets and Pluto: JPL "Approximate Positions of the Planets" (Standish),
 *   Keplerian elements at J2000 with rates, valid 1800–2050 AD.
 *   https://ssd.jpl.nasa.gov/planets/approx_pos.html
 *   The "Earth" row is the Earth–Moon barycentre; Earth is within 4,700 km of it.
 * - Moon: mean elements with precessing node and perigee (P. Schlyter,
 *   "Computing planetary positions"), good to a degree or two.
 * - Other moons: JPL planetary satellite mean elements (size, shape, period,
 *   inclination to the planet's equator). Phase along the orbit is illustrative.
 * - Dwarf planets and Halley: osculating elements as published by JPL SBDB,
 *   quoted to the precision shown. Approximate away from their epoch.
 * - Radii, masses, poles, rotation: IAU WGCCRE report and NASA fact sheets.
 */
import { AU_KM, DAYS_PER_CENTURY, J2000 } from '../lib/astro/constants';
import { meanMotion } from '../lib/astro/kepler';
import { HELIOPAUSE_AU, SOL_OORT_INNER_AU, SOL_OORT_OUTER_AU } from '../lib/astro/stellar-shells';
import type { Body, BodyLook, Orbit, Region, StarSystem } from '../lib/astro/types';

/** JPL table row: elements at J2000, then their rates per Julian century. */
function jpl(
  a: number,
  e: number,
  i: number,
  L: number,
  lonPeri: number,
  node: number,
  da: number,
  de: number,
  di: number,
  dL: number,
  dLonPeri: number,
  dNode: number,
): Orbit {
  return {
    epochJd: J2000,
    a,
    e,
    i,
    node,
    peri: lonPeri - node,
    m0: L - lonPeri,
    n: (dL - dLonPeri) / DAYS_PER_CENTURY,
    rates: { a: da, e: de, i: di, node: dNode, peri: dLonPeri - dNode },
    plane: 'system',
    quality: 'elements',
  };
}

/** Osculating heliocentric elements at an epoch; mean motion from Kepler's third law. */
function helio(
  epochJd: number,
  a: number,
  e: number,
  i: number,
  node: number,
  peri: number,
  m0: number,
): Orbit {
  return { epochJd, a, e, i, node, peri, m0, n: meanMotion(a), plane: 'system', quality: 'elements' };
}

/** Three repeatable pseudo-random angles from a name, for orbits whose phase we do not have. */
function anglesFor(id: string): [number, number, number] {
  let h = 2166136261;
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  return [next() * 360, next() * 360, next() * 360];
}

/** A moon from mean elements: distance in km, period in days, inclination to the parent's equator. */
function satellite(
  id: string,
  aKm: number,
  e: number,
  i: number,
  periodDays: number,
  plane: Orbit['plane'] = 'parent-equator',
): Orbit {
  const [node, peri, m0] = anglesFor(id);
  return {
    epochJd: J2000,
    a: aKm / AU_KM,
    e,
    i,
    node,
    peri,
    m0,
    n: 360 / periodDays,
    plane,
    quality: 'phase-illustrative',
  };
}

interface Extra {
  massKg?: number;
  pole?: [number, number];
  rot?: number;
  color2?: string;
  rings?: Body['rings'];
  tempK?: number;
  spectralType?: string;
  note?: string;
}

function body(
  id: string,
  name: string,
  kind: Body['kind'],
  parentId: string | null,
  radiusKm: number,
  look: BodyLook,
  color: string,
  orbit: Orbit | undefined,
  extra: Extra = {},
): Body {
  return {
    id,
    name,
    kind,
    parentId,
    radiusKm,
    look,
    color,
    orbit,
    massKg: extra.massKg,
    poleRaDec: extra.pole,
    rotationHours: extra.rot,
    color2: extra.color2,
    rings: extra.rings,
    tempK: extra.tempK,
    spectralType: extra.spectralType,
    note: extra.note,
  };
}

const moon = (
  id: string,
  name: string,
  parentId: string,
  radiusKm: number,
  look: BodyLook,
  color: string,
  orbit: Orbit,
  extra: Extra = {},
) => body(id, name, 'moon', parentId, radiusKm, look, color, orbit, extra);

const bodies: Body[] = [
  body('sun', 'Sun', 'star', null, 695_700, 'star', '#ffe9bd', undefined, {
    massKg: 1.98847e30,
    pole: [286.13, 63.87],
    rot: 609.12,
    tempK: 5772,
    spectralType: 'G2V',
  }),

  // ── Planets ────────────────────────────────────────────────────────────
  body(
    'mercury',
    'Mercury',
    'planet',
    'sun',
    2439.7,
    'rocky',
    '#9c948c',
    jpl(
      0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593,
      0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081,
    ),
    { massKg: 3.3011e23, pole: [281.01, 61.41], rot: 1407.6, color2: '#6b645d', tempK: 440 },
  ),
  body(
    'venus',
    'Venus',
    'planet',
    'sun',
    6051.8,
    'cloudy',
    '#e6c68f',
    jpl(
      0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255,
      0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418,
    ),
    { massKg: 4.8675e24, pole: [272.76, 67.16], rot: -5832.5, color2: '#c79b5f', tempK: 737 },
  ),
  body(
    'earth',
    'Earth',
    'planet',
    'sun',
    6371.0,
    'terra',
    '#2c66ad',
    jpl(
      1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0,
      0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0,
    ),
    { massKg: 5.97237e24, pole: [0, 90], rot: 23.9345, color2: '#5c8f4b', tempK: 288 },
  ),
  body(
    'mars',
    'Mars',
    'planet',
    'sun',
    3389.5,
    'rocky',
    '#c66242',
    jpl(
      1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891,
      0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343,
    ),
    { massKg: 6.4171e23, pole: [317.681, 52.887], rot: 24.6229, color2: '#8c4530', tempK: 210 },
  ),
  body(
    'jupiter',
    'Jupiter',
    'planet',
    'sun',
    69_911,
    'banded',
    '#d6bb94',
    jpl(
      5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909,
      -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106,
    ),
    { massKg: 1.8982e27, pole: [268.057, 64.495], rot: 9.925, color2: '#9a6b4b', tempK: 165 },
  ),
  body(
    'saturn',
    'Saturn',
    'planet',
    'sun',
    58_232,
    'banded',
    '#e6d3a3',
    jpl(
      9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448,
      -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794,
    ),
    {
      massKg: 5.6834e26,
      pole: [40.589, 83.537],
      rot: 10.656,
      color2: '#c4a876',
      rings: { innerKm: 74_500, outerKm: 136_780 },
      tempK: 134,
    },
  ),
  body(
    'uranus',
    'Uranus',
    'planet',
    'sun',
    25_362,
    'banded',
    '#a9e0e4',
    jpl(
      19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503,
      -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589,
    ),
    { massKg: 8.681e25, pole: [257.311, -15.175], rot: -17.24, color2: '#97d3da', tempK: 76 },
  ),
  body(
    'neptune',
    'Neptune',
    'planet',
    'sun',
    24_622,
    'banded',
    '#4268dc',
    jpl(
      30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574,
      0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664,
    ),
    { massKg: 1.02413e26, pole: [299.36, 43.46], rot: 16.11, color2: '#3552bd', tempK: 72 },
  ),

  // ── Dwarf planets and other small bodies ───────────────────────────────
  body(
    'ceres',
    'Ceres',
    'dwarf-planet',
    'sun',
    469.7,
    'rocky',
    '#908c85',
    helio(2459600.5, 2.766, 0.0785, 10.59, 80.27, 73.64, 291.4),
    { massKg: 9.3835e20, pole: [291.42, 66.76], rot: 9.074, color2: '#6a665f' },
  ),
  body(
    'pluto',
    'Pluto',
    'dwarf-planet',
    'sun',
    1188.3,
    'icy',
    '#d2b9a0',
    jpl(
      39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684,
      -0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482,
    ),
    { massKg: 1.303e22, pole: [132.993, -6.163], rot: -153.2928, color2: '#8d6c56', tempK: 44 },
  ),
  body(
    'haumea',
    'Haumea',
    'dwarf-planet',
    'sun',
    780,
    'icy',
    '#e8e8e6',
    helio(2459200.5, 43.116, 0.19642, 28.214, 122.167, 239.041, 217.77),
    { massKg: 4.006e21, rot: 3.9155, color2: '#b9b9b6', note: 'Strongly elongated; the radius is a mean.' },
  ),
  body(
    'makemake',
    'Makemake',
    'dwarf-planet',
    'sun',
    715,
    'icy',
    '#cfa184',
    helio(2458900.5, 45.43, 0.16126, 28.984, 79.62, 294.834, 165.514),
    { massKg: 3.1e21, rot: 22.83, color2: '#a37458' },
  ),
  body(
    'eris',
    'Eris',
    'dwarf-planet',
    'sun',
    1163,
    'icy',
    '#ecece8',
    helio(2459000.5, 67.864, 0.43607, 44.04, 35.951, 151.639, 205.989),
    { massKg: 1.6466e22, rot: 378.9, color2: '#c3c3be' },
  ),
  body(
    'sedna',
    'Sedna',
    'dwarf-planet',
    'sun',
    500,
    'rocky',
    '#b8573d',
    helio(2458900.5, 506, 0.8496, 11.93, 144.25, 311.35, 358.1),
    {
      color2: '#873c29',
      note: 'Dwarf-planet candidate. Its orbit runs from 76 AU out to about 940 AU, far beyond the Kuiper belt.',
    },
  ),
  body(
    'halley',
    "Halley's Comet",
    'comet',
    'sun',
    5.5,
    'rocky',
    '#86d8cb',
    // Perihelion passage of 9 February 1986.
    helio(2446470.96, 17.834, 0.96714, 162.26, 58.42, 111.33, 0),
    { rot: 52.8, color2: '#4f8f86', note: 'Retrograde orbit. Next perihelion in mid-2061.' },
  ),

  // ── Moons ──────────────────────────────────────────────────────────────
  moon(
    'moon',
    'Moon',
    'earth',
    1737.4,
    'rocky',
    '#bcb8b1',
    {
      // Geocentric, ecliptic of date; node regresses in 18.6 yr, perigee advances in 8.85 yr.
      epochJd: 2451543.5,
      a: (60.2666 * 6378.14) / AU_KM,
      e: 0.0549,
      i: 5.1454,
      node: 125.1228,
      peri: 318.0634,
      m0: 115.3654,
      n: 13.0649929509,
      rates: { node: -0.0529538083 * DAYS_PER_CENTURY, peri: 0.1643573223 * DAYS_PER_CENTURY },
      plane: 'system',
      quality: 'elements',
    },
    { massKg: 7.342e22, pole: [269.9949, 66.5392], rot: 655.72, color2: '#7d7a75' },
  ),

  moon('phobos', 'Phobos', 'mars', 11.27, 'rocky', '#8c8076', satellite('phobos', 9376, 0.0151, 1.075, 0.31891)),
  moon('deimos', 'Deimos', 'mars', 6.2, 'rocky', '#9a8f84', satellite('deimos', 23_463.2, 0.00033, 1.788, 1.26244)),

  moon('io', 'Io', 'jupiter', 1821.6, 'rocky', '#e6d06a', satellite('io', 421_800, 0.0041, 0.036, 1.769138), {
    massKg: 8.9319e22,
    color2: '#c2853a',
  }),
  moon('europa', 'Europa', 'jupiter', 1560.8, 'icy', '#dcd0bb', satellite('europa', 671_100, 0.0094, 0.466, 3.551181), {
    massKg: 4.7998e22,
    color2: '#a98f70',
  }),
  moon(
    'ganymede',
    'Ganymede',
    'jupiter',
    2634.1,
    'rocky',
    '#aaa196',
    satellite('ganymede', 1_070_400, 0.0013, 0.177, 7.154553),
    { massKg: 1.4819e23, color2: '#6d655c' },
  ),
  moon(
    'callisto',
    'Callisto',
    'jupiter',
    2410.3,
    'rocky',
    '#73665c',
    satellite('callisto', 1_882_700, 0.0074, 0.192, 16.689017),
    { massKg: 1.0759e23, color2: '#4a413a' },
  ),

  moon('mimas', 'Mimas', 'saturn', 198.2, 'icy', '#cbcbcb', satellite('mimas', 185_539, 0.0196, 1.574, 0.942422)),
  moon(
    'enceladus',
    'Enceladus',
    'saturn',
    252.1,
    'icy',
    '#f3f6f8',
    satellite('enceladus', 238_042, 0.0047, 0.009, 1.370218),
  ),
  moon('tethys', 'Tethys', 'saturn', 531.1, 'icy', '#d8d8d8', satellite('tethys', 294_672, 0.0001, 1.091, 1.887802)),
  moon('dione', 'Dione', 'saturn', 561.4, 'icy', '#d0d0d0', satellite('dione', 377_415, 0.0022, 0.028, 2.736915)),
  moon('rhea', 'Rhea', 'saturn', 763.8, 'icy', '#c9c5be', satellite('rhea', 527_068, 0.001, 0.333, 4.518212)),
  moon('titan', 'Titan', 'saturn', 2574.7, 'cloudy', '#dba646', satellite('titan', 1_221_865, 0.0288, 0.306, 15.945421), {
    massKg: 1.3452e23,
    color2: '#b57f2c',
  }),
  moon(
    'iapetus',
    'Iapetus',
    'saturn',
    734.5,
    'rocky',
    '#a89a85',
    satellite('iapetus', 3_560_854, 0.0293, 15.47, 79.33),
    { color2: '#3c332a' },
  ),

  moon('miranda', 'Miranda', 'uranus', 235.8, 'icy', '#b7b7b7', satellite('miranda', 129_900, 0.0013, 4.338, 1.413479)),
  moon('ariel', 'Ariel', 'uranus', 578.9, 'icy', '#c6c2ba', satellite('ariel', 190_900, 0.0012, 0.041, 2.520379)),
  moon('umbriel', 'Umbriel', 'uranus', 584.7, 'rocky', '#7c7874', satellite('umbriel', 266_000, 0.0039, 0.128, 4.144176)),
  moon('titania', 'Titania', 'uranus', 788.9, 'icy', '#b2a79c', satellite('titania', 436_300, 0.0011, 0.079, 8.705867)),
  moon('oberon', 'Oberon', 'uranus', 761.4, 'rocky', '#9e9188', satellite('oberon', 583_500, 0.0014, 0.068, 13.463234)),

  moon('proteus', 'Proteus', 'neptune', 210, 'rocky', '#827c77', satellite('proteus', 117_646, 0.0005, 0.075, 1.122315)),
  moon(
    'triton',
    'Triton',
    'neptune',
    1353.4,
    'icy',
    '#dac8bf',
    // Inclination above 90°: Triton orbits against Neptune's spin.
    satellite('triton', 354_759, 0.000016, 156.865, 5.876854),
    { massKg: 2.139e22, color2: '#a98f84', note: 'Retrograde orbit; probably a captured Kuiper belt object.' },
  ),

  moon('charon', 'Charon', 'pluto', 606, 'icy', '#9e9892', satellite('charon', 19_591, 0.0002, 0.08, 6.387221), {
    massKg: 1.586e21,
  }),
  moon(
    'dysnomia',
    'Dysnomia',
    'eris',
    307.5,
    'rocky',
    '#6d6d6d',
    satellite('dysnomia', 37_273, 0.0062, 61.6, 15.785899, 'system'),
  ),
  moon(
    'hiiaka',
    'Hiʻiaka',
    'haumea',
    160,
    'icy',
    '#d7d7d7',
    satellite('hiiaka', 49_880, 0.0513, 126.36, 49.462, 'system'),
  ),
  moon('namaka', 'Namaka', 'haumea', 85, 'icy', '#d2d2d2', satellite('namaka', 25_657, 0.249, 113.0, 18.2783, 'system')),
];

const regions: Region[] = [
  {
    id: 'asteroid-belt',
    name: 'Asteroid belt',
    kind: 'belt',
    innerAu: 2.06,
    outerAu: 3.27,
    spreadDeg: 9,
    particles: 2600,
    color: '#9a8f7d',
    note: 'Bounded by the 4:1 and 2:1 orbital resonances with Jupiter.',
  },
  {
    id: 'kuiper-belt',
    name: 'Kuiper belt',
    kind: 'belt',
    innerAu: 30,
    outerAu: 50,
    spreadDeg: 10,
    particles: 5200,
    color: '#7f97b3',
    note: 'From Neptune’s orbit to the "Kuiper cliff" near 50 AU.',
  },
  {
    id: 'heliopause',
    name: 'Heliopause',
    kind: 'boundary',
    innerAu: HELIOPAUSE_AU,
    outerAu: HELIOPAUSE_AU,
    particles: 0,
    color: '#6f7bd9',
    note: 'Where the solar wind gives way to interstellar space. Voyager 1 crossed it at 121 AU.',
  },
  {
    id: 'oort-cloud',
    name: 'Oort cloud',
    kind: 'shell',
    innerAu: SOL_OORT_INNER_AU,
    outerAu: SOL_OORT_OUTER_AU,
    particles: 14_000,
    color: '#8fa6bf',
    note: 'Inferred from long-period comets, never observed directly. Edges are estimates: roughly 2,000 to 100,000 AU.',
  },
];

export const sol: StarSystem = {
  id: 'sol',
  name: 'Sol',
  bodies,
  regions,
  raDeg: 0,
  decDeg: 0,
  distancePc: 0,
  starCount: 1,
  source: {
    id: 'builtin',
    name: 'JPL Solar System Dynamics, IAU WGCCRE',
    url: 'https://ssd.jpl.nasa.gov/planets/approx_pos.html',
  },
};

/** How Sol is first framed, and the jumps offered from there (true radius, AU). */
export const solView = {
  frameAu: 14,
  presets: [
    { label: 'Inner planets', au: 1.8 },
    { label: 'Planets', au: 32 },
    { label: 'Kuiper belt', au: 55 },
    { label: 'Heliopause', au: HELIOPAUSE_AU, shell: 'currentSheet' as const },
    { label: 'Oort cloud', au: 110_000 },
  ],
};
