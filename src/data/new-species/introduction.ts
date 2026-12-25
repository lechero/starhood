import type { Introduction } from '../encyclopedia/introduction';
import { factionPage, speciesPage } from './text';

export const introduction: Introduction = {
  name: 'The New Species',
  summary: 'A web story by u/itsdirector, which begins when a badly hurt ship from far away arrives in Sol.',
  about: [
    'The Urakari are a reptile people at war. RSV Lowelana is their ship, and she arrives in Sol badly hurt. USSS Thanatos takes her in. The Omni Union is what they are running from, and the United Systems is where they have landed.',
  ],
  begin: {
    text: ['Read the five pages below in order. They are the ones named above.'],
    pages: [
      speciesPage('urakari'),
      'tns-lowelana',
      'tns-thanatos',
      factionPage('omni-union'),
      factionPage('united-systems'),
    ],
  },
  overviews: ['chart/heights', 'chart/sizes'],
  whose: [
    'The New Species is a web story by u/itsdirector. Its peoples, names and events belong to the author. SciFi Stories narrates it on YouTube, and our facts come from that audio version. If you like what you find here, read or hear the original.',
    'These pages are a fan work. We have no permission and no answer from the author yet.',
  ],
  ours: [
    'The words, models, figures and emblems are our own. We drew them from what the story says, and we traced no picture.',
  ],
  sure: [
    'The chapter and the time in the audio stand beside what the story says. The author gives no size for any ship. The story compares them, and we worked the lengths out from that or chose them.',
    'We took the names from captions, which spell by ear. Only Urakari, Uleena and Lowelana are confirmed. The others may be spelled differently in the text.',
  ],
  covered: ['Whatever gives away the end of the first book stays covered until you ask for it.'],
  facts: [{ label: 'Read by', value: 'SciFi Stories', tier: 'stated', at: 'YouTube' }],
  aliases: ['about these pages credits author itsdirector SciFi Stories source permission fan work start introduction'],
  sources: [
    { title: 'The New Species on Royal Road', url: 'https://www.royalroad.com/fiction/69877/the-new-species' },
    { title: 'The sequel, The New Threat', url: 'https://www.royalroad.com/fiction/73343/the-new-threat' },
  ],
};
