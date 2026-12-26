/**
 * Places in the Milky Way worth finding on a map: where they are in the sky,
 * how far, and how that distance is known. See docs/galaxy.md.
 *
 * Positions are galactic longitude and latitude in degrees and a distance
 * from the Sun in parsecs. Sources, by the short names used below:
 * - HR23: Hunt & Reffert 2023, A&A 673, A114. Star clusters in Gaia DR3.
 * - Z20, Z21: Zucker et al. 2020 (A&A 633, A51) and 2021 (ApJ 919, 35).
 *   Distances to dust clouds from the reddening of the stars behind them.
 * - R19: Reid et al. 2019, ApJ 885, 131. Maser parallaxes by radio interferometry.
 * - dZ99: de Zeeuw et al. 1999, AJ 117, 354. Nearby OB associations in Hipparcos.
 * - HIP: van Leeuwen 2007, the Hipparcos re-reduction.
 * - BJ21: Bailer-Jones et al. 2021, distances from Gaia EDR3 parallaxes.
 * - B21: Baumgardt & Vasiliev 2021, MNRAS 505, 5957. Globular clusters.
 * - LVDB: Pace 2024, the Local Volume Database of dwarf galaxies.
 */

export type LandmarkKind =
  | 'star'
  | 'cluster'
  | 'association'
  | 'cloud'
  | 'nebula'
  | 'remnant'
  | 'planetary'
  | 'black-hole'
  | 'maser'
  | 'globular'
  | 'satellite'
  | 'survey';

/** How far out a landmark belongs, which decides the zoom levels it is named at. */
export type LandmarkTier = 'near' | 'arm' | 'arms' | 'centre' | 'halo' | 'satellite';

export interface Landmark {
  id: string;
  name: string;
  kind: LandmarkKind;
  /** Galactic longitude, degrees. */
  l: number;
  /** Galactic latitude, degrees. */
  b: number;
  /** Distance from the Sun, parsecs. */
  pc: number;
  /** Across, parsecs. For a galaxy or globular cluster, the diameter that holds half its light. */
  sizePc?: number;
  tier: LandmarkTier;
  /** Lower is named first within its tier. */
  rank: number;
  /** Which part of the Galaxy it belongs to. */
  part: string;
  note: string;
  /** Where the distance comes from. */
  source: string;
  /** Set when published distances disagree by more than their errors: what the range is. */
  contested?: string;
}

export const KIND_LABEL: Record<LandmarkKind, string> = {
  star: 'Star',
  cluster: 'Open cluster',
  association: 'OB association',
  cloud: 'Molecular cloud',
  nebula: 'Emission nebula',
  remnant: 'Supernova remnant',
  planetary: 'Planetary nebula',
  'black-hole': 'Black hole',
  maser: 'Star-forming region',
  globular: 'Globular cluster',
  satellite: 'Satellite galaxy',
  survey: 'Planet survey',
};

export const KIND_COLOR: Record<LandmarkKind, string> = {
  star: '#ffe2b0',
  cluster: '#a9d3ff',
  association: '#8fc2ff',
  cloud: '#d2a87c',
  nebula: '#ff7f9f',
  remnant: '#7cecd2',
  planetary: '#7cecd2',
  'black-hole': '#ffffff',
  maser: '#ff9a7a',
  globular: '#ffd98a',
  satellite: '#d9cbff',
  survey: '#7ce0ff',
};

/** View radius, light years, between which each tier's landmarks are shown. */
export const TIER_WINDOW: Record<LandmarkTier, [number, number]> = {
  near: [110, 4200],
  arm: [800, 24_000],
  arms: [3200, 42_000],
  centre: [5500, Infinity],
  halo: [9000, Infinity],
  satellite: [28_000, Infinity],
};

export const TIER_LABEL: Record<LandmarkTier, string> = {
  near: 'Around the Local Bubble',
  arm: 'Orion Arm',
  arms: 'Neighbouring arms',
  centre: 'Galactic Centre',
  halo: 'Globular clusters',
  satellite: 'Satellite galaxies',
};

type Row = [
  id: string,
  name: string,
  kind: LandmarkKind,
  l: number,
  b: number,
  pc: number,
  rank: number,
  part: string,
  note: string,
  source: string,
  more?: { sizePc?: number; contested?: string },
];

const rows = (tier: LandmarkTier, list: Row[]): Landmark[] =>
  list.map(([id, name, kind, l, b, pc, rank, part, note, source, more]) => ({
    id,
    name,
    kind,
    l,
    b,
    pc,
    tier,
    rank,
    part,
    note,
    source,
    ...more,
  }));

export const LANDMARKS: Landmark[] = [
  ...rows('near', [
    ['hyades', 'Hyades', 'cluster', 179.87, -22.22, 47.2, 1, 'Inside the Local Bubble', 'The nearest open cluster: a few hundred stars about 600 million years old.', 'HR23', { sizePc: 6.9 }],
    ['pleiades', 'Pleiades', 'cluster', 166.52, -23.57, 134.8, 0, 'Near the wall of the Local Bubble', 'Hot blue stars about 100 million years old, passing through a patch of dust that scatters their light.', 'HR23', { sizePc: 5.4 }],
    ['coma', 'Coma Berenices cluster', 'cluster', 217.97, 83.85, 85.3, 7, 'Inside the Local Bubble', 'Close to the north Galactic pole: it marks the way straight up out of the disc.', 'HR23', { sizePc: 7.5 }],
    ['beehive', 'Beehive Cluster', 'cluster', 205.92, 32.47, 183.5, 6, 'Orion Arm', 'About a thousand stars, as old as the Hyades and moving the same way.', 'HR23', { sizePc: 6.5 }],
    ['alpha-persei', 'Alpha Persei cluster', 'cluster', 147.12, -6.39, 173.6, 9, 'Orion Arm', 'A young cluster around the supergiant Mirfak.', 'HR23', { sizePc: 8.4 }],
    ['ic-2602', 'Southern Pleiades', 'cluster', 289.69, -4.85, 150.6, 10, 'Orion Arm', 'IC 2602, a young cluster beside the Lower Centaurus–Crux association.', 'HR23', { sizePc: 5.9 }],
    ['upper-scorpius', 'Upper Scorpius', 'association', 351.1, 19.4, 145, 3, 'Scorpius–Centaurus, on the bubble’s shell', 'The youngest part of the nearest group of massive stars. Antares belongs to it.', 'dZ99', { sizePc: 35 }],
    ['upper-centaurus-lupus', 'Upper Centaurus–Lupus', 'association', 330.6, 13.2, 140, 4, 'Scorpius–Centaurus', 'Supernovae here and in Lower Centaurus–Crux blew the Local Bubble, starting about 14 million years ago.', 'dZ99', { sizePc: 65 }],
    ['lower-centaurus-crux', 'Lower Centaurus–Crux', 'association', 301.0, 6.2, 118, 8, 'Scorpius–Centaurus', 'The nearest part of the Scorpius–Centaurus association.', 'dZ99', { sizePc: 50 }],
    ['taurus-cloud', 'Taurus Molecular Cloud', 'cloud', 172.6, -15.6, 148, 2, 'Surface of the Local Bubble', 'The nearest large nursery of Sun-like stars.', 'Z21', { sizePc: 79 }],
    ['rho-ophiuchi', 'Rho Ophiuchi cloud', 'cloud', 353.2, 16.6, 137.3, 5, 'Surface of the Local Bubble', 'Dark dust and newborn stars beside Antares.', 'Ortiz-León et al. 2017, radio parallaxes'],
    ['corona-australis', 'Corona Australis cloud', 'cloud', 359.9, -19.6, 155, 13, 'Surface of the Local Bubble', 'A small cloud well below the plane, forming a handful of stars.', 'Z20'],
    ['lupus-clouds', 'Lupus clouds', 'cloud', 341.0, 11.9, 165, 14, 'Surface of the Local Bubble', 'A chain of dark clouds forming low-mass stars.', 'Z21', { sizePc: 80 }],
    ['chamaeleon', 'Chamaeleon clouds', 'cloud', 299.0, -15.9, 183, 15, 'Surface of the Local Bubble', 'Three dark clouds near the south celestial pole.', 'Z21', { sizePc: 68 }],
    ['perseus-cloud', 'Perseus Molecular Cloud', 'cloud', 158.9, -20.2, 295, 11, 'Radcliffe Wave', 'Just outside the Local Bubble, on a shell of its own that it shares with Taurus.', 'Z21', { sizePc: 57 }],
    ['betelgeuse', 'Betelgeuse', 'star', 199.787, -8.959, 168, 3, 'Orion Arm', 'A red supergiant near the end of its life.', 'Joyce et al. 2020', { contested: 'Measured between 150 and 220 pc.' }],
    ['rigel', 'Rigel', 'star', 209.241, -25.245, 265, 12, 'Orion Arm', 'A blue supergiant, the brightest star of Orion.', 'HIP'],
    ['antares', 'Antares', 'star', 351.947, 15.064, 170, 6, 'Upper Scorpius', 'A red supergiant in the Upper Scorpius association.', 'HIP'],
    ['spica', 'Spica', 'star', 316.113, 50.845, 76.6, 16, 'Solar neighbourhood', 'Two hot blue stars in a four-day orbit.', 'HIP'],
    ['canopus', 'Canopus', 'star', 261.212, -25.292, 94.8, 9, 'Solar neighbourhood', 'The second brightest star in the night sky.', 'HIP'],
    ['polaris', 'Polaris', 'star', 123.28, 26.461, 132.6, 10, 'Solar neighbourhood', 'The pole star: the nearest Cepheid, the kind of star that distances to other galaxies are built on.', 'HIP'],
    ['helix', 'Helix Nebula', 'planetary', 36.161, -57.119, 198.6, 17, 'Solar neighbourhood', 'The shell a Sun-like star threw off as it died: one of the nearest.', 'BJ21'],
    ['vela-remnant', 'Vela supernova remnant', 'remnant', 263.94, -3.37, 287, 12, 'Orion Arm', 'A star that exploded about 11,000 years ago. A pulsar spins at its centre.', 'Dodson et al. 2003, pulsar parallax', { sizePc: 21 }],
  ]),
  ...rows('arm', [
    ['orion-nebula', 'Orion Nebula', 'nebula', 209.01, -19.39, 413, 0, 'Orion Arm · Radcliffe Wave', 'The nearest place where massive stars are being born.', 'R19', { sizePc: 7 }],
    ['monoceros-r2', 'Monoceros R2', 'cloud', 213.7, -12.6, 871, 9, 'Orion Arm · Radcliffe Wave', 'A star-forming cloud well below the plane, on the Radcliffe Wave.', 'R19'],
    ['rosette', 'Rosette Nebula', 'nebula', 206.32, -2.07, 1415, 3, 'Outer edge of the Orion Arm', 'A hollow nebula blown open by the young cluster at its heart.', 'HR23', { sizePc: 41 }],
    ['california', 'California Nebula', 'nebula', 160.1, -12.3, 454, 11, 'Orion Arm', 'The lit edge of a cloud as massive as Orion’s that forms far fewer stars.', 'Z20', { sizePc: 42 }],
    ['north-america', 'North America Nebula', 'nebula', 85.5, -1.0, 810, 4, 'Orion Arm · Radcliffe Wave', 'A glowing cloud shaped like the continent, next to Deneb in the sky.', 'Z20', { sizePc: 57 }],
    ['cygnus-x', 'Cygnus X', 'nebula', 79.6, 1.2, 1400, 1, 'Orion Arm · Radcliffe Wave', 'One of the largest star-forming complexes near the Sun, where the view runs straight down the arm.', 'Rygl et al. 2012, maser parallaxes', { contested: 'Masers give 1,400 pc; dust in front of it gives about 1,200.' }],
    ['veil', 'Veil Nebula', 'remnant', 73.98, -8.56, 725, 8, 'Orion Arm', 'The Cygnus Loop: the expanding shell of a supernova about 20,000 years old.', 'Fesen et al. 2021', { sizePc: 37 }],
    ['gum', 'Gum Nebula', 'nebula', 258, -2, 425, 5, 'Orion Arm', 'A faint shell covering 36° of the southern sky, probably the work of old supernovae.', 'No direct measurement', { sizePc: 260, contested: 'Estimates run from 290 to 800 pc.' }],
    ['cepheus-flare', 'Cepheus Flare', 'cloud', 112.1, 15.9, 345, 10, 'Orion Arm · Radcliffe Wave', 'Clouds standing high above the plane, at a crest of the Radcliffe Wave.', 'Z21', { sizePc: 52 }],
    ['ic-1396', 'Elephant’s Trunk Nebula', 'nebula', 99.3, 3.7, 906, 12, 'Orion Arm', 'IC 1396, a nebula lit by the Cepheus OB2 association.', 'HR23', { sizePc: 45 }],
    ['canis-major-ob1', 'Canis Major OB1', 'association', 224.4, -0.5, 1264, 13, 'Orion Arm · Radcliffe Wave', 'The far end of the Radcliffe Wave.', 'Z20'],
    ['ring', 'Ring Nebula', 'planetary', 63.17, 13.978, 783, 14, 'Orion Arm', 'The shell of a dying Sun-like star, seen down its axis.', 'BJ21'],
    ['dumbbell', 'Dumbbell Nebula', 'planetary', 60.836, -3.696, 387, 15, 'Orion Arm', 'The first planetary nebula ever found, in 1764.', 'BJ21'],
    ['cygnus-x-1', 'Cygnus X-1', 'black-hole', 71.335, 3.067, 2220, 6, 'Orion Arm', 'The first black hole identified: 21 times the Sun’s mass, pulling gas off a blue supergiant.', 'Miller-Jones et al. 2021, radio parallax'],
    ['vy-canis-majoris', 'VY Canis Majoris', 'star', 239.353, -5.065, 1170, 16, 'Orion Arm', 'A red hypergiant, among the largest stars known.', 'R19'],
    ['deneb', 'Deneb', 'star', 84.285, 1.998, 800, 7, 'Orion Arm', 'The most distant of the sky’s brightest stars, a white supergiant.', 'Commonly adopted value', { contested: 'Hipparcos gives 430 pc; most studies of the star itself give about 800.' }],
    ['kepler-field', 'Kepler field', 'survey', 76.34, 12.96, 783, 2, 'Along the Orion Arm', 'Kepler watched this patch for four years. The stars it found planets around are mostly 400 to 1,300 pc away.', 'NASA Exoplanet Archive: median of 1,971 host stars'],
  ]),
  ...rows('arms', [
    ['lagoon', 'Lagoon Nebula', 'nebula', 6.06, -1.32, 1230, 3, 'Sagittarius Arm', 'A bright nebula in the next arm inward, visible to the naked eye.', 'HR23', { sizePc: 33 }],
    ['eagle', 'Eagle Nebula', 'nebula', 16.96, 0.82, 1698, 1, 'Sagittarius Arm', 'Home of the Pillars of Creation.', 'HR23', { sizePc: 45 }],
    ['omega-nebula', 'Omega Nebula', 'nebula', 15.03, -0.68, 2004, 9, 'Sagittarius Arm', 'M17, one of the brightest star-forming regions in the sky.', 'R19', { contested: 'Masers give 2,000 pc; Gaia stars 1,600 to 1,700.' }],
    ['carina', 'Carina Nebula', 'nebula', 287.6, -0.64, 2350, 0, 'Sagittarius–Carina Arm', 'A vast nebula around Eta Carinae, a star 100 times the Sun’s mass that nearly destroyed itself in the 1840s.', 'Shull et al. 2021'],
    ['ngc-3603', 'NGC 3603', 'cluster', 291.62, -0.52, 7000, 10, 'Carina Arm, far side', 'A dense cluster of very massive young stars.', 'HR23 and others', { contested: 'Estimates run from 6,300 to 8,200 pc.' }],
    ['jewel-box', 'Jewel Box', 'cluster', 303.21, 2.5, 1978, 12, 'Sagittarius–Carina Arm', 'A young cluster beside the Southern Cross.', 'HR23', { sizePc: 4.2 }],
    ['wild-duck', 'Wild Duck Cluster', 'cluster', 27.3, -2.77, 2233, 13, 'Sagittarius Arm', 'M11, one of the richest open clusters known.', 'HR23', { sizePc: 4.9 }],
    ['westerlund-1', 'Westerlund 1', 'cluster', 339.549, -0.404, 4230, 7, 'Norma or Scutum–Centaurus Arm', 'Among the most massive young clusters in the Galaxy, hidden behind dust.', 'Negueruela et al. 2022', { contested: 'Measured between 2,800 and 4,200 pc.' }],
    ['westerlund-2', 'Westerlund 2', 'cluster', 284.27, -0.33, 4533, 14, 'Carina Arm', 'A compact cluster about two million years old.', 'HR23', { sizePc: 1.8 }],
    ['w43', 'W43', 'maser', 30.7, 0.0, 5490, 6, 'Scutum–Centaurus Arm, at the end of the bar', 'A burst of star formation where the arm meets the bar.', 'Zhang et al. 2014, maser parallaxes'],
    ['w49', 'W49', 'maser', 43.166, 0.011, 11_110, 8, 'Perseus Arm, far side', 'One of the most luminous star-forming regions in the Galaxy, seen across the whole inner disc.', 'R19'],
    ['w51', 'W51', 'maser', 49.488, -0.388, 5405, 11, 'Sagittarius Arm', 'A giant star-forming complex seen where the line of sight runs along the arm.', 'R19'],
    ['double-cluster', 'Double Cluster', 'cluster', 134.83, -3.66, 2286, 2, 'Perseus Arm', 'Two young clusters side by side, visible to the naked eye from the next arm out.', 'HR23', { sizePc: 5.9 }],
    ['heart-soul', 'Heart and Soul nebulae', 'nebula', 135.9, 0.92, 2040, 5, 'Perseus Arm', 'Two neighbouring nebulae, each hollowed out by its own young cluster.', 'HR23', { sizePc: 88 }],
    ['crab', 'Crab Nebula', 'remnant', 184.557, -5.784, 1900, 4, 'Toward the Perseus Arm', 'What is left of the supernova seen in 1054.', 'Lin et al. 2023, pulsar parallax', { sizePc: 3.9 }],
    ['cassiopeia-a', 'Cassiopeia A', 'remnant', 111.734, -2.145, 3400, 15, 'Perseus Arm', 'A star that blew up about 350 years ago, as seen from here. The brightest radio source beyond the Solar System.', 'Reed et al. 1995', { sizePc: 4.9 }],
    ['tycho', 'Tycho’s supernova', 'remnant', 120.087, 1.423, 2750, 16, 'Perseus Arm', 'The supernova of 1572.', 'Tian & Leahy 2011', { sizePc: 6.4, contested: 'Measured between 2,500 and 4,000 pc.' }],
    ['kepler-supernova', 'Kepler’s supernova', 'remnant', 4.526, 6.82, 5100, 17, 'Inner Galaxy, above the plane', 'The supernova of 1604, the last one seen in our Galaxy.', 'Sankrit et al. 2016', { sizePc: 4.5, contested: 'Estimates run from 3,000 to 7,000 pc.' }],
    ['far-maser', 'G007.47+00.05', 'maser', 7.471, 0.058, 20_400, 18, 'Outer Scutum–Centaurus Arm', 'The only distance ever measured by parallax to something beyond the Galactic Centre.', 'Sanna et al. 2017'],
    ['microlensing', 'Microlensing planets', 'survey', 0.95, -2.24, 6270, 5, 'Sightlines to the bulge', 'Planets found when their star passes in front of a bulge star and bends its light. Their hosts are mostly 3,400 to 7,200 pc away.', 'NASA Exoplanet Archive: median of 284 host stars'],
  ]),
  ...rows('centre', [
    ['sagittarius-a', 'Sagittarius A*', 'black-hole', 359.9442, -0.0462, 8150, 0, 'Galactic Centre', 'The black hole the Galaxy turns around: 4.3 million times the Sun’s mass.', 'R19', { contested: 'Masers give 8,150 pc; the star S2 orbiting the black hole gives 8,180 to 8,280.' }],
    ['arches', 'Arches Cluster', 'cluster', 0.121, 0.017, 8150, 2, 'Nuclear region', 'The densest cluster of stars known in the Galaxy, about 27 pc from the black hole on the sky.', 'Assumed to lie at the centre'],
    ['quintuplet', 'Quintuplet Cluster', 'cluster', 0.16, -0.059, 8150, 3, 'Nuclear region', 'A cluster of massive stars a few million years old.', 'Assumed to lie at the centre'],
    ['sagittarius-b2', 'Sagittarius B2', 'cloud', 0.672, -0.031, 8150, 1, 'Central Molecular Zone', 'One of the most massive molecular clouds in the Galaxy, about 100 pc from the black hole on the sky.', 'R19: 7,750 pc, with an error of 700'],
  ]),
  ...rows('halo', [
    ['omega-centauri', 'Omega Centauri', 'globular', 309.102, 14.968, 5430, 0, 'Halo', 'The most massive globular cluster: several million stars, perhaps the core of a galaxy the Milky Way swallowed.', 'B21', { sizePc: 15 }],
    ['47-tucanae', '47 Tucanae', 'globular', 305.895, -44.889, 4520, 1, 'Halo', 'A million old stars in a ball, far below the plane.', 'B21', { sizePc: 8.1 }],
    ['m4', 'M4', 'globular', 350.973, 15.972, 1850, 4, 'Halo', 'The nearest globular cluster.', 'B21', { sizePc: 5 }],
    ['m22', 'M22', 'globular', 9.892, -7.552, 3300, 6, 'Halo', 'A bright globular in front of the bulge.', 'B21', { sizePc: 6.4 }],
    ['m13', 'M13', 'globular', 59.007, 40.913, 7420, 2, 'Halo', 'The Great Cluster in Hercules.', 'B21', { sizePc: 6.9 }],
    ['m5', 'M5', 'globular', 3.859, 46.796, 7480, 7, 'Halo', 'A large globular high above the Galactic Centre.', 'B21', { sizePc: 7 }],
    ['m3', 'M3', 'globular', 42.217, 78.707, 10_180, 5, 'Halo', 'Half a million stars high above the disc.', 'B21', { sizePc: 6.8 }],
    ['m15', 'M15', 'globular', 65.013, -27.313, 10_710, 8, 'Halo', 'One of the most tightly packed globulars: its core has collapsed.', 'B21', { sizePc: 4.1 }],
    ['m92', 'M92', 'globular', 68.338, 34.859, 8500, 9, 'Halo', 'Among the oldest and most metal-poor clusters.', 'B21', { sizePc: 4.1 }],
    ['ngc-6397', 'NGC 6397', 'globular', 338.165, -11.96, 2480, 10, 'Halo', 'The second nearest globular cluster.', 'B21', { sizePc: 4.3 }],
    ['m54', 'M54', 'globular', 5.607, -14.087, 26_280, 11, 'Sagittarius dwarf galaxy', 'Not the Milky Way’s own: it sits at the heart of the Sagittarius dwarf.', 'B21', { sizePc: 7.2 }],
    ['ngc-2419', 'NGC 2419', 'globular', 180.37, 25.241, 88_470, 3, 'Outer halo', 'The Intergalactic Wanderer, farther out than the Magellanic Clouds.', 'B21', { sizePc: 40 }],
  ]),
  ...rows('satellite', [
    ['lmc', 'Large Magellanic Cloud', 'satellite', 279.98, -33.73, 49_590, 0, 'Halo', 'The largest satellite: about a tenth of the Milky Way’s mass, with a bar and one ragged arm.', 'Pietrzyński et al. 2019, eclipsing binaries', { sizePc: 5560 }],
    ['smc', 'Small Magellanic Cloud', 'satellite', 301.49, -44.67, 62_440, 1, 'Halo', 'The LMC’s companion, being pulled apart between it and the Milky Way.', 'Graczyk et al. 2020, eclipsing binaries', { sizePc: 2160 }],
    ['sagittarius-dwarf', 'Sagittarius dwarf galaxy', 'satellite', 5.657, -14.377, 26_300, 2, 'Behind the bulge', 'A galaxy in the middle of being eaten: its stars are strung out in a stream right round the Milky Way.', 'LVDB', { sizePc: 5200 }],
    ['draco', 'Draco dwarf', 'satellite', 86.373, 34.714, 81_500, 6, 'Halo', 'A faint ball of old stars, almost all dark matter by mass.', 'LVDB', { sizePc: 514 }],
    ['ursa-minor', 'Ursa Minor dwarf', 'satellite', 104.982, 44.813, 70_100, 7, 'Halo', 'A faint dwarf spheroidal galaxy.', 'LVDB', { sizePc: 746 }],
    ['sculptor', 'Sculptor dwarf', 'satellite', 287.696, -83.152, 83_900, 5, 'Halo', 'The first dwarf spheroidal found, in 1937, almost at the south Galactic pole.', 'LVDB', { sizePc: 546 }],
    ['sextans', 'Sextans dwarf', 'satellite', 243.509, 42.273, 85_900, 8, 'Halo', 'A faint dwarf spheroidal galaxy.', 'LVDB', { sizePc: 1140 }],
    ['carina-dwarf', 'Carina dwarf', 'satellite', 260.106, -22.219, 103_700, 9, 'Halo', 'A dwarf that formed its stars in several separate bursts.', 'LVDB', { sizePc: 610 }],
    ['fornax', 'Fornax dwarf', 'satellite', 237.251, -65.663, 142_600, 4, 'Halo', 'The brightest dwarf spheroidal, with globular clusters of its own.', 'LVDB', { sizePc: 1652 }],
  ]),
];

export const landmarkById = (id: string) => LANDMARKS.find((landmark) => landmark.id === id);

/** The short source names above, spelled out. */
const SOURCES: Record<string, string> = {
  HR23: 'Gaia star clusters (Hunt & Reffert 2023)',
  Z20: 'Dust reddening of background stars (Zucker et al. 2020)',
  Z21: 'Dust reddening of background stars (Zucker et al. 2021)',
  R19: 'Maser parallax (Reid et al. 2019)',
  dZ99: 'Hipparcos parallaxes of its members (de Zeeuw et al. 1999)',
  HIP: 'Hipparcos parallax (van Leeuwen 2007)',
  BJ21: 'Gaia parallax (Bailer-Jones et al. 2021)',
  B21: 'Baumgardt & Vasiliev 2021',
  LVDB: 'Local Volume Database (Pace 2024)',
};

export const sourceName = (landmark: Landmark) => SOURCES[landmark.source] ?? landmark.source;

/**
 * The Radcliffe Wave (Alves et al. 2020): the clouds along it in order, as
 * galactic longitude, latitude and distance. A curve through them stands in
 * for the published fit: 2.7 kpc long, rising and falling by about 160 pc.
 */
export const RADCLIFFE_WAVE: [l: number, b: number, pc: number][] = [
  [224.4, -0.5, 1264], // Canis Major OB1
  [213.7, -12.6, 871], // Monoceros R2
  [212.5, -19.6, 405], // Orion A
  [158.9, -20.2, 295], // Perseus
  [112.1, 15.9, 345], // Cepheus Flare
  [85.5, -1.0, 810], // North America Nebula
  [79.6, 1.2, 1400], // Cygnus X
];

/**
 * The Local Bubble: a cavity of hot thin gas around the Sun, its shell about
 * 170 pc out on average though anywhere from 70 to 600 pc (Zucker et al. 2022;
 * O'Neill et al. 2024). Drawn as a sphere, which it is not.
 */
export const LOCAL_BUBBLE_PC = 170;
