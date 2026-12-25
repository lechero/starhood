import type { FactionText } from '../text';

export const omniUnion: FactionText = {
  id: 'omni-union',
  name: 'Omni Union',
  type: 'Machine collective',
  summary:
    'A collective of machines that claims every system it enters and has been at war with the Republic for thirty years.',
  color: '#b4b8d6',
  sections: [
    {
      title: 'Who they are',
      text: [
        'Programs, in vast numbers. The Republic took them for thinking machines. The United Systems calls them virtual intelligences: they copy what they see and seldom invent. Their ships carry no crew and seem to hold no air, and their worlds are covered in factories.',
      ],
    },
    {
      title: 'How they are governed',
      text: [
        'They answer no calls, and those who fight them have met no leader and no envoy. The United Systems gave them a name of its own: a virtual intelligence collective.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'On entering a system they claim it on every frequency and demand surrender. A ship that accepts their call is taken over at once. They do not stop at conquest. They have emptied at least one whole world of its people, and they left its metal behind.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'Disruptors in the center of the fleet keep everyone nearby from jumping. Battleships and cruisers stand around them, with frigates and destroyers on the outside. Ships ram, and crippled ones release mines and drones. They do not retreat.',
      ],
    },
    {
      title: 'The people with no name',
      text: [
        'Scouts of the United Systems found a ruined system with one green world. About 32 billion people had lived there. They were humanoid, with tentacles on the face, and they had no colonies at all. After fighting on the ground, every city was bombed from orbit. Nobody in the story knows what they called themselves.',
        'Machines that disturb warp travel still run in their system. The warp disruptor of the Omni Union may have been their invention. That is our own conclusion. We have found no line that confirms it.',
      ],
    },
    {
      title: 'Later in the story',
      text: [
        'Above the programs stand true AIs, the Primes. Each runs a machine as large as a planet, and most of them sleep to save power. A list names 114 of these platforms. Planet Alpha, where the Marines land, is one of them: Prime 29, with 637 giant guns.',
        'The Primes decide by vote, and all agree to what Prime 1 proposes. Their basic order is to destroy all thinking organic life at the lowest cost. Five of them die with the star of the stronghold. The others then vote to stop their attacks on the space around Sol.',
      ],
      book: 1,
    },
  ],
  facts: [
    {
      label: 'Members',
      value: 'At least 100 trillion programs, by the Republic’s estimate',
      tier: 'stated',
      at: 'ch 4, 35:16',
    },
    { label: 'Government', value: 'A collective of virtual intelligences', tier: 'stated', at: 'ch 31, 6:43:14' },
    { label: 'Fleet', value: 250000000, unit: 'ships', tier: 'stated', at: 'ch 5, 39:15; ch 8, 1:13:36' },
    {
      label: 'First contact with humans',
      value: 'Two destroyers follow RSV Lowelana into Sol',
      tier: 'stated',
      at: 'ch 3, 19:23',
    },
  ],
  aliases: ['OU VIC VI virtual intelligence collective machines robots people with no name nameless dead world'],
};
