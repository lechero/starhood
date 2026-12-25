import { sidePage, type SideText } from '../text';

export const pirates: SideText = {
  id: 'tbs-pirates',
  name: 'Pirates',
  type: 'Gangs with rebuilt ships',
  summary: 'Civil ships, stolen or bought, with every gun welded on that could be found.',
  color: '#b5653a',
  sections: [
    {
      title: 'Who they are',
      text: [
        'Gangs without a common leader. They fly what they can steal, and most of it was built to carry boxes. In Book one people talk of pirates more often than they meet them, and no pirate ship is seen in battle. Wyatt puts them one step above the Drazzan, and no higher.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'Cargo, ships and ransom. A gang lives aboard its heavy freighter, which is hold, prison, workshop and home in one.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'In packs. One pirate gunship is a joke and ten can bring down a corvette. Their shields are weak and their ships run hot, so they need the first shot and a way out.',
      ],
    },
    {
      title: 'How we drew them',
      text: [
        'We take a plain civil hull, remove some of its plates and add others of the wrong color, with pipes, tanks and cages round the guns. The words on the hulls are our own jokes.',
      ],
    },
    {
      title: 'In Book three',
      text: [
        'Raven Tomb, a very old man who hates nobles, leads 120 ships against a rich world of House Cayston. Tribes, clans and gangs fly for him, and they do not trust each other. It takes three of their ships to match two of the Principality. The whole raid is noise. What he wants is the data in a vault under a city, and he gets it.',
      ],
      book: 3,
    },
  ],
  facts: [
    { label: 'Ships', value: 'Mostly rebuilt civil craft', tier: 'wiki' },
    { label: 'Once at home on', value: 'Wood Shaft', tier: 'stated', at: 'ch 11, 3:25:07' },
    { label: 'In Book one', value: 'Named, never seen in battle', tier: 'worked' },
  ],
  links: [
    { to: sidePage('tbs-wood-shaft'), as: 'see also' },
    { to: sidePage('tbs-principality'), as: 'rival of' },
  ],
  aliases: ['pirate gangs outlaws rebuilt freighters'],
};
