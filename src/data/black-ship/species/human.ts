import { techPage, type PeopleText } from '../text';

export const human: PeopleText = {
  id: 'tbs-human',
  name: 'Human of the Principality',
  type: 'Nobles and commoners',
  summary:
    'Humans in a kingdom of noble houses, where rank shows in the hair, the eyes and the machines under the skin.',
  color: '#d9c7b0',
  height: { metres: 1.8, tier: 'ours' },
  side: 'tbs-principality',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'These are humans as we know them, and some of them have been changed. Nobles choose colors for hair and eyes. The royal family has blond hair and violet eyes, and House Winfield has blue for both. Many nobles carry implants, and some have eyes that were made in a workshop. A commoner has a single implant that says who they are.',
        'The Royal Marines are changed the most. One of them, without weapon or armor, beat twenty armed recruits.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'Wyatt Staples is 21 and flies garbage. He has no title and no implants worth a name, and that is why the story begins with him. It asks again and again whether birth decides what a person can do.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'Their fighters have no windows. Cameras feed the pilot’s screens, and the cockpit is a small pod that can be thrown clear. On large ships a captain with the right implants can join with the ship herself. A deck is three meters high, which is the measure for every window on our models.',
      ],
    },
    {
      title: 'How sure we are',
      text: [
        'Colors, implants and Marines are told in the book. The average height is ours. We needed a person to stand beside the others.',
      ],
    },
  ],
  facts: [
    { label: 'Noble colors', value: 'Chosen hair and eyes', tier: 'stated', at: 'ch 2, 13:39' },
    { label: 'Commoners’ implant', value: 'Identity only', tier: 'stated', at: 'ch 4, 44:12' },
    {
      label: 'Royal Marines',
      value: 'One unarmed against 20 armed recruits, and won',
      tier: 'stated',
      at: 'ch 12, 4:31:44',
    },
    { label: 'Deck height', value: 3, unit: 'm', tier: 'ours' },
    { label: 'First seen', value: 'Chapter 1', tier: 'stated' },
  ],
  links: [{ to: techPage('implants'), as: 'see also' }],
  aliases: ['humans people nobles commoners Marines Wyatt Staples Clara'],
};
