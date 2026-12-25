import type { NewSpeciesHull } from '../../../engine/new-species-fleet';
import type { Fact } from '../../../data/encyclopedia/page';
import type { ShipText } from '../text';

// The ships of the Omni Union. Programs run them, and there seems to be no air
// inside, so nobody is aboard.
const nobody: ShipText['aboard'] = { tier: 'worked', at: 'ch 21, 4:02:38; ch 31, 6:43:14' };

/** How many of a class came to Sol in the two attacks that somebody counted. */
const atSol = (second: number | undefined, third: number): Fact[] => [
  ...(second
    ? [
        {
          label: 'In the second attack on Sol',
          value: second,
          unit: 'of 20 ships',
          tier: 'stated' as const,
          at: 'ch 7, 1:03:13',
        },
      ]
    : []),
  {
    label: 'In the third attack on Sol',
    value: third,
    unit: 'of 578 ships',
    tier: 'stated',
    at: 'ch 22, 4:07:25',
  },
];

export const omniUnionShips: Partial<Record<NewSpeciesHull, ShipText>> = {
  'tns-omni-destroyer': {
    sections: [
      {
        title: 'In the story',
        text: [
          'A destroyer ambushes RSV Lowelana, and two more follow her to Sol to make sure that she is dead. In battle they turn their sides to the enemy together and fire missiles. Their lasers stop the missiles of a frigate with ease. When one of them is crippled, mines and drones pour out of the wreck.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She is a stack of plain blocks, two wide, two high and eight long. The lower row runs on under her gun into a ram like a jaw. The story mentions no such gun. Four missile racks stand on each side. Behind them she narrows to a single block, and the engines hang on the end.',
        ],
      },
    ],
    aboard: nobody,
    facts: atSol(13, 149),
    aliases: ['OU enemy warship robot'],
  },
  'tns-omni-battleship': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Battleships take the shots that are meant for others. Two of them move into the path of one slug from USSS Thanatos, and it destroys both. A frigate would not survive their cannons. But they have less armor than a human battleship, weaker shields, and thrusters that are too small to turn them quickly.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She is a fortress that turns its face to the enemy. The bow is a wall, ten blocks wide and ten high, with a gun in each of six notches around its edge. A narrower keep stands behind it. Under the stern, only thin sheets cover the reactors.',
        ],
      },
    ],
    aboard: nobody,
    facts: atSol(2, 37),
    aliases: ['OU enemy warship robot capital ship'],
  },
  'tns-omni-cruiser': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Cruisers stand beside the battleships and guard the disruptors. They fire heavy cannons. One of them sets out to ram the frigate USSS Sword. The cruiser dies first, but the wreck and the mines still reach Sword. The United Systems has no cruisers anymore, because its other ships can simply jump behind an enemy.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She is a lance. A ribbed ram leads, and behind it runs a slim shaft with one gun in its crown and one in its keel. Seen from the front, her body is a plus sign, and missiles stand in its four notches. The engine block has the shape of an H, with a large vent at each of its four ends.',
        ],
      },
    ],
    aboard: nobody,
    facts: atSol(4, 114),
    links: [{ to: 'tns-omni-battleship', as: 'see also' }],
    aliases: ['OU enemy warship robot'],
  },
  'tns-omni-frigate': {
    sections: [
      {
        title: 'In the story',
        text: [
          'When 578 ships attack Sol, frigates are the largest group among them. They fly on the outside with the destroyers. Chain guns tear them open, and one whose reactor is hit bursts in a flash of radiation. Even old Lowelana destroys three.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She is the smallest stack that will fight: a single row of five blocks with a ram in front. The fourth block was never closed. Its frame holds the reactor in plain view, and that is where a gunner aims. The story does not name her weapons, so those are ours too.',
        ],
      },
    ],
    aboard: nobody,
    facts: atSol(undefined, 163),
    aliases: ['OU enemy warship robot'],
  },
  'tns-omni-disruptor': {
    sections: [
      {
        title: 'In the story',
        text: [
          'While a disruptor works, any ship that tries to jump is torn to pieces. So the other ships put themselves in front of her, and the enemy goes for her first. USSS Valor destroys one with the last of her shield. The machine inside is a cheap copy of an FTL drive, and it needs minutes to start.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. The story says of her size only that she is at the small end of the corvettes. We made her a stolen ship, from a people who are gone. Theirs are the slim fluted hull, the ring of sixteen coils and the curved ribs, all in pale metal. The Omni Union gripped the hull between two dark half blocks and holds the ring with four square masts.',
        ],
      },
    ],
    aboard: nobody,
    facts: atSol(1, 115),
    aliases: ['OU enemy jammer jamming corvette'],
  },
  'tns-omni-carrier': {
    sections: [
      {
        title: 'In the story',
        text: [
          'USSS Armstrong sees ten of these ships at the stronghold, from far away. They match no known type. They look like battleships that have grown fat, and her crew thinks of human carriers. None of them comes to Sol with the 578. The story does not say what they hold.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours, and so is the cargo. Her bow and stern are still the plain slab of a battleship. Between them the blocks have been pushed out around 24 cells, and in each lies a frigate with her ram for a door. The strain has opened two seams all the way around her, and large staples hold them shut.',
        ],
      },
    ],
    aboard: nobody,
    facts: [{ label: 'Seen at the stronghold', value: 10, unit: 'ships', tier: 'stated', at: 'ch 16, 2:44:48' }],
    links: [
      { to: 'tns-omni-frigate', as: 'carries' },
      { to: 'tns-omni-battleship', as: 'see also' },
    ],
    aliases: ['OU enemy warship robot'],
  },
  'tns-omni-transport': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Among the small ships at the stronghold, USSS Armstrong finds some that match no known type. They have few weapons and look like transports. The Omni Union does fight on the ground, with mechanical foot soldiers, armor and artillery. We think that these ships bring them.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. A long spine runs above four drop blocks, and five frames straddle them on skids. A block lets go, falls out between the skids and becomes a small base. She has engines at both ends, so she never has to turn around. One block of the spine stands open and shows the machines folded in their racks.',
        ],
      },
    ],
    aboard: nobody,
    aliases: ['OU enemy lander dropship freighter robot'],
  },
  // The whole page is covered, so nothing here is marked on its own.
  'tns-prime': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The Marines land on a world that they call Planet Alpha. After days of fighting, chasms open and guns like towers rise out of the ground. The whole planet is one machine with one mind. It is number 29 on a list of 114. Its guns pierce a battleship with ease, and it can dodge shots from far away. The four worlds beside it are of the same kind, but they do not fire.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. It is the plain block of the Omni Union, blown up into a sphere with six faces. A crust of rock lies over it in plates whose edges are a little too straight. Where plates have slid away, the machine shows. Five faces have a gun in each of their 121 cells, and the sixth has the drives with 32 more guns around them. When it sleeps, the guns sink and doors of rock close over everything.',
        ],
      },
    ],
    aboard: { tier: 'stated', at: 'ch 40, 9:02:04' },
    facts: [
      {
        label: 'Weapons',
        value: '637, smaller and slower than the Mega MACs of the United Systems',
        tier: 'stated',
        at: 'ch 39, 8:55:00; ch 40, 9:03:35',
      },
      { label: 'Platforms on the list', value: 114, tier: 'stated', at: 'ch 39, 8:40:58' },
      {
        label: 'Air',
        value: 'Fit to breathe, and held in place by a magnetic field',
        tier: 'stated',
        at: 'ch 39, 8:52:09',
      },
      {
        label: 'How they decide',
        value: 'By vote, and the others have always followed Prime 1',
        tier: 'stated',
        at: 'ch 42, 9:27:55',
      },
    ],
    links: [{ to: 'tns-nidhogg', as: 'see also' }],
    aliases: ['Prime 29 MPP Planet Alpha OU enemy world'],
  },
};
