import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'lemoostra',
  name: 'Lemoostra',
  tier: 4,
  coalition: 'rindhalu',
  patron: 'torgalau',
  color: 0xa8c66c,
  emblem: [
    ['M8 3H16V10H48V3H56V46H48V37H16V46H8ZM16 17V30H48V17Z', 'half'],
    ['M3 50H61V60H3Z'],
  ],
  figure: false,
  article: {
    summary:
      'The lowest rung of a very long ladder. The Lemoostra answer to the Torgalau, who answer to the Jeraptha, who answer to the Rindhalu, who may get round to it.',
    facts: [
      { label: 'Body', value: 'Never described', tier: 'wiki' },
      { label: 'Steps to the top', value: 3, tier: 'measured' },
      { label: 'Technology', value: 'On a level with humans', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'Their name, their level of technology and their patron. The books hardly speak of them. A people no more advanced than we were, looked after by the sternest preachers in the galaxy, must have a story. Nobody has told it yet.',
        ],
      },
      {
        title: 'What we do not know',
        text: ['Everything else, looks included. The emblem shows their place and nothing more.'],
      },
    ],
    sources: [exforceWiki('Lemoostra')],
  },
};
