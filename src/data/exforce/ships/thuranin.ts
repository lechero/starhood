import { exforcePicture, exforceWiki, type Article, type Link } from '../../encyclopedia/page';

const callahan = 'R.P. Callahan';

// The ships of the Thuranin. The Flying Dutchman was built by them, so all four
// of her shapes stand here, with the two dropships that came with her.
const builtBy = { label: 'Built by', value: 'Thuranin', tier: 'wiki' as const };
const thuranin: Link = { to: 'species/thuranin', as: 'built by' };
const dutchman = exforceWiki('The_Flying_Dutchman');

export const ships: Record<string, Article> = {
  'dutchman-1': {
    summary:
      'A Thuranin star carrier: a round armored head, a neck of drums and a very long bare spine. She carries other people’s warships between the stars, fifteen at a time.',
    aliases: ['Flying Dutchman 1.0', 'The Dutchman', 'Thuranin star carrier'],
    facts: [
      { label: 'Class', value: 'Star carrier', tier: 'wiki' },
      builtBy,
      { label: 'Docking ports', value: 15, tier: 'wiki' },
      { label: 'Main engines', value: 6, tier: 'wiki' },
      { label: 'Weapons', value: '2 masers forward, 2 aft, missiles', tier: 'wiki' },
      { label: 'Human crew', value: 87, tier: 'wiki', book: 1 },
      { label: 'Craft carried', value: '2 Dragons, 2 Condors, 2 Falcons', tier: 'wiki', book: 1 },
      { label: 'Special gear', value: 'Cargo pods and reactors that she can throw away', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'What she is for',
        text: [
          'Most warships of the smaller powers cannot jump far. They clamp themselves to a star carrier, and she does the traveling. Whoever owns the carriers decides which wars take place, and the Thuranin charge for every seat.',
        ],
      },
      {
        title: 'Taken by pirates',
        book: 1,
        text: [
          'A small group of humans and one ancient, very rude machine stole her. They named her after a ship of ghosts that can never go home, which turned out to be close to the truth. When she came to Earth, people could see her from their gardens.',
        ],
      },
      {
        title: 'Two control rooms',
        text: [
          'There is no bridge. Her builders steer by thought. In case their own patrons ever break into those thoughts, they hid a second control room deep inside, full of real switches and as solemn as a gothic cathedral. The humans worked from the armored core in the head instead.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The long thin shape, the round head, the drums and the small stern follow the descriptions. The rest is ours: the sealed iris in the bow, the three drums, the lattice, and five rings of three docking bays. We turned every second ring by a sixth of a circle, so that big ships fit side by side. Each clamp stands on an arm that slides out for a broad ship. Choose “Ships docked” to fill them with fifteen Kristang ships at true size.',
          'Two hangars open in the widest drum, with a Dragon in one and a Falcon in the other. Her length is our proposal: 3,000 meters is what fifteen warships need to lie side by side without touching. Choose “Docking” to bring in a ship of your own choice.',
        ],
      },
    ],
    links: [
      thuranin,
      { to: 'org/pirates', as: 'operated by', book: 1 },
      { to: 'species/kristang', as: 'see also', note: 'Her usual passengers' },
    ],
    sources: [
      dutchman,
      exforcePicture('FlyingDutchmanV1_front.jpg', 'the first Dutchman from the front'),
      exforcePicture('FlyingDutchmanV1_Back.jpg', 'the first Dutchman from the back'),
      exforcePicture('Flying_Dutchman_v1_side_view-rp-callahan.jpg', 'the first Dutchman from the side', callahan),
    ],
  },

  'dutchman-2': {
    summary: 'The Flying Dutchman after an ambush and a very long repair. She kept her head and lost most of her spine.',
    book: 2,
    aliases: ['Flying Dutchman 2.0', 'The Dutchman'],
    facts: [
      { label: 'Class', value: 'Rebuilt star carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Thuranin, rebuilt by Skippy', tier: 'wiki' },
      { label: 'Docking ports', value: 3, tier: 'wiki' },
      { label: 'Main engines', value: 2, tier: 'wiki' },
      { label: 'Reactors', value: 'At least 3', tier: 'wiki' },
      { label: 'Weapons', value: '2 masers forward, 2 aft, ship-killer missiles, nuclear warheads', tier: 'wiki' },
      { label: 'Craft carried', value: '2 Dragons, 2 Condors, 2 Falcons', tier: 'wiki' },
      { label: 'Jump drive', value: 'Split into packs of coils that burn out one by one', tier: 'wiki', book: 5 },
    ],
    sections: [
      {
        title: 'The repair',
        text: [
          'Thuranin destroyers caught her and shot her to pieces. She limped to a cold planet called Newark, where the crew waited on the ground while Skippy took the ship apart. He was short of nearly everything, so the stolen frigate Flower went into the pot as well.',
        ],
      },
      {
        title: 'Good enough',
        text: [
          'She was never meant to carry a fleet again. Three docking ports were plenty for a ship that spent her time hiding, spying and running. In this shape she kept the pirates alive through four books.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The old bow, the short spine, the three ports and the two engines are known. We drew the scars. White plates are new, brown ones are burnt, and the dark green scales on her back once belonged to a Kristang frigate. A stump of that frigate’s gun tower still stands among them. The three bays take anything up to the size of a frigate, and her two hangars came through the repair. The length is ours too.',
        ],
      },
    ],
    links: [
      thuranin,
      { to: 'org/pirates', as: 'operated by' },
      { to: 'dutchman-1', as: 'made from' },
      { to: 'kristang-frigate', as: 'made from', note: 'The Flower' },
    ],
    sources: [
      dutchman,
      exforcePicture('FlyingDutchmanV2_front.jpg', 'the second Dutchman from the front'),
      exforcePicture('Flying_Dutchman_v2_GRB-rp-callahan.jpg', 'the second Dutchman near a gamma ray burst', callahan),
    ],
  },

  'dutchman-3': {
    summary: 'The Flying Dutchman put together from a scrapyard. No two parts of her stern come from the same ship, or the same century.',
    book: 5,
    aliases: ['Flying Dutchman 3.0', 'The Dutchman'],
    facts: [
      { label: 'Class', value: 'Star carrier that can carry no ships', tier: 'wiki' },
      { label: 'Built by', value: 'Thuranin, rebuilt by Skippy', tier: 'wiki' },
      { label: 'Docking ports', value: 0, tier: 'wiki' },
      { label: 'Main engines', value: '2, not a pair', tier: 'wiki' },
      { label: 'Reactors', value: '2, both very old', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers, no railguns', tier: 'wiki' },
      { label: 'Craft carried', value: '2 Dragons, 1 Condor, 2 Falcons, 1 Panther', tier: 'wiki' },
      { label: 'Protection', value: 'A stronger shield generator than before', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'Cut in half',
        text: [
          'The pirates needed one rare Elder machine, and jumped into a star system that lets nobody out again. They called it the Roach Motel. An Elder Guardian sheared the ship in two on the spot. Many others had died there before her, and the wrecks were still drifting about. Skippy went shopping.',
        ],
      },
      {
        title: 'What she is made of',
        text: [
          'Most of the new stern is Thuranin. The gaps are filled with whatever fitted: Maxolhx, Bosphuraq, even pieces from the Esselgin, who are long gone. The spine was not worth saving, and the docking ports went with it.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'She is the only ship here that we made crooked on purpose. To port hangs one fat round drive of Thuranin make. To starboard sits a dark six-sided one with three small bells. Between them you will find a clay-red reactor that leaks light, a bronze tail feather, a great deal of pipe and one strap that holds more than it should. Her two hangars were ahead of the cut, so she kept them, and a Dragon and a Falcon stand inside. The mix of makers is known. The choice of every part is ours, and so is the length.',
        ],
      },
    ],
    links: [
      thuranin,
      { to: 'org/pirates', as: 'operated by' },
      { to: 'dutchman-2', as: 'made from' },
      { to: 'elder-guardian', as: 'see also', note: 'One of these cut her in half' },
      { to: 'species/bosphuraq', as: 'see also', note: 'Gave a few parts, without being asked' },
    ],
    sources: [
      dutchman,
      exforcePicture('FlyingDutchmanV3_front.jpg', 'the third Dutchman from the front'),
      exforcePicture('FlyingDutchmanV3_side.jpg', 'the third Dutchman from the side'),
      exforcePicture('Flying_Dutchman_v3_port_bow-rp-callahan.jpg', 'the third Dutchman from the port bow', callahan),
    ],
  },

  'dutchman-4': {
    summary: 'The Flying Dutchman with teeth. Her old pale head wears a ring of guns, and the back half of her is a Maxolhx warship.',
    book: 8,
    aliases: ['Flying Dutchman 4.0', 'The Dutchman'],
    facts: [
      { label: 'Class', value: 'Armed star carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Thuranin, rebuilt by Skippy with Maxolhx parts', tier: 'wiki' },
      { label: 'Main engines', value: 3, tier: 'wiki' },
      { label: 'Reactors', value: '3, with vacuum power modules', tier: 'wiki' },
      { label: 'Jump drive', value: 'From a Maxolhx heavy cruiser', tier: 'wiki' },
      { label: 'New guns', value: '4 railguns, 2 masers, 2 point defense cannons', tier: 'wiki' },
      { label: 'Craft carried', value: '1 Dragon, 1 Condor, 1 Falcon, 3 Panthers', tier: 'wiki' },
      { label: 'Commander', value: 'Chang Kong', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'No longer running',
        text: [
          'For seven books the Dutchman won by not being seen. This time the pirates had a broken Maxolhx heavy cruiser to rob. They took three engines, the jump drive and enough guns to start a fight instead of leaving one.',
        ],
      },
      {
        title: 'Second in line',
        text: [
          'Joe Bishop moved to Valkyrie and gave the old ship to Chang Kong. The two sail together: the big one hits, and the Dutchman watches, carries and hits a little.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Look for the place where the two ships meet. Twelve pale fingers reach back over the dark hull, and the welds between them still glow. The engines, the guns and the reactors are the number the source gives, but how they sit is our idea. We also kept a short neck of the old spine, with six landing pads around it. The source does not mention it. Two Panthers live in the hangars of her widest drum. Choose “Craft aboard” to see the other four of her six dropships on the pads. The length is our proposal.',
        ],
      },
    ],
    links: [
      thuranin,
      { to: 'org/pirates', as: 'operated by' },
      { to: 'dutchman-3', as: 'made from' },
      { to: 'maxolhx-heavy-cruiser', as: 'made from' },
    ],
    sources: [
      dutchman,
      exforcePicture('Flying_Dutchman_v4_front-rp-callahan.jpg', 'the fourth Dutchman from the front', callahan),
      exforcePicture('Flying_Dutchman_v4_port_side_aft-rp-callahan.jpg', 'the fourth Dutchman from port and aft', callahan),
    ],
  },

  'thuranin-cruiser': {
    summary: 'A warship without a name, a window or a hand on the wheel. She has a number, and her crew think her around the sky.',
    aliases: ['Thuranin warship'],
    facts: [
      { label: 'Class', value: 'Cruiser', tier: 'wiki' },
      builtBy,
      { label: 'Name', value: 'None. Thuranin ships have numbers', tier: 'wiki' },
      { label: 'Controls', value: 'By brain implant', tier: 'wiki' },
      { label: 'Weapons on our model', value: '2 twin railguns, 2 masers, 4 point defense guns', tier: 'ours' },
      { label: 'Main engines', value: 2, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'The class exists, and that is where the fan wiki stops. No guns are listed and no single cruiser stands out, which would please her builders. To them a ship is a tool, and nobody gives a name to a drill.',
        ],
      },
      {
        title: 'How she is flown',
        text: [
          'Thuranin crews do not reach for a switch. An implant in the head tells the ship what to do. It is quick, and it keeps their hands clean. It is also what they worry about at night: whoever breaks into the thoughts has the ship.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We gave her the sealed head and two of the drums of the star carrier, so you can tell that they are family. Behind them is a short thick barrel in the grip of three clamps, and the guns grow out of the clamps. The only writing on her is a long number, in marks we made up. One fan picture shows a gray Thuranin warship, but not of which class, and we did not copy it. Her length is ours.',
        ],
      },
    ],
    links: [thuranin, { to: 'dutchman-1', as: 'see also', note: 'Shares her head and drums, in our design' }],
    sources: [
      exforceWiki('Thuranin'),
      exforcePicture('Kristang_and_Thuranin_Space_Battle-rp-callahan.jpg', 'Kristang and Thuranin ships in battle, class unknown', callahan),
    ],
  },

  'thuranin-battleship': {
    summary: 'The largest warship the Thuranin build. Ours is four great guns with a crew in front.',
    aliases: ['Thuranin battleship'],
    facts: [
      { label: 'Class', value: 'Battleship', tier: 'wiki' },
      builtBy,
      { label: 'Name', value: 'None. Thuranin ships have numbers', tier: 'wiki' },
      { label: 'Controls', value: 'By brain implant', tier: 'wiki' },
      { label: 'Weapons on our model', value: '4 heavy railguns, 2 masers, 4 missile racks', tier: 'ours' },
      { label: 'Main engines', value: 4, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'Very little. The Thuranin have battleships, and the fan wiki says no more than that. We found no count of guns, no number on a hull and no picture that we trust.',
        ],
      },
      {
        title: 'When she comes out',
        text: [
          'Her owners like to do their fighting through other people. If a battleship arrives in person, either the odds are very good or something has gone badly wrong.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Think of a revolver. Four long drums lie round a central core, each with a railgun through it from end to end and a red drive behind. Missile racks fill the gaps, and the sealed head sits in front, between the muzzles. All of it is our own design, and so is the length.',
        ],
      },
    ],
    links: [thuranin, { to: 'thuranin-cruiser', as: 'see also', note: 'Smaller, from the same yard in our design' }],
    sources: [exforceWiki('Thuranin')],
  },

  condor: {
    summary: 'The big Thuranin dropship, and the one the pirates pick when a mission will be long and unpleasant.',
    aliases: ['Condor dropship', 'Thuranin dropship'],
    facts: [
      { label: 'Role', value: 'Large dropship', tier: 'wiki' },
      builtBy,
      { label: 'Weapons', value: 'Masers and point defense', tier: 'wiki' },
      { label: 'Protection', value: 'Shields', tier: 'wiki' },
      { label: 'Special gear', value: 'Stealth field', tier: 'wiki' },
      { label: 'Wings', value: 'Fold up for the hangar', tier: 'ours' },
      { label: 'Main engines', value: 2, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What she does',
        text: [
          'A Condor is for the jobs that take time. When a trip will be long and difficult, she is the first choice of the Merry Band of Pirates. Her stealth field hides her while the mother ship stays well out of sight.',
        ],
      },
      {
        title: 'Fishing for fuel',
        book: 6,
        text: [
          'When the pirates ran short of fuel, a Condor flew through the top of a gas giant with a funnel on a long hose behind her. It worked, until the reel tore loose on one flight and took the dropship with it.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'No picture of her can be trusted, so the look is ours. She has the round sealed nose of all Thuranin ships. Her builders saw no need for a window. The humans did, and cut one with a torch: the frame is bare metal with orange primer round it. You can fold the wings, trail the funnel, or land her and let down the steps. Her length is our proposal.',
        ],
      },
    ],
    links: [
      thuranin,
      { to: 'org/pirates', as: 'operated by', book: 1 },
      { to: 'dutchman-1', as: 'carried by', note: 'Two of them', book: 1 },
      { to: 'dutchman-2', as: 'carried by', note: 'Two of them', book: 2 },
      { to: 'dutchman-3', as: 'carried by', book: 5 },
      { to: 'dutchman-4', as: 'carried by', book: 8 },
    ],
    sources: [exforceWiki('Condor')],
  },

  'thuranin-falcon': {
    summary: 'The second dropship of the Thuranin, always mentioned after the Condor. We made her the fast one.',
    aliases: ['Falcon dropship', 'Thuranin Falcon'],
    facts: [
      { label: 'Role', value: 'Dropship', tier: 'wiki' },
      builtBy,
      { label: 'Weapons', value: 'Masers and point defense', tier: 'wiki' },
      { label: 'Protection', value: 'Shields', tier: 'wiki' },
      { label: 'Special gear', value: 'Stealth field', tier: 'wiki' },
      { label: 'Seats', value: 10, tier: 'ours' },
      { label: 'Main engines', value: '2, on the wing tips', tier: 'ours' },
    ],
    sections: [
      {
        title: 'What she does',
        text: ['Falcons put people on the ground and pick them up again. Most versions of the Flying Dutchman have had two of them on board.'],
      },
      {
        title: 'Above Paradise',
        book: 6,
        text: ['Two Falcons carried the assault teams when the pirates went back to the planet where their story had begun.'],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Nobody has drawn her, and the fan wiki does not say whether she is larger or smaller than a Condor. We decided on smaller: a short arrow with swept wings and an engine on each tip that swings down to land. The nose is still sealed, so three cameras on top do the looking. Beside the door is a small pirate flag, painted by someone with more spirit than skill. Her length is our proposal.',
        ],
      },
    ],
    links: [
      thuranin,
      { to: 'condor', as: 'sister of' },
      { to: 'org/pirates', as: 'operated by', book: 1 },
      { to: 'dutchman-1', as: 'carried by', note: 'Two of them', book: 1 },
      { to: 'dutchman-2', as: 'carried by', note: 'Two of them', book: 2 },
      { to: 'dutchman-3', as: 'carried by', note: 'Two of them', book: 5 },
      { to: 'dutchman-4', as: 'carried by', book: 8 },
    ],
    sources: [exforceWiki('Falcon')],
  },
};
