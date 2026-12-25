import { exforceWiki, type Article } from '../../encyclopedia/page';

// The Panther, the two battleships that no book has named, and Valkyrie. She
// is a Maxolhx hull under human orders, so she stands with her relatives.
const ourGuns = (value: string) => ({ label: 'Weapons on our model', value, tier: 'ours' as const });
const builtBy = { label: 'Built by', value: 'Maxolhx', tier: 'wiki' as const };

export const ships: Record<string, Article> = {
  panther: {
    summary: 'The dropship of the Maxolhx, seen wherever their warships go. She carries troops, shoots back and is hard to see.',
    aliases: ['Panther dropship', 'Maxolhx dropship'],
    facts: [
      { label: 'Role', value: 'Troop dropship', tier: 'wiki' },
      builtBy,
      { label: 'Weapons', value: 'Masers and point defense cannons', tier: 'wiki' },
      { label: 'Protection', value: 'Shields', tier: 'wiki' },
      { label: 'Special gear', value: 'Stealth field', tier: 'wiki' },
      { label: 'Main engines', value: 2, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What she does',
        text: [
          'A Panther takes soldiers from a warship to the ground and brings them back. The stealth field hides her on the way down. If that fails she has shields, and if those are not enough she has masers.',
        ],
      },
      {
        title: 'In human hands',
        book: 7,
        text: [
          'The Merry Band of Pirates stole their first Panther to break into a Maxolhx plant that nobody was meant to enter. They liked her. When they later took whole warships apart, they kept every Panther they found inside.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Nothing in our sources says what she looks like, so all you see is ours. She is a black cat lying low, with a red slit in the nose and no window. In space her wings press flat against her sides, and in air she spreads them. The two engines sit deep in the tail, where little light shows. Lower the ramp and two people of true height stand beside her. Her length is our estimate.',
        ],
      },
    ],
    links: [
      { to: 'species/maxolhx', as: 'built by' },
      { to: 'maxolhx-patrol-cruiser', as: 'carried by' },
      { to: 'maxolhx-light-cruiser', as: 'carried by' },
      { to: 'maxolhx-heavy-cruiser', as: 'carried by' },
      { to: 'maxolhx-vengeance', as: 'carried by' },
      { to: 'valkyrie', as: 'carried by', note: 'Eighteen of them', book: 8 },
      { to: 'dutchman-4', as: 'carried by', book: 8 },
      { to: 'org/pirates', as: 'operated by', book: 7 },
    ],
    sources: [exforceWiki('Panther')],
  },

  'maxolhx-battleship': {
    summary: 'The heaviest warship of the Maxolhx. The fan wiki names the class, and then goes quiet.',
    aliases: ['Maxolhx battleship'],
    facts: [
      { label: 'Class', value: 'Battleship', tier: 'wiki' },
      builtBy,
      ourGuns('4 heavy cannons, 10 gun drums, 12 small turrets'),
      { label: 'Main engines', value: 8, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'She exists. That is nearly all of it. We found no battleship of theirs with a name, a captain or a count of guns.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We imagined a lion lying down. The hull is wide and low, and the head rests between two pairs of forelegs. Each leg ends in one heavy gun. Behind a collar of armor and a mane, ten gun drums stand on her back in two arcs, with a long citadel between them. Eight drives glow in a single row at the stern.',
          'All of it is our invention, the numbers included.',
        ],
      },
    ],
    links: [{ to: 'species/maxolhx', as: 'built by' }],
    sources: [exforceWiki('Maxolhx'), exforceWiki('Spacecraft')],
  },

  'maxolhx-fast-battleship': {
    summary: 'A battleship built to catch things. Like her heavier sister, she is a class without a single known name.',
    aliases: ['Maxolhx fast battleship'],
    facts: [
      { label: 'Class', value: 'Fast battleship', tier: 'wiki' },
      builtBy,
      ourGuns('6 heavy railguns in one ring'),
      { label: 'Main engines', value: 6, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'The class is on the wiki’s list of Maxolhx ships, and no ship of it is described there. A fast battleship, in any navy, gives up some armor to keep up with the cruisers.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'If the battleship is a lion, this one is a cheetah. She has a small head, a deep chest and a body drawn thin by speed. Six guns stand in one ring around her middle, and all of them can fire ahead. The six engines are far larger than the battleship’s. Two long fins at the stern carry the heat away and glow a dull red.',
          'Her shape, guns, engines and length were all made up for Starhood.',
        ],
      },
    ],
    links: [
      { to: 'species/maxolhx', as: 'built by' },
      { to: 'maxolhx-battleship', as: 'sister of', note: 'The slower and heavier one' },
    ],
    sources: [exforceWiki('Maxolhx'), exforceWiki('Spacecraft')],
  },

  valkyrie: {
    summary:
      'One and a half enemy battlecruisers and a heavy cruiser, cut up and joined into one ship. Humans fly her, and nobody else has anything like her.',
    book: 8,
    aliases: ['Valkyrie v1.0', 'Super battlecruiser'],
    facts: [
      { label: 'Class', value: 'Battlecruiser, rebuilt from three ships', tier: 'wiki' },
      { label: 'Built by', value: 'Skippy, from Maxolhx parts', tier: 'wiki' },
      { label: 'Railguns', value: 14, tier: 'wiki' },
      { label: 'Masers', value: 16, tier: 'wiki' },
      { label: 'Point defense cannons', value: 16, tier: 'wiki' },
      { label: 'Missile tubes', value: 6, tier: 'wiki' },
      { label: 'Main engines', value: 9, tier: 'wiki' },
      { label: 'Craft carried', value: '2 Dodos and 18 Panthers', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'How she was made',
        text: [
          'The Pirates cut two Extinction-class ships and a heavy cruiser apart with wormholes. Skippy joined the best pieces. Nine engines and all those guns ask for more power than her reactors can give, so she also has power modules that were stolen at a terrible price.',
        ],
      },
      {
        title: 'Ghost ship',
        book: 9,
        text: [
          'Joe Bishop commands her, with Jennifer Simms as his second. They raided Maxolhx space under a false flag and let the Bosphuraq take the blame. The ship’s own Maxolhx mind hated her crew and tried to kill them.',
        ],
      },
      {
        title: 'Bilby',
        book: 10,
        text: ['Her next mind was an accident, made of two failed ones. It is called Bilby, and it is very relaxed.'],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The number of guns, missile doors and engines is what the wiki gives, and you can count them. The shape is ours. Look for the brass bow and deep chest of an Extinction, the browner stern of a second one behind an open seam, and the cruiser’s bays and three long engines. Pale, blue and green plates are human repairs. The wiki gives her room for twelve craft but lists twenty, so our open bays show eight. Her length is our estimate.',
        ],
      },
    ],
    links: [
      { to: 'species/maxolhx', as: 'built by', note: 'The ships she was cut from' },
      { to: 'species/human', as: 'crewed by' },
      { to: 'org/pirates', as: 'operated by' },
      { to: 'maxolhx-extinction', as: 'made from', note: 'One and a half of them' },
      { to: 'maxolhx-heavy-cruiser', as: 'made from' },
      { to: 'dutchman-4', as: 'serves with' },
    ],
    sources: [exforceWiki('Valkyrie'), exforceWiki('Timeline')],
  },
};
