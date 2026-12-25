import type { TopicText } from './text';
import { peoplePage, placePage, sidePage } from './text';

// Pages about the universe itself. `scene` names the drawing of a page, if it has one.
export type Guide = TopicText & { scene?: 'line-up' | 'houses' | 'animals' };

export const guideTexts: readonly Guide[] = [
  {
    id: 'guide/tbs-start',
    name: 'The Black Ship: where to begin',
    type: 'A way in',
    description: 'A garbage pilot, a stolen throne, and a fleet of ships that no scanner can see.',
    color: '#9a8cff',
    sections: [
      {
        title: 'What it is about',
        text: 'Wyatt Staples is 21 and flies compost to a barren rock. One day a royal yacht asks for help, and nobody answers but him. The Duke has seized the throne. The Prince is on the run with twenty-one ships, and a noble does not sit at one table with a man like Wyatt. Then ships turn up that nobody built and nobody can see. This is the story of a civil war, of the question who may command, and of one of those ships.',
      },
      {
        title: 'Read these five first',
        text: 'Noir Navio is the ship on the cover. The compost hauler is where it all begins. The Drazzan are the reason why everybody is afraid of the dark. House Astor and Wood Shaft are the two places where Wyatt finds people who believe in him.',
      },
      {
        title: 'What we cover',
        text: 'Whatever gives away who changes sides, or what becomes of a ship or a person, stays covered until you ask for it. So do the ships that only later books show. Tell us at the foot of any page how far you have read.',
      },
    ],
    links: [
      { to: 'tbs-noir-navio', as: 'see also' },
      { to: 'tbs-compost-hauler', as: 'see also' },
      { to: peoplePage('tbs-drazzan'), as: 'see also' },
      { to: sidePage('tbs-astor'), as: 'see also' },
      { to: sidePage('tbs-wood-shaft'), as: 'see also' },
    ],
    aliases: 'start introduction overview Book one TBSU',
  },
  {
    id: 'guide/tbs-line-up',
    name: 'The Black Ship: every ship by size',
    type: 'Line-up',
    description: 'From a probe of 4 meters to a battleship of 5,800, in four steps, each on one scale.',
    color: '#83c9ff',
    scene: 'line-up',
    sections: [
      {
        title: 'Why four steps',
        text: 'The largest ship here is over a thousand times as long as the smallest. On one picture the small one would be thinner than a line. So each step has a scale of its own, and one shape from the step before stands beside it to compare.',
      },
      {
        title: 'Where the sizes come from',
        text: 'The author has published drawings with printed sizes for eight black ships, and the book gives a length for some others. We worked the rest out from what the story compares, or chose it. Each ship’s page says which.',
      },
    ],
    links: [
      { to: 'tbs-dragonfly', as: 'see also' },
      { to: 'tbs-navy-battleship', as: 'see also' },
    ],
    aliases: 'size chart scale comparison length',
  },
  {
    id: 'guide/tbs-houses',
    name: 'The Black Ship: who stands with whom',
    type: 'Map of the houses',
    description: 'The noble houses in the first weeks of the civil war, the two sides and the ones who wait.',
    color: '#e8d59a',
    scene: 'houses',
    sections: [
      {
        title: 'Vassals and friends',
        text: 'A vassal has sworn to obey a greater house and may not choose. A friend may, and could choose again. A knight banneret stands under the protection of one great house and obeys nobody else.',
      },
      {
        title: 'Which fleet follows whom',
        text: 'Ten fleets guard the realm. On the wiki the First, Second, Fourth, Seventh and Eighth stay with the Prince. The Third, Sixth, Ninth and most of the Tenth follow the Duke. The Fifth has eight battleships and remains at the Erebian border.',
      },
    ],
    links: [
      { to: sidePage('tbs-astor'), as: 'see also' },
      { to: sidePage('tbs-draymor'), as: 'see also' },
      { to: sidePage('tbs-cayston'), as: 'see also' },
    ],
    aliases:
      'houses nobles allies vassals Kalon Winfield Valto Finnegan Gimor Lintar Tempest Cintor Tigan Ishtal Wunder Ionatti Emerald',
  },
  {
    id: 'guide/tbs-peoples',
    name: 'The Black Ship: other peoples',
    type: 'Peoples with a line or two',
    description: 'Who else lives in this universe, as far as anybody has told.',
    color: '#9fb0bd',
    sections: [
      {
        title: 'The peoples of the Tilgor Alliance',
        text: 'Five peoples share one alliance, and humans are one of them. The wiki names the others as Jikonians, Kolgadon, K’Rellians and Maa’kulozea. We know of no description that we could draw from, so there is none here.',
      },
      {
        title: 'The people of the Zarma Compact',
        text: 'Insects who fly in small, quick ships. That is the whole of it.',
      },
      {
        title: 'Somebody from the later books',
        text: 'The Ur Diviners: figures in robes and masks with powers of the mind, says the wiki. They belong to later books.',
        spoils: 3,
      },
      {
        title: 'Why this page is short',
        text: 'We could have made something up. An honest gap is better, because somebody may fill it one day, and that somebody should be the author.',
      },
    ],
    links: [{ to: 'tbs-tilgor-fighter', as: 'see also' }],
    aliases: 'Tilgor Zarma Jikonian Kolgadon K’Rellian Maa’kulozea insects',
  },
  {
    id: 'guide/tbs-animals',
    name: 'The Black Ship: animals',
    type: 'Wild things, large and edible',
    description: 'A bird that you should run from, a pest that sings at night, and a bug that people eat.',
    color: '#8fcf7a',
    scene: 'animals',
    sections: [
      {
        title: 'Clix’al',
        text: 'A running bird of Volantis, as tall as a door and a half. It is fierce, tough, fast and not clever at all. It eats livestock and ruins crops, so rangers hunt it for pay. Its long feathers are bright green. In the book something is as fast as an angry clix’al, and everybody knows what is meant. Children play a chasing game of that name.',
      },
      {
        title: 'Lacoa',
        text: 'A bug that is sold as a ration. It is crunchy outside, chewy inside and full of sour juice.',
      },
      {
        title: 'Faswa',
        text: 'A small pest that sings at night. Nobody has described the singer, so we do not draw it.',
      },
      {
        title: 'Named, and no more',
        text: 'The wiki also has a razorclaw, a quilndirk and a vizdir eel. We have not been able to read those pages, so here are only the names.',
      },
    ],
    facts: [
      { label: 'Height of a clix’al', value: 3, unit: 'm', level: 'official', at: 'ch 5, 1:04:59' },
      { label: 'On the wiki', value: '2.4 to 2.8 m', level: 'wiki' },
    ],
    links: [{ to: placePage('volantis'), as: 'see also' }],
    aliases: 'clix’al clixal bird lacoa bug faswa razorclaw quilndirk vizdir eel beasts',
  },
  {
    id: 'guide/tbs-credits',
    name: 'About these pages: The Black Ship',
    type: 'Credits',
    description: 'Whose story this is, where our facts come from, and what is our own.',
    color: '#d3c7dc',
    sections: [
      {
        title: 'The story',
        text: 'The Black Ship is a web novel by u/EkhidnaWritez. Its peoples, names, ships and events belong to the author, who has also published class sheets of the black ships with their sizes. SciFi Stories reads the first book on YouTube, and our facts come from that reading. If you like what you find here, go and hear the original. The author has a page on Ko-fi.',
      },
      {
        title: 'The wiki',
        text: 'The writers of this universe keep a wiki, and its text is under the license CC BY-SA. We took facts from it and wrote them down in our own words. We use none of its pictures.',
      },
      {
        title: 'What is ours',
        text: 'These pages are a fan work and not official. The words, models, figures, emblems and maps are our own. We looked at published drawings to learn the shape of a ship and traced none of them.',
      },
      {
        title: 'How sure we are',
        text: 'Stated means that the book or a class sheet says so. Wiki means that the writers’ own wiki says so. Worked out means that we drew a conclusion. Ours means that all sources are silent and we made a choice.\n\nWhere the book and a class sheet disagree, the sheet wins, because it is newer. Where the numbers of a sheet and its drawing disagree, the numbers win.',
      },
    ],
    facts: [
      { label: 'Author', value: 'u/EkhidnaWritez', level: 'official', at: 'Reddit' },
      { label: 'Read by', value: 'SciFi Stories', level: 'official', at: 'YouTube' },
      { label: 'Wiki', value: 'tbsu.fandom.com, CC BY-SA', level: 'official', at: 'its front page' },
    ],
    links: [{ to: 'guide/tbs-start', as: 'see also' }],
    aliases: 'credits author EkhidnaWritez SciFi Stories source license wiki',
  },
];
