// The Aurora as Ryk Brown drew her. Everything here is our own measurement
// of the published sheets: numbers, with no image copied. Each block names
// its evidence tier and the page it was read from.
//   A  official drawing or spec sheet    D  measured or inferred by us
//   B  the author's own forum posts      E  Starhood invention
//   C  fan wiki, unverified
import { metresPerUnit } from './profile';

export type Tier = 'A' | 'B' | 'C' | 'D' | 'E';
export const sources = {
  spec: 'https://frontierssaga.com/aurora-technical-details/',
  drawings: 'https://frontierssaga.com/aurora-ship-schematics/',
  bridge: 'https://frontierssaga.com/aurora-bridge/',
  concept: 'https://frontierssaga.com/concept-art/',
};
const official = (source: string) => ({ tier: 'A' as Tier, source });
const measured = { tier: 'D' as Tier, source: sources.drawings };

// The spec block on the technical poster. Lengths in metres.
export const spec = {
  ...official(sources.spec),
  length: 1477,
  beam: 500,
  height: 232,
  hullThickness: 3,
  crew: 300,
  fighters: 48,
  tacticalShuttles: 8,
  cargoShuttles: 4,
  quadRailGuns: 4,
  miniRailGuns: 16,
  torpedoTubesForward: 4,
  torpedoTubesAft: 2,
  torpedoes: 60,
  quadMissileLaunchers: 1,
  missiles: 120,
};

// Dimensions printed on the six sheets, DWG AURORA-CV01-MV4-04, in metres.
// The three heights are one ship: 228 keel to crown, 232 to the raised dome
// platform, 239 to the dome tops.
export const drawn = {
  ...official(sources.drawings),
  length: 1482,
  beam: 499,
  forebodyBeam: 373,
  forebodyHeight: 156,
  aftHeight: 228,
  heightOverDomes: 239,
  domeDiameter: 81,
  domeSpacingAcross: 129,
  missileDeckPanel: [213, 171],
  apronWidth: 74,
  gunStrip: [200, 24],
  heatExchangerLength: 98,
  // B deck, sheet six.
  bDeck: {
    overall: 418,
    breaks: [47, 27, 158, 60, 95],
    outerWidth: 231,
    fighterBayDepth: 60,
    mainHangar: [149, 61],
    apronWidthAtDoor: 78,
    apronAftRadius: 57,
    airlocks: [14, 20, 14],
    elevators: { '1-2': 25, '3-4': 20, '5-6': 15 },
    rampDegrees: 15,
  },
  aDeck: { length: 61, frames: [8, 21, 31], width: 32, citadel: [21, 15] },
  bridge: [12, 8],
};

// The sheets run 1,482 m and the spec says 1,477. The spec wins, so drawn
// measures shrink by 0.34% on their way into the 236-unit keel frame, where
// x = 118 is the bow and z = 0 the drive centreline.
export const drawingToSpec = spec.length / drawn.length;
export const units = (metres: number) => (metres * drawingToSpec) / metresPerUnit;
export const stationX = (fromBow: number) => 118 - units(fromBow);

// The mould line traced every 20 m: metres from the bow, half beam, then
// crown and keel above the drive centreline. A pixel is 1.15 m, so trust a
// single value to 2 or 3 m, less in the last 20 m of the stern. The crown
// leaves out the domes.
export const outline = {
  ...measured,
  stations: [
    [0, 6, -35, -40.7],
    [20, 55, -22.3, -51.1],
    [40, 76, -13.1, -58],
    [60, 90, -5.1, -62.6],
    [80, 104, 1.8, -66],
    [100, 115, 8.7, -69.5],
    [120, 126, 14.5, -72.9],
    [140, 137, 21.4, -76.4],
    [160, 146, 28.3, -79.9],
    [180, 154, 32.9, -82.2],
    [200, 161, 38.7, -85.6],
    [220, 168, 42.1, -87.9],
    [240, 173, 45.6, -91.4],
    [260, 177, 47.9, -93.7],
    [280, 181, 50.2, -96],
    [300, 183.5, 51.3, -97.1],
    [320, 185, 52.5, -99.4],
    [340, 186.4, 52.5, -100.6],
    [360, 186.4, 53.6, -101.7],
    [380, 186.4, 52.5, -104],
    [400, 186, 52.5, -105.2],
    [420, 185, 51.3, -106.3],
    [440, 183, 47.9, -107.5],
    [460, 179, 41, -108.6],
    [480, 172, 31.8, -109.8],
    [500, 163, 20.3, -110.9],
    [520, 154, 11, -112.1],
    [540, 146, 8.7, -113.2],
    [560, 141, 8.7, -114.4],
    [580, 139, -0.5, -115.5],
    [600, 139, -0.5, -116.7],
    [620, 140, -0.5, -116.7],
    [640, 141, -0.5, -117.8],
    [660, 141.5, -0.5, -119],
    [680, 142, -0.5, -120.1],
    [700, 143.5, 1.8, -121.3],
    [720, 145, 13.3, -121.3],
    [740, 147, 23.7, -122.4],
    [760, 150, 35.2, -123.6],
    [780, 153, 46.7, -123.6],
    [800, 158, 57.1, -124.7],
    [820, 165, 67.4, -124.7],
    [840, 174, 75.5, -124.7],
    [860, 185, 82.4, -124.7],
    [880, 197, 88.1, -124.7],
    [900, 210, 91.6, -125.9],
    [920, 223.5, 95, -125.9],
    [940, 234, 96.2, -124.7],
    [960, 239.5, 98.5, -124.7],
    [980, 243, 99.6, -124.7],
    [1000, 245.5, 99.6, -124.7],
    [1020, 247, 100.8, -123.6],
    [1040, 248, 103.1, -122.4],
    [1060, 249, 104.2, -122.4],
    [1080, 249.7, 105.4, -122.4],
    [1100, 249, 106.5, -121.3],
    [1120, 249, 106.5, -121.3],
    [1140, 248, 106.5, -120.1],
    [1160, 247, 106.5, -119],
    [1180, 245, 105.4, -117.8],
    [1200, 243.5, 101.9, -117.8],
    [1220, 241.6, 101.9, -116.7],
    [1240, 239, 101.9, -115.5],
    [1260, 237, 101.9, -114.4],
    [1280, 234, 99.6, -113.2],
    [1300, 230, 99.6, -110.9],
    [1320, 225, 98.5, -107.5],
    [1340, 218, 96.2, -102.9],
    [1360, 209, 93.9, -97.1],
    [1380, 197.5, 91.6, -89.1],
    [1400, 181.5, 87, -78.7],
    [1420, 163, 82.4, -67.2],
    [1440, 140, 76.6, -54.5],
    [1460, 108, 61.7, -40.7],
    [1480, 27, 36.4, 26],
  ],
};

// The same line fitted to the columns of profile.ts: x, half beam, crown,
// chine and keel in units. It follows the trace to 1.2 m RMS in half beam,
// 0.5 m in crown and 0.7 m in keel. The chine is inferred. The beam comes
// out 0.05 m over 500 and wants trimming before use. Knots at x = 30, 33, 37
// and 77 are there only for the cuts skin() makes today.
export const fitted = {
  ...measured,
  stations: [
    [-118, 4.32, 5.79, 4.6, 4.14],
    [-116, 11.16, 7.92, 3.57, -1.47],
    [-114.5, 17.26, 9.82, 2.8, -6.47],
    [-111.3, 22.41, 12.21, 1.15, -8.69],
    [-106.5, 27.59, 13.49, 0.18, -11.64],
    [-101.8, 31.56, 14.57, -0.67, -14.16],
    [-95.4, 34.87, 15.32, -1.21, -16.38],
    [-86, 37.4, 15.87, -1.63, -18.01],
    [-76, 38.68, 16.23, -1.9, -18.6],
    [-66, 39.55, 16.97, -1.9, -18.99],
    [-54, 39.95, 16.78, -1.9, -19.49],
    [-44, 39.48, 16.03, -1.9, -19.7],
    [-35, 38.34, 15.69, -1.96, -19.86],
    [-25.3, 33.58, 14.58, -2.08, -20.04],
    [-19, 29.63, 13.13, -2.16, -19.86],
    [-12.6, 26.41, 10.75, -2.24, -19.86],
    [-6.2, 24.47, 7.43, -2.32, -19.68],
    [0.2, 23.51, 3.75, -2.4, -19.49],
    [4.2, 23.13, 1.63, -2.43, -19.31],
    [7, 22.92, 0.24, -2.45, -19.28],
    [12, 22.66, -0.07, -2.48, -19],
    [19, 22.41, -0.07, -2.53, -18.59],
    [25.6, 22.24, -0.07, -2.57, -18.4],
    [28.8, 22.55, 1.38, -2.59, -18.21],
    [30, 22.85, 1.39, -2.6, -18.15],
    [33, 23.76, 1.51, -2.63, -17.97],
    [37, 25.45, 2.59, -2.67, -17.74],
    [41.6, 27.53, 5.07, -2.72, -17.48],
    [46.3, 28.95, 7.06, -2.76, -17.21],
    [51, 29.58, 8.15, -2.81, -16.94],
    [60.7, 29.82, 8.54, -2.91, -16.2],
    [70, 29.37, 8.18, -3, -15.49],
    [77, 28.23, 7.58, -3.22, -14.87],
    [83, 26.86, 6.7, -3.42, -13.99],
    [89.3, 24.65, 5.25, -3.62, -13.09],
    [98.9, 20.15, 2.31, -4.08, -11.61],
    [105.3, 16.61, 0.28, -4.53, -10.51],
    [111.6, 12.18, -2.08, -4.97, -9.24],
    [114.8, 8.81, -3.55, -5.47, -8.14],
    [117.2, 2.93, -5.06, -5.87, -6.9],
    [118, 0.96, -5.57, -6, -6.49],
  ],
};

// Transverse section at the widest point: height above the drives, then
// half width, in metres. Only the aft body has been measured. The forebody
// has its own section on the fore view.
export const aftSection = {
  ...measured,
  fromBow: 1080,
  widths: [
    [101, 102],
    [91, 122],
    [82, 140],
    [64, 159],
    [46, 206],
    [27, 240],
    [0, 250],
    [-37, 245],
    [-65, 233],
    [-79, 220],
    [-97, 163],
    [-106, 117],
  ],
};

// Where things sit on the drawn hull: metres from the bow, metres off the
// centreline (both sides unless zero), and length by width where the sheet
// gives one.
type Fixture = { fromBow: number; offCentre: number; size?: number[] };
const at = (fromBow: number, offCentre: number, size?: number[]): Fixture => ({ fromBow, offCentre, size });
export const fixtures = {
  ...measured,
  // Forward pair, then aft. The collars overlap above a radius of 6.9 units.
  domes: [at(1047, 64.5, [81, 81]), at(1135.5, 64.5, [81, 81])],
  // Tunnels through the hull. The guns rise from openings about 13 m across.
  quadRails: [at(576, 76, [13, 13]), at(689, 76, [13, 13])],
  // Outer bank, then inner: four banks of seven by two.
  heatExchangers: [at(639, 48.5, [98, 23]), at(646, 23, [98, 24])],
  apron: at(533.5, 0, [93, 74]),
  elevators: at(325.5, 36, [25, 25]),
  missileDeckPanel: at(284.5, 0, [213, 171]),
  missileDoors: at(318, 0, [46, 30]),
  commArray: at(402.5, 0, [14, 14]),
  // The four doors span 137 to 196 m from the bow, 48 to 77 m off centre.
  launchTubes: at(166.5, 62.5, [59, 29]),
  bridge: at(243, 0, [21, 15]),
  fighterBays: at(361.5, 71.5, [245, 61]),
  hangarBulkhead: at(299, 0),
  // Inner pair, then outer: width by height. The outer ports reach 162 m off
  // centre, where the hull is that narrow only 1,420 m from the bow, so
  // their faces sit some 45 m ahead of the inner pair.
  thrustPorts: [at(1438, 43.6, [87, 32]), at(1438, 129.6, [64, 32])],
  // Torpedo tube doors, sheets two and three. Two flush doors stand one above
  // the other on each shoulder of the aft ramp: on the fore view 147 m off
  // centre, 28 and 43 m above the drive centreline, and on the port view 871
  // and 903 m from the bow, each some 20 m long by 7 m. Trust these to 4 m.
  forwardTorpedoDoors: { offCentre: 147, heights: [28, 43], fromBow: [871, 903], size: [20, 7] },
  // One door low on each quarter, 28 m ahead of the outer thrust cowl. The
  // port view puts it 1,362 m from the bow, the aft view 183 m off centre.
  aftTorpedoDoor: { fromBow: 1362, height: 7, offCentre: 183, size: [11, 12] },
  // Eight doors a side, bow to stern. The sixth and seventh were measured twice.
  miniRails: [
    at(18, 24),
    at(127, 111),
    at(300, 162),
    at(496, 104),
    at(899, 125),
    at(1041, 239),
    at(1273, 229),
    at(1460, 16),
  ],
};

// Fixture position in units: x along the keel, y off the centreline.
export const placed = ({ fromBow, offCentre }: Fixture) => ({ x: stationX(fromBow), y: units(offCentre) });
