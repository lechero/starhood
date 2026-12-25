import type { Introduction } from '../encyclopedia/introduction';
import { peoplePage, sidePage } from './text';

export const introduction: Introduction = {
  name: 'The Black Ship',
  summary: 'A garbage pilot, a stolen throne, and a fleet of ships that no scanner can see. A web novel by u/EkhidnaWritez.',
  about: [
    'Wyatt Staples is 21 and flies compost to a barren rock. One day a royal yacht asks for help, and nobody answers but him. The Duke has seized the throne. The Prince is on the run with twenty-one ships, and a noble does not sit at one table with a man like Wyatt. Then ships turn up that nobody built and nobody can see. This is the story of a civil war, of the question who may command, and of one of those ships.',
  ],
  begin: {
    text: [
      'Noir Navio is the ship on the cover. The compost hauler is where it all begins. The Drazzan are the reason why everybody is afraid of the dark. House Astor and Wood Shaft are the two places where Wyatt finds people who believe in him.',
    ],
    pages: [
      'tbs-noir-navio',
      'tbs-compost-hauler',
      peoplePage('tbs-drazzan'),
      sidePage('tbs-astor'),
      sidePage('tbs-wood-shaft'),
    ],
  },
  overviews: [
    'guide/tbs-houses',
    'guide/tbs-line-up',
    'guide/tbs-peoples',
    'guide/tbs-animals',
    'chart/heights',
    'chart/sizes',
  ],
  whose: [
    'The Black Ship is a web novel by u/EkhidnaWritez. Its peoples, names, ships and events belong to the author, who has also published class sheets of the black ships with their sizes. SciFi Stories reads the first book on YouTube, and our facts come from that reading. If you like what you find here, go and hear the original. The author has a page on Ko-fi.',
    'The writers of this universe keep a wiki, and its text is under the license CC BY-SA. We took facts from it and wrote them down in our own words. We use none of its pictures.',
    'These pages are a fan work and not official.',
  ],
  ours: [
    'The words, models, figures, emblems and maps are our own. We looked at published drawings to learn the shape of a ship and traced none of them.',
  ],
  sure: [
    'Where the book and a class sheet disagree, the sheet wins, because it is newer. Where the numbers of a sheet and its drawing disagree, the numbers win.',
  ],
  covered: [
    'Whatever gives away who changes sides, or what becomes of a ship or a person, stays covered until you ask for it. So do the ships that only later books show.',
  ],
  facts: [
    { label: 'Read by', value: 'SciFi Stories', tier: 'stated', at: 'YouTube' },
    { label: 'Wiki', value: 'tbsu.fandom.com, CC BY-SA', tier: 'stated', at: 'its front page' },
  ],
  aliases: [
    'about these pages credits author EkhidnaWritez SciFi Stories source license wiki start introduction overview Book one TBSU',
  ],
};
