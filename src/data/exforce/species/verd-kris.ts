import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'verd-kris',
  name: 'Verd-kris',
  tier: 3,
  coalition: 'rindhalu',
  patron: 'ruhar',
  height: 2.0,
  heightTier: 'ours',
  color: 0xf27d9b,
  emblem: [
    ['M27.2 13.9C28.2 7.3 33 3.5 39.6 2.5C37.7 7.3 37.7 11.1 39.6 13.9C43.4 9.2 49.1 7.3 55.8 9.2C52 12 50.1 15.8 50.1 19.6C54.8 17.7 58.6 19.6 61.5 24.4C56.7 24.4 52.9 27.2 51 31C55.8 32 58.6 35.8 58.6 41.5C53.9 38.7 49.1 38.7 45.3 40.6L35.8 30.1Z', 'half'],
    ['M4.4 33.9C6.3 28.2 11.1 25.3 17.7 24.4C20.6 17.7 26.3 13.9 33 14.9C41.5 15.8 48.2 24.4 47.2 33.9C46.3 42.5 44.4 51 46.3 59.6H20.6C21.5 53.9 23.4 50.1 25.3 46.3L12 47.2C9.2 46.3 7.3 44.4 6.3 41.5L27.2 40.1V36.3L5.4 38.2Z'],
    ['M33.9 23L22.5 26.8C25.3 31.5 32 31 33.9 23Z', 'cut'],
  ],
  figure: true,
  article: {
    summary:
      'The Kristang as they were born to be. They kept their own genes, lost the civil war, and now fight their cousins in somebody else’s uniform.',
    aliases: ['Verd-Kris', 'First Kristang', 'True Kristang'],
    facts: [
      { label: 'Home', value: 'A few worlds under Ruhar rule', tier: 'wiki' },
      { label: 'Body', value: 'Kristang, without the caste’s changes', tier: 'wiki' },
      { label: 'Hands', value: 'Three fingers and a thumb', tier: 'wiki' },
      { label: 'The name', value: 'Means first, or true, Kristang', tier: 'wiki' },
      { label: 'Government', value: 'They want the old one back, led by women', tier: 'wiki' },
      { label: 'Known for', value: 'Hating the warrior caste more than anyone does', tier: 'wiki' },
      { label: 'First book', value: 'Mavericks, as far as we can tell', tier: 'measured' },
    ],
    sections: [
      {
        title: 'Side by side',
        text: [
          'Stand a Verd-kris man and woman together and you see what was taken. They are both tall, both strong, and look like one people. Among the other Kristang the women were remade small and weak. The Verd-kris never let the geneticists in.',
        ],
      },
      {
        title: 'The losing side',
        text: [
          'The Kristang tore themselves apart in a string of civil wars early in their history. The warrior caste won. Those who had stood against it were left on a handful of worlds, without help, to be forgotten. There were billions of them.',
          'In time those worlds came under the Ruhar. It is an uneasy roof. Verd-kris once killed a great many Ruhar, and the Ruhar have not forgotten. The Verd-kris call their hosts callaras. It is no more polite than hamsters.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'With everything a Kristang has except the vanity. For a long time the Ruhar would not give them weapons at all. An army of people the size of a door, who know how the enemy thinks and want him gone, was being kept at home out of nerves.',
        ],
      },
      {
        title: 'The Legion',
        book: 8.5,
        text: [
          'Humans broke the deadlock. Emily Perkins proposed an Alien Legion, humans and Verd-kris together, to do the jobs the Ruhar did not want. The half that sounded like a favour to the humans was the small half. Millions of Verd-kris might follow, and staffs on both sides of the war began to do sums.',
        ],
      },
      {
        title: 'Freed, or only moved',
        book: 12,
        text: [
          'When the Rindhalu forbade their coalition to deal with humans, the Legion was broken up and the Verd-kris were sent home. The new human navy then went and freed Verd-kris on two planets. The species chart on the wiki says that humans freed them and that the two now have a defence pact. Their own page still calls them clients of the Ruhar. We show the older bond as the start of the story.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Their true height. The wiki gives them the same seven feet as the altered Kristang, word for word, so it may only have been copied. We made them a little shorter than a warrior of the caste.',
        ],
      },
    ],
    named: {
      title: 'Known Verd-kris',
      list: [
        { name: 'Krok-aus-tal Jates', also: ['Surgun Jates'], note: 'The Verd-kris of the Mavericks. Large, blunt and hard to impress.', book: 6 },
        { name: 'Ser-Kotreh Tutula', also: ['Velt Tutula'], note: 'A pilot who put her gunship between a missile and her friends.', book: 6 },
        { name: 'Emmit Zaring', also: ['Burtal Zaring'], note: 'Led the Verd-kris half of the Alien Legion.', book: 8.5 },
      ],
    },
    links: [
      { to: 'species/kristang', as: 'comes from', note: 'The same people, before the warrior caste changed it. They are enemies now.' },
      { to: 'org/mavericks', as: 'serves with', book: 6 },
    ],
    sources: [exforceWiki('Verd-kris'), exforceWiki('Kristang'), exforceWiki('Alien_Legion')],
  },
};
