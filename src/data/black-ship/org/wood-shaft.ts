import { battlePage, sidePage, type SideText } from '../text';

export const woodShaft: SideText = {
  id: 'tbs-wood-shaft',
  name: 'Free station Wood Shaft',
  type: 'Smugglers’ town in space',
  summary: 'A town of wrecks behind a moon, ruled by one master and open to anybody who pays.',
  color: '#c58a4e',
  sections: [
    {
      title: 'Who they are',
      text: [
        'Smugglers, traders, families and people with a reason to be hard to find. The station began as a military watch post. When the Navy gave it up, pirates took it, found that tolls pay better than raids, and grew into a town. Uriel Hoax is its master, the outcast son of a ruined noble house, well over two meters tall. He runs it from the deck of an old cruiser that is built into the hull.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'To be left alone and to be paid. When the Drazzan come, that changes. Afterwards more than twenty thousand people leave with Princess Clara, and the station goes on without them.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'With what they have. Turrets, gun platforms and satellites stand round the station, and a small fleet of light destroyers, corvettes and gunships waits inside. In the corridors everybody fights.',
      ],
    },
  ],
  facts: [
    { label: 'Master', value: 'Uriel Hoax', tier: 'stated', at: 'ch 12, 4:01:03' },
    { label: 'Age', value: 'Over a thousand years', tier: 'stated', at: 'ch 11, 3:25:07' },
    {
      label: 'Fleet',
      value: 'Three light destroyers, about ten corvettes and over thirty smaller ships',
      tier: 'stated',
      at: 'ch 12, 4:16:15',
    },
    { label: 'Lost in the raid', value: 'More than a thousand people', tier: 'stated', at: 'ch 16, 6:40:23' },
  ],
  links: [
    { to: sidePage('tbs-drazzan'), as: 'rival of' },
    { to: battlePage('wood-shaft'), as: 'see also' },
  ],
  aliases: ['Uriel Hoax smugglers free station market'],
};
