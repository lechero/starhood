import type { FactionText } from '../text';

export const dorin: FactionText = {
  id: 'dorin',
  name: 'Dorin',
  type: 'Defeated power',
  summary: 'A power that lost everything but one world, and that has lived under guard ever since.',
  color: '#b8a6a6',
  sections: [
    {
      title: 'Who they are',
      text: [
        'Once they had colonies, shipyards and fleets. Today a small population lives on the home world, and First Fleet of the United Systems keeps watch above it. Their other worlds can no longer be lived on.',
      ],
    },
    {
      title: 'How they are governed',
      text: [
        'We have found nothing about it. All that we hear about the Dorin comes from the side that defeated them, and we leave the gap open.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'We have found no reason given for their war. The United Systems sent envoys without weapons, and the Dorin answered with violence and three fleets. That is why its diplomatic carriers, such as USSS Thanatos, are armed today.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'They attacked civilian colonies, took slaves and bombed what they left behind. The United Systems destroyed their fleets, and then their colonies one by one. The war cost trillions of lives. The senate voted on whether to end the Dorin as a people, and the motion failed by two.',
      ],
    },
  ],
  facts: [
    {
      label: 'Fleet',
      value: 'None today. Whatever they launch is shot down',
      tier: 'stated',
      at: 'ch 12, 1:52:19; ch 19, 3:31:29',
    },
    { label: 'Guarded by', value: 'First Fleet of the United Systems', tier: 'stated', at: 'ch 20, 3:43:30' },
    { label: 'Lives lost in the war', value: 'Trillions', tier: 'stated', at: 'ch 12, 1:52:02' },
    {
      label: 'First contact with humans',
      value: 'Unarmed envoys, answered with three fleets',
      tier: 'stated',
      at: 'ch 12, 1:50:55',
    },
  ],
  aliases: ['Doran Delan Dorin war First Fleet'],
};
