import type { Article } from '../../encyclopedia/page';

// Her hull is in src/engine/space-navy/hulls/tarawa-ii.ts. What can be counted there is counted here.
export const tarawaII: Article = {
  summary:
    'A block of flats with engines. She has room for 1,800 marines, and twelve landers that each have a front door of their own.',
  aliases: ['EAS Kearsarge', 'Kearsarge'],
  sections: [
    {
      title: 'What she is like',
      text: [
        'From the front she is the Tarawa that you know: a straight deck with eight spots on it, and a long low island with two towers. Her number is a white 3 that can be read from another ship. Then you notice that she has an underside. Where the old ones have a waterline and red paint, she has hatches, guns and a room full of windows.',
        'The Navy had asked for the same ship again, but for space this time. It is said that the yard asked twice whether that was a joke.',
      ],
    },
    {
      title: 'The front doors',
      text: [
        'Each lander lives in a lit alcove in her side, even numbers to port and odd ones to starboard. Two yellow arms hold it by the back and swing it out. Where nobody is at home you see the outline on the floor, which is there so that the space is not filled with boxes.',
        'If you count four empty ones, look on the deck for three. The fourth is in the dock.',
      ],
    },
    {
      title: 'The flats',
      text: [
        'The marines live over the alcoves, behind three rows of windows. It comes to about six marines to a window, and there is a list. Under the edge of the deck a walk runs right round the ship. One lap is 1.4 kilometers, the lamps are always on, and somebody is always running.',
      ],
    },
    {
      title: 'The dock',
      text: [
        'The gate in her stern still folds down to a ramp. Her drives stand on either side of it, two bells to a block, so the door of the garage is between the exhausts. The rule about which of the two may be open is short and is read out every morning.',
      ],
    },
    {
      title: 'What falls out of her',
      text: [
        'Ten hatches in her belly open on racks of pods, twelve to a hatch. A pod takes a few people to the ground in a hurry, or several tons of soup in the same way. The crew painted the noses orange so that they can be found afterwards. Somebody has to watch them go, so there is a glass room underneath her, just ahead of the hatches.',
        'The anchors on her bows are for rocks. Nobody has found mud yet.',
      ],
    },
  ],
};
