import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'human',
  name: 'Humanity',
  nickname: 'Monkeys',
  tier: 4,
  coalition: 'none',
  height: 1.8,
  heightTier: 'measured',
  color: 0x6fb2ff,
  emblem: [
    ['M2.5 32A29.5 29.5 0 1 1 61.5 32A29.5 29.5 0 1 1 2.5 32Z', 'half'],
    ['M19.7 35.9C19.7 31 23.2 29.1 27.1 29.1L39.9 29.1C43.8 29.1 46.8 32 46.8 36.9L45.8 44.8C44.8 52.7 39.9 56.6 33 56.6C26.1 56.6 20.2 51.7 19.7 44.8Z'],
    ['M28.5 35.3A3.3 3.3 0 0 1 21.8 36.5L18.3 16.4A3.3 3.3 0 0 1 25 15.2Z'],
    ['M35.3 33.9A3.3 3.3 0 0 1 28.7 34.1L28.2 10A3.3 3.3 0 0 1 34.9 9.8Z'],
    ['M42.2 34.3A3.3 3.3 0 0 1 35.5 33.7L37.5 13A3.3 3.3 0 0 1 44.2 13.6Z'],
    ['M46.3 39A3 3 0 0 1 40.6 36.8L46.4 21.1A3 3 0 0 1 52.1 23.2Z'],
    ['M26.7 44.3A3.5 3.5 0 0 1 21.6 49.2L9.3 36.4A3.5 3.5 0 0 1 14.4 31.5Z'],
  ],
  figure: true,
  article: {
    summary:
      'Us, as the galaxy sees us: a backward species at the wrong end of a wormhole, good at bad ideas. Several of those ideas are now studied by admirals who wish we had not had them.',
    aliases: ['Humans', 'Monkeys', 'People of Earth'],
    facts: [
      { label: 'Home', value: 'Earth', tier: 'wiki' },
      { label: 'Body', value: 'Two legs, two arms, no fur to speak of', tier: 'wiki' },
      { label: 'Hands', value: 'Four fingers and a thumb', tier: 'measured' },
      { label: 'Government', value: 'Many nations that rarely agree', tier: 'wiki' },
      { label: 'Known for', value: 'Ideas that should not work', tier: 'wiki' },
      { label: 'First book', value: 'Columbus Day', tier: 'wiki' },
      { label: 'Status', value: 'Independent, against the odds', tier: 'wiki', book: 1 },
    ],
    sections: [
      {
        title: 'Seen from outside',
        text: [
          'Take away the flattering mirror and this is what is left: middling height, no claws, no armour, unimpressive teeth. The usual word for us out there is monkeys. The Maxolhx are said to be the people most like us inside, which pleases neither side.',
          'Every height in this encyclopedia is easier to read with a human standing beside it. That is our main job on the chart.',
        ],
      },
      {
        title: 'The day it started',
        text: [
          'Humans believed they were alone until Columbus Day, when Ruhar ships came down and wrecked Earth’s industry. A wormhole had shifted and put our world on somebody’s front line. Then the Kristang drove the Ruhar off. Grateful nations put together an army, the United Nations Expeditionary Force, and sent it to fight beside the rescuers on a planet the troops named Paradise.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'Badly equipped and well trained. A human army owns nothing that could scratch a warship, so it borrows, steals and improvises. What aliens find hard to forgive is that a mind with so little to work with keeps finding the door nobody had thought to lock.',
        ],
      },
      {
        title: 'Which side are we on?',
        book: 1,
        text: [
          'The Kristang turned out to be the ones to fear. On Paradise they ordered human soldiers to shoot unarmed Ruhar, and some of those soldiers refused. Joe Bishop was one. In a Ruhar warehouse he met an ancient mind in a beer can, and with its help a couple of dozen humans stole first a frigate and then a star carrier. Earth was soon free, and nobody out there was supposed to know how.',
          'The troops left on Paradise came under Ruhar rule. A minority stayed loyal to the Kristang and paid terribly for it.',
        ],
      },
      {
        title: 'What came of it',
        book: 12,
        text: [
          'Hiding worked until it did not. Humanity now has a navy of bought, captured and politely stolen ships, a ghost ship that frightens both great powers, and friends among the Jeraptha and the Verd-kris. The Rindhalu ordered their whole coalition to stop talking to us. Not everyone listened.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Whether tier 4 is still right. The fan wiki grades the crew of one stolen ship at 0.75, and does not sound sure about it.',
        ],
      },
    ],
    named: {
      title: 'People you will meet',
      list: [
        { name: 'Joe Bishop', also: ['Barney'], note: 'A soldier from Maine who caught his first alien with an ice cream truck. Most of what follows is his idea.' },
        { name: 'Margaret Adams', note: 'A Marine sergeant with little patience for nonsense, posted to a crew that runs on it.' },
        { name: 'Chang Kong', note: 'A Chinese officer, calm and dry. He refused the same order as Bishop.' },
        { name: 'Emily Perkins', note: 'A major on Paradise who decided that humans had better make themselves useful.' },
        { name: 'Jeremy Smythe', note: 'British special forces. He treats impossible raids as a scheduling problem.', book: 2 },
        { name: 'Hans Chotek', also: ['Count Chocula'], note: 'A diplomat sent to keep the pirates in order. It did not take.', book: 3 },
        { name: 'Mark Friedlander', note: 'A scientist who spends his career being told that he could not possibly understand.', book: 5 },
      ],
    },
    links: [
      { to: 'species/kristang', as: 'enemy of', book: 1, note: 'After a short and unhappy time as their soldiers.' },
      { to: 'species/maxolhx', as: 'enemy of', book: 7 },
      { to: 'species/jeraptha', as: 'ally of', book: 12, note: 'The Jeraptha had money on it.' },
      { to: 'species/verd-kris', as: 'ally of', book: 8.5, note: 'They fight side by side in the Alien Legion.' },
      { to: 'org/mavericks', as: 'see also', book: 6 },
    ],
    sources: [exforceWiki('Humans'), exforceWiki('Timeline'), exforceWiki('Keepers_of_the_Faith')],
  },
};
