/**
 * Sol, curated and bundled so the home view renders without a request.
 * The database is seeded from this same object (see src/server/db/client.ts).
 *
 * See docs/sol-orbits.md for epochs, fits, references and limitations.
 * - Planets and Pluto: JPL approximate elements and rates, 1800–2050.
 *   Earth represents the Earth–Moon barycentre, within 4,700 km of Earth.
 * - Planetary satellites, Charon and six small bodies: JPL Horizons.
 * - Other satellites: Holler et al. (2021) and Proudfoot et al. (2024).
 * - Radii, masses, poles, rotation: IAU WGCCRE report and NASA fact sheets.
 */
import { AU_KM, DAYS_PER_CENTURY, J2000, SECONDS_PER_DAY } from '../lib/astro/constants';
import { HELIOPAUSE_AU, SOL_OORT_INNER_AU, SOL_OORT_OUTER_AU } from '../lib/astro/stellar-shells';
import type { Body, BodyLook, Orbit, Region, StarSystem } from '../lib/astro/types';
import horizons from './horizons.json';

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
    source: 'JPL approximate orbits · 1800–2050',
  };
}

/** Compact 2000–2050 satellite fits and heliocentric osculating elements.
 * Convert the common 2027 Jan 1 TDB epoch to Explorer's UTC clock. Ignoring
 * the offset would move fast Phobos by almost a degree. */
function jplOrbit(id: keyof typeof horizons, plane: Orbit['plane']): Orbit {
  return {
    ...horizons[id],
    epochJd: 2461406.5 - 69.184 / SECONDS_PER_DAY,
    plane,
    quality: 'elements',
    source: 'rates' in horizons[id] ? 'JPL Horizons fit · 2000–2050' : 'JPL Horizons · Jan 2027 elements',
  };
}

const haumeaFit = {
  epochJd: 2454615,
  source: 'Proudfoot et al. (2024), Ragozzine & Brown (2009)',
};
const haumeaMoonNote = 'Haumea’s moons perturb each other. Positions away from the 2008 epoch are approximate.';

function distantMoon(
  fit: { epochJd: number; source: string },
  aKm: number, e: number, i: number, node: number, peri: number, m0: number, days: number,
): Orbit {
  return {
    ...fit, a: aKm / AU_KM, e, i, node, peri, m0, n: 360 / days, plane: 'system', quality: 'elements',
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
    {
      massKg: 8.681e25, pole: [257.311, -15.175], rot: -17.24, color2: '#97d3da', tempK: 76,
      note: 'The five large moons orbit near Uranus’s equator, almost perpendicular to the ecliptic.',
    },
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
    // IAU pole including the periodic term at the reference epoch of the moon fits.
    { massKg: 1.02413e26, pole: [299.5052, 42.9611], rot: 16.11, color2: '#3552bd', tempK: 72 },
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
    jplOrbit('ceres', 'system'),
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
    // The IAU publishes Pluto's positive spin pole. Store its antipode
    // because spinAxis already flips the north pole for a negative period.
    { massKg: 1.303e22, pole: [312.993, 6.163], rot: -153.2933, color2: '#8d6c56', tempK: 44 },
  ),
  body(
    'haumea',
    'Haumea',
    'dwarf-planet',
    'sun',
    780,
    'icy',
    '#e8e8e6',
    jplOrbit('haumea', 'system'),
    { massKg: 3.95244e21, pole: [282.9, -9.7], rot: 3.9155, color2: '#b9b9b6', note: 'Strongly elongated; the radius is a mean.' },
  ),
  body(
    'makemake',
    'Makemake',
    'dwarf-planet',
    'sun',
    715,
    'icy',
    '#cfa184',
    jplOrbit('makemake', 'system'),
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
    jplOrbit('eris', 'system'),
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
    jplOrbit('sedna', 'system'),
    {
      color2: '#873c29',
      note: 'Dwarf-planet candidate. Even at its closest, Sedna stays about 76 AU from the Sun.',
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
    jplOrbit('halley', 'system'),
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
    jplOrbit('moon', 'system'),
    { massKg: 7.342e22, pole: [269.9949, 66.5392], rot: 655.72, color2: '#7d7a75' },
  ),

  moon('phobos', 'Phobos', 'mars', 11.27, 'rocky', '#8c8076', jplOrbit('phobos', 'parent-equator')),
  moon('deimos', 'Deimos', 'mars', 6.2, 'rocky', '#9a8f84', jplOrbit('deimos', { poleRaDec: [316.6, 53.5] })),

  moon('io', 'Io', 'jupiter', 1821.6, 'rocky', '#e6d06a', jplOrbit('io', 'parent-equator'), {
    massKg: 8.9319e22,
    color2: '#c2853a',
  }),
  moon('europa', 'Europa', 'jupiter', 1560.8, 'icy', '#dcd0bb', jplOrbit('europa', 'parent-equator'), {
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
    jplOrbit('ganymede', 'parent-equator'),
    { massKg: 1.4819e23, color2: '#6d655c' },
  ),
  moon(
    'callisto',
    'Callisto',
    'jupiter',
    2410.3,
    'rocky',
    '#73665c',
    jplOrbit('callisto', 'parent-equator'),
    { massKg: 1.0759e23, color2: '#4a413a' },
  ),

  moon('mimas', 'Mimas', 'saturn', 198.2, 'icy', '#cbcbcb', jplOrbit('mimas', 'parent-equator')),
  moon(
    'enceladus',
    'Enceladus',
    'saturn',
    252.1,
    'icy',
    '#f3f6f8',
    jplOrbit('enceladus', 'parent-equator'),
  ),
  moon('tethys', 'Tethys', 'saturn', 531.1, 'icy', '#d8d8d8', jplOrbit('tethys', 'parent-equator')),
  moon('dione', 'Dione', 'saturn', 561.4, 'icy', '#d0d0d0', jplOrbit('dione', 'parent-equator')),
  moon('rhea', 'Rhea', 'saturn', 763.8, 'icy', '#c9c5be', jplOrbit('rhea', 'parent-equator')),
  moon('titan', 'Titan', 'saturn', 2574.7, 'cloudy', '#dba646', jplOrbit('titan', 'parent-equator'), {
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
    jplOrbit('iapetus', 'parent-equator'),
    { color2: '#3c332a' },
  ),

  moon('miranda', 'Miranda', 'uranus', 235.8, 'icy', '#b7b7b7', jplOrbit('miranda', 'parent-equator')),
  moon('ariel', 'Ariel', 'uranus', 578.9, 'icy', '#c6c2ba', jplOrbit('ariel', 'parent-equator')),
  moon('umbriel', 'Umbriel', 'uranus', 584.7, 'rocky', '#7c7874', jplOrbit('umbriel', 'parent-equator')),
  moon('titania', 'Titania', 'uranus', 788.9, 'icy', '#b2a79c', jplOrbit('titania', 'parent-equator')),
  moon('oberon', 'Oberon', 'uranus', 761.4, 'rocky', '#9e9188', jplOrbit('oberon', 'parent-equator')),

  moon('proteus', 'Proteus', 'neptune', 210, 'rocky', '#827c77', jplOrbit('proteus', 'parent-equator')),
  moon(
    'triton',
    'Triton',
    'neptune',
    1353.4,
    'icy',
    '#dac8bf',
    // Inclination above 90°: Triton orbits against Neptune's spin.
    jplOrbit('triton', 'parent-equator'),
    { massKg: 2.139e22, color2: '#a98f84', note: 'Retrograde orbit; probably a captured Kuiper belt object.' },
  ),

  moon('charon', 'Charon', 'pluto', 606, 'icy', '#9e9892', jplOrbit('charon', 'parent-equator'), {
    massKg: 1.586e21,
  }),
  moon(
    'dysnomia',
    'Dysnomia',
    'eris',
    307.5,
    'rocky',
    '#6d6d6d',
    // Holler et al., Table 2, combined solution rotated from equatorial to ecliptic J2000.
    distantMoon({ epochJd: 2453979, source: 'Holler et al. (2021)' },
      37_273, 0.0062, 61.5904, 139.1175, 159.4175, 178.78, 15.785899),
  ),
  // Proudfoot et al., Table 2 (HST-only), with approximate mean periods
  // from Ragozzine & Brown. Mutual perturbations limit long-term phase accuracy.
  moon(
    'hiiaka',
    'Hiʻiaka',
    'haumea',
    160,
    'icy',
    '#d7d7d7',
    distantMoon(haumeaFit, 49_371, 0.0542, 77.394, 13.11, 98.34, 154.53, 49.462),
    { note: haumeaMoonNote },
  ),
  moon(
    'namaka',
    'Namaka',
    'haumea',
    85,
    'icy',
    '#d2d2d2',
    distantMoon(haumeaFit, 25_506, 0.2179, 69.005, 23.725, 118.35, 185.19, 18.2783),
    { note: haumeaMoonNote },
  ),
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
