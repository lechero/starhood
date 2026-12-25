import { exforcePicture, exforceWiki, type Article } from '../../encyclopedia/page';

// The ships of the oldest species alive, and what the Elders left behind. The
// wiki says little of how any of them look, so "Our model" says which part of
// each shape we were given and which part we made up.
const callahan = 'R.P. Callahan';
const guns = { label: 'Weapons', value: 'Ship-killer missiles, railguns, masers, particle cannons', tier: 'wiki' as const };
const devices = {
  label: 'Special gear',
  value: 'Nullifiers against damping fields and gamma ray bursts',
  tier: 'wiki' as const,
};

export const ships: Record<string, Article> = {
  'rindhalu-cruiser': {
    summary:
      'A cruiser of the spider-like Rindhalu, the oldest living species in the galaxy. Ships like her can slip out of traps that hold everyone else.',
    facts: [
      { label: 'Class', value: 'Cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Rindhalu', tier: 'wiki' },
      guns,
      devices,
      { label: 'Control', value: 'Rindhalu ship AI', tier: 'wiki' },
      { label: 'Small craft', value: 'Dropships', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'What makes her dangerous',
        text: [
          'A damping field stops a ship from jumping away, and it is how most fights in this galaxy are won. The Rindhalu carry a device that cancels it. Another cancels the burst of gamma rays that gives a jump away. So a Rindhalu cruiser can come without warning and go when she likes.',
        ],
      },
      {
        title: 'The thousand ships',
        book: 11,
        text: [
          'Sword of Anacleon was sent to learn where some stolen Jeraptha warships were going. She found more than a thousand Maxolhx ships instead, fresh from a battle. She did the sensible thing. She jumped back to her star carrier and sent it home for a war fleet.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The weapons and the devices come from the wiki. The shape is ours: a ringed body held between four long limbs, with guns at the joints and silk drawn between them. She docks by a pod that hangs under her like an egg sac. We found no description of the hull. We gave her no engine that a human would know for one, only a green glow between the limbs. Her length is our estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Sword of Anacleon', also: ['Anacleon'], note: 'Found the Maxolhx fleet and sent for help', book: 11 }],
    },
    links: [
      { to: 'species/rindhalu', as: 'built by' },
      { to: 'rindhalu-battleship', as: 'see also', note: 'The same weapons on a larger body' },
    ],
    sources: [
      exforceWiki('The_Anacleon'),
      exforcePicture('Rindhalu_Cruiser.jpg', 'Rindhalu cruiser', callahan),
      exforcePicture('Rindhalu_Cruiser_starboard_bow.jpg', 'the cruiser from the starboard bow', callahan),
    ],
  },

  'rindhalu-fast-battleship': {
    summary:
      'A sleek arrowhead with long sickles curving out above and below. Trap her, and she simply leaves.',
    aliases: ['Rindhalu battlecruiser'],
    facts: [
      { label: 'Class', value: 'Fast battleship, or perhaps a battlecruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Rindhalu', tier: 'wiki' },
      { label: 'Mass', value: 'Five times that of a Maxolhx patrol cruiser', tier: 'wiki' },
      { label: 'Special gear', value: 'Antennas that cancel a damping field', tier: 'wiki' },
      { label: 'Known ship names', value: 'None', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'The sickles',
        text: [
          'Long curved antennas grow from her back and belly. Inside a damping field they clear a small space round the ship, and that is enough to jump from. The Maxolhx have only guesses about how it works.',
        ],
      },
      {
        title: 'How to fight one',
        text: [
          'The Maxolhx answer is to close in fast with several ships and hit her hard before she can go. She is not slow, and she is not only a gun platform, so this is easier to plan than to do.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The wedge, the flat stern and the sickles above and below are known. The rest is ours: how many sickles there are, the overlapping shields, the gun slits along the edges, and the thin limbs folded under her belly. We worked out her length from her mass. At the same shape, five times the mass makes a ship 1.7 times as long, and we measured from our own model of the patrol cruiser.',
        ],
      },
    ],
    links: [
      { to: 'species/rindhalu', as: 'built by' },
      { to: 'maxolhx-patrol-cruiser', as: 'see also', note: 'The ship she is measured against' },
    ],
    sources: [
      exforceWiki('Spacecraft', 'Spacecraft, the ship list'),
      exforcePicture('Rindhalu_Fast_Battleship.jpg', 'a stand-in that does not match the words'),
    ],
  },

  'rindhalu-battleship': {
    summary:
      'The Rindhalu are slow to act and hate to take risks. When they want to be listened to, they send one of these.',
    facts: [
      { label: 'Class', value: 'Battleship', tier: 'wiki' },
      { label: 'Built by', value: 'Rindhalu', tier: 'wiki' },
      guns,
      devices,
    ],
    sections: [
      {
        title: 'A quiet threat',
        text: [
          'The Rindhalu are careful, and they take a very long time to decide anything. Most of their war is fought for them by their clients. A battleship of their own in orbit is a message, and nobody needs it read out.',
        ],
      },
      {
        title: 'Two visits',
        book: 11,
        text: [
          'Hammer of Epthelion went to Garshamel, where the Jeraptha run their fleets, to tell them that an alliance with humans was a bad idea. The Jeraptha are clients of the Rindhalu, so this was not quite advice.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Weapons and devices are from the wiki. We made up the body: four limbs up and forward, four down and back, and a ringed tail that glows green in the gaps. The nullifiers hang in the web between the limbs, and the guns come out of the limb roots. Nobody has said that a Rindhalu ship looks like a Rindhalu. We could not resist. Her length is our estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'Hammer of Epthelion', also: ['Epthelion'], note: 'Sent to warn the Jeraptha at Garshamel', book: 11 },
        {
          name: 'Spear of Rantaloss',
          also: ['Rantaloss'],
          note: 'Sent to look into the loss of a Jeraptha fleet',
          book: 12,
        },
      ],
    },
    links: [{ to: 'species/rindhalu', as: 'built by' }],
    sources: [
      exforceWiki('The_Epthelion'),
      exforceWiki('Spacecraft', 'Spacecraft, the ship list'),
      exforcePicture('Rindhalu_Battleship_port_bow-rp-callahan.jpg', 'the battleship from the port bow', callahan),
      exforcePicture('Rindhalu_Battleship_port_stern-rp-callahan.jpg', 'the battleship from the port stern', callahan),
    ],
  },

  'rindhalu-star-carrier': {
    summary:
      'The carrier of the oldest living species. One of them is known to have carried a cruiser and run home with bad news. Everything you see here is our design.',
    book: 11,
    aliases: ['Rindhalu carrier'],
    facts: [
      { label: 'Class', value: 'Star carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Rindhalu', tier: 'wiki' },
      { label: 'Known to have carried', value: 'The cruiser Sword of Anacleon', tier: 'wiki' },
      { label: 'Docking bays', value: 8, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'When Sword of Anacleon found more than a thousand Maxolhx warships, she went back to her star carrier and sent it to fetch a war fleet. That is all the books say of the carrier. We do not know her name or how many ships she can hold.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Nobody has described her. The Rindhalu look like spiders, so we drew a spider with a fleet in her web. A small old head with eight eyes sits on a long slim body. Two groups of four great limbs arch out of it and reach forward, and silk is drawn between them. At the stern eight claws close round seven spinnerets, and those are her drives.',
          'Between the limbs lie eight docking bays, four round the body at each of two stations. In every bay a cradle shaped like a leaf hangs in the silk, and a clamp with eight hooked claws rises from it to take the guest. Each bay is long enough for a battleship of 1,250 meters, so she is the only carrier here that takes the largest warships. That is what sets her length. Choose “Docking” to bring one in.',
        ],
      },
    ],
    links: [
      { to: 'species/rindhalu', as: 'built by' },
      { to: 'rindhalu-cruiser', as: 'see also', note: 'Sword of Anacleon rode with one', book: 11 },
    ],
    sources: [exforceWiki('The_Anacleon'), exforceWiki('Rindhalu')],
  },

  'elder-starship': {
    summary:
      'A warship from before there were people, built to carry a mind like Skippy. Most are wrecks. Not all.',
    book: 7,
    aliases: ['Elder warship'],
    facts: [
      { label: 'Role', value: 'Warship and carrier of an Elder AI', tier: 'wiki' },
      { label: 'Built by', value: 'Elders', tier: 'wiki' },
      { label: 'Crew', value: 'One Master Control AI', tier: 'wiki', book: 12 },
      { label: 'Mind', value: 'Half aware, and able to refuse an order', tier: 'wiki', book: 12 },
      { label: 'Known today from', value: 'Wrecks, and one that still worked', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'Two dead and one awake',
        text: [
          'The Pirates found two wrecked Elder warships on a lonely moon. Not far away was a third that still worked. The AI inside had gone insane, and it attacked Skippy.',
        ],
      },
      {
        title: 'A ship with a conscience',
        book: 12,
        text: [
          'An Elder AI could not move by itself, so it needed a ship. The ship had a small mind of its own. If its AI broke the rules, the ship could stop obeying, report it, or throw it out.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We know what these ships did better than how they looked. The pearl skin, the single line that opens round the hull, the light and the slow rings inside are all ours. The wreck shows the same hull with the light gone. The length is a guess, chosen to be larger than any warship of today.',
        ],
      },
    ],
    links: [
      { to: 'species/elder', as: 'built by' },
      { to: 'species/elder-ai', as: 'crewed by', book: 12 },
    ],
    sources: [
      exforceWiki('Elders'),
      exforceWiki('The_AI_War'),
      exforcePicture('Elder_Ship_1-rp-callahan.jpg', 'Elder ship, first view', callahan),
      exforcePicture('Elder_Ship_2-rp-callahan.jpg', 'Elder ship, second view', callahan),
    ],
  },

  'elder-sentinel': {
    summary:
      'Several kilometers of jagged limbs, and that is only the part that shows. The Elders left it asleep, to end anyone who learned too much.',
    book: 4,
    aliases: ['Sentinels', 'Elder Sentinel'],
    facts: [
      { label: 'Role', value: 'Killing machine', tier: 'wiki' },
      { label: 'Built by', value: 'Elders', tier: 'wiki' },
      { label: 'Size', value: 'Several kilometers wide', tier: 'wiki' },
      { label: 'Lives in', value: 'Higher spacetime, mostly', tier: 'wiki' },
      { label: 'Can do', value: 'Stop jumps, set off solar flares, move planets', tier: 'wiki' },
      { label: 'Chooses its targets', value: 'No. An Elder AI does', tier: 'wiki', book: 12 },
    ],
    sections: [
      {
        title: 'What it is for',
        text: [
          'Long ago the Rindhalu and the Maxolhx turned Elder weapons on each other. The Sentinels woke, beat both peoples back almost to nothing, and slept again. The two sides still hate each other. They have fought through their clients ever since.',
          'One of them once held the Flying Dutchman at a planet called Waterloo for weeks. It never even came all the way into view.',
        ],
      },
      {
        title: 'Seen up close',
        book: 5,
        text: [
          'Joe Bishop has been to a dead one. To him it was a huge spider with spurs all along its limbs. Skippy says that this is only what is left when such a thing is pushed into our kind of space.',
        ],
      },
      {
        title: 'Awake',
        book: 13,
        text: [
          'Later they began to wake all over the galaxy and to break planets, with nobody to tell them which.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The size, the spider and the spurs are known. We chose ten limbs, no two alike, and rings that turn through each other round a hollow core. Parts of it fade away because the rest is somewhere else. The width of six kilometers is our guess.',
        ],
      },
    ],
    links: [
      { to: 'species/elder', as: 'built by' },
      { to: 'species/elder-ai', as: 'operated by', book: 12 },
      { to: 'species/rindhalu', as: 'enemy of', note: 'Nearly ended them once' },
      { to: 'species/maxolhx', as: 'enemy of', note: 'Nearly ended them once' },
    ],
    sources: [
      exforceWiki('Sentinels'),
      exforceWiki('Elders'),
      exforcePicture('Sentinel-rp-callahan.jpg', 'a Sentinel', callahan),
    ],
  },

  'elder-guardian': {
    summary: 'One Guardian is a small ship, and a good warship could beat it. They do not come one at a time.',
    book: 5,
    aliases: ['Guardians', 'Elder Guardian'],
    facts: [
      { label: 'Role', value: 'Guard of hidden Elder star systems', tier: 'wiki' },
      { label: 'Built by', value: 'Elders', tier: 'wiki' },
      { label: 'Crew', value: 'None. It thinks for itself', tier: 'wiki' },
      { label: 'Fights', value: 'In a swarm', tier: 'wiki' },
      { label: 'Weapons', value: 'Elder weapons and an energy virus', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'The door that only opens inward',
        text: [
          'Some star systems are hidden, and ships that go in do not come out. Guardians are the reason. They attack whatever crosses the edge without the right Elder code, and they learn fast from anyone who tries to trick them.',
          'The Flying Dutchman was cut in half on arrival. The Guardians let Skippy live because he was an Elder AI. Then they began to ask what he was doing there, and he had no good answer.',
        ],
      },
      {
        title: 'The other enemy',
        book: 13,
        text: [
          'Skippy later came to think that their energy virus was never meant for ships. It was there to kill a Sentinel that had gone wrong.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'No picture or description exists beyond "small". Everything you see is ours: the closed seed, the three blades that open into a claw, and the one dark point in the middle. It wears the same pearl skin as everything else we drew for the Elders, to show the family. The width of sixty meters is a guess too.',
        ],
      },
    ],
    links: [
      { to: 'species/elder', as: 'built by' },
      { to: 'elder-sentinel', as: 'see also', note: 'The giant of the family' },
    ],
    sources: [exforceWiki('Guardians'), exforceWiki('Elders')],
  },

  'elder-dropship': {
    summary: 'A small craft of the Elders that came down on a moon and never left. One of those on board is still there.',
    book: 7,
    facts: [
      { label: 'Role', value: 'Dropship', tier: 'wiki' },
      { label: 'Built by', value: 'Elders', tier: 'wiki' },
      { label: 'Found', value: 'Wrecked, on a moon', tier: 'wiki' },
      { label: 'On board', value: 'A power tap that still works, and a wormhole controller', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'What the Pirates found',
        text: [
          'While the Flying Dutchman was being repaired in an empty system, Skippy noticed an Elder site on one of its moons. Most of it had been scooped out of the ground. A crashed dropship was left, and in it lay the body of an Elder, still whole. A power tap beside it was still running.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'A fan picture shows a red craft shaped like an egg. We kept the idea of a warm, smooth body and drew our own: an amber drop with no wing, window or engine. The door is a hole that opens in the skin, with a tongue of light down to the ground. The three figures give the scale. The books tell of a wreck, and we show the craft whole. Its length, and the thought that Elder starships carried it, are our guesses.',
        ],
      },
    ],
    links: [
      { to: 'species/elder', as: 'built by' },
      { to: 'elder-starship', as: 'carried by', note: 'Our guess' },
    ],
    sources: [
      exforceWiki('Elders'),
      exforceWiki('Skippy'),
      exforcePicture('Elder_Ship_and_Dropship-rp-callahan.jpg', 'an Elder ship and a dropship', callahan),
    ],
  },
};
