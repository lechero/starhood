import type { Fact, Link, Section } from '~/data/encyclopedia/page';
import { readyCraft } from '../craft/plans';
import { carried, hall, lane, lift, metres, parts, throat, tubes } from './ship';

// What the encyclopedia says about the Simurgh. Plain data: no 3D code is
// loaded from here. Every number is ours and comes from ship.ts.
const n = (value: number) => value.toLocaleString('en-US');
const fact = (label: string, value: string | number, unit?: string): Fact => ({ label, value, unit, tier: 'ours' });

/** Tip to tip over her fins, and from the guns under her keel to her masthead. */
export const beam = 883;
export const height = 265;

export const facts: Fact[] = [
  fact('Beam', beam, 'm'),
  fact('Height', height, 'm'),
  fact('Launch tubes', 2 * tubes.side),
  fact('Small craft of each kind', `${carried.small} fighters, ${carried.medium} larger, ${carried.large} gunships`),
  fact('Flight lane', `${n(metres)} by ${lane.width} m`),
];
export const sections: Section[] = [
  {
    title: 'Our model',
    tier: 'ours',
    text: [
      'No book and no drawing shows this ship. Her name, her shape and every number on this page are Starhood’s own.',
      'The author was asked about carriers in 2016 and answered that a massive one is a fine idea but a poor investment for the Alliance, for now. She is what the yards might lay down once that changes.',
    ],
  },
  {
    title: 'One way through',
    tier: 'ours',
    text: [
      `Nothing on her deck ever meets anything else. A craft comes home over the stern into an open lane that runs to the bow, so a pilot who misses the deck flies on and out. Fighters turn off through the walls of the lane into the alleys behind the ${2 * tubes.side} tubes, take on fuel and rounds as they move up, and leave by the front.`,
      `Craft too broad for a tube ride on to the lift, ${lift.length} by ${lift.width} m, and down to the gallery. They leave through the mouth in the bow, ${throat.width} m wide and ${throat.height} m high.`,
    ],
  },
  {
    title: 'The gallery',
    tier: 'ours',
    text: [
      `One craft of each kind stands in a hall ${parts.gallery.length} m long and ${hall.width} m wide behind the lift, on a lit turntable. You can walk round each of them, and ride along on a launch.`,
    ],
  },
  {
    title: 'Her name',
    tier: 'ours',
    text: [
      'The Simurgh is the great bird of Persian legend. In Attar’s poem a flock sets out to find her and thirty arrive, and “si murgh” means thirty birds. She has thirty tubes.',
    ],
  },
];
export const links: Link[] = readyCraft.map((to) => ({ to, as: 'carries' }));
