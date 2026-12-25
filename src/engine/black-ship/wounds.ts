import type { BufferGeometry } from 'three';
import type { BlackShipHull } from '../black-ship-fleet';

// What a battle of the book did to a ship. A wound is a place along her length
// from the bow, in thousandths, an angle round her keel with 0 on top and 90 to
// port, and a size in hull units. The viewer finds the plating there.
export type Wound = [along: number, angle: number, size: number];
export type Hurt = {
  /** The words on the button. */
  label: string;
  wounds: readonly Wound[];
  /** From 0, long cold, to 1, still burning. */
  heat: number;
  /** Her engines are dead. */
  dark?: true;
  /** Nobody steers her any more. */
  tumbles?: true;
  /** Her lamps and windows are out too. */
  unlit?: true;
  /** Her hull is bent. Her guns are gone with what they stood on. */
  shape?: () => Promise<BufferGeometry>;
};
export const hurt: Partial<Record<BlackShipHull, Hurt>> = {
  // Too badly hit to repair, says the crew that finds her.
  'tbs-beak': {
    label: 'As captured',
    wounds: [
      [310, 40, 13],
      [520, -30, 17],
      [610, 75, 11],
      [800, -65, 20],
      [900, 20, 16],
    ],
    heat: 0.2,
    dark: true,
  },
  // Eight mines along one side, and a missile through a hole into her stores.
  'tbs-impaler': {
    label: 'After the ambush',
    wounds: [
      [180, 60, 9],
      [260, 85, 12],
      [350, 50, 14],
      [430, 78, 24],
      [520, 60, 15],
      [610, 88, 12],
      [690, 55, 14],
      [780, 74, 11],
    ],
    heat: 1,
    dark: true,
    tumbles: true,
  },
  // A container of methane against the outer hull. She limps away.
  'tbs-corvus': {
    label: 'After the container',
    wounds: [
      [90, 10, 15],
      [170, -35, 12],
      [230, 30, 10],
    ],
    heat: 0.9,
  },
  // Two holes, and a mine in the plume that took the engines on one side.
  'tbs-cayston-corvette': {
    label: 'After Gint Trax',
    wounds: [
      [290, 62, 20],
      [610, 38, 25],
      [962, 58, 20],
      [968, 100, 24],
      [985, 128, 18],
    ],
    heat: 0.2,
    dark: true,
    unlit: true,
  },
  // Sold to the breakers of Wood Shaft. She pays for a whole new fleet.
  'tbs-rightful-path': {
    label: 'As scrap',
    wounds: [
      [90, 30, 12],
      [170, -75, 16],
      [250, 80, 22],
      [340, -20, 15],
      [410, 55, 26],
      [480, -95, 20],
      [560, 15, 18],
      [630, 88, 28],
      [710, -50, 22],
      [790, 40, 17],
      [870, -80, 25],
      [940, 65, 20],
    ],
    heat: 0,
    dark: true,
    unlit: true,
  },
  // One rail shot went in on one side and out on the other.
  'tbs-drazzan-destroyer': {
    label: 'As a wreck',
    wounds: [
      [400, 90, 34],
      [400, -90, 34],
    ],
    heat: 0,
    dark: true,
    unlit: true,
  },
  // A thousand years in the debris field.
  'tbs-navy-cruiser': {
    label: 'Wreck at Holan',
    wounds: [
      [70, 40, 12],
      [160, -60, 17],
      [240, 75, 20],
      [330, -15, 14],
      [390, 100, 24],
      [460, -85, 27],
      [540, 50, 18],
      [620, -35, 22],
      [690, 85, 29],
      [770, -100, 20],
      [850, 25, 16],
      [930, -65, 24],
    ],
    heat: 0,
    dark: true,
    unlit: true,
  },
  // Her own mine took twenty-three raiders with it. Soot from nose to tail.
  'tbs-raptor': {
    label: 'After Wood Shaft',
    wounds: [
      [130, 20, 24],
      [270, -70, 44],
      [380, 55, 36],
      [470, -20, 30],
      [580, 84, 62],
      [640, -84, 48],
      [720, 5, 50],
      [840, 60, 34],
      [900, -55, 54],
    ],
    heat: 0,
    dark: true,
    unlit: true,
    shape: async () => (await import('./raptor')).wreck(),
  },
  // Stern first through a wall of rock: the engine pods, the roof and the ramp took it.
  'tbs-d22': {
    label: 'After the wall',
    wounds: [
      [745, 75, 30],
      [735, 103, 34],
      [750, -75, 36],
      [740, -103, 28],
      [860, 20, 30],
      [850, 90, 26],
      [860, -90, 32],
      [830, 180, 24],
      [985, 180, 28],
      [560, -35, 14],
    ],
    heat: 0.06,
    dark: true,
    unlit: true,
  },
};
