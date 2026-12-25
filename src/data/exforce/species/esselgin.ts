import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'esselgin',
  name: 'Esselgin',
  nickname: 'Snakes',
  tier: 2,
  coalition: 'maxolhx',
  patron: 'maxolhx',
  height: 1.9,
  heightTier: 'ours',
  color: 0x2fd6c8,
  emblem: [
    ['M38.9 30.3A2.4 2.4 0 0 1 36.6 26.1L48.9 19.4A2.4 2.4 0 0 1 51.2 23.6Z'],
    ['M49.1 23.5A2.2 2.2 0 0 1 51 19.5L56.7 22.4A2.2 2.2 0 0 1 54.8 26.4Z'],
    ['M35.3 27.2A2.4 2.4 0 0 1 38.2 31L27.7 38.7A2.4 2.4 0 0 1 24.9 34.9Z'],
    ['M27.2 34.8A2.2 2.2 0 0 1 25.3 38.8L19.6 35.9A2.2 2.2 0 0 1 21.5 31.9Z'],
    ['M35 43.9A2.4 2.4 0 0 1 34.7 48.7L22.3 47.7A2.4 2.4 0 0 1 22.7 42.9Z'],
    ['M21 43.8A2.2 2.2 0 0 1 24 46.8L19.2 51.6A2.2 2.2 0 0 1 16.2 48.6Z'],
    ['M43.6 41.8Q47.3 41.3 48.7 41.4 50.2 41.5 51.2 42.8 52.2 43.9 52.6 45 52.8 46.3 52.2 47.8 51.4 49.3 50.2 50.6 48.9 51.8 47.1 52.3 45.3 52.7 43.3 52.7 41.4 52.6 40.1 51.8 38.7 50.9 38 50.2 37.3 49.4 37.6 48.6 37.8 47.7 38.7 45.6 39.4 43.4 40.6 41.8 41.8 40.3 43.2 36.4 44.7 32.5 42.7 28.9 40.8 25.2 38.7 23.2 36.6 21.1 34.4 18.8 32.2 16.5 28.8 13.3A4.9 4.9 0 0 0 21.9 20.3Q25.2 23.6 27.3 25.6 29.3 27.7 31.3 29.8 33.3 32 34 32.8 34.6 33.4 34.2 33.8 33.8 34.1 32 36.9 30.3 39.6 29.3 42.4 28.4 45.2 28.5 48.9 28.6 52.7 31 55.4 33.3 58.3 36.5 59.6 39.7 60.9 43.1 60.7 46.7 60.6 49.9 59.2 53.1 57.9 55.2 55.1 57.3 52.5 58 49.3 58.7 46.3 57.5 43.5 56.2 40.8 54 39.2 51.9 37.7 49.2 37.9 46.6 38 43.2 39.3Z'],
    ['M30.1 23.4C23.4 26.3 15.8 24.4 12 17.7C9.2 12 11.1 6.3 14.9 3.9C20.6 2.5 27.2 5.4 32 10.1C35.8 15.8 34.9 20.6 30.1 23.4Z'],
    ['M13.3 13.4A2.5 2.5 0 1 1 18.3 13.4A2.5 2.5 0 1 1 13.3 13.4Z', 'cut'],
    ['M21.9 8A2.5 2.5 0 1 1 26.9 8A2.5 2.5 0 1 1 21.9 8Z', 'cut'],
  ],
  figure: true,
  article: {
    summary:
      'The youngsters of the Maxolhx coalition: slender, clever and quick to mention that they never had to serve anyone but the top.',
    aliases: ['Snakes'],
    facts: [
      { label: 'Body', value: 'Long and slim, on two legs, like a salamander', tier: 'wiki' },
      { label: 'Age', value: 'Much younger than their equals', tier: 'wiki' },
      { label: 'Known for', value: 'Bragging rights', tier: 'wiki' },
      { label: 'In the story from', value: 'Zero Hour, perhaps earlier', tier: 'measured' },
    ],
    sections: [
      {
        title: 'Snakes with legs',
        text: [
          'The nickname is unfair. They have arms and legs and stand upright, and the nearest thing on Earth is a salamander. Still, there is something in the long body that made other peoples think of the legless reptiles of their own worlds, and humans agreed.',
        ],
      },
      {
        title: 'Straight to the top',
        text: [
          'The Thuranin spent ages under the Bosphuraq before they were allowed to deal with the Maxolhx themselves. The Esselgin skipped all that. They were taken on directly, caught up with peoples far older than they are, and have been insufferable about it since.',
          'They have no known clients. They may simply not have found one yet.',
        ],
      },
      {
        title: 'Three trips to the Roach Motel',
        book: 5,
        text: [
          'There is a star system where ships go in and do not come out. The Esselgin tried it at least three times. Some of their people were stranded there with other lost crews. Later, humans picked over the wrecks and used Esselgin parts to give the Flying Dutchman a new mind.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Most of it. By the wiki’s account humans have never met them face to face. No ship of theirs is described, and no Esselgin has a name. The height and the finer points of the figure are ours.',
        ],
      },
    ],
    links: [
      { to: 'species/thuranin', as: 'see also', note: 'Equals now. Only one of the two had to work its way up.' },
      { to: 'dutchman-3', as: 'see also', book: 5, note: 'Thinks with parts of their wrecks.' },
    ],
    sources: [exforceWiki('Esselgin'), exforceWiki('Gingerbread')],
  },
};
