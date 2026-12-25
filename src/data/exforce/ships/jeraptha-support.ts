import { exforceWiki, type Article } from '../../encyclopedia/page';

const youCant = exforceWiki('The_You_Can%27t', 'The You Can’t');
const trade = 11;

// The carriers, transports and dropships of the Jeraptha, and the stealth ships
// of their Ethics and Compliance Office. Freefall, the second Mavericks book,
// is numbered 9.5.
export const ships: Record<string, Article> = {
  dragonfly: {
    summary: 'The dropship the Jeraptha use for nearly everything. Four wings, a long tail, and room for troops.',
    aliases: ['Dragonflies', 'Jeraptha dropship'],
    facts: [
      { label: 'Role', value: 'Dropship and troop carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers and point defense', tier: 'wiki' },
      { label: 'Protection', value: 'Shields and stealth', tier: 'wiki' },
      { label: 'Wings on our model', value: '4, folding', tier: 'ours' },
      { label: 'Lift engines on our model', value: 4, tier: 'ours' },
      { label: 'Also flown by', value: 'United Nations Navy', tier: 'wiki', book: trade },
    ],
    sections: [
      {
        title: 'The common one',
        text: [
          'If a Jeraptha ship has a hangar, a Dragonfly is probably in it. The type is in wide use. It carries soldiers down, brings them back, and can hide or shoot on the way if it has to.',
        ],
      },
      {
        title: 'New pilots',
        book: trade,
        text: [
          'Humans got theirs in a trade for technology. The old Jeraptha warships that became the first fleet of the United Nations Navy came with a full set of Dragonflies and Scarabs. The pilot’s seat was made for somebody with four legs. No source says what was done about that.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'No picture exists, and the books give little more than the name. So we took the name at its word. The cockpit is a pair of huge glazed eyes, the troops ride in the chest, and the tail is long, thin and ringed. Each of the four wings carries its own lift engine near the tip.',
          'On the ground the wings fold back along the tail, which is how four of them fit in one hangar. The length is our guess as well.',
        ],
      },
    ],
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'jeraptha-transport', as: 'carried by', note: 'On our model' },
      { to: 'scarab', as: 'serves with' },
      { to: 'org/un-navy', as: 'operated by', book: trade },
    ],
    sources: [exforceWiki('Dragonfly'), exforceWiki('Spacecraft'), exforceWiki('United_Nations_Navy')],
  },

  scarab: {
    summary: 'The smaller, rounder Jeraptha dropship. She lands on ground that would break a prettier machine.',
    aliases: ['Scarabs'],
    facts: [
      { label: 'Role', value: 'Dropship and troop carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers and point defense', tier: 'wiki' },
      { label: 'Protection', value: 'Shields and stealth', tier: 'wiki' },
      { label: 'Legs on our model', value: 6, tier: 'ours' },
      { label: 'Engines on our model', value: 4, tier: 'ours' },
      { label: 'Also flown by', value: 'United Nations Navy', tier: 'wiki', book: trade },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'The Scarab does the same work as the Dragonfly, with the same kinds of guns, shields and stealth. The Jeraptha use both types everywhere. The fan wiki does not say why they need two, or which one is larger. That she is the small one is our choice.',
        ],
      },
      {
        title: 'Sold as a set',
        book: trade,
        text: ['When humans bought their first old Jeraptha warships, Scarabs were part of the deal. The United Nations Navy flies them today.'],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'She is a dung beetle, and proud of it. The round shell takes up most of her. In front is a toothed rake for clearing a landing place, with a wide green visor above it. Six short legs keep her level on rough ground, and four engines sit under the rim.',
          'Open the shell and both halves lift like wing cases, so cargo can leave to the left and the right at the same time. The black paint shines green when the light catches it. The length is our guess.',
        ],
      },
    ],
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'eco-cruiser', as: 'carried by', note: 'On our model' },
      { to: 'org/un-navy', as: 'operated by', book: trade },
    ],
    sources: [exforceWiki('Scarab'), exforceWiki('Spacecraft'), exforceWiki('United_Nations_Navy')],
  },

  'jeraptha-star-carrier': {
    summary:
      'A ship that carries a fleet on her legs. Twenty-seven warships ride with her between the stars, and she is still the biggest thing in sight.',
    aliases: ['Jeraptha star carriers', 'Beetle star carrier'],
    facts: [
      { label: 'Class', value: 'Star carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Ships carried', value: 27, tier: 'wiki' },
      { label: 'Compared with a Thuranin carrier', value: 'Almost twice as many ships, and larger ones', tier: 'wiki' },
      { label: 'Weapons', value: 'Railguns, masers and point defense', tier: 'wiki' },
      { label: 'Small craft', value: 'Dropships', tier: 'wiki' },
      { label: 'Segments on our model', value: 9, tier: 'ours' },
    ],
    sections: [
      {
        title: 'Why carry ships at all',
        text: [
          'Most warships can jump, but not far enough. A star carrier can cross the distance between stars, so the others dock with her and ride along. At the far end they let go and the shooting starts. Losing a carrier is worse than losing a battle, because everyone who came with her now has to walk home.',
        ],
      },
      {
        title: 'The end of the Deal Me In',
        book: 6,
        text: [
          'She was on a training exercise with the Mavericks when the Bosphuraq turned it into a real fight. A battlecruiser caught her while she was taking ships back aboard and shot away everything but the stern. The jump drive was in the stern. A Jeraptha survivor worked out the settings, the Mavericks patched up what they could, and the wreck made one last jump to Camp Alpha.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Nobody has drawn one, so the shape is ours. The number is not: 27 places are known, and nine segments with three legs each make exactly 27. That gave us a giant millipede. Every leg ends in a saddle with a docking clamp, and small lamps on her back number the segments from one to nine.',
          'The legs of one side reach up and down by turns, so that large ships do not touch, and the smallest ships ride under the keel. In the docked view each ship lies in her saddle at true size. Her own length is our guess: at 5,000 meters all 27 fit, and there is still room to steer one out between the others.',
        ],
      },
    ],
    named: {
      title: 'Known star carriers',
      list: [
        { name: 'Deal Me In', also: ['The Deal'], note: 'Shot to pieces by a Bosphuraq battlecruiser', book: 6 },
        { name: 'You Should Have Thought Of That Before We Left Home', also: ['The You Should Have'], note: 'Lost near Paradise to six missiles', book: 11 },
        { name: 'High Roller', also: ['UNS High Roller'], note: 'Civilian, until Joe Bishop borrowed her', book: 12 },
        { name: 'Let It Ride', also: ['UNS Let It Ride'], note: 'Borrowed the same way, with five Ruhar transports still attached', book: 12 },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/jeraptha-fleet', as: 'operated by' },
      { to: 'org/un-navy', as: 'operated by', note: 'Bought or borrowed', book: trade },
      { to: 'org/mavericks', as: 'see also', note: 'They jumped what was left of the Deal Me In', book: 6 },
    ],
    sources: [exforceWiki('The_Deal'), exforceWiki('The_Temptation'), exforceWiki('United_Nations_Navy'), exforceWiki('Timeline')],
  },

  'sure-thing': {
    summary: 'A star carrier so old and so unpaid for that she hauls containers. Her owners are betting that she lasts one more trip.',
    book: 6,
    aliases: ['The Sure Thing', 'Jeraptha cargo carrier'],
    facts: [
      { label: 'Role', value: 'Cargo ship, once a star carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Owners', value: 'Vencerientu Gumbano and Ammarie Viso', tier: 'wiki' },
      { label: 'Reactors', value: '1 of 5, and it leaks', tier: 'wiki' },
      { label: 'Docking places', value: '3 of 14, for containers only', tier: 'wiki' },
      { label: 'Weapons', value: '1 maser cannon and some turrets', tier: 'wiki' },
      { label: 'Best feature', value: 'Excellent sensors', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'Everything must go',
        text: [
          'She left the yard with five reactors, a railgun and missiles. Centuries of cheap changes followed. Today she runs on one old reactor, tired power cells and some fuel cells that even the Ruhar have stopped using.',
          'Gumbano and Viso are married, and their ship is worth less than their debts. The crew has not been paid for months. Part of what they are owed is winnings, from bets against the owners.',
        ],
      },
      {
        title: 'Seeing them first',
        text: [
          'The sensors are superb for one reason: Revenue and Customs wants to take the ship away. The same gear made her useful for a rescue at Camp Alpha. She found the Mavericks there and was talked into taking them.',
        ],
      },
      {
        title: 'A better job',
        book: 15,
        text: ['In the end the United Nations Navy bought her. She is now UNS Fal Desai, CV-71, with Irene Striebich in command.'],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'There is no picture, but there is a list of what she has lost, and we built from that. Eleven of her legs end in cut cables. Four reactor bays are empty, and the fifth glows in a color that no reactor should. Some of the hull plates come from three other ships. One eye is boarded up, somebody has hung colored lamps, and only the sensor dish is clean.',
          'The three legs that still work each hold a steel container 200 meters long. Choose “As she was built” to see all fourteen places filled with ships. Her length is our guess.',
        ],
      },
    ],
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'jeraptha-star-carrier', as: 'see also', note: 'What she used to be' },
      { to: 'org/mavericks', as: 'see also', note: 'Passengers from Camp Alpha' },
      { to: 'org/un-navy', as: 'operated by', note: 'As UNS Fal Desai', book: 15 },
    ],
    sources: [exforceWiki('The_Sure_Thing'), exforceWiki('Timeline'), exforceWiki('United_Nations_Navy')],
  },

  'jeraptha-transport': {
    summary: 'A Jeraptha troop ship, round, roomy and well lit. She is built to bring people somewhere, not to win when she gets there.',
    aliases: ['Jeraptha troop transport', 'The Temptation'],
    facts: [
      { label: 'Class', value: 'Troop transport', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers and point defense', tier: 'wiki' },
      { label: 'Small craft', value: 'Dropships', tier: 'wiki' },
      { label: 'Dragonflies on our model', value: 4, tier: 'ours' },
      { label: 'Drives on our model', value: 3, tier: 'ours' },
      { label: 'Passengers on her best known trip', value: 327, tier: 'wiki', book: 11 },
    ],
    sections: [
      {
        title: 'One ship, one name',
        text: [
          'The fan wiki knows a single Jeraptha transport: We Avoid Temptation But It Keeps Finding Us. For a people who bet on everything, this is less a name than a confession.',
        ],
      },
      {
        title: 'The run to Paradise',
        book: 11,
        text: [
          'The Temptation was carrying 327 civilians from Earth to the planet Paradise. She was docked to a star carrier when the two came out of a wormhole near their goal. A Maxolhx cruiser and two destroyers were waiting. Six missiles hit the carrier, and the transport was destroyed with her.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'She is a ladybird, because a ship full of passengers ought to look friendly. The colors are swapped, black with red spots, as on some real ladybirds. Each spot is a gallery of windows. The two pale patches behind the head are borrowed from the real animal too.',
          'Her wing cases open wide. Below them are three decks of quarters and two hangars with four Dragonflies on their landing circles, all at true size. Nobody has described the class, so all of this and the length is ours.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'We Avoid Temptation But It Keeps Finding Us', also: ['The Temptation'], note: 'The only one known by name' }],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/jeraptha-fleet', as: 'operated by' },
      { to: 'jeraptha-star-carrier', as: 'carried by' },
      { to: 'org/unef', as: 'see also', note: 'Whose civilians she carried', book: 11 },
    ],
    sources: [exforceWiki('The_Temptation'), exforceWiki('Jeraptha'), exforceWiki('Spacecraft')],
  },

  'eco-frigate': {
    summary: 'The smallest stealth ship of the Jeraptha secret service. Officially she is somewhere else.',
    aliases: ['ECO frigate', 'ECO stealth frigate', 'We Were Never Here'],
    facts: [
      { label: 'Class', value: 'Stealth frigate', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers and point defense', tier: 'wiki' },
      { label: 'Small craft', value: 'Dropships', tier: 'wiki' },
      { label: 'Weapons on our model', value: '2 masers under shutters', tier: 'ours' },
      { label: 'Drives on our model', value: 'Hidden behind slats', tier: 'ours' },
    ],
    sections: [
      {
        title: 'Names with a wink',
        text: [
          'Jeraptha warships usually have boastful names. The frigates of the Ethics and Compliance Office have excuses. Read in a row, We Were Never Here, It Was Like That When We Got Here and I’m As Shocked As You Are could be one short interview with the police.',
        ],
      },
      {
        title: 'Shopping trip',
        book: 9.5,
        text: ['All four known frigates went to the Wurgalan boneyard to borrow some warships. The owners were not asked.'],
      },
      {
        title: 'The Never Here',
        book: 11,
        text: [
          'We Were Never Here was guarding the stealth cruiser Alibi when the Bosphuraq came for it, and the battlecruiser Regent of Kallistah destroyed her. Commander Zilleen Fentenu got away in a life pod, as the most senior officer left alive.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The picture on the fan wiki seems to be a stand-in, so we designed our own. She is the Jeraptha beetle pressed flat. The skin is cut into facets that turn a search beam aside, and every door has teeth for the same reason. The antennas lie folded in grooves, the legs too, and the green of the drives only shows from dead astern.',
          'Seen from ahead she is a thin line with two narrow eyes. The dark violet is there for you: true black would have made a poor exhibit. The length is our guess.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'We Were Never Here', also: ['The Never Here'], note: 'Under Commander Zilleen Fentenu' },
        { name: 'I’m As Shocked As You Are', also: ['The I’m Shocked'] },
        { name: 'It Was Like That When We Got Here', also: ['The Like That'] },
        { name: 'Will Do Sketchy Things', also: ['The Sketchy Things'] },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/eco', as: 'operated by' },
      { to: 'jeraptha-frigate', as: 'see also', note: 'The one you are allowed to see' },
    ],
    sources: [exforceWiki('The_Never_Here'), exforceWiki('Jeraptha'), exforceWiki('Spacecraft')],
  },

  'eco-cruiser': {
    summary: 'A flat, dark cruiser of the Ethics and Compliance Office. She goes to look at things that are none of her business.',
    aliases: ['ECO cruiser', 'ECO stealth cruiser', 'Time Off For Bad Behavior'],
    facts: [
      { label: 'Class', value: 'Stealth cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Weapons', value: 'Ship-killer missiles, railguns, masers and point defense', tier: 'wiki' },
      { label: 'Small craft', value: 'Dropships', tier: 'wiki' },
      { label: 'Weapons on our model', value: '2 railguns, 2 masers', tier: 'ours' },
      { label: 'Sensor pits on our model', value: 4, tier: 'ours' },
      { label: 'Drives on our model', value: '2, behind one slot', tier: 'ours' },
    ],
    sections: [
      {
        title: 'One type or several',
        text: [
          'The fan wiki does not agree with itself here. It calls one of these ships a heavy cruiser, another a patrol cruiser and the rest just cruisers. They have the same owner, the same guns and the same habit of not being there, so we show one model for all.',
        ],
      },
      {
        title: 'The watcher',
        book: 11,
        text: [
          'Time Off For Bad Behavior sat unseen at the planet Tohmaran while the Alien Legion helped one Kristang clan to take it from another. Somebody probably had money on it.',
        ],
      },
      {
        title: 'The admiral’s ship',
        book: 16,
        text: [
          'Uhtavio Scorandum was an admiral by now, with You Can’t Make This Shit Up as his flagship under Captain Scilvana. When an Inquisitor came aboard with awkward questions, he left. He took control of the ship with him, and gave it back once he was far enough away.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'She is a shield bug: a flat plate with six sides, soft corners and the big triangle such bugs have on their backs. Four round pits near the edge listen in place of antennas. We left some of the shutters open so that you can see a gun. Underneath, long doors hide a bay with two Scarabs and some boxes. We do not know what is in the boxes.',
          'The one picture we found looks like a stand-in, so we used none of it. The length is our guess.',
        ],
      },
    ],
    named: {
      title: 'Known ships',
      list: [
        { name: 'Time Off For Bad Behavior', also: ['The Time Off'], note: 'Heavy cruiser, by the wiki’s count', book: 11 },
        { name: 'You Can’t Make This Shit Up', also: ['The You Can’t'], note: 'Scorandum’s flagship', book: 16 },
        { name: 'If You Forget Hard Enough It Never Happened', also: ['The Forget Hard'], note: 'Patrol cruiser that took Scorandum to place a very large bet', book: 17 },
        { name: 'We Shall Not Speak Of It', also: ['The Shall Not'], note: 'The Pirates went looking for her to find Scorandum', book: 17 },
        { name: 'We Don’t Want to Brag About That Thing You Can’t Prove We Did', also: ['The Brag About'], note: 'Type not given. She may not be a cruiser at all', book: 15 },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/eco', as: 'operated by' },
      { to: 'eco-frigate', as: 'serves with' },
    ],
    sources: [exforceWiki('The_Time_Off'), youCant, exforceWiki('The_Forget_Hard'), exforceWiki('The_Shall_Not'), exforceWiki('The_Brag_About')],
  },

  'eco-battleship': {
    summary: 'A battleship that nobody can prove was there. She belongs to a bureau whose job is to check betting slips.',
    aliases: ['ECO battleship', 'ECO stealth battleship', 'Plausible Deniability'],
    facts: [
      { label: 'Class', value: 'Stealth battleship', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Weapons', value: 'Ship-killer missiles, railguns, masers and point defense', tier: 'wiki' },
      { label: 'Small craft', value: 'Dropships', tier: 'wiki' },
      { label: 'Weapons on our model', value: 'Main guns: 8, under 6 shutters', tier: 'ours' },
      { label: 'Drives on our model', value: '4, behind one slot', tier: 'ours' },
    ],
    sections: [
      {
        title: 'An odd thing to own',
        text: [
          'Fleets build battleships to be seen. An enemy who sees one often goes home. A hidden battleship frightens nobody, so she is only good for the day when she does something. Three are known by name, and the names suggest that such days have come.',
        ],
      },
      {
        title: 'Quiet work at Site Two',
        book: 9.5,
        text: [
          'All three went to the Wurgalan boneyard to steal old warships. They gave each wreck just enough power to jump away by itself. Later the Plausible Deniability joined a force of five ships under Scorandum. It was sent to bring home a power tap, a machine of the Elders, and to find out how it had got there.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The rule was that nothing may stick out. She is one long, low back with a single hard edge all the way round. The eight main guns lie inside the hull under six shutters, the longest of them 190 meters. We raised the three on the port side. The other looks show her shut, and with everything raised.',
          'Four drives breathe through one wide slot in the stern, behind slats. We made her shorter than the fast battleship of the ordinary fleet, because less ship is easier to hide. That length is our guess, and the shape is ours too.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'Plausible Deniability' },
        { name: 'Out On Bail' },
        { name: 'Parole Violation' },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/eco', as: 'operated by' },
      { to: 'eco-cruiser', as: 'serves with' },
      { to: 'jeraptha-fast-battleship', as: 'see also', note: 'The loud one' },
    ],
    sources: [exforceWiki('The_Plausible_Deniability'), exforceWiki('Jeraptha'), exforceWiki('Spacecraft')],
  },
};
