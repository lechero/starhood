import { speciesPage, type SpeciesText } from '../text';

export const duii: SpeciesText = {
  id: 'duii',
  name: 'Duii',
  type: 'Closest to humans',
  summary: 'A people of the Republic who look much like humans and seldom turn down a fight.',
  color: '#c9b6c9',
  height: { metres: 1.85, tier: 'ours' },
  faction: 'republic',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'A Duii could almost pass for a human, but bone stands out at the eyebrows and the chin. They do not like to hear remarks about it. Like the Iselin they grow up ready for conflict, and many hope to die in battle.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'After they joined the Republic they helped the Malto Varaka into space, so that this people could trade for resources and no longer take them. It was against the law and caused a scandal. A Duii also came to blows with a Gont in the mess hall of USSS Thanatos, soon after the two powers began to work together.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. A human bridge suits a Duii as it is. Only helmets and masks need more room, at the brow and the chin. On a shared ship their mark is a ridge like a brow above the bridge windows.',
      ],
    },
  ],
  facts: [
    { label: 'Body', value: 'Very like a human, with bone at brow and chin', tier: 'stated', at: 'ch 13, 1:59:19' },
    { label: 'Known for', value: 'Readiness to fight', tier: 'stated', at: 'ch 14, 2:10:43' },
  ],
  links: [{ to: speciesPage('malto-varaka'), as: 'see also' }],
  aliases: ['duli doiki ducki duki'],
};
