import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'vreen',
  name: 'Vreen',
  tier: 2,
  coalition: 'rindhalu',
  patron: 'rindhalu',
  color: 0xff7ae0,
  emblem: [
    ['M32 2.5L60.5 32L32 61.5L3.5 32Z', 'half'],
    ['M32 9.2L54.8 32L32 54.8L9.2 32Z'],
    ['M32 18.7C36.8 18.7 40.1 22 40.1 26.3C40.1 29.1 38.7 31 36.8 32.5L39.6 44.4H24.4L27.2 32.5C25.3 31 23.9 29.1 23.9 26.3C23.9 22 27.2 18.7 32 18.7Z', 'cut'],
  ],
  figure: false,
  article: {
    summary: 'The third people under direct Rindhalu care, and a closed door. We have the name and the address.',
    facts: [
      { label: 'Body', value: 'Never described', tier: 'wiki' },
      { label: 'First book', value: 'Breakaway', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'They stand level with the Jeraptha in technology and in rank. No client of theirs is known, no ship, no planet and no person. In a coalition that contains the Jeraptha, somebody must be the quiet one.',
        ],
      },
      {
        title: 'What we do not know',
        text: ['What they look like, what they want, and what they think of the spiders. The emblem is a keyhole. We have looked through it and it is dark.'],
      },
    ],
    links: [{ to: 'species/jeraptha', as: 'see also', note: 'They share a patron.' }],
    sources: [exforceWiki('Vreen')],
  },
};
