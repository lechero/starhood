import { battlePage, sidePage, type SideText } from '../text';

export const drazzanSide: SideText = {
  id: 'tbs-drazzan',
  name: 'The Drazzan Collective',
  type: 'A state, and its outlaws',
  summary: 'Raiders in ships as smooth as seeds. Their state says that it has nothing to do with them.',
  color: '#8f7a3a',
  sections: [
    {
      title: 'Who they are',
      text: [
        'Every Drazzan ship in Book one belongs to raiders. The Collective is the state of the Drazzan, and on paper these crews are outlaws there too. Officers of the Principality do not believe much of that.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'Prisoners. A raid ends when the holds are full or when it costs too much. They have no wish to conquer, and it is no use to appeal to a grudge, because they have none.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'They come in numbers and seldom change their plan. Jammers cut the calls for help, pods bore through the walls, and fighters keep everybody else away. Their ships trust thick armor and use lasers. When the price gets too high they leave without shame.',
      ],
    },
    {
      title: 'How we drew them',
      text: [
        'Closed shells, soft ridges and hooked points, with no straight line and no seam. The story calls the look friendly and calls it a lie. We put no teeth and no skulls on them, because calm is more frightening.',
      ],
    },
  ],
  facts: [
    { label: 'State', value: 'Drazzan Collective', tier: 'stated', at: 'ch 21, 9:13:45' },
    { label: 'Raiders in the attack', value: '3,000, later about 5,000', tier: 'stated', at: 'ch 16, 6:37:59' },
    { label: 'Every raiding ship', value: 'Part warship, part hauler', tier: 'stated', at: 'ch 17, 6:49:14' },
    {
      label: 'Fear of them',
      value: 'Greater among the Ykanti than among humans',
      tier: 'stated',
      at: 'ch 16, 6:27:30',
    },
  ],
  links: [
    { to: sidePage('tbs-ykanti'), as: 'rival of' },
    { to: battlePage('wood-shaft'), as: 'see also' },
  ],
  aliases: ['raiding plants boarding'],
};
