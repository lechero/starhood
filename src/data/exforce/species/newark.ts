import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'newark',
  name: 'Ancient people of Newark',
  tier: 5,
  coalition: 'none',
  height: 1.35,
  heightTier: 'ours',
  color: 0x86b8a4,
  emblem: [
    ['M2.5 32A29.5 29.5 0 1 1 61.5 32A29.5 29.5 0 1 1 2.5 32ZM9.2 32A22.8 22.8 0 1 1 54.8 32A22.8 22.8 0 1 1 9.2 32Z'],
    ['M9.2 32A22.8 22.8 0 1 1 54.8 32A22.8 22.8 0 1 1 9.2 32Z', 'half'],
    ['M20.6 32A11.4 11.4 0 1 1 43.4 32A11.4 11.4 0 1 1 20.6 32Z', 'cut'],
    ['M23.4 32A8.6 8.6 0 1 1 40.6 32A8.6 8.6 0 1 1 23.4 32Z'],
    ['M46 33.7A2.9 2.9 0 1 1 51.7 33.7A2.9 2.9 0 1 1 46 33.7ZM36.1 47.4A2.9 2.9 0 1 1 41.8 47.4A2.9 2.9 0 1 1 36.1 47.4ZM19.2 45.7A2.9 2.9 0 1 1 25 45.7A2.9 2.9 0 1 1 19.2 45.7ZM12.3 30.3A2.9 2.9 0 1 1 18 30.3A2.9 2.9 0 1 1 12.3 30.3ZM22.2 16.6A2.9 2.9 0 1 1 27.9 16.6A2.9 2.9 0 1 1 22.2 16.6ZM39 18.3A2.9 2.9 0 1 1 44.8 18.3A2.9 2.9 0 1 1 39 18.3Z'],
    ['M66.3 33.9L52.9 35.8L49.1 41.5L43.4 40.6L42.5 48.2L33.9 49.1L31 56.7L33 66.3L37.2 66.3L35.8 57.7L37.7 52.9L46.3 52L47.7 45.3L52 46.3L56.3 39.6L66.3 38.2Z', 'cut'],
  ],
  figure: true,
  article: {
    book: 2,
    summary:
      'They buried their dead on carved stone and laid bronze shields over some of them. Two and a half million years later a crew of stranded humans opened the door.',
    aliases: ['Newark'],
    facts: [
      { label: 'Home', value: 'The planet humans call Newark', tier: 'wiki' },
      { label: 'Lived', value: 'About 2.5 million years ago', tier: 'wiki' },
      { label: 'Body', value: 'Short and stocky, on heavy leg bones', tier: 'wiki' },
      { label: 'Head', value: 'Two eyes, a wide nose, a ridge of bone on top', tier: 'wiki' },
      { label: 'Age', value: 'Bronze', tier: 'wiki' },
      { label: 'First book', value: 'Spec Ops', tier: 'wiki' },
      { label: 'Status', value: 'Extinct', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'What is left',
        text: [
          'Bones, on slabs, placed with care. The cloth they were wrapped in is gone. Around them were the things of a life: axes, shovels, spears, swords, arrowheads, clay pots.',
          'Their world pulled hard, and it made them low and strong. By our guess they would have come up to a human’s chest. They had two arms, two legs and two eyes, like us, and like us they did not think a dead friend should lie on the bare ground.',
        ],
      },
      {
        title: 'How it ended',
        text: [
          'Their planet left its orbit. A deep winter came down and did not lift, and everything died, them included. Planets do not do that by themselves.',
        ],
      },
      {
        title: 'What might have been',
        text: [
          'They were casting bronze before the Rindhalu had fire. With a little more time they could have been the elder people of today, and everyone in this encyclopedia would have grown up in their shadow.',
        ],
      },
      {
        title: 'Who did it',
        book: 10,
        text: [
          'Skippy’s own kind. One of the Elders’ AIs had judged that these people had come far enough, and a Sentinel pushed their world out into the cold. It was the last such sentence, as far as we know. Four of the seven AIs then awake, Skippy among them, had come to think that it was wrong. The war between the machines began over this planet.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Their name for themselves. Newark is only what the soldiers called it. Skin, hair, colour and voice are lost too, so the figure keeps to the bones and the shield. Its height is ours. The books say only shorter than a human.',
        ],
      },
    ],
    links: [
      { to: 'species/elder', as: 'see also', book: 10, note: 'Their machines did this.' },
      { to: 'species/human', as: 'see also', note: 'They found the graves.' },
    ],
    sources: [exforceWiki('Ancient_Newark_Species'), exforceWiki('The_AI_War'), exforceWiki('Timeline')],
  },
};
