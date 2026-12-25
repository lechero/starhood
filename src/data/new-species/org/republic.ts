import { factionPage, type FactionText } from '../text';

export const republic: FactionText = {
  id: 'republic',
  name: 'Republic',
  type: 'Union of eight peoples',
  summary: 'Eight peoples under one senate, thirty years into a war that they are losing.',
  color: '#d8c08a',
  sections: [
    {
      title: 'Who they are',
      text: [
        'Urakari, Iselin, Junor, Duii, Malto Varaka, Mdkpnz, Kinran and Oan. The smallest of them counts two trillion people, and the largest many times that. For most of them the war is far away: the core is safe so far, and the fighting is in the thinly settled outer sector.',
      ],
    },
    {
      title: 'How they are governed',
      text: [
        'It is a democratic republic. Senators speak for the member peoples, and it does not matter who joined first. An executive has to approve every agreement. Diplomats rank very high, and most of them end up in the senate. Each people also keeps a military of its own, strong enough to hold a system until help comes.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'To survive. The Republic was a power of explorers, and the war turned it into a builder of warships. Members defend their home systems first and send ships to the common fleet after that. It lost a quarter of the outer sector and has won back about half of that.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'In long firing lines, ship beside ship. Their drives cannot jump inside a battle, and for years each ship saw only what its own sensors showed. They gave up carriers more than three centuries ago because of the cost. What they have is numbers, and shipyards in nearly every member’s home.',
      ],
    },
    {
      title: 'Later in the story',
      text: [
        'The Republic goes on the attack. RSV Lowelana becomes its first armed diplomatic ship, and Uleena becomes a diplomat for good. The two powers discuss a trade: shipyards from one side, technology from the other.',
      ],
      book: 1,
    },
  ],
  facts: [
    {
      label: 'Members',
      value: 'Urakari, Iselin, Junor, Duii, Malto Varaka, Mdkpnz, Kinran and Oan',
      tier: 'stated',
      at: 'ch 11, 1:47:48; ch 13, 1:58:40',
    },
    {
      label: 'Government',
      value: 'Democratic republic with senators and an executive',
      tier: 'stated',
      at: 'ch 17, 2:56:45; ch 14, 2:17:46',
    },
    { label: 'Fleet', value: 250000000, unit: 'ships', tier: 'stated', at: 'ch 29, 6:03:13' },
    { label: 'Ships in one fleet', value: 1000000, unit: 'ships', tier: 'stated', at: 'ch 27, 5:28:56' },
    { label: 'At war with the Omni Union', value: 30, unit: 'years', tier: 'stated', at: 'ch 4, 34:45' },
    {
      label: 'Leaders',
      value: 'Fleet Leader Barlin and Ambassador Ulun',
      tier: 'stated',
      at: 'ch 27, 5:25:50; ch 26, 5:09:32',
    },
    {
      label: 'First contact with humans',
      value: 'RSV Lowelana jumps blind into Sol',
      tier: 'stated',
      at: 'ch 31, 6:42:18',
    },
  ],
  links: [{ to: factionPage('omni-union'), as: 'rival of' }],
  aliases: ['RSV Senate City Regar Ulun Barlin Onah Uleena'],
};
