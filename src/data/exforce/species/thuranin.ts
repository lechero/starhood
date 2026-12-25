import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'thuranin',
  name: 'Thuranin',
  nickname: 'Little green pinheads',
  tier: 2,
  coalition: 'maxolhx',
  patron: 'maxolhx',
  height: 1.2,
  heightTier: 'ours',
  color: 0xc9d6d2,
  emblem: [
    ['M30 3C14 4 5 15 6 29C7 43 18 56 30 61Z'],
    ['M34 3C50 4 59 15 58 29C57 43 46 56 34 61Z', 'half'],
    ['M12 28C18 28 25 32 27 38C20 39 13 36 12 28Z', 'cut'],
    ['M36 32A9 9 0 1 1 54 32A9 9 0 1 1 36 32Z', 'cut'],
    ['M39.5 32A5.5 5.5 0 1 1 50.5 32A5.5 5.5 0 1 1 39.5 32Z'],
    ['M43 4L47 5.5V21H43Z', 'cut'],
  ],
  figure: true,
  article: {
    summary:
      'Small green cyborgs, cloned from 39 patterns, who find it embarrassing to have a body. They fly the star carriers that the Kristang cannot do without, and they do not like to touch the controls.',
    aliases: ['Little green men', 'Pinheads'],
    facts: [
      { label: 'Body', value: 'Short, green, with implants on show', tier: 'wiki' },
      { label: 'Size', value: 'Three quarters of the height of a Wurgalan', tier: 'wiki' },
      { label: 'Birth', value: 'Cloned, from 39 types', tier: 'wiki' },
      { label: 'Food', value: 'Paste, by tube, in bed', tier: 'wiki' },
      { label: 'Names', value: 'A word and a number, as in Liv-426', tier: 'wiki' },
      { label: 'Known for', value: 'Ships flown by thought', tier: 'wiki' },
      { label: 'First book', value: 'Columbus Day', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'Unwilling flesh',
        text: [
          'They are the little green men of every old film, with metal showing through. All of them are copies, so all of them are nearly the same height. Anyone who has to meet one learns to stoop.',
          'They think of the living half as a fault they have not yet mended. They eat paste, sleep on a feeding tube and would swap the rest for machinery tomorrow. The Maxolhx will not have it. A people made only of machines would count as a machine, and machines can be owned.',
        ],
      },
      {
        title: 'Masters by ambition',
        text: [
          'For a long time they served the Bosphuraq and resented every day of it. When a shifting wormhole opened a way to the Kristang, the Thuranin conquered them. A client of their own made them equals of the people they had served.',
          'They rule by quiet sabotage. A Kristang ship that has docked with a Thuranin carrier goes home with a hidden plague of tiny machines in its systems, ready for the day it is needed.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'From far away, by implant, and only when the numbers look good. Their jump drives are copied from a Maxolhx design that they do not fully understand. They fear being hacked by their own patrons so much that a star carrier hides a second control room with real switches in it. They hate that room.',
          'Science that is too dangerous goes to the Advanced Research Directorate. People who work there on Elder machines have their implants taken out, in case the machines talk back.',
        ],
      },
      {
        title: 'And humans',
        book: 1,
        text: [
          'A handful of humans put a whole Thuranin crew to sleep and flew away with their star carrier. It is called the Flying Dutchman now. That hidden room with the switches has been very handy.',
        ],
      },
      {
        title: 'The farmers',
        book: 5,
        text: [
          'On Gingerbread, a planet nobody can leave, live Thuranin without a single implant. Their ancestors were stranded there centuries ago. They plough, plant and harvest, because nothing native to the planet will feed them. They were not friendly to visitors.',
        ],
      },
      {
        title: 'A shopping trip',
        book: 9,
        text: [
          'Worried by what humans might do for the Ruhar, they bought human captives from a Kristang clan and set out to make a plague from them. The humans were taken back.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Their height in figures. The books give only the comparison with a Wurgalan, whose height we had to guess as well.',
        ],
      },
    ],
    named: {
      title: 'Known Thuranin',
      list: [
        { name: 'Liv-426', note: 'An official who mentions the coming death of a beaten Wurgalan commander the way others mention the weather.', book: 10 },
        { name: 'Tweedledum', note: 'A human name for the one who questioned Joe Bishop. The Thuranin was not told.', book: 10 },
      ],
    },
    links: [
      { to: 'species/bosphuraq', as: 'rival of', note: 'Once their masters. They may hate each other more than the enemy.' },
      { to: 'species/jeraptha', as: 'enemy of' },
    ],
    sources: [exforceWiki('Thuranin'), exforceWiki('Wurgalan'), exforceWiki('Gingerbread')],
  },
};
