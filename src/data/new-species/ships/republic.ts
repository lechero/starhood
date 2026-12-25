import type { NewSpeciesHull } from '../../../engine/new-species-fleet';
import type { ShipText } from '../text';

export const republicShips: Partial<Record<NewSpeciesHull, ShipText>> = {
  'tns-lowelana': {
    sections: [
      {
        title: 'In the story',
        text: [
          'An Omni Union destroyer ambushes Lowelana before her shields are up. She jumps blind to get away and comes out at Sol, torn open and with ten of her crew dead. Humans take her in and mend her, and so two powers meet. Later she fights beside them at Sol. She destroys three frigates and comes back undamaged.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She was a corvette once, so our yard cut her in two behind the bow gun and put 20 m of new hull between the halves. She also got longer engines, a taller bridge and a missile bay in a belly under the keel. Glazed tiles cover her like the planks of a boat, and a teal band stands for her Urakari crew.',
        ],
      },
      {
        title: 'Later in the story',
        text: ['She becomes the first armed diplomatic ship of the Republic, with Uleena as its envoy.'],
        book: 1,
      },
    ],
    crew: ['urakari'],
    aboard: { tier: 'stated', at: 'ch 1, 4:17' },
    facts: [
      { label: 'In service', value: 'At least 30 years', tier: 'stated', at: 'ch 1, 4:00' },
      { label: 'Under Uleena', value: 12, unit: 'years', tier: 'stated', at: 'ch 1, 4:00' },
      { label: 'Her name', value: 'Speaks of fighting with honor', tier: 'stated', at: 'ch 1, 0:41' },
    ],
    links: [
      { to: 'tns-corvette', as: 'see also' },
      { to: 'tns-thanatos', as: 'see also' },
      { to: 'tns-omni-destroyer', as: 'see also' },
    ],
    aliases: ['Lalana Lolana Low Alana Lano Uleena corvette scout warship'],
  },
  'tns-ninel': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Ninel leads the fleet that the Republic sends to help Sol, and she is the first of it to jump. Fleet Leader Barlin commands her. She began as an Oan battleship, and in all her years she has been put out of action only once. All eight peoples of the Republic serve aboard. Most of the fights in her crew are between Iselin and Duii.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. The Oan hull came first, a bird with folded wings: a beak, a ringed neck, a deep keel and a tail of five engines. Then each of the other peoples left one piece of work on her, marked with its own color. The Iselin gave her a gun deck, the Junor a workshop with long arms, and the Kinran a tower whose walls can be climbed. A dock in her side takes a scout ship.',
        ],
      },
    ],
    crew: ['oan', 'urakari', 'iselin', 'junor', 'duii', 'malto-varaka', 'mdkpnz', 'kinran'],
    facts: [
      { label: 'In service', value: 45, unit: 'years', tier: 'stated', at: 'ch 27, 5:25:58' },
      { label: 'Out of action', value: 'Once', tier: 'stated', at: 'ch 27, 5:25:58' },
    ],
    links: [{ to: 'tns-scout', as: 'carries' }],
    aliases: ['Naril N Barill N Baril battleship command ship Barlin Onah'],
  },
  'tns-republic-destroyer': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The story gives this ship a single line. A destroyer of the United Systems is half again her size and heavily armed. We hear no name, no captain and no battle.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Nearly all of her is ours. We drew a ship for thirty years of war, which a yard can build again and again. Her middle is a barrel of six equal sections with a hoop over every joint. Two gun shoulders hang on its sides, and three equal engines stand in a row across the stern. One gun seat is still empty. We chose Iselin for her crew, so her band is rust red.',
        ],
      },
    ],
    crew: ['iselin'],
    aliases: ['warship escort'],
  },
  'tns-corvette': {
    sections: [
      {
        title: 'In the story',
        text: [
          'RSV Lowelana was built as a corvette, and that is most of what we learn about the class. The Republic gave up its carriers more than three centuries ago. The largest of them held only corvettes or fighters.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She is Lowelana as the yard first made her: 20 m shorter, with a lower bridge, shorter engines and no belly under the keel. The story does not say who crews her. We chose Duii, so her band is violet and a heavy brow shades the bridge.',
        ],
      },
    ],
    crew: ['duii'],
    aliases: ['warship escort small'],
  },
  'tns-scout': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The Republic keeps scouts at Urona 3 to watch its border. They have less than half the weapons of a corvette, so their work is to look and come home. Scouts of the Republic brought back the number of the enemy’s ships: 250 million.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She is a jar with one large engine in its mouth. A long boom keeps her finest sensors away from the engine, and two vanes spread like the fins of a ray. The story does not say who crews her. We chose Oan, so her band is ochre and her bow is a beak.',
        ],
      },
    ],
    crew: ['oan'],
    links: [{ to: 'tns-urona-3', as: 'see also' }],
    aliases: ['spy recon reconnaissance sensor'],
  },
  'tns-urona-3': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Urona 3 keeps watch on the side of the Republic that has no enemy. It repairs ships, trades with civilians and gives them a place to rest. Lowelana comes here to have her FTL drive mended, and a diplomat comes for the first talks with the United Systems. Its computers are decades too old for a human AI.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. A great storage jar stands in the middle, with everything else hung on it. A trade pier reaches out ahead, and three repair bays open like hands. One of them is closed. The sensor mast comes from an older station and is far too tall for this one. Patches of other colors show where a trader sold whatever tile was left.',
        ],
      },
    ],
    crew: ['kinran', 'iselin'],
    facts: [
      {
        label: 'Who serves here',
        value: 'A Kinran in command, and at least one Iselin',
        tier: 'worked',
        at: 'ch 15, 2:23:59; ch 18, 3:11:12',
      },
      { label: 'Place', value: 'The Ilira 2 system', tier: 'stated', at: 'ch 14, 2:08:24' },
      {
        label: 'Weapons',
        value: 'Four chain guns of 50 mm and two missile launchers',
        tier: 'stated',
        at: 'ch 17, 2:53:26',
      },
    ],
    links: [{ to: 'tns-lowelana', as: 'see also' }],
    aliases: ['Irona Aona Ilira Elira Aira starbase outpost dry dock repair'],
  },
};
