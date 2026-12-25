import type { SpeciesText } from '../text';

export const dorin: SpeciesText = {
  id: 'dorin',
  name: 'Dorin',
  type: 'A people under guard',
  summary: 'A people who lost a terrible war and have been held to a single world ever since.',
  color: '#c2a3a3',
  faction: 'dorin',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'The story does not describe the Dorin. The figure on this page is ours, and it shows only what one of them might wear: a robe and a veil of ceremony that hide everything. The brass on the veil is an ornament and not a face. The story tells us only that few of them are left, on the world where they began.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'Unarmed envoys came to them, and the Dorin answered with violence and three fleets. The war cost trillions of lives. It took their fleets, their shipyards and every other world they had. A vote to destroy them altogether failed by two. Every account of them in the story comes from the other side.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'They had fleets once. Now anything they launch is shot down. No ship of theirs is described, and it is our choice to draw none.',
      ],
    },
  ],
  facts: [
    { label: 'Where they live', value: 'Their home world only', tier: 'stated', at: 'ch 12, 1:52:19' },
    { label: 'Attempts to launch', value: 'About one every dozen years', tier: 'stated', at: 'ch 19, 3:31:29' },
  ],
  aliases: ['Doran Delan'],
};
