import { factionPage, type SpeciesText } from '../text';

export const uluna: SpeciesText = {
  id: 'uluna',
  name: 'Uluna',
  type: 'Future members',
  summary:
    'A people still bound to their own world, who will join the United Systems when they can travel in space.',
  color: '#a9d0d6',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'The story does not describe the Uluna. The figure on this page is ours, and it shows only what one of them might wear: a sealed suit from a United Systems yard, lent to a guest. It says nothing about who is inside.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'The United Systems met them with an armed diplomatic ship, as it has met every new people since the Dorin war. They agreed to accept help over several generations and to join once they can travel in space.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: ['They do not travel in space yet. We have drawn no ship and no cabin for them, and that choice is ours.'],
    },
  ],
  facts: [
    {
      label: 'Agreement',
      value: 'Help over several generations, then membership',
      tier: 'stated',
      at: 'ch 12, 1:51:26',
    },
  ],
  links: [{ to: factionPage('united-systems'), as: 'see also' }],
};
