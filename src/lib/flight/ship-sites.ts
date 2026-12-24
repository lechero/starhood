import type { Material } from './ship-industry';

// What can be gathered round the world Aurora circles, without a flight to
// the belt. A local site is lean next to a belt lode, but it is close, and it
// renews. The places are real. What they hold is game balance (tier E) for
// the /ship save, in kilograms on the voyage clock.

export type SiteReach = 'surface' | 'orbit' | 'moons';
export type LocalSite = {
  id: string;
  world: string;
  name: string;
  note: string;
  material: Material;
  reserve: number;
  // Kilograms that become workable again each day.
  renew: number;
  // The share of a full lift that is worth keeping.
  grade: number;
  reach: SiteReach;
  // Nobody has charted it. A scout has to prove it first.
  hidden?: boolean;
};
// One way from an orbit of the world, for a craft on its stock drive.
export const siteLeg: Record<SiteReach, number> = { surface: 5400, orbit: 3600, moons: 14400 };
export const surveySeconds = 6 * 3600;
export const gatherSeconds = 5 * 3600;

type Entry = readonly [
  name: string,
  note: string,
  material: Material,
  reserve: number,
  grade: number,
  reach: SiteReach,
];
// The last entry of every world is the one a scout has to prove.
const charts: Record<string, readonly Entry[]> = {
  mercury: [
    ['Caloris rim', 'Metal-rich crust thrown up round the basin', 'metal', 2400, 0.5, 'surface'],
    ['Prokofiev ice', 'Ice in a polar crater the Sun never reaches', 'ice', 900, 0.4, 'surface'],
    ['Rachmaninoff vents', 'Old volcanic vents, sampled by nobody', 'pgm', 160, 0.12, 'surface'],
  ],
  venus: [
    ['Cloud deck', 'Water cracked from acid by skimming the cloud tops', 'hydrate', 1500, 0.4, 'orbit'],
    ['2013 ND15', 'A small body that shares the orbit of Venus', 'basalt', 1600, 0.5, 'moons'],
    ['Zoozve', 'A quasi-moon with an unread spectrum', 'metal', 1200, 0.45, 'moons'],
  ],
  earth: [
    ['Kessler drift', 'Dead satellites and spent stages, cut up for metal', 'metal', 1300, 0.4, 'orbit'],
    ['Kamoʻoalewa', 'A quasi-moon of lunar rock', 'basalt', 1800, 0.55, 'moons'],
    ['Pacific lift', 'Seawater hauled up from the equatorial platforms', 'ice', 1200, 0.45, 'surface'],
    ['Minimoon', 'A captured rock on a borrowed orbit', 'pgm', 120, 0.1, 'moons'],
  ],
  moon: [
    ['Shackleton cold trap', 'Polar ice in permanent shadow', 'ice', 2200, 0.55, 'surface'],
    ['Mare Tranquillitatis', 'Titanium-bearing mare basalt', 'basalt', 2600, 0.6, 'surface'],
    ['Aitken anomaly', 'Something dense under the south pole basin', 'metal', 1500, 0.5, 'surface'],
  ],
  mars: [
    ['Korolev crater', 'A crater filled with water ice', 'ice', 3000, 0.6, 'surface'],
    ['Phobos regolith', 'Loose rock on the inner moon', 'basalt', 2200, 0.55, 'moons'],
    ['Meridiani', 'Haematite beds, last visited by a rover', 'metal', 1700, 0.5, 'surface'],
  ],
  ceres: [
    ['Ahuna Mons', 'A mountain of frozen brine', 'ice', 3200, 0.6, 'surface'],
    ['Occator brine', 'Salts and bound water in the bright spots', 'hydrate', 1700, 0.5, 'surface'],
    ['Ernutet', 'Dark, organic-rich ground', 'metal', 700, 0.35, 'surface'],
  ],
  vesta: [
    ['Rheasilvia ejecta', 'Mantle rock from the great south basin', 'basalt', 3000, 0.65, 'surface'],
    ['Marcia dark beds', 'Hydrated clay left by an old impactor', 'hydrate', 1000, 0.4, 'surface'],
    ['Divalia trough', 'A fracture deep enough to reach metal', 'metal', 1500, 0.5, 'surface'],
  ],
  pallas: [
    ['Pallas highlands', 'Hydrated silicates at the surface', 'hydrate', 2200, 0.55, 'surface'],
    ['Family drift', 'Fragments that fly with Pallas', 'basalt', 1400, 0.45, 'moons'],
    ['Bright spot', 'Salts, or something better', 'pgm', 140, 0.12, 'surface'],
  ],
  psyche: [
    ['Panthia', 'Iron–nickel plains', 'metal', 3000, 0.65, 'surface'],
    ['Meroe rim', 'Rock mixed through the metal', 'basalt', 900, 0.4, 'surface'],
    ['Core exposure', 'The heart of a world, if the gravity map is right', 'pgm', 300, 0.18, 'surface'],
  ],
  jupiter: [
    ['Europa ice', 'Clean surface ice above the ocean', 'ice', 3400, 0.6, 'moons'],
    ['Himalia group', 'Dark captured asteroids', 'hydrate', 2000, 0.5, 'moons'],
    ['Io plume fall', 'Sulphur and heavy silicates off the volcanoes', 'metal', 1600, 0.45, 'moons'],
  ],
  saturn: [
    ['Ring B', 'Ice boulders, already broken up', 'ice', 4000, 0.7, 'orbit'],
    ['Phoebe', 'A captured body rich in bound water', 'hydrate', 2000, 0.5, 'moons'],
    ['Iapetus ridge', 'A mountain wall round the equator', 'basalt', 1800, 0.5, 'moons'],
  ],
  uranus: [
    ['Miranda scarps', 'Ice cliffs twenty kilometres high', 'ice', 2800, 0.6, 'moons'],
    ['Epsilon ring', 'Dark, carbon-coated boulders', 'hydrate', 1700, 0.45, 'orbit'],
    ['Umbriel', 'Dark ground with one bright ring', 'basalt', 1500, 0.45, 'moons'],
  ],
  neptune: [
    ['Triton plains', 'Nitrogen frost over water ice', 'ice', 3000, 0.6, 'moons'],
    ['Adams ring', 'Dust and clumped arcs', 'basalt', 1200, 0.4, 'orbit'],
    ['Nereid', 'A moon on a comet’s orbit', 'hydrate', 1800, 0.5, 'moons'],
  ],
};

const book = Object.fromEntries(
  Object.entries(charts).map(([world, entries]) => [
    world,
    entries.map(([name, note, material, reserve, grade, reach], i): LocalSite => ({
      id: world + '/' + i,
      world,
      name,
      note,
      material,
      reserve,
      // A worked-out site is worth another visit in a month or so.
      renew: Math.max(2, Math.round(reserve / 40)),
      grade,
      reach,
      hidden: i === entries.length - 1 || undefined,
    })),
  ]),
);
export const localSites = (world: string): readonly LocalSite[] => book[world] ?? [];
export const siteOf = (id: string) => localSites(id.split('/')[0]).find((site) => site.id === id);
