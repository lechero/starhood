import type { SpeciesText } from '../text';

export const maltoVaraka: SpeciesText = {
  id: 'malto-varaka',
  name: 'Malto Varaka',
  type: 'Quiet two-limbed people',
  summary: 'A private people of the Republic who speak from the chest and do everything with two limbs.',
  color: '#a8b0b8',
  height: { metres: 1.5, tier: 'ours' },
  faction: 'republic',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'The Malto Varaka have no head, and the voice comes from the torso. The same two limbs serve to walk and to hold. It is possible that they do not see. They keep to themselves.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'They used to take the resources they needed. The Duii helped them into space so that they could trade instead, although the law did not allow it. Like every people of the Republic, they serve aboard RSV Ninel.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. Sound and touch take the place of screens: controls have raised edges, and every alarm has a tone of its own. A rest carries the weight of the body, so that both limbs are free to work. Corridors have a rail with marks to feel. On a shared ship their mark is a section without windows.',
      ],
    },
  ],
  facts: [
    { label: 'Limbs', value: 'Two, for walking and for holding', tier: 'stated', at: 'ch 13, 1:59:41' },
    { label: 'Voice', value: 'From the torso', tier: 'stated', at: 'ch 13, 1:59:41' },
    { label: 'Helped into space by', value: 'The Duii, against the law', tier: 'stated', at: 'ch 13, 1:59:57' },
  ],
  aliases: ['Malto Varina Varaka'],
};
