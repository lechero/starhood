import type { BlackShipHull } from '../../../engine/black-ship-fleet';
import { sidePage, type ShipText } from '../text';

export const pirateShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-pirate-fighter': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'Pirates have no shipyard. They take a civil craft and add guns until it will not carry more. The result is about as good as a Seagull, the cheapest fighter of the Navy.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A fat square wedge under plates that do not match, with pipes on the outside and yellow warning paint round the missile tubes. Small blue lamps look out of the bow like the eyes of a spider. The words on her side are painted by hand, and they are ours.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Thousands of them fly at Fanhurst, with drones in front as shields. That is their best trick. Without it a Navy pilot shoots down five for each one lost, and with it the numbers come out nearly even.',
        ],
        book: 3,
      },
    ],
    crew: ['tbs-human'],
    links: [{ to: 'tbs-civil-fighter', as: 'see also' }],
    aliases: ['raider scrap'],
  },
  'tbs-pirate-gunship': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'A small civil ship with a crew, rebuilt to stop other civil ships. Pirates have boarded Navy vessels as well. In the book an officer remembers such a day, and the commoner who died to save them.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A long flat bug with armor in rows like tiles on a roof. The turrets stand where there was room, so the left side does not match the right.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Former haulers with small turrets and missiles of short reach. The prototype fighters shoot them first, before anybody has seen where the shot came from.',
        ],
        book: 3,
      },
    ],
    crew: ['tbs-human'],
    links: [{ to: 'tbs-patrol-gunship', as: 'see also' }],
    aliases: ['raider skull'],
  },
  'tbs-pirate-destroyer': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'A freighter that calls herself a destroyer. A real one of the Navy is half as long again and would not need to stop for her.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'You can still see the freighter: a long spine with frames for cargo, now filled with armor and guns. There is a skull plate with red lamps at the bow, thin masts point in all directions, and one of her three engines is larger than the others.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Three of them sail in the fleet of one pirate lord, rebuilt so often that they come close to a real warship. They have rail guns, lasers and point defense.',
        ],
        book: 3,
      },
    ],
    crew: ['tbs-human'],
    links: [
      { to: 'tbs-freighter', as: 'see also' },
      { to: 'tbs-light-destroyer', as: 'see also' },
    ],
    aliases: ['converted freighter boast'],
  },
  'tbs-pirate-light-freighter': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'She carries what the fighters take. A freighter does not look like a pirate until she is close, and that is worth more than a gun.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A cathedral that flies: a narrow bow, a broad stern and one tall tower with a mast. Every surface is full of pipes, ribs and small boxes, with a few warm windows between them.',
        ],
      },
    ],
    crew: ['tbs-human'],
    links: [{ to: 'tbs-pirate-heavy-freighter', as: 'sister of' }],
    aliases: ['cargo smuggler tower'],
  },
  'tbs-pirate-heavy-freighter': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'The heavy freighter is the largest ship that a civilian may own. Pirates make a home of one. It has a hangar, a market, a workshop and a brig, and it can leave before the Navy comes.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A mountain at the stern and a long flat hold in front of it, with round pods along the sides like boilers. A wide ramp at the bow lets raiders and their loot in. Orange lights burn everywhere, and there are two rows of engines. Book three gives her close to 2 km and hundreds of marks on her hull. We painted the marks ourselves, and every one is a joke of ours.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Eight of them sail in a pirate fleet of 120 ships, and most groups of that fleet follow one. Each has the firepower of a destroyer and brings fighters as well, like a poor man’s carrier. The shield is her weak side. Rail guns strip it, and two volleys from heavy lasers reach the reactor. For the Carver of Entrails, Noir Navio needs one shot.',
        ],
        book: 3,
      },
    ],
    crew: ['tbs-human'],
    links: [
      { to: 'tbs-pirate-fighter', as: 'carries' },
      { to: sidePage('tbs-wood-shaft'), as: 'see also' },
    ],
    aliases: ['mobile base mother ship carrier Carver of Entrails Red Decimator'],
  },
};
