import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'bosphuraq',
  name: 'Bosphuraq',
  nickname: 'Birdbrains',
  tier: 2,
  coalition: 'maxolhx',
  patron: 'maxolhx',
  height: 1.8,
  heightTier: 'ours',
  color: 0xffb04a,
  emblem: [
    ['M35.7 13.6L44.9 3.4L45.8 14.5ZM46.8 15.4L58.7 9L53.2 21.9ZM51.4 24.6L60.6 25.5L52.3 34.8Z', 'half'],
    ['M4.3 44C2.5 33.8 8 26.5 18.2 23.7C20.9 14.5 30.2 9.9 38.5 12.6C48.6 16.3 52.3 25.5 50.4 35.7C49.5 44.9 53.2 50.4 58.7 55L50.4 54.1L52.3 59.7L43.1 56L39.4 59.7L33.8 55L25.5 58.7C31.1 51.4 30.2 44 25.5 39.4C19.1 38.5 14.5 37.5 10.8 37.5C8 38.5 6.2 40.3 4.3 44Z'],
    ['M19.1 21.9L35.7 25.1C34.8 30.2 28.3 32 23.7 28.3Z', 'cut'],
  ],
  figure: true,
  article: {
    summary:
      'A proud, bird-like people with an imperial fleet and a long memory. What they remember best is that the Thuranin used to work for them.',
    aliases: ['Birdbrains'],
    facts: [
      { label: 'Body', value: 'Bird-like. The wiki says no more', tier: 'wiki' },
      { label: 'Fleet', value: 'Imperial, to judge by its ships', tier: 'wiki' },
      { label: 'Age', value: 'Among the stars longer than the Thuranin', tier: 'wiki' },
      { label: 'Known for', value: 'Knowing about Elder machines', tier: 'wiki' },
      { label: 'In the story from', value: 'Mavericks, perhaps earlier', tier: 'measured' },
    ],
    sections: [
      {
        title: 'Looks',
        text: [
          'Birds, more or less. That is all we have been able to find. The feathers, the beak and the height of the figure on this page are ours.',
        ],
      },
      {
        title: 'Old quarrels',
        text: [
          'The Thuranin were their clients once. Now both stand on the same step below the Maxolhx, and neither has got over it. People who know them well argue about whether they hate the Jeraptha, their real enemy, half as much as each other.',
          'The Maxolhx treat the Thuranin as tools. With the Bosphuraq they are a little warmer. They have been known to ask them about Elder technology, and to listen to the answer.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'By proxy, where possible. A strong people that falls on a weaker one may bring the great powers down on its own head. So when the Ruhar or the Torgalau need hurting, the Bosphuraq send the Wurgalan.',
          'Their warships carry the names of old battles. One heavy cruiser is the fourth to bear hers, for a fight more than two thousand years ago. There has been little to add to the list lately.',
        ],
      },
      {
        title: 'Blamed for a ghost',
        book: 9,
        text: [
          'Humans needed somebody to be guilty of their raids on the Maxolhx, and picked the Bosphuraq. A warship called Valkyrie went about in the part of a rogue Bosphuraq crew, manifesto and all. The Maxolhx believed it for long enough to do their loyal clients a great deal of harm.',
        ],
      },
      {
        title: 'Learning to leave',
        book: 13,
        text: [
          'After a disastrous battle with humans at Baspent, the fleet had orders never to fight them again. At Funandeng sixty-eight Bosphuraq warships gave up a planet to a human fleet one fifth their size. It was not a human fleet. It was the Jeraptha, dressed up.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Nearly everything about their bodies and their daily life. Not one Bosphuraq is named on the wiki pages we have read.',
        ],
      },
    ],
    links: [
      { to: 'species/jeraptha', as: 'enemy of' },
      { to: 'valkyrie', as: 'see also', book: 9, note: 'She borrowed their name.' },
    ],
    sources: [exforceWiki('Bosphuraq'), exforceWiki('The_Tashamabung'), exforceWiki('Timeline')],
  },
};
