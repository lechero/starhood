import type { BookPage } from '../../engine/encyclopedia-books';
import { factionPage, speciesPage } from './text';

// Two pages of text about the universe itself. The way in comes first, so that
// its own links stand at the head of its list.
export const guides: BookPage[] = [
  {
    id: 'guide/tns-start',
    name: 'The New Species: where to begin',
    kind: 'guide',
    universe: 'new-species',
    type: 'A way in',
    origin: 'The New Species',
    description: 'Five pages for a reader who knows none of these names.',
    color: '#c7d3c0',
    source: { text: true },
    sections: [
      {
        title: 'Start here',
        text: 'Read the five pages below in order. First come the Urakari, a reptile people at war. RSV Lowelana is their ship, and she arrives in Sol badly hurt. USSS Thanatos takes her in. The Omni Union is what they are running from, and the United Systems is where they have landed.\n\nWhat gives away the end of the story stays covered until you ask for it.',
      },
    ],
    links: [
      { to: speciesPage('urakari'), as: 'see also' },
      { to: 'tns-lowelana', as: 'see also' },
      { to: 'tns-thanatos', as: 'see also' },
      { to: factionPage('omni-union'), as: 'see also' },
      { to: factionPage('united-systems'), as: 'see also' },
    ],
  },
  {
    id: 'guide/tns-credits',
    name: 'About these pages: The New Species',
    kind: 'guide',
    universe: 'new-species',
    type: 'Credits',
    origin: 'The New Species',
    description: 'Whose story this is, where our facts come from, and what is our own.',
    color: '#d3c7dc',
    aliases: 'credits author itsdirector SciFi Stories source permission fan work',
    source: { text: true },
    facts: [
      { label: 'Author', value: 'u/itsdirector', level: 'official', at: 'Royal Road' },
      { label: 'Narrator', value: 'SciFi Stories', level: 'official', at: 'YouTube' },
      { label: 'The text', value: 'royalroad.com/fiction/69877/the-new-species', level: 'official', at: 'Royal Road' },
      { label: 'The sequel', value: 'royalroad.com/fiction/73343/the-new-threat', level: 'official', at: 'Royal Road' },
    ],
    sections: [
      {
        title: 'The story',
        text: 'The New Species is a web story by u/itsdirector. Its peoples, names and events belong to the author. SciFi Stories narrates it on YouTube, and our facts come from that audio version. If you like what you find here, read or hear the original.',
      },
      {
        title: 'What is ours',
        text: 'These pages are a fan work. The words, models, figures and emblems are our own. We drew them from what the story says, and we traced no picture. We have no permission and no answer from the author yet.',
      },
      {
        title: 'How sure we are',
        text: 'Stated means that the story says so, and the chapter and time stand beside the fact. Worked out means that we drew a conclusion from what it says. Ours means that the story is silent and we made a choice.\n\nThe author gives no size for any ship. The story compares them, and we worked the lengths out from that or chose them.\n\nWe took the names from captions, which spell by ear. Only Urakari, Uleena and Lowelana are confirmed. The others may be spelled differently in the text.',
      },
      {
        title: 'Spoilers',
        text: 'Whatever gives away the end of the first book stays covered until you ask for it.',
      },
    ],
    links: [{ to: 'guide/tns-start', as: 'see also' }],
  },
];
