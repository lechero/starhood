/**
 * The Milky Way's frame and spiral arms, as numbers. See docs/galaxy.md for
 * what each one rests on and what was assumed.
 *
 * - Arm fits: Reid et al. 2019, ApJ 885, 131, table 2. Kinked logarithmic
 *   spirals fitted to trigonometric parallaxes of about 200 masers in
 *   star-forming regions. They assume the Sun is 8.15 kpc from the centre,
 *   so this file does too.
 * - Everything flagged as not measured joins those fits up the way the same
 *   paper sketches it: the Norma arm becoming the Outer arm behind the
 *   centre, Scutum–Centaurus winding out to the Outer Scutum–Centaurus arm
 *   through the one far-side parallax there is (Sanna et al. 2017), Sagittarius
 *   opening into Carina. Nobody has measured the far side of the disc.
 */
import { type ArmNode, type GalaxyFrame, type SpiralArm, type Warp, kinkedSpiral } from '../lib/astro/galaxy';

export const MILKY_WAY: GalaxyFrame = {
  // Reid et al. 2019, fit A5: 8.15 ± 0.15 kpc. GRAVITY (2021) measures 8.275 kpc from the star S2.
  r0Kpc: 8.15,
  // Bennett & Bovy 2019: 20.8 ± 0.3 pc, from Gaia star counts.
  sunHeightPc: 20.8,
  // Wegg, Gerhard & Portail 2015: half-length 5.0 ± 0.2 kpc at 28–33° to the line to the Sun, near end at positive longitude.
  barAngleDeg: 30,
  barHalfLengthKpc: 5,
  // Sagittarius A* (Reid & Brunthaler 2004): the black hole is the centre, and it is not quite at l = 0, b = 0.
  centre: { l: 359.9442, b: -0.0462 },
};

/** Scale length of the thin disc of stars, kpc (Bland-Hawthorn & Gerhard 2016: 2.6 ± 0.5). */
export const DISC_SCALE_KPC = 2.6;

/**
 * The warp traced by Cepheids: Chen et al. 2019, Nature Astronomy 3, 320,
 * linear model. Height a·(R − R_w)·sin(φ − φ_w), rising toward l ≈ 90°.
 * About 1 kpc at 16 kpc from the centre.
 */
export const WARP: Warp = { onsetKpc: 9.26, amplitude: 0.148, power: 1, nodeDeg: 17.4 };

const far = (beta: number, r: number): ArmNode => ({ beta, r, measured: false });
/** The same stretch one turn farther out along the spiral. */
const turn = (nodes: ArmNode[]): ArmNode[] => nodes.map((n) => ({ ...n, beta: n.beta - 360 }));

/**
 * The arms, each from its inner end outward. β is galactocentric azimuth in
 * degrees: 0 on the line from the centre to the Sun, growing the way the disc
 * turns, and counted past ±180 for an arm that winds more than half way round.
 */
export const ARMS: SpiralArm[] = [
  {
    id: 'scutum-centaurus',
    name: 'Scutum–Centaurus Arm',
    major: true,
    strength: 1,
    widthKpc: 0.23,
    color: '#6fb1ff',
    nodes: [
      ...kinkedSpiral({ betaKink: 23, rKink: 4.91, pitchBelow: 14.1, pitchAbove: 12.1, betaMin: 0, betaMax: 104 }),
      // G007.47+00.05, 20.4 kpc from the Sun: the only parallax from beyond the centre (Sanna et al. 2017).
      far(-192.4, 12.37),
      // The Outer Scutum–Centaurus arm in CO, about 15 kpc from the centre (Dame & Thaddeus 2011).
      far(-240, 15.3),
      far(-275, 17),
    ],
    labels: [
      { text: 'Scutum–Centaurus Arm', beta: -34 },
      { text: 'Outer Scutum–Centaurus Arm', beta: -236 },
    ],
  },
  {
    id: 'perseus',
    name: 'Perseus Arm',
    major: true,
    strength: 1,
    widthKpc: 0.35,
    color: '#f3c98b',
    nodes: [
      // Run in to the far end of the bar, which is where a pitch of 9° takes it.
      far(210, 5.3),
      ...kinkedSpiral({ betaKink: 40, rKink: 8.87, pitchBelow: 10.3, pitchAbove: 8.7, betaMin: -23, betaMax: 115 }),
      far(-120, 14.16),
      far(-175, 16.5),
    ],
    labels: [
      { text: 'Perseus Arm', beta: 28 },
      { text: 'Perseus Arm', beta: -95 },
    ],
  },
  {
    id: 'sagittarius-carina',
    name: 'Sagittarius–Carina Arm',
    major: false,
    strength: 0.85,
    widthKpc: 0.27,
    color: '#c79bff',
    nodes: [
      far(190, 4.9),
      ...kinkedSpiral({ betaKink: 24, rKink: 6.04, pitchBelow: 17.1, pitchAbove: 1.0, betaMin: 2, betaMax: 97 }),
      // 17° as far as the Carina tangent, then 10° to follow the CO beyond it (Reid et al. 2019, section 4).
      far(-33, 8.2),
      far(-150, 11.76),
      far(-215, 14.36),
    ],
    labels: [
      { text: 'Sagittarius Arm', beta: 52 },
      { text: 'Carina Arm', beta: -52 },
    ],
  },
  {
    id: 'norma-outer',
    name: 'Norma–Outer Arm',
    major: false,
    strength: 0.8,
    widthKpc: 0.14,
    color: '#ff9079',
    nodes: [
      ...kinkedSpiral({ betaKink: 18, rKink: 4.46, pitchBelow: -1.0, pitchAbove: 19.5, betaMin: 5, betaMax: 54 }),
      // Tangent to the line of sight at l = 327.5°.
      far(-57.5, 4.38),
      ...turn(
        kinkedSpiral({ betaKink: 18, rKink: 12.24, pitchBelow: 3.0, pitchAbove: 9.4, betaMin: -16, betaMax: 71 }),
      ),
      far(-440, 14.2),
    ],
    labels: [
      { text: 'Norma Arm', beta: -42 },
      { text: 'Outer Arm', beta: -325 },
    ],
  },
  {
    id: 'local',
    name: 'Orion Arm',
    major: false,
    strength: 0.6,
    widthKpc: 0.31,
    color: '#5fe3d6',
    nodes: [
      far(46, 7.25),
      ...kinkedSpiral({ betaKink: 9, rKink: 8.26, pitchBelow: 11.4, pitchAbove: 11.4, betaMin: -8, betaMax: 34 }),
      // Gaia's young stars carry it at least 4 kpc past the Sun (Poggio et al. 2021).
      far(-32, 9.54),
    ],
    labels: [{ text: 'Orion Arm', beta: 19 }],
  },
  {
    id: 'local-spur',
    name: 'Orion–Sagittarius spur',
    major: false,
    strength: 0.3,
    widthKpc: null,
    color: '#5fe3d6',
    // A bridge of masers with a pitch near 18° (Xu et al. 2016). Placed from that pitch and where it leaves the arm; not a fit.
    nodes: [far(50, 6.32), far(17, 7.65)],
    labels: [],
  },
  {
    id: 'near-3kpc',
    name: 'Near 3 kpc Arm',
    major: false,
    strength: 0.45,
    widthKpc: 0.18,
    color: '#aab4c4',
    // Three masers fix 3° of it. The rest follows the CO (Dame & Thaddeus 2008).
    nodes: [far(55, 3.7), { beta: 18, r: 3.533, measured: true }, far(15, 3.52), far(-40, 3.28)],
    labels: [{ text: 'Near 3 kpc Arm', beta: -8 }],
  },
  {
    id: 'far-3kpc',
    name: 'Far 3 kpc Arm',
    major: false,
    strength: 0.45,
    widthKpc: null,
    color: '#aab4c4',
    // The near arm's twin on the other side of the bar, seen only in the motion of its gas.
    nodes: [far(235, 3.7), far(140, 3.28)],
    labels: [{ text: 'Far 3 kpc Arm', beta: 172 }],
  },
];

export const armById = (id: string) => ARMS.find((arm) => arm.id === id);
