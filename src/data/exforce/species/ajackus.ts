import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'ajackus',
  name: 'Ajackus',
  tier: 2,
  coalition: 'rindhalu',
  patron: 'rindhalu',
  color: 0xf2e14c,
  emblem: [
    ['M32 2.5L37.1 14.7L48 7.2L45.7 20.2L58.8 19.7L49.9 29.4L61.2 36.2L48.5 39.5L54.3 51.3L41.8 47.2L40.3 60.3L32 50.1L23.7 60.3L22.2 47.2L9.7 51.3L15.5 39.5L2.8 36.2L14.1 29.4L5.2 19.7L18.3 20.2L16 7.2L26.9 14.7Z', 'half'],
    ['M12 32A20 20 0 1 1 52 32A20 20 0 1 1 12 32Z', 'cut'],
    ['M14.4 32A17.6 17.6 0 1 1 49.6 32A17.6 17.6 0 1 1 14.4 32Z'],
    ['M18.7 32A13.3 13.3 0 1 1 45.3 32A13.3 13.3 0 1 1 18.7 32Z', 'cut'],
    ['M35.8 19.6A8.6 8.6 0 1 1 52.9 19.6A8.6 8.6 0 1 1 35.8 19.6Z', 'cut'],
    ['M38.2 19.6A6.2 6.2 0 1 1 50.6 19.6A6.2 6.2 0 1 1 38.2 19.6Z'],
  ],
  figure: false,
  article: {
    summary: 'A people as advanced as the Jeraptha, with the same patrons, about whom next to nothing has been said.',
    facts: [
      { label: 'Body', value: 'Never described', tier: 'wiki' },
      { label: 'First book', value: 'Breakaway', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'They answer directly to the Rindhalu, like the Jeraptha and the Vreen. That makes them one of the stronger peoples in the galaxy. For eleven books nobody thought to bring them up, which may be how they like it.',
        ],
      },
      {
        title: 'What we do not know',
        text: ['Everything else. The emblem is a sun in eclipse: something bright is there, and something is in the way.'],
      },
    ],
    links: [
      { to: 'species/jeraptha', as: 'see also', note: 'They share a patron.' },
      { to: 'species/vreen', as: 'see also', note: 'Just as little is known of them.' },
    ],
    sources: [exforceWiki('Ajackus')],
  },
};
