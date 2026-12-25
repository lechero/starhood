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
  // One mine in the plume, three turrets and two holes.
  'tbs-cayston-corvette': {
    label: 'After four squadrons',
    wounds: [
      [240, 12, 10],
      [470, -25, 12],
      [600, 80, 15],
      [735, 30, 9],
      [960, -40, 22],
    ],
    heat: 0.7,
  },
  'tbs-rightful-path': {
    label: 'After Gint Trax',
    wounds: [
      [120, 25, 10],
      [240, -70, 13],
      [330, 60, 17],
      [450, -20, 14],
      [560, 85, 19],
      [640, -50, 12],
      [760, 35, 15],
      [890, -75, 18],
    ],
    heat: 0.3,
    dark: true,
  },
  // Rail shots that went in on one side and out on the other.
  'tbs-drazzan-destroyer': {
    label: 'After the rail guns',
    wounds: [
      [300, 90, 11],
      [300, -90, 14],
      [560, 70, 10],
      [580, -80, 13],
      [860, 60, 15],
      [900, -40, 17],
    ],
    heat: 0.8,
    dark: true,
  },
  // One pilot against thirty.
  'tbs-raptor': {
    label: 'After the thirty',
    wounds: [
      [250, 30, 14],
      [430, -80, 22],
      [560, 70, 18],
      [700, -20, 20],
      [880, 45, 24],
    ],
    heat: 0.35,
    dark: true,
  },
};
