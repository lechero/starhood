/**
 * Places beyond the Milky Way worth finding on the map: where they are in the sky, how far they are
 * today, and how that is known. See docs/universe.md.
 *
 * Positions are galactic longitude and latitude in degrees, and the comoving distance in megaparsecs:
 * how far off a place is now, not how far its light has come. Sources, by their short names:
 * - UNGC: Karachentsev et al. 2013, AJ 145, 101. Nearby galaxies, each measured by its own stars.
 * - 2MRS: Huchra et al. 2012, ApJS 199, 26. Redshifts, turned into distances as the map does it.
 * - B09: Blakeslee et al. 2009, ApJ 694, 556. How grainy the light of the two nearest clusters is.
 * - NED: redshifts from the NASA/IPAC Extragalactic Database, turned into distances likewise.
 */
import { LAST_SCATTERING_MPC, LAST_SCATTERING_Z, comovingMpc } from '../lib/astro/cosmology';

export type UniverseKind = 'galaxy' | 'cluster' | 'supercluster' | 'void' | 'quasar' | 'record' | 'light';
export type UniverseTier = 'group' | 'near' | 'cluster' | 'structure' | 'far';

export interface UniversePlace {
  id: string;
  name: string;
  kind: UniverseKind;
  tier: UniverseTier;
  /** Galactic longitude and latitude, degrees. */
  l: number;
  b: number;
  /** Distance today, Mpc. */
  mpc: number;
  /** Redshift, where that is what was measured. */
  z?: number;
  /** Across, Mpc. */
  sizeMpc?: number;
  /** Lower is named first. */
  rank: number;
  /** Where it belongs. */
  part: string;
  note: string;
  source: keyof typeof UNIVERSE_SOURCES;
  /** True radius of the view when centred on it, light years. */
  viewLy: number;
  /** Set when it is less certain than its place on the map suggests. */
  contested?: string;
}

export const UNIVERSE_SOURCES = {
  UNGC: 'its own stars (Karachentsev et al. 2013)',
  '2MRS': 'redshift, 2MASS Redshift Survey (Huchra et al. 2012)',
  B09: 'surface brightness fluctuations (Blakeslee et al. 2009)',
  NED: 'redshift, NASA/IPAC Extragalactic Database',
  T08: 'galaxy motions (Tully et al. 2008)',
  T14: 'galaxy motions (Tully et al. 2014)',
  K87: 'redshift survey (Kirshner et al. 1987)',
  G05: 'redshift, Sloan Digital Sky Survey (Gott et al. 2005)',
  W21: 'redshift (Wang et al. 2021)',
  V23: 'redshift (Vanzella et al. 2023)',
  O16: 'redshift (Oesch et al. 2016; Bunker et al. 2023)',
  C24: 'redshift (Carniani et al. 2024 and 2025)',
  N25: 'redshift (Naidu et al. 2025)',
  P20: 'the microwave background (Planck Collaboration 2020)',
} as const;

export const UNIVERSE_KIND: Record<UniverseKind, { label: string; color: string }> = {
  galaxy: { label: 'Galaxy', color: '#a9cdff' },
  cluster: { label: 'Galaxy cluster', color: '#ffcf8d' },
  supercluster: { label: 'Large structure', color: '#c3b0ff' },
  void: { label: 'Void', color: '#7f93b8' },
  quasar: { label: 'Quasar', color: '#7fe3ff' },
  record: { label: 'Early universe', color: '#ff9d7a' },
  light: { label: 'Microwave background', color: '#ff7f6b' },
};

export const UNIVERSE_TIER: Record<UniverseTier, string> = {
  group: 'Local Group',
  near: 'Nearby galaxies',
  cluster: 'Clusters',
  structure: 'Walls and voids',
  far: 'Far away and long ago',
};

/** View radii, light years, between which each kind of place is drawn and named. */
export const UNIVERSE_WINDOW: Record<UniverseTier, [number, number]> = {
  group: [300_000, 12e6],
  near: [4e6, 90e6],
  cluster: [30e6, 1.6e9],
  structure: [70e6, 6e9],
  far: [0.9e9, 1e12],
};

type Row = Omit<UniversePlace, 'tier' | 'mpc' | 'rank'> & { mpc?: number };
const tier = (name: UniverseTier, rows: Row[]): UniversePlace[] =>
  rows.map((row, rank) => ({ ...row, tier: name, rank, mpc: row.mpc ?? comovingMpc(row.z!) }));

export const UNIVERSE_PLACES: UniversePlace[] = [
  ...tier('group', [
    { id: 'andromeda', name: 'Andromeda (M31)', kind: 'galaxy', l: 121.17, b: -21.57, mpc: 0.77, sizeMpc: 0.0435, part: 'Local Group', source: 'UNGC', viewLy: 150_000, note: 'The nearest large galaxy, and the farthest thing most people can see with their own eyes. It and the Milky Way are falling toward each other at 110 km/s.' },
    { id: 'triangulum', name: 'Triangulum (M33)', kind: 'galaxy', l: 133.61, b: -31.33, mpc: 0.85, sizeMpc: 0.0174, part: 'Local Group', source: 'UNGC', viewLy: 75_000, note: 'The third largest of the Local Group: a small spiral with no bulge, busy making stars.' },
    { id: 'ic-10', name: 'IC 10', kind: 'galaxy', l: 118.97, b: -3.34, mpc: 0.66, sizeMpc: 0.0029, part: 'Local Group', source: 'UNGC', viewLy: 30_000, note: 'The nearest starburst: a dwarf making stars in a rush, seen through our own Galaxy’s dust.' },
    { id: 'barnards-galaxy', name: 'Barnard’s Galaxy', kind: 'galaxy', l: 25.34, b: -18.4, mpc: 0.5, sizeMpc: 0.0034, part: 'Local Group', source: 'UNGC', viewLy: 30_000, note: 'NGC 6822. In 1925 Edwin Hubble used its pulsing stars to show that it lies far outside the Milky Way.' },
    { id: 'ic-1613', name: 'IC 1613', kind: 'galaxy', l: 129.73, b: -60.56, mpc: 0.73, sizeMpc: 0.0041, part: 'Local Group', source: 'UNGC', viewLy: 30_000, note: 'A small galaxy with so little dust that others shine straight through it.' },
    { id: 'wlm', name: 'Wolf–Lundmark–Melotte', kind: 'galaxy', l: 75.86, b: -73.62, mpc: 0.97, sizeMpc: 0.0032, part: 'Edge of the Local Group', source: 'UNGC', viewLy: 30_000, note: 'A dwarf that has lived most of its life alone.' },
    { id: 'sextans-a', name: 'Sextans A', kind: 'galaxy', l: 246.15, b: 39.88, mpc: 1.32, sizeMpc: 0.0023, part: 'Edge of the Local Group', source: 'UNGC', viewLy: 30_000, note: 'A squarish dwarf just past the edge of the Group, already carried off by the expansion of space.' },
  ]),
  ...tier('near', [
    { id: 'm81', name: 'Bode’s Galaxy (M81)', kind: 'galaxy', l: 142.09, b: 40.9, mpc: 3.63, sizeMpc: 0.0314, part: 'M81 Group', source: 'UNGC', viewLy: 260_000, note: 'A grand spiral that brushed past M82 a few hundred million years ago and set it alight.' },
    { id: 'centaurus-a', name: 'Centaurus A', kind: 'galaxy', l: 309.52, b: 19.42, mpc: 3.75, sizeMpc: 0.0427, part: 'Centaurus A Group', source: 'UNGC', viewLy: 200_000, note: 'A giant elliptical that swallowed a spiral. Jets from its black hole have blown radio-bright lobes over a million light years long.' },
    { id: 'sculptor-galaxy', name: 'Sculptor Galaxy', kind: 'galaxy', l: 97.43, b: -87.97, mpc: 3.94, sizeMpc: 0.0408, part: 'Sculptor Group', source: 'UNGC', viewLy: 160_000, note: 'NGC 253, a bright spiral seen nearly edge-on, making stars in a burst at its heart.' },
    { id: 'whirlpool', name: 'Whirlpool (M51)', kind: 'galaxy', l: 104.9, b: 68.52, mpc: 8.4, sizeMpc: 0.0393, part: 'Canes Venatici', source: 'UNGC', viewLy: 160_000, note: 'The first galaxy seen to be a spiral, by Lord Rosse in 1845.' },
    { id: 'pinwheel', name: 'Pinwheel (M101)', kind: 'galaxy', l: 102.04, b: 59.77, mpc: 7.38, sizeMpc: 0.0652, part: 'M101 Group', source: 'UNGC', viewLy: 200_000, note: 'About twice as wide as the Milky Way’s bright disc, and seen face-on.' },
    { id: 'sombrero', name: 'Sombrero (M104)', kind: 'galaxy', l: 298.46, b: 51.15, mpc: 9.3, sizeMpc: 0.0325, part: 'South of Virgo', source: 'UNGC', viewLy: 150_000, note: 'A huge bulge ringed by dust. In 1913 Vesto Slipher found it rushing away: an early sign that the universe is growing.' },
    { id: 'southern-pinwheel', name: 'Southern Pinwheel (M83)', kind: 'galaxy', l: 314.58, b: 31.97, mpc: 4.92, sizeMpc: 0.0282, part: 'M83 Group', source: 'UNGC', viewLy: 120_000, note: 'A barred spiral seen nearly face-on, much like our own in shape.' },
    { id: 'fireworks', name: 'Fireworks Galaxy', kind: 'galaxy', l: 95.72, b: 11.68, mpc: 5.89, sizeMpc: 0.0347, part: 'On the edge of the Local Void', source: 'UNGC', viewLy: 140_000, note: 'NGC 6946. Ten stars have been seen to explode in it since 1917, more than in any other galaxy.' },
    { id: 'm106', name: 'M106', kind: 'galaxy', l: 138.32, b: 68.84, mpc: 7.83, sizeMpc: 0.0415, part: 'Canes Venatici', source: 'UNGC', viewLy: 160_000, note: 'Gas circling its black hole gives a distance by geometry alone, which anchors the scale of the universe.' },
    { id: 'm66', name: 'Leo Triplet (M66)', kind: 'galaxy', l: 241.96, b: 64.42, mpc: 10.28, sizeMpc: 0.0306, part: 'Leo Triplet', source: 'UNGC', viewLy: 240_000, note: 'The brightest of three spirals pulling each other out of shape.' },
  ]),
  ...tier('cluster', [
    { id: 'virgo', name: 'Virgo Cluster', kind: 'cluster', l: 283.78, b: 74.49, mpc: 16.5, z: 0.0036, sizeMpc: 4.4, part: 'Our own supercluster', source: 'B09', viewLy: 12e6, note: 'The nearest big cluster, with well over a thousand galaxies around M87, whose black hole was the first to be photographed. Its pull slows our drift away from it.' },
    { id: 'fornax-cluster', name: 'Fornax Cluster', kind: 'cluster', l: 236.72, b: -53.64, mpc: 20, z: 0.0046, sizeMpc: 2, part: 'Our own supercluster', source: 'B09', viewLy: 9e6, note: 'Smaller than Virgo, but more tightly packed.' },
    { id: 'coma-cluster', name: 'Coma Cluster', kind: 'cluster', l: 58.09, b: 87.96, mpc: 101.6, z: 0.0231, sizeMpc: 6, part: 'Coma Wall', source: '2MRS', viewLy: 22e6, note: 'Its galaxies move too fast for the stars in them to hold it together. In 1933 that led Fritz Zwicky to dark matter.' },
    { id: 'perseus', name: 'Perseus Cluster', kind: 'cluster', l: 150.58, b: -13.26, mpc: 81.5, z: 0.0179, sizeMpc: 5, part: 'Perseus–Pisces', source: '2MRS', viewLy: 20e6, note: 'The brightest cluster in the X-ray sky. Sound waves from its central black hole ripple through the hot gas.' },
    { id: 'centaurus', name: 'Centaurus Cluster', kind: 'cluster', l: 302.4, b: 21.56, mpc: 46.5, z: 0.0114, sizeMpc: 3, part: 'Laniakea', source: '2MRS', viewLy: 16e6, note: 'Two clusters in the middle of merging, on the way to the Great Attractor.' },
    { id: 'hydra', name: 'Hydra Cluster', kind: 'cluster', l: 269.6, b: 26.49, mpc: 51.4, z: 0.0126, sizeMpc: 3, part: 'Laniakea', source: '2MRS', viewLy: 14e6, note: 'A round, settled cluster of some 150 bright galaxies.' },
    { id: 'norma', name: 'Norma Cluster', kind: 'cluster', l: 325.31, b: -7.22, mpc: 68.7, z: 0.0162, sizeMpc: 4, part: 'Laniakea', source: '2MRS', viewLy: 18e6, note: 'About as massive as Coma, but hidden behind the Milky Way’s dust until 1996, near the heart of the Great Attractor.' },
    { id: 'leo', name: 'Leo Cluster', kind: 'cluster', l: 234.79, b: 73.03, mpc: 95.6, z: 0.022, sizeMpc: 4, part: 'Coma Wall', source: '2MRS', viewLy: 18e6, note: 'Still gathering: groups of galaxies are falling in from three sides.' },
    { id: 'hercules', name: 'Hercules Cluster', kind: 'cluster', l: 31.59, b: 44.52, mpc: 162.1, z: 0.0366, sizeMpc: 4, part: 'Hercules Superclusters', source: '2MRS', viewLy: 24e6, note: 'Rich in spirals, which older clusters have mostly used up.' },
    { id: 'shapley', name: 'Shapley Supercluster', kind: 'supercluster', l: 311.98, b: 30.73, mpc: 207.1, z: 0.048, sizeMpc: 40, part: 'Beyond Laniakea', source: '2MRS', viewLy: 130e6, note: 'The greatest crowd of galaxies near us, with more than twenty rich clusters. It pulls on everything on this side of the map, us included.' },
  ]),
  ...tier('structure', [
    { id: 'great-attractor', name: 'Great Attractor', kind: 'supercluster', l: 308.5, b: 9.5, mpc: 72, part: 'Heart of Laniakea', source: 'T14', viewLy: 260e6, note: 'Where the galaxies of our own supercluster, Laniakea, are drifting to. Laniakea is 520 million light years across, and we live near its edge.', contested: 'Laniakea is drawn from motions. Later work finds it may be part of something larger around Shapley.' },
    { id: 'perseus-pisces', name: 'Perseus–Pisces', kind: 'supercluster', l: 136.58, b: -25.09, mpc: 75.1, z: 0.0163, sizeMpc: 90, part: 'Next to Laniakea', source: '2MRS', viewLy: 200e6, note: 'A chain of clusters 300 million light years long, pulling the other way from the Great Attractor.' },
    { id: 'coma-wall', name: 'Great Wall', kind: 'supercluster', l: 195, b: 84, mpc: 100, z: 0.0225, sizeMpc: 150, part: 'North of the Milky Way', source: '2MRS', viewLy: 420e6, note: 'A sheet of galaxies running through Coma and Leo, found in 1989. It showed how far the walls between the voids can stretch.' },
    { id: 'local-void', name: 'Local Void', kind: 'void', l: 47.66, b: 10.98, mpc: 23, sizeMpc: 45, part: 'Next door', source: 'T08', viewLy: 150e6, note: 'A great emptiness that starts at the edge of the Local Group. With nothing in it to pull back, it seems to push us away at 260 km/s.' },
    { id: 'bootes-void', name: 'Boötes Void', kind: 'void', l: 79.66, b: 59.92, mpc: 228, z: 0.0517, sizeMpc: 100, part: 'Beyond Hercules', source: 'K87', viewLy: 520e6, note: 'Some 330 million light years across, with only a few dozen galaxies known inside.' },
    { id: 'sloan-great-wall', name: 'Sloan Great Wall', kind: 'supercluster', l: 296.23, b: 64.72, mpc: 337, z: 0.078, sizeMpc: 420, part: 'Beyond the Great Wall', source: 'G05', viewLy: 1.6e9, note: 'About 1.4 billion light years long.', contested: 'It may be several superclusters in a row rather than one thing.' },
  ]),
  ...tier('far', [
    { id: 'first-light', name: 'The first light', kind: 'light', l: 330, b: 62, mpc: LAST_SCATTERING_MPC, z: LAST_SCATTERING_Z, part: 'As far as light can reach us from', source: 'P20', viewLy: 14e9, note: 'The glow of the whole universe 380,000 years after it began, when it first turned clear. The mottling shows places a few hundred-thousandths hotter or cooler than the rest. Patches like them grew into galaxies everywhere.' },
    { id: 'cold-spot', name: 'Cold Spot', kind: 'light', l: 209, b: -57, mpc: LAST_SCATTERING_MPC, z: LAST_SCATTERING_Z, part: 'On the microwave background', source: 'P20', viewLy: 14e9, note: 'The coldest large patch of the microwave background.', contested: 'Why it is so cold is not settled. A great void in front of it explains only part.' },
    { id: 'mom-z14', name: 'MoM-z14', kind: 'record', l: 236.74, b: 42.14, z: 14.44, part: 'Early universe', source: 'N25', viewLy: 4e9, note: 'The most distant galaxy with a confirmed redshift that this map knows of. The Webb telescope sees it 280 million years after the beginning.' },
    { id: 'jades-gs-z14-0', name: 'JADES-GS-z14-0', kind: 'record', l: 223.65, b: -54.47, z: 14.18, part: 'Early universe', source: 'C24', viewLy: 4e9, note: 'Surprisingly bright for its age, and it already holds oxygen, which only stars can make.' },
    { id: 'gn-z11', name: 'GN-z11', kind: 'record', l: 125.96, b: 54.8, z: 10.6, part: 'Early universe', source: 'O16', viewLy: 4e9, note: 'The record holder from 2016 to 2022, found with the Hubble telescope.' },
    { id: 'earendel', name: 'Earendel', kind: 'record', l: 155.28, b: -68.4, z: 5.926, part: 'Early universe', source: 'V23', viewLy: 4e9, note: 'The most distant star seen on its own, magnified thousands of times by a cluster of galaxies in front of it.', contested: 'It may be a small star cluster rather than one or two stars.' },
    { id: 'j0313', name: 'J0313−1806', kind: 'quasar', l: 205.12, b: -56.08, z: 7.642, part: 'Early universe', source: 'W21', viewLy: 4e9, note: 'The farthest quasar known when it was found in 2021: a black hole of 1.6 billion Suns, only 670 million years after the beginning.' },
    { id: 'ton-618', name: 'TON 618', kind: 'quasar', l: 170.64, b: 83.36, z: 2.219, part: 'The age of quasars', source: 'NED', viewLy: 4e9, note: 'One of the heaviest black holes known, at tens of billions of Suns.' },
    { id: '3c-273', name: '3C 273', kind: 'quasar', l: 289.95, b: 64.36, z: 0.1583, part: 'The nearest bright quasar', source: 'NED', viewLy: 900e6, note: 'The first quasar understood, in 1963. A backyard telescope can show its light.' },
    { id: 'bullet-cluster', name: 'Bullet Cluster', kind: 'cluster', l: 266.03, b: -21.23, z: 0.296, part: 'Beyond the surveys', source: 'NED', viewLy: 1.2e9, note: 'Two clusters that passed through each other. The gas was left behind in the middle while most of the mass went on: strong evidence for dark matter.' },
    { id: 'el-gordo', name: 'El Gordo', kind: 'cluster', l: 297.99, b: -67.77, z: 0.87, part: 'Beyond the surveys', source: 'NED', viewLy: 2e9, note: 'The heaviest cluster known from so long ago, about two thousand trillion Suns.' },
  ]),
];

const BY_ID = new Map(UNIVERSE_PLACES.map((place) => [place.id, place]));
export const universePlaceById = (id: string) => BY_ID.get(id);
