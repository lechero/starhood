import type { BlackShipHull } from '../../../engine/black-ship-fleet';
import { peoplePage, type ShipText } from '../text';

export const ykantiShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-longstride': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'No Ykanti ship flies in Book one. The wiki gives this one her full and splendid name and one fine picture, and says how the Hierarchy thinks: a few ships, each better than the human ship of her class, and each dearer and harder to keep.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A long neck of two parallel blades reaches forward from broad shoulders. She is white above, brown and bare metal below, with bright blue panels and gold lines. Round violet pods sit on both sides, and seven engines burn in a ring at the stern.',
          'Her decks are two meters high, because the people who walk them are 1.2 meters tall. The rows of lights stand closer together than on a human ship, and that makes her look larger still.',
        ],
      },
    ],
    crew: ['tbs-ykanti'],
    links: [{ to: 'tbs-needle', as: 'carries' }],
    aliases: ['Longstride dreadnought flagship Hierarchy'],
  },
  'tbs-needle': {
    sections: [
      {
        title: 'What the wiki tells',
        text: ['The Ykanti answer to the Raptor. It is named, drawn and not described any further.'],
      },
      {
        title: 'Our model',
        text: [
          'A very long nose with a red tip, swept wings and tail feathers, because this one also flies in air. The cockpit is short and high, and the seat has a slot at the back for the tail of the pilot. She comes from the same workshop as the dreadnought. Put the two side by side and look for the blue panels.',
        ],
      },
    ],
    crew: ['tbs-ykanti'],
    links: [
      { to: 'tbs-raptor', as: 'see also' },
      { to: 'tbs-longstride', as: 'based at' },
    ],
    aliases: ['fighter bird'],
  },
  'tbs-ykanti-frigate': {
    sections: [
      {
        title: 'Why she is here',
        text: [
          'The sources say that Ykanti ships trade and stand guard, and no source draws one. We made this frigate from the shapes of the dreadnought, so that the Hierarchy has more than a giant and a fighter.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'One neck, two violet pods, and a fan of three fins like a tail. She is about as long as a human frigate and carries less, since three decks of hers take the room of two of theirs and most of it goes to machines.',
        ],
      },
    ],
    crew: ['tbs-ykanti'],
    links: [{ to: 'tbs-ykanti-freighter', as: 'see also' }],
    aliases: ['guard'],
  },
  'tbs-ykanti-freighter': {
    sections: [
      {
        title: 'Why she is here',
        text: [
          'Ykanti parts turn up at Wood Shaft, so something must carry them there. No source shows a freighter, and this one is ours.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A short neck, then six cargo pods shaped like eggs in two rows along one beam. The pods come off. Six is the number of Ykanti fingers, toes and eyes, and we let their builders count by it.',
        ],
      },
    ],
    crew: ['tbs-ykanti'],
    links: [
      { to: 'tbs-wood-shaft', as: 'see also' },
      { to: peoplePage('tbs-ykanti'), as: 'see also' },
    ],
    aliases: ['cargo eggs trade'],
  },
};
