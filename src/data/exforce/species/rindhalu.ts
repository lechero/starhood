import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'rindhalu',
  name: 'Rindhalu',
  nickname: 'Spiders',
  tier: 1,
  coalition: 'rindhalu',
  height: 2.3,
  heightTier: 'ours',
  color: 0xb8f7c6,
  emblem: [
    ['M8 3H56V10H8ZM8 54H56V61H8Z'],
    ['M12 13H52C52 25 42 28 37 32C42 36 52 39 52 51H12C12 39 22 36 27 32C22 28 12 25 12 13Z', 'half'],
    ['M16 17H48C46 24 38 27 34.5 31V42C39 43 43 46 45 51H19C21 46 25 43 29.5 42V31C26 27 18 24 16 17Z'],
  ],
  figure: true,
  article: {
    summary:
      'The oldest living people in the galaxy, and the cleverest. They are on your side, probably. They will let you know in eight years.',
    aliases: ['Spiders'],
    facts: [
      { label: 'Home', value: 'Lost, in the first war with the Maxolhx', tier: 'wiki' },
      { label: 'Body', value: 'A many-legged hunter in a thin, diamond-hard shell', tier: 'wiki' },
      { label: 'Size', value: 'A head or two taller than a Maxolhx', tier: 'wiki' },
      { label: 'Smell', value: 'Wet smoke and sulphur', tier: 'wiki' },
      { label: 'Government', value: 'Committees', tier: 'wiki' },
      { label: 'Known for', value: 'Patience', tier: 'wiki' },
      { label: 'Met in person from', value: 'Critical Mass', tier: 'measured' },
    ],
    sections: [
      {
        title: 'A warning about the figure',
        text: [
          'If spiders trouble you, leave the picture for another day. Even the Jeraptha, who are beetles, feel their skin creep.',
        ],
      },
      {
        title: 'Shell, hair and smoke',
        text: [
          'Of all the thinking peoples we know, only they kept a hard shell. They bred it thin and strong, and grew bones inside as well. It is covered in fine hairs that are sensors. Each moves by itself, tasting the air. You see it from the corner of your eye.',
          'Then there is the smell, like a fire of rotten wood that never quite caught. It is faint. Most smells fade as you get used to them. This one grows.',
        ],
      },
      {
        title: 'No hurry',
        text: [
          'They were careful and quiet long before they met anyone, and they still are. A problem is noticed, then discussed, then discussed again. To raise it in committee within three years, and to do something about it six or eight years after it has gone wrong, is thought of as brisk.',
        ],
      },
      {
        title: 'Teachers',
        text: [
          'They found the Maxolhx and brought them up, for a thousand years or more. It was kindly meant. The pupils used Elder weapons on them and destroyed their home world. The Rindhalu fired back, and the Elders’ Sentinels came to punish both.',
          'They rebuilt. They have a coalition now, and their clients do the fighting. Six neutral places are set aside where the old enemies can meet to talk.',
        ],
      },
      {
        title: 'And humans',
        book: 11,
        text: [
          'They looked at what humans had done and gave an order to every people in their coalition: have nothing to do with them. A battleship was sent to make sure the Jeraptha had heard. For the Rindhalu this was lightning speed, which shows how worried they were.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'How many legs. The sources say many and leave it there. The number on our figure is ours, and so is the height, since it is measured against a Maxolhx and we had to guess that too.',
        ],
      },
    ],
    named: {
      title: 'Known Rindhalu',
      list: [{ name: 'Kashelob', note: 'Met the Maxolhx captain Illiath on neutral ground to talk about a ghost ship.', book: 10 }],
    },
    sources: [exforceWiki('Rindhalu'), exforceWiki('The_Epthelion'), exforceWiki('Timeline')],
  },
};
