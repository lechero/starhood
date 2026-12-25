import { exforcePicture, exforceWiki, type Article } from '../../encyclopedia/page';

const callahan = 'R.P. Callahan';

// The warships of the Kristang clans and the two dropships they carry.
export const ships: Record<string, Article> = {
  'kristang-frigate': {
    summary:
      'Cheap, spiteful and built in bulk. She jumps in, shoots, and jumps out before anyone can shoot back.',
    aliases: ['Flower', 'Good Day', 'Azjakanda', 'Taanab', 'Lizard frigate'],
    facts: [
      { label: 'Class', value: 'Frigate', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Weapons', value: 'Railguns, masers, point defense', tier: 'wiki' },
      { label: 'Craft carried', value: 'Dragon dropships', tier: 'wiki' },
      { label: 'Bridge', value: 'Buried in the middle of the ship', tier: 'wiki' },
      { label: 'Between stars', value: 'Only on the back of a star carrier', tier: 'wiki' },
      { label: 'Weapons on our model', value: '2 railguns, 6 masers', tier: 'ours' },
      { label: 'Drives on our model', value: '2 large, 4 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'What she is for',
        text: [
          'Raids. A clan can afford to lose a few of these, and plans to. Her jump drive only manages short hops, so a Thuranin star carrier has to bring her to the war and take her home again. That bill is one reason the clans never win anything for long.',
        ],
      },
      {
        title: 'The Flower',
        book: 1,
        text: [
          'A handful of human soldiers and one talking beer can stole a frigate with a very long name and called her the Flower. She was the first alien warship humans ever took. Sergeant Yu Qishan died keeping the last of her crew away from the reactor.',
        ],
      },
      {
        title: 'Spare parts',
        book: 2,
        text: ['Her end was useful, if not glorious. Skippy took her to pieces to rebuild the Flying Dutchman.'],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'One fan picture shows a spiky plated wedge with red details. We kept those words and drew an animal with its head down. Two railguns make the lower jaw. The plates overlap like scales, and a few do not match, because nobody pays for matching ones. Look up into the belly: the hangar is open and lit, with room for one Dragon. A Condor just fits with her wings folded. Her length is our guess.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        {
          name: 'Heavenly Morning Flower of Glorious Victory',
          also: ['Flower'],
          note: 'The first ship taken by the Merry Band of Pirates',
          book: 1,
        },
        { name: 'Every Day is a Good Day to Die in Battle', also: ['Good Day'], note: 'With the Pradassis Task Force', book: 3 },
        {
          name: 'We Seek Vengeance for Those Brave Warriors Lost at the Battle of Taanab',
          also: ['Taanab'],
          note: 'A Swift Arrow ship so old that her own crew doubted she still counted as armed. Lost near Feznako',
          book: 8.5,
        },
        { name: 'Battle of Azjakanda', also: ['Azjakanda'], note: 'An old ship the Ruhar handed to the Achakai', book: 9.5 },
      ],
    },
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'org/kristang-clans', as: 'operated by' },
      { to: 'org/pirates', as: 'operated by', note: 'The Flower', book: 1 },
      { to: 'org/achakai', as: 'operated by', note: 'The Azjakanda', book: 9.5 },
      { to: 'org/clan-swift-arrow', as: 'operated by', note: 'The Taanab', book: 8.5 },
    ],
    sources: [
      exforceWiki('The_Flower'),
      exforceWiki('The_Taanab'),
      exforceWiki('Spacecraft'),
      exforcePicture('Kristang_Frigate-rp-callahan.jpg', 'a Kristang frigate', callahan),
    ],
  },

  'kristang-glory': {
    summary: 'If the common frigate is a knife, this one is a fist with seven masers in it.',
    aliases: ['Glory', 'Glory class', 'To Seek Glory in Battle is Glorious'],
    facts: [
      { label: 'Class', value: 'Frigate, Glory class', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers, point defense', tier: 'wiki' },
      { label: 'Craft carried', value: 'Dragon dropships', tier: 'wiki' },
      { label: 'Weapons on our model', value: '7 masers in one bundle', tier: 'ours' },
      { label: 'Lift engines on our model', value: 3, tier: 'ours' },
      { label: 'Drives on our model', value: '1 large, 2 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'A nuisance in orbit',
        book: 3,
        text: [
          'The Glory spent the fight for Pradassis picking at Ruhar patrols. She and the destroyer Vergent once worked out where the frigate Tolen Grathur would be, down to the hour, and jumped in on both sides of her. It should have been over in seconds. Then a maser from the Glory hit a missile from the Vergent, and the Grathur limped away.',
        ],
      },
      {
        title: 'Her last role',
        book: 4,
        text: [
          'After the war for the planet she was handed over and locked up. The Pirates found a use for her anyway. They needed someone to blame for an attack that never quite happened, and she did not survive the performance.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The fan gallery shows her as a type of her own: chunky, with a bundle of barrels at the bow and round red engines underneath. Everything past that is ours. The masers sit behind a split collar that can close over them. The back rises to a blunt crest, and three lift engines let her hang over a city and be looked at.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        {
          name: 'To Seek Glory in Battle is Glorious',
          also: ['Glory'],
          note: 'The only one we know by name. Part of the Pradassis Task Force',
          book: 3,
        },
      ],
    },
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'org/kristang-clans', as: 'operated by' },
      { to: 'kristang-frigate', as: 'sister of', note: 'The common type' },
    ],
    sources: [
      exforceWiki('The_Glory'),
      exforceWiki('Kristang'),
      exforcePicture('Kristang_Glory-class_Frigate-rp-callahan.jpg', 'a Glory-class frigate', callahan),
    ],
  },

  'kristang-destroyer': {
    summary: 'The guns of a light cruiser on a hull that cannot take the return fire.',
    aliases: ['Morta class', 'Arrogance', 'No Mercy', 'Kedwala', 'Pentat', 'Vikran', 'Vergent'],
    facts: [
      { label: 'Class', value: 'Destroyer', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Fire power', value: 'About that of a Ruhar light cruiser', tier: 'wiki' },
      { label: 'Older type', value: 'Morta class', tier: 'wiki' },
      { label: 'Ships known by name', value: 7, tier: 'measured' },
      { label: 'Weapons on our model', value: '3 railguns, 4 masers', tier: 'ours' },
      { label: 'Missile tubes on our model', value: 12, tier: 'ours' },
      { label: 'Drives on our model', value: '2 large, 3 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'The working warship of the clans',
        text: [
          'When a clan means it, it sends destroyers. They hit far above their size, and that is the whole idea. Four of the seven we know carry the names of heroes, along with a promise to be proud of them every day.',
        ],
      },
      {
        title: 'Lucky for one admiral',
        book: 3,
        text: [
          'Admiral Kekrando was visiting the Kedwala when his flagship was cut in two over Pradassis. The visit saved him. His career was still in the other ship.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Two fan pictures show a ribbed back, a bow like a claw made of guns, pods on the sides and two big square engines. From that we built a ship with too much of everything except armor. Three long railguns reach ahead of the hull. Behind the head the ribs stand bare, and you can see the feed lines glow between them.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        {
          name: 'We Are Proud To Follow The Shining Example Of Combat Rifleman Tuut-uas-Val Kedwala',
          also: ['Kedwala'],
          note: 'Had the admiral aboard on the right day',
          book: 3,
        },
        { name: 'We Are Proud To Follow The Shining Example Of Warrior Pilot Austenval Pentat', also: ['Pentat'], book: 3 },
        { name: 'We Are Proud To Honor Clan Sub-Leader Bell-den-Oosh Vikran Who Inspires Us Every Day', also: ['Vikran'], book: 3 },
        {
          name: 'We Are Proud To Honor Clan Sub-Leader Rash-au-Tal Vergent Who Inspires Us Every Day',
          also: ['Vergent'],
          note: 'Hunted together with the Glory',
          book: 3,
        },
        { name: 'Our Enemies Will Regret Their Arrogance', also: ['Arrogance'], note: 'With Commodore Kekrando at Feznako', book: 8.5 },
        {
          name: 'We Will Show No Mercy To Our Dishonorable Foes',
          also: ['No Mercy'],
          note: 'With Commodore Kekrando at Feznako',
          book: 8.5,
        },
        {
          name: 'Final Crushing Blow to the Enemy’s Spirit',
          note: 'An old Morta-class ship that once carried Keepers of the Faith',
          book: 6,
        },
      ],
    },
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'org/kristang-clans', as: 'operated by' },
      { to: 'org/pradassis-task-force', as: 'see also', note: 'Four of them served there', book: 3 },
      { to: 'ruhar-light-cruiser', as: 'see also', note: 'Her equal in guns' },
    ],
    sources: [
      exforceWiki('Spacecraft'),
      exforceWiki('Kristang'),
      exforcePicture('Kristang_Destroyer_bow-rp-callahan.jpg', 'a Kristang destroyer, bow', callahan),
      exforcePicture('Kristang_Destroyer_stern-rp-callahan.jpg', 'a Kristang destroyer, stern', callahan),
    ],
  },

  'kristang-transport': {
    summary: 'An armored barn full of warriors. One of these was enough to hold down a planet.',
    aliases: ['Yu Qishan', 'Dagger', 'Unity', 'Troopship', 'Khost Flacronda'],
    facts: [
      { label: 'Class', value: 'Troop transport', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers, point defense', tier: 'wiki' },
      { label: 'Craft carried', value: 'Dragon and STOC dropships', tier: 'wiki' },
      { label: 'Dropship doors on our model', value: 8, tier: 'ours' },
      { label: 'Weapons on our model', value: '2 twin maser turrets', tier: 'ours' },
      { label: 'Drives on our model', value: '2 large, 2 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'Over Earth',
        book: 1,
        text: [
          'The first one people learned to hate hung above Earth while the Kristang ran the place. After her crew was dead, humans took her over. They kept the style of her name and changed the hero in it to Sergeant Yu Qishan.',
        ],
      },
      {
        title: 'The long sleep',
        book: 7.5,
        text: [
          'Blood Fang clan refitted another for a very long flight, with everyone aboard frozen until the ship’s computer woke them. The Pirates got there first. The Ice Cold Dagger to the Heart became the Dagger, then the Unity, which was easier to translate.',
        ],
      },
      {
        title: 'Lost at home',
        book: 11,
        text: ['Both ships were destroyed when Bosphuraq and Thuranin warships attacked Earth.'],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Fan pictures give a blunt slab with green slits for windows, stub wings and two round engines. We added thick ribs, and four doors a side between them, some open on the lit hangar behind. Each door takes a 40 meter Dragon with a little paint to spare.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        {
          name: 'The Ever Long Remembrance of Khost Flacronda Who Served With Ultimate Honor',
          also: ['Yu Qishan'],
          note: 'Renamed for the sergeant who saved the Flower',
          book: 1,
        },
        { name: 'Ice Cold Dagger to the Heart', also: ['Dagger', 'Unity'], note: 'Taken with her crew asleep', book: 7.5 },
      ],
    },
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'org/kristang-clans', as: 'operated by' },
      { to: 'org/unef', as: 'operated by', note: 'As the Yu Qishan', book: 1 },
    ],
    sources: [
      exforceWiki('The_Yu_Qishan'),
      exforceWiki('The_Dagger'),
      exforcePicture('Kristang_Troop_Transport_port_bow-rp-callahan.jpg', 'a Kristang troop transport, bow', callahan),
      exforcePicture('Kristang_Troop_Transport_port_aft-rp-callahan.jpg', 'a Kristang troop transport, stern', callahan),
    ],
  },

  'kristang-light-cruiser': {
    summary: 'The hunchback of the clan fleets, with her biggest gun on her shoulder and missiles all the way down her spine.',
    aliases: ['Fearless', 'A Fearless Warrior’s Honor Is His Greatest Weapon'],
    facts: [
      { label: 'Class', value: 'Light cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Weapons', value: 'Not listed', tier: 'wiki' },
      { label: 'Weapons on our model', value: '1 twin turret, 2 masers', tier: 'ours' },
      { label: 'Missile doors on our model', value: 18, tier: 'ours' },
      { label: 'Drives on our model', value: '2 large, 3 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'A class, a name and a side. The fan wiki lists one Kristang light cruiser and does not say what she carried. Since a clan destroyer already has the guns of a Ruhar light cruiser, the real thing should be worse to meet.',
        ],
      },
      {
        title: 'The Fearless',
        book: 3,
        text: ['She came to Pradassis with Admiral Kekrando’s task force. Of the eight ships we can name there, only the flagship was bigger.'],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The hump, the turret, the boxy pair of engines and the three round thrusters below come from two fan pictures. We placed them. The armor climbs to a shoulder a third of the way back and the turret sits on it, looking over the bow. Two rows of missile doors follow the curve of the back. A few stand ajar, because a Kristang captain would leave them that way to make a point.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        {
          name: 'A Fearless Warrior’s Honor Is His Greatest Weapon',
          also: ['Fearless'],
          note: 'With the Pradassis Task Force',
          book: 3,
        },
      ],
    },
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'org/kristang-clans', as: 'operated by' },
      { to: 'org/pradassis-task-force', as: 'see also', note: 'The Fearless served there', book: 3 },
    ],
    sources: [
      exforceWiki('Spacecraft'),
      exforceWiki('Kristang'),
      exforcePicture('Kristang_Light_Cruiser_bow-rp-callahan.jpg', 'a Kristang light cruiser, bow', callahan),
      exforcePicture('Kristang_Light_Cruiser-rp-callahan.jpg', 'a Kristang light cruiser, side', callahan),
    ],
  },

  'kristang-heavy-cruiser': {
    summary: 'A battering ram with six railguns for a face and ship-killers in both shoulders.',
    aliases: ['Stand', 'None Can Stand Against Us'],
    facts: [
      { label: 'Class', value: 'Heavy cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Weapons', value: 'Ship-killer missiles, railguns, masers, point defense', tier: 'wiki' },
      { label: 'Craft carried', value: 'Dragon, Jawkuar and STOC dropships', tier: 'wiki' },
      { label: 'Weapons on our model', value: '6 railguns, 2 twin maser turrets', tier: 'ours' },
      { label: 'Ship-killer doors on our model', value: 8, tier: 'ours' },
      { label: 'Drives on our model', value: '4 large, 2 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'Everything at once',
        text: [
          'She is the smallest Kristang ship known to carry the full set: ship-killers for big targets, railguns and masers for the rest, and two kinds of assault craft for whatever is left on the ground.',
        ],
      },
      {
        title: 'None could, except mines',
        book: 4,
        text: [
          'Two leaders of Fire Dragon clan were to leave the planet Kobamik in the Stand, the safest ship to be had. Skippy had already been inside her jump drive. She and her two escorts came out in a minefield, with the Flying Dutchman waiting. The escorts died first. The Stand fired every missile she had left at the Dutchman. The Dutchman jumped away. The Stand did not.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'From two fan pictures we took a long blunt snout with many barrels. The shoulders are our idea. Each holds four missile doors, two of them open here, and ends in a hangar that launches aft across a lit deck, over the drives. It is a terrible place to stand.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'None Can Stand Against Us', also: ['Stand'], note: 'Lost in a minefield near Kobamik', book: 4 }],
    },
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'org/kristang-clans', as: 'operated by' },
      { to: 'org/clan-fire-dragon', as: 'see also', note: 'The Stand came for its leaders', book: 4 },
    ],
    sources: [
      exforceWiki('The_Stand'),
      exforcePicture('Kristang_Heavy_Cruiser_starboard_bow-rp-callahan.jpg', 'a Kristang heavy cruiser, bow', callahan),
      exforcePicture('Kristang_Heavy_Cruiser_starboard_stern-rp-callahan.jpg', 'a Kristang heavy cruiser, stern', callahan),
    ],
  },

  'kristang-battlecruiser': {
    summary: 'Fast, proud and painted to be noticed. She carries an admiral, and wants you to know it.',
    aliases: ['Victorious', 'He Who Pushes Aside Fear Shall Always Be Victorious'],
    facts: [
      { label: 'Class', value: 'Battlecruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Weapons', value: 'Ship-killer missiles, railguns, masers, point defense', tier: 'wiki' },
      { label: 'Craft carried', value: 'Dragon, Jawkuar and STOC dropships', tier: 'wiki' },
      { label: 'Weapons on our model', value: '2 heavy railguns, 3 masers, 2 twin turrets', tier: 'ours' },
      { label: 'Drives on our model', value: '4 large, 2 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'Battleship or battlecruiser',
        text: [
          'The fan wiki calls her best known ship both, on the same page. The story of her loss says battlecruiser, so we do too.',
        ],
      },
      {
        title: 'The end of the Victorious',
        book: 3,
        text: [
          'She led the task force sent to take Pradassis. A maser cannon hidden under the ground picked her as its first target. The beam did not have to move. She flew through it at three kilometers a second and sawed herself nearly in half. The second pulse found her reactor.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'No picture shows her alone, so all of this is ours. Speed came first. The hull is long and narrow, and four big drives stand out from it on pylons. The bow splits into two prongs with a heavy railgun along each. The tall crest is the bridge, in the dark red of the clan. No other ship in this fleet wears it.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        {
          name: 'He Who Pushes Aside Fear Shall Always Be Victorious',
          also: ['Victorious'],
          note: 'Flagship of Admiral Jet-au-Bes Kekrando',
          book: 3,
        },
      ],
    },
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'org/kristang-clans', as: 'operated by' },
      { to: 'org/pradassis-task-force', as: 'see also', note: 'Its flagship', book: 3 },
    ],
    sources: [
      exforceWiki('The_Victorious'),
      exforceWiki('Spacecraft'),
      exforcePicture('Kristang_ships-rp-callahan.jpg', 'a group of Kristang ships', callahan),
    ],
  },

  'kristang-battleship': {
    summary: 'A fortress in two halves, too big to hide and too old to be ashamed of the scars.',
    aliases: ['Kristang dreadnought'],
    facts: [
      { label: 'Class', value: 'Battleship', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Ships known by name', value: 'None', tier: 'wiki' },
      { label: 'Weapons', value: 'Not listed', tier: 'wiki' },
      { label: 'Weapons on our model', value: 'Main guns: 3 triple and 2 twin turrets', tier: 'ours' },
      { label: 'Docking collars on our model', value: 1, tier: 'ours' },
      { label: 'Drives on our model', value: 6, tier: 'ours' },
    ],
    sections: [
      {
        title: 'The one nobody mentions',
        text: [
          'We know that the clans have battleships, and that is all. Not one has a name on the fan wiki. For a people who put a whole sentence on every frigate, the silence is strange. Perhaps no clan likes to say how few it has left.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'A single fan picture shows a hull in two parts with a narrow waist. The rest is our own. The forward block is armor and guns, with three turrets climbing its back and two hanging below. The after block hides six drives behind plates three layers deep. Between them, one docking collar hangs on a trunk under the waist.',
          'Take a close look at the bow. The things bolted to it came off other ships: a Ruhar hull plate, a Jeraptha wing case, a ring from something Thuranin. The clans are supposed to be on the same side as the Thuranin. Nobody aboard will explain it.',
        ],
      },
    ],
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'org/kristang-clans', as: 'operated by' },
      { to: 'kristang-battlecruiser', as: 'see also', note: 'Smaller, faster, and at least she has a name' },
    ],
    sources: [
      exforceWiki('Spacecraft'),
      exforcePicture('Kristang_ships-rp-callahan.jpg', 'a group of Kristang ships', callahan),
    ],
  },

  dragon: {
    summary: 'The flying truck of the Kristang: about as big as an airliner, and armed.',
    aliases: ['Dragon dropship', 'Kristang dropship'],
    facts: [
      { label: 'Role', value: 'Dropship', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Size', value: 'About a Boeing 737', tier: 'wiki' },
      { label: 'Weapons', value: 'Point defense cannons', tier: 'wiki' },
      { label: 'Protection', value: 'Shields and a stealth field', tier: 'wiki' },
      { label: 'Weapons on our model', value: '2 chin masers', tier: 'ours' },
      { label: 'Engines on our model', value: '2 that tilt, 2 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'Everywhere',
        text: [
          'No Kristang craft is more common. Frigates carry them, cruisers carry them, and a troop transport is mostly a box to keep them in. A Dragon brings warriors down to a planet, waits, and brings most of them back.',
        ],
      },
      {
        title: 'Under new management',
        book: 1,
        text: [
          'When the Pirates stole the Flower, the Dragons in her hangar came with her. Human pilots have been flying them ever since.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Two fan pictures show a dark boxy body with twin tail fins, guns under the chin and two engines. We gave her a sloped face with two narrow windows for eyes. The engines turn down to land. Drop the ramp and you can walk in, past the benches, as far as the cockpit door. Her length is that of the airliner she is compared to.',
        ],
      },
    ],
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'kristang-frigate', as: 'carried by' },
      { to: 'kristang-glory', as: 'carried by' },
      { to: 'kristang-transport', as: 'carried by' },
      { to: 'kristang-heavy-cruiser', as: 'carried by' },
      { to: 'kristang-battlecruiser', as: 'carried by' },
      { to: 'org/pirates', as: 'operated by', note: 'Came with the Flower', book: 1 },
    ],
    sources: [
      exforceWiki('Dragon'),
      exforceWiki('Kristang'),
      exforcePicture('Dropship-rp-callahan.jpg', 'a Dragon dropship', callahan),
      exforcePicture('Dragon_Dropships-rp-callahan.jpg', 'two Dragons', callahan),
    ],
  },

  jawkuar: {
    summary: 'What the Kristang send when they know someone is waiting: half dropship, half gunship, all armor.',
    aliases: ['Jawkuar dropship', 'Kristang gunship'],
    facts: [
      { label: 'Role', value: 'Armored dropship and gunship', tier: 'wiki' },
      { label: 'Built by', value: 'Kristang', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers, point defense', tier: 'wiki' },
      { label: 'Protection', value: 'Heavy armor, shields and a stealth field', tier: 'wiki' },
      { label: 'Used for', value: 'Tactical assault', tier: 'wiki' },
      { label: 'Weapons on our model', value: '1 nose cannon, 2 masers', tier: 'ours' },
      { label: 'Missiles on our model', value: '12, in two racks', tier: 'ours' },
      { label: 'Engines on our model', value: '4 large, 4 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'The first one down',
        text: [
          'A Dragon needs a safe place to land. The Jawkuar makes one. It carries troops too, but fewer things on board are there for their comfort. Large warships such as the heavy cruiser take both kinds along.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Fan pictures show a green angular wedge with a cannon in the nose, short wings and a group of engines. We made it lower, wider and meaner than the Dragon. The cannon runs back under the cockpit, which has slits and no windows. Missile racks lie in the wings until somebody wants them.',
          'The side doors are the part we like best. The lower half falls to the ground as a ramp, and the upper half stands up at the end of it as a wall to shoot from. The length is our guess.',
        ],
      },
    ],
    links: [
      { to: 'species/kristang', as: 'built by' },
      { to: 'kristang-heavy-cruiser', as: 'carried by' },
      { to: 'kristang-battlecruiser', as: 'carried by' },
      { to: 'dragon', as: 'sister of', note: 'The one for quiet landings' },
    ],
    sources: [
      exforceWiki('Jawkuar'),
      exforceWiki('Spacecraft'),
      exforcePicture('Kristang_Jawkuar_Dropship_starboard_bow-rp-callahan.jpg', 'a Jawkuar, bow', callahan),
      exforcePicture('Kristang_Jawkuar_Dropship_starboard_aft-rp-callahan.jpg', 'a Jawkuar, stern', callahan),
    ],
  },
};
