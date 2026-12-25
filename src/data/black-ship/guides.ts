import type { TopicText } from './text';
import { placePage, sidePage } from './text';

// Lists and drawings of the whole universe. What it is and whose is in ./introduction.ts. `scene` names the drawing of a page, if it has one.
export type Guide = TopicText & { scene?: 'line-up' | 'houses' | 'animals' };

export const guides: readonly Guide[] = [
  {
    id: 'guide/tbs-line-up',
    name: 'The Black Ship: every ship by size',
    type: 'Line-up',
    summary: 'From a probe of 4 meters to a battleship of 5,800, in four steps, each on one scale.',
    color: '#83c9ff',
    scene: 'line-up',
    sections: [
      {
        title: 'Why four steps',
        text: [
          'The largest ship here is over a thousand times as long as the smallest. On one picture the small one would be thinner than a line. So each step has a scale of its own, and one shape from the step before stands beside it to compare.',
        ],
      },
      {
        title: 'Where the sizes come from',
        text: [
          'The author has published drawings with printed sizes for eight black ships, and the book gives a length for some others. We worked the rest out from what the story compares, or chose it. Each ship’s page says which.',
        ],
      },
    ],
    links: [
      { to: 'tbs-dragonfly', as: 'see also' },
      { to: 'tbs-navy-battleship', as: 'see also' },
    ],
    aliases: ['size chart scale comparison length'],
  },
  {
    id: 'guide/tbs-houses',
    name: 'The Black Ship: who stands with whom',
    type: 'Map of the houses',
    summary: 'The noble houses in the first weeks of the civil war, the two sides and the ones who wait.',
    color: '#e8d59a',
    scene: 'houses',
    sections: [
      {
        title: 'Vassals and friends',
        text: [
          'A vassal has sworn to obey a greater house and may not choose. A friend may, and could choose again. A knight banneret stands under the protection of one great house and obeys nobody else.',
        ],
      },
      {
        title: 'Which fleet follows whom',
        text: [
          'Ten fleets guard the realm. On the wiki the First, Second, Fourth, Seventh and Eighth stay with the Prince. The Third, Sixth, Ninth and most of the Tenth follow the Duke. The Fifth has eight battleships and remains at the Erebian border.',
        ],
      },
    ],
    links: [
      { to: sidePage('tbs-astor'), as: 'see also' },
      { to: sidePage('tbs-draymor'), as: 'see also' },
      { to: sidePage('tbs-cayston'), as: 'see also' },
    ],
    aliases: [
      'houses nobles allies vassals Kalon Winfield Valto Finnegan Gimor Lintar Tempest Cintor Tigan Ishtal Wunder Ionatti Emerald',
    ],
  },
  {
    id: 'guide/tbs-peoples',
    name: 'The Black Ship: other peoples',
    type: 'Peoples with a line or two',
    summary: 'Who else lives in this universe, as far as anybody has told.',
    color: '#9fb0bd',
    sections: [
      {
        title: 'The peoples of the Tilgor Alliance',
        text: [
          'Five peoples share one alliance, and humans are one of them. The wiki names the others as Jikonians, Kolgadon, K’Rellians and Maa’kulozea. We know of no description that we could draw from, so there is none here.',
        ],
      },
      {
        title: 'The people of the Zarma Compact',
        text: ['Insects who fly in small, quick ships. That is the whole of it.'],
      },
      {
        title: 'Somebody from the later books',
        text: [
          'The Ur Diviners: figures in robes and masks with powers of the mind, says the wiki. They belong to later books.',
        ],
        book: 3,
      },
      {
        title: 'Why this page is short',
        text: [
          'We could have made something up. An honest gap is better, because somebody may fill it one day, and that somebody should be the author.',
        ],
      },
    ],
    links: [{ to: 'tbs-tilgor-fighter', as: 'see also' }],
    aliases: ['Tilgor Zarma Jikonian Kolgadon K’Rellian Maa’kulozea insects'],
  },
  {
    id: 'guide/tbs-animals',
    name: 'The Black Ship: animals',
    type: 'Wild things, large and edible',
    summary: 'A bird that you should run from, a pest that sings at night, and a bug that people eat.',
    color: '#8fcf7a',
    scene: 'animals',
    sections: [
      {
        title: 'Clix’al',
        text: [
          'A running bird of Volantis, as tall as a door and a half. It is fierce, tough, fast and not clever at all. It eats livestock and ruins crops, so rangers hunt it for pay. Its long feathers are bright green. In the book something is as fast as an angry clix’al, and everybody knows what is meant. Children play a chasing game of that name.',
        ],
      },
      {
        title: 'Lacoa',
        text: ['A bug that is sold as a ration. It is crunchy outside, chewy inside and full of sour juice.'],
      },
      {
        title: 'Faswa',
        text: ['A small pest that sings at night. Nobody has described the singer, so we do not draw it.'],
      },
      {
        title: 'Named, and no more',
        text: [
          'The wiki also has a razorclaw, a quilndirk and a vizdir eel. We have not been able to read those pages, so here are only the names.',
        ],
      },
    ],
    facts: [
      { label: 'Height of a clix’al', value: 3, unit: 'm', tier: 'stated', at: 'ch 5, 1:04:59' },
      { label: 'On the wiki', value: '2.4 to 2.8 m', tier: 'wiki' },
    ],
    links: [{ to: placePage('volantis'), as: 'see also' }],
    aliases: ['clix’al clixal bird lacoa bug faswa razorclaw quilndirk vizdir eel beasts'],
  },
];
