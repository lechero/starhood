import { speciesPage, type FactionText } from '../text';

export const gontInsurrection: FactionText = {
  id: 'gont-insurrection',
  name: 'Gont insurrection',
  type: 'Rebel movement',
  summary: 'Rebels who tried to seize the government of the Gont, and who still fight from hiding.',
  color: '#cf9a78',
  sections: [
    {
      title: 'Who they are',
      text: [
        'A movement among the Gont, and not the Gont as a whole. Most of that people joined the United Systems without a fight. The rebels lost the support they had when it came out how they treated civilians.',
      ],
    },
    {
      title: 'How they are governed',
      text: [
        'The story names no leader and describes no government. It does tell of a colony that they held, with curfews, forced work and executions. When the first city was freed, the people there told their story, and many who had protested against the war fell silent.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'Control of the Gont government. The quarrel goes back to the time when the Gont joined the United Systems. Three risings failed, about 700, 400 and 250 years ago. The fourth began some 18 years ago and is not over.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'From within. They placed people in the government and all through Tenth Fleet, killed many of the elected members, and took a large part of the ships. Now they hit and run, with some weapons that they captured. In a captured shipyard they built cruisers after an old design, with strong guns and weak hulls.',
      ],
    },
  ],
  facts: [
    { label: 'Members', value: 'Gont rebels', tier: 'stated', at: 'ch 26, 5:16:35' },
    {
      label: 'Fleet',
      value: 'Cruisers of their own, and what is left of the ships they stole',
      tier: 'stated',
      at: 'ch 34, 7:22:06; ch 29, 6:09:28',
    },
    { label: 'Present rising', value: 18, unit: 'years', tier: 'stated', at: 'ch 26, 5:16:35' },
    { label: 'In the law', value: 'A police action, not a war', tier: 'stated', at: 'ch 36, 7:55:10' },
  ],
  links: [{ to: speciesPage('gont'), as: 'see also' }],
  aliases: ['gaunt insurrectionists rebels rebellion mutiny pacification war Tenth Fleet'],
};
