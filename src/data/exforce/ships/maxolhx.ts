import { exforcePicture, exforceWiki, type Article } from '../../encyclopedia/page';

// The warships of the Maxolhx. The wiki tells what some of them carry and what
// became of them, and next to nothing of how they look. So every shape here is
// ours, and "Our model" says so on each page.
const callahan = 'R.P. Callahan';
const guns = { label: 'Weapons', value: 'Ship-killer missiles, railguns, masers, particle cannons', tier: 'wiki' as const };
const brain = { label: 'Control', value: 'Maxolhx ship AI', tier: 'wiki' as const };
const panthers = { label: 'Small craft', value: 'Panther dropships', tier: 'wiki' as const };
const builtBy = { label: 'Built by', value: 'Maxolhx', tier: 'wiki' as const };

export const ships: Record<string, Article> = {
  'maxolhx-patrol-cruiser': {
    summary:
      'A lone hunter that ranges far ahead of the battle group. She finds the prey, and the big ships come to eat it.',
    aliases: ['Vortan'],
    facts: [
      { label: 'Class', value: 'Patrol cruiser', tier: 'wiki' },
      builtBy,
      { label: 'Weapons', value: 'Masers and particle cannons', tier: 'wiki' },
      { label: 'Protection', value: 'Heavy armor and shields for her size', tier: 'wiki' },
      { label: 'Range', value: 'Long flights without a star carrier', tier: 'wiki' },
      panthers,
      brain,
    ],
    sections: [
      {
        title: 'What she does',
        text: [
          'Most warships in this galaxy ride a star carrier for the long jumps. A patrol cruiser does not need the lift. She goes out alone, looks for targets, and calls for help when she finds one. Her guns are light, but her armor and shields let her live long enough to make the call.',
        ],
      },
      {
        title: 'The Vortan',
        book: 9,
        text: [
          'Captain Illiath took the Vortan to solve a riddle: who was flying a warship that looked Bosphuraq and fought like nothing the Bosphuraq had? In one wreck she found a Maxolhx part that had no business there. Her best guess was that the Rindhalu were playing a trick.',
        ],
      },
      {
        title: 'Closer to Earth',
        book: 10,
        text: ['Later orders sent her after wormholes that misbehaved. It was her crew who saw that one of them, near Earth, was waking up.'],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Only the weapons, the armor and the long range come from the wiki. The body is ours: a stalking cat with a lowered head, one gun drum on each shoulder, a thin waist and two quiet drives. She has a hangar in her belly. Her length is our estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Vortan', note: 'Captain Illiath’s ship. Hunted the ghost ship.', book: 9 }],
    },
    links: [
      { to: 'species/maxolhx', as: 'built by' },
      { to: 'org/wormhole-task-force', as: 'see also', note: 'The Vortan found the way for it', book: 10 },
    ],
    sources: [
      exforceWiki('The_Vortan'),
      exforcePicture('Maxolhx_Patrol_ship_port_side-rpcallahan.jpg', 'Maxolhx patrol ship, port side', callahan),
      exforcePicture('Maxolhx_Battle_Cruiser-rp-callahan.jpg', 'Maxolhx battlecruiser, on the page of the Vortan', callahan),
    ],
  },

  'maxolhx-destroyer': {
    summary: 'The smallest Maxolhx warship on these pages. She carries every kind of gun the big ones do.',
    aliases: ['Herva class', 'Pride of Karalovos'],
    facts: [
      { label: 'Class', value: 'Herva-class destroyer', tier: 'wiki' },
      builtBy,
      guns,
      { label: 'Sensors', value: 'Good, but not the best in the fleet', tier: 'wiki' },
      brain,
    ],
    sections: [
      {
        title: 'Small, for a Maxolhx',
        text: [
          'Destroyers are where a navy saves money. The Maxolhx saved it on sensors and size, not on weapons. A Herva has missiles, railguns, masers and particle cannons, the same four that arm their battlecruisers.',
        ],
      },
      {
        title: 'The one that nearly won',
        book: 17,
        text: [
          'After a fight at 27 Canis Majoris, Valkyrie drifted without power. Pride of Karalovos came looking for her and was almost on top of her when stealth drones began to sing with Valkyrie’s echo. The destroyer believed them and jumped away to fetch bigger ships.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We know her weapons and no more, so the look is ours. Think of a cat about to jump: head low, back arched, three big drives bunched behind. One long railgun lies under the forward half and reaches past her nose. Each flank has three missile doors. Her length is our estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Pride of Karalovos', also: ['Karalovos'], note: 'Came within a hair of finding Valkyrie', book: 17 }],
    },
    links: [{ to: 'species/maxolhx', as: 'built by' }],
    sources: [exforceWiki('Pride_of_Karalovos')],
  },

  'maxolhx-light-cruiser': {
    summary: 'Light is a matter of taste. The smaller Maxolhx cruiser of the line has all four of their weapons, and dropships too.',
    aliases: ['Rathnux', 'Rathnux-att-Kal'],
    facts: [{ label: 'Class', value: 'Light cruiser', tier: 'wiki' }, builtBy, guns, panthers, brain],
    sections: [
      {
        title: 'Two ships toward Earth',
        book: 7,
        text: [
          'Rathnux-att-Kal and a sister ship were on their way to Gateway, the wormhole near Earth. The Flying Dutchman was waiting for them and asked them to surrender. Their AIs knew her for the ship that had broken a wormhole, and chose to run.',
          'Skippy had filled the space around them with fifty-four tiny wormholes. The sister ship’s jump went wrong and she was gone in an instant. The blast threw the crippled Rathnux straight at the Dutchman, and she missed by almost nothing. Skippy then used masers to shake her frame until it came apart.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'No description of the hull was found, and we took only the list of weapons from the wiki. Ours has a deep shoulder with four gun drums set in an X, a waist as thin as a wasp’s, and a broad tail with three drives. A tall ridge of sensors runs along her back. Her length is our estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Rathnux-att-Kal', also: ['Rathnux'], note: 'Destroyed by the Flying Dutchman on the way to Earth', book: 7 }],
    },
    links: [
      { to: 'species/maxolhx', as: 'built by' },
      { to: 'org/pirates', as: 'see also', note: 'They met two of them', book: 7 },
    ],
    sources: [exforceWiki('The_Rathnux')],
  },

  'maxolhx-heavy-cruiser': {
    summary: 'A heavily armed cruiser, with the same four weapons as a battlecruiser and dropships of her own. She can lead a fleet.',
    aliases: ['Telaxion'],
    facts: [{ label: 'Class', value: 'Heavy cruiser', tier: 'wiki' }, builtBy, guns, panthers, brain],
    sections: [
      {
        title: 'The Telaxion',
        book: 10,
        text: [
          'She was the command ship of Blockade Force Three: 196 warships and two dozen support ships, posted at Gateway to keep it shut. On the way home the fleet waited for a wormhole that did not come. It took nineteen hours of searching to learn that the wormhole was fine. It had moved, and none had ever done that before.',
        ],
      },
      {
        title: 'Spare parts',
        book: 8,
        text: [
          'One ship of this kind was cut in two by the Pirates. Her engines and jump drive went into the Flying Dutchman, and other pieces became part of Valkyrie.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The weapons and the dropships are from the wiki, and all the rest is our design. She has three gun drums on each shoulder, a parted muzzle around two railguns, and three long engines on pylons. A hangar runs through her from one side to the other. The Pirates’ ships wear engines like these in later books. Her length is our estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Telaxion', note: 'Led the blockade of Gateway', book: 10 }],
    },
    links: [{ to: 'species/maxolhx', as: 'built by' }],
    sources: [exforceWiki('The_Telaxion'), exforceWiki('The_Flying_Dutchman')],
  },

  'maxolhx-extinction': {
    summary: 'An old battlecruiser from a proud age. The last of the class was built about four hundred years ago, and they still serve.',
    aliases: ['Extinction class', 'Extinction-class battleship'],
    facts: [
      { label: 'Class', value: 'Extinction-class battlecruiser', tier: 'wiki' },
      builtBy,
      { label: 'Last one built', value: 'About 400 years ago', tier: 'wiki' },
      { label: 'Weapons on our model', value: 'Railguns and masers', tier: 'ours' },
      { label: 'Main engines', value: 6, tier: 'ours' },
    ],
    sections: [
      {
        title: 'Battlecruiser or battleship',
        text: ['The fan wiki uses both words for her. We say battlecruiser, as most of its pages do.'],
      },
      {
        title: 'Sliced',
        book: 8,
        text: [
          'The Pirates needed a warship and could not buy one. So they set a trap with wormholes, called it the bagel slicer, and cut two Extinction-class ships into pieces. The stern of the first blew up on the far side. What was left, one ship and a half, became the greater part of Valkyrie.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Her age is known and her shape is not. We made her old and proud: a deep chest, brass on every edge, a mane of armor behind the head and a carved shield at the bow. Five railguns lie across each flank like claw marks. Tall ribs stand over six drives. The guns, the engines and the length are ours too.',
        ],
      },
    ],
    links: [
      { to: 'species/maxolhx', as: 'built by' },
      { to: 'maxolhx-vengeance', as: 'see also', note: 'The newer battlecruiser' },
    ],
    sources: [exforceWiki('Valkyrie'), exforceWiki('Spacecraft')],
  },

  'maxolhx-vengeance': {
    summary: 'A battlecruiser fit for an admiral. Where one of these goes, a task force follows.',
    aliases: ['Vengeance class', 'Arvoxita', 'Rexakan'],
    facts: [
      { label: 'Class', value: 'Vengeance-class battlecruiser', tier: 'wiki' },
      builtBy,
      guns,
      panthers,
      brain,
    ],
    sections: [
      {
        title: 'The Arvoxita at Earth',
        book: 10,
        text: [
          'Admiral Denoth flew his flag in the Arvoxita when he led a task force through a sleeping wormhole that had just woken. He hid near Earth and listened. The planet was supposed to belong to the Kristang, and it plainly did not. Then the Flying Dutchman came home with Maxolhx engines on her, and Valkyrie after her.',
        ],
      },
      {
        title: 'A ship without a class',
        text: [
          'Rexakan is a battlecruiser too, but the wiki does not say of which class. We list her here because the model suits her, not because we know.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We drew her as the modern answer to the Extinction class. The brass and the ribs are gone. What remains is one deep, narrow blade with four gun drums sunk into each side, red slits from end to end, and a bow that splits around a particle cannon. Four drives stand one above the other. Only the weapons and the names are from the wiki. Her length is our estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'Arvoxita', note: 'Flagship of Admiral Denoth', book: 10 },
        { name: 'Rexakan', note: 'Commander Komatsu’s ship. Her class is not given.', book: 5 },
      ],
    },
    links: [{ to: 'species/maxolhx', as: 'built by' }],
    sources: [
      exforceWiki('The_Arvoxita'),
      exforceWiki('The_Rexakan'),
      exforcePicture('Maxolhx_Ship_byCPCallahan.jpg', 'a Maxolhx ship, on the page of the Rexakan', callahan),
    ],
  },
};
