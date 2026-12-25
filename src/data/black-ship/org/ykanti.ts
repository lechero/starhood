import { sidePage, type SideText } from '../text';

export const ykantiSide: SideText = {
  id: 'tbs-ykanti',
  name: 'Ykanti Hierarchy',
  type: 'A bird people’s state',
  summary: 'Few ships, all of them excellent, with poems for names.',
  color: '#5aa9e6',
  sections: [
    {
      title: 'Who they are',
      text: [
        'The state of the Ykanti. The Principality once beat it in a war. Centuries later the Hierarchy had learned its lesson and humbled the Principality. Since then both sides are polite.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'To be left in peace behind ships that nobody wants to meet. They have suffered more from the Drazzan than the humans have, so on that subject the two peoples agree.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'With quality instead of numbers. Ship for ship they beat the Principality. Their ships also cost more and need more care, so there are never many of them.',
      ],
    },
    {
      title: 'How we drew them',
      text: [
        'A long neck, two blades with a gap between them, round violet pods, and fins like feathers in groups of three. Shell white, feather blue and a thin gold line. Nothing on a Ykanti ship looks as if it was added later.',
      ],
    },
  ],
  facts: [
    { label: 'Ships', value: 'Better than a human ship of the same class, and dearer', tier: 'wiki' },
    {
      label: 'In Book one',
      value: 'Only as a trial, with frigates that guard a freighter',
      tier: 'stated',
      at: 'ch 6, 1:26:29',
    },
    { label: 'Aboard Noir Navio', value: 8, unit: 'Ykanti', tier: 'stated', at: 'ch 25, 11:26:17' },
  ],
  links: [{ to: sidePage('tbs-principality'), as: 'see also' }],
  aliases: ['Hierarchy bird people Longstride Needle'],
};
