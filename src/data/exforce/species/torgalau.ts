import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'torgalau',
  name: 'Torgalau',
  tier: 3,
  coalition: 'rindhalu',
  patron: 'jeraptha',
  color: 0x8fa3b8,
  emblem: [
    ['M5.5 60.5V31C5.5 16.3 20.2 8.4 32 2.5C43.8 8.4 58.6 16.3 58.6 31V60.5Z', 'half'],
    ['M30 3.5L32 2.5L34 3.5V13.8C38.4 15.3 38.4 21.2 35 22.7V26.1H45.8C47.2 26.1 47.7 27.1 47.7 28.6V32L32 57.6L16.3 32V28.6C16.3 27.1 16.8 26.1 18.2 26.1H29.1V22.7C25.6 21.2 25.6 15.3 30 13.8Z'],
  ],
  figure: false,
  article: {
    summary:
      'Devout, strict and never amused. Fate has made them the clients of the galaxy’s keenest gamblers.',
    facts: [
      { label: 'Body', value: 'Never described', tier: 'wiki' },
      { label: 'Government', value: 'Unknown. Religion comes into it', tier: 'measured' },
      { label: 'Known for', value: 'Telling you what you did wrong', tier: 'wiki' },
      { label: 'In the story from', value: 'Zero Hour, perhaps earlier', tier: 'measured' },
    ],
    sections: [
      {
        title: 'The lecture',
        text: [
          'A Ruhar cadet once summed them up for his human friends: stiff, no sense of humour, and ready with a sermon whenever they see something they disapprove of. They disapprove of nearly everything. A human sergeant boiled this down to a nickname, which we leave to the Mavericks book Freefall.',
          'Their faith is the one thing everybody mentions, and nobody explains. We do not know what they believe, only that you should too.',
        ],
      },
      {
        title: 'Badly matched',
        text: [
          'Their patrons would bet on a funeral. Their fellow clients, the Ruhar, are merely polite. The Torgalau stay in the coalition, do their share, and have a client of their own, the Lemoostra. In the war they face the Wurgalan, whom the Bosphuraq send against them.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'What they look like. No book we know of says, so there is no figure here. Their emblem is a plumb line, the tool for finding out what is not straight.',
          'The sources also disagree about their rank. Zero Hour speaks of them as equals of the Jeraptha. Later books make them clients, and we follow those.',
        ],
      },
    ],
    sources: [exforceWiki('Torgalau'), exforceWiki('Bosphuraq')],
  },
};
