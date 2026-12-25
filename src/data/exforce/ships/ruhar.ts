import { exforcePicture, exforceWiki, type Article } from '../../encyclopedia/page';

const callahan = 'R.P. Callahan';
const shipList = exforceWiki('Spacecraft');
const between = { label: 'Between stars', value: 'Carried by a star carrier', tier: 'wiki' as const };

// The warships of the Ruhar and the three craft that land their soldiers. The
// Mavericks books are numbered 8.5 (Deathtrap) and 9.5 (Freefall), by the main
// book each one follows.
export const ships: Record<string, Article> = {
  'ruhar-frigate': {
    summary:
      'The smallest Ruhar warship. She is sent ahead to look behind every moon before the big ships arrive.',
    aliases: ['Tershanna', 'Hertall', 'Grathur', 'Toman', 'Dalandu', 'Hamster frigate'],
    facts: [
      { label: 'Class', value: 'Frigate', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Jump range', value: 'Longer than that of a Kristang ship', tier: 'wiki' },
      between,
      { label: 'Weapons on our model', value: '2 flush turrets with twin masers', tier: 'ours' },
      { label: 'Drives on our model', value: 1, tier: 'ours' },
    ],
    sections: [
      {
        title: 'Out in front',
        text: [
          'A frigate is eyes first and guns second. She goes where the fleet has not been yet, and she is small enough that losing her tells an admiral something without ruining the week.',
        ],
      },
      {
        title: 'Three scouts at Gehtanu',
        book: 3.5,
        text: [
          'When the Kristang task force was marched out of the system, nobody believed that all of it had gone. The Hertall, the Grathur and the Toman were sent to search for the ships that had stayed behind.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'One fan picture shows a sleek, rounded ship with a forked end. The rest is ours. We had a killer whale in mind: dark back, pale belly, flippers, and a tail in two flat blades with one warm drive between them. The glossy shells stand a little apart, so the machinery shows in the gaps. No guns are listed for the class, and her length is our guess.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'Dol Tershanna', also: ['Tershanna'], note: 'Supported the Alien Legion at Feznako', book: 8.5 },
        { name: 'Mem Hertall', also: ['Hertall'], note: 'Scout of the Gehtanu Task Force', book: 3 },
        { name: 'Sas Dalandu', also: ['Dalandu'], note: 'Gehtanu Task Force', book: 3 },
        { name: 'Tolen Grathur', also: ['Grathur'], note: 'Scout of the Gehtanu Task Force', book: 3 },
        { name: 'Toman', note: 'Scout of the Gehtanu Task Force', book: 3 },
      ],
    },
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'org/gehtanu-task-force', as: 'part of', book: 3 },
      { to: 'kristang-frigate', as: 'enemy of' },
    ],
    sources: [shipList, exforceWiki('Ruhar'), exforcePicture('Ruhar_Frigate-rp-callahan.jpg', 'Ruhar frigate', callahan)],
  },

  'ruhar-destroyer': {
    summary:
      'The workhorse of the Ruhar fleets, and more often than not she carries the name of a city.',
    aliases: ['Toaster', 'Tostella', 'Wild Child', 'Hamster destroyer'],
    facts: [
      { label: 'Class', value: 'Destroyer', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Weapons', value: 'Maser cannons', tier: 'wiki' },
      { label: 'Craft carried', value: 'Dodo dropships and Vulture gunships', tier: 'wiki' },
      { label: 'Control', value: 'Standard Ruhar control AI', tier: 'wiki' },
      between,
      { label: 'Weapons on our model', value: '6 masers, three a side', tier: 'ours' },
    ],
    sections: [
      {
        title: 'What she is for',
        text: [
          'Destroyers do the daily work of the fleet. They guard bigger ships, chase smaller ones, and lead a small force when nothing larger can be spared.',
        ],
      },
      {
        title: 'The Toaster',
        book: 6,
        text: [
          'Ruh Tostella had been retired and turned into a classroom for cadets. A Bosphuraq battlecruiser found her waiting to dock with her star carrier, and shot away the front quarter of the hull. Emily Perkins, a human lieutenant colonel, took command. Derek Bonsu jumped the wreck clear. Then a cadet named Jinn Garnor coaxed two more jumps out of one reactor, and that was enough.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The one picture we know of shows only an upper deck with a glazed cabin and guns that point ahead. We drew the whole ship as a closed mussel. Two smooth shells meet along the side, and the masers sit in the seam between them. The belly opens, and a deck comes down on four posts with one Dodo on it. A second paint scheme shows the Tostella, faded and patched. Her length is our estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'City of Fah Lentan', also: ['Lentan'], note: 'Gehtanu Task Force', book: 3 },
        { name: 'City of MecMurro', also: ['MecMurro'], note: 'Gehtanu Task Force', book: 3 },
        { name: 'City of Revlikka', also: ['Revlikka'], note: 'Supported the Alien Legion at Feznako', book: 8.5 },
        { name: 'City of Sandeppe', also: ['Sandeppe'], note: 'Took part in the exercise with the cadets', book: 6 },
        { name: 'City of Verland', also: ['Verland'], note: 'Led the support force at Feznako. Destroyed', book: 8.5 },
        { name: 'City of Wyl Chidah', also: ['Wild Child'], note: 'Helped to empty the planet Jellaxico', book: 9.5 },
        { name: 'Ruh Tostella', also: ['Toaster'], note: 'Training ship. Abandoned near Camp Alpha', book: 6 },
      ],
    },
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'org/gehtanu-task-force', as: 'part of', book: 3 },
      { to: 'jeraptha-star-carrier', as: 'carried by', note: 'The Tostella rode on the Deal Me In', book: 6 },
    ],
    sources: [
      exforceWiki('The_Tostella'),
      shipList,
      exforcePicture('Ruhar_ship_concept-rp-callahan.jpg', 'the upper deck of a Ruhar ship', callahan),
    ],
  },

  'ruhar-light-cruiser': {
    summary:
      'She brings the guns of a Kristang destroyer on a bigger and safer hull. That says a good deal about how each side values its crews.',
    aliases: ['Fantoori', 'Ruhar cruiser', 'Hamster cruiser'],
    facts: [
      { label: 'Class', value: 'Light cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Number of guns', value: 'About that of a Kristang destroyer', tier: 'wiki' },
      between,
      { label: 'Weapons on our model', value: '8 turrets in round covers', tier: 'ours' },
      { label: 'Drives on our model', value: 3, tier: 'ours' },
    ],
    sections: [
      {
        title: 'Room to be hit',
        text: [
          'Pack a small hull with guns and any hit will find something important. The Ruhar spread the same number of guns over a larger ship. More of her can be holed before she has to go home.',
        ],
      },
      {
        title: 'Raids at Feznako',
        book: 8.5,
        text: [
          'City of Fantoori was given a thankless job there. She was to jump in, annoy the Kristang ships, and keep them busy while the ground was being cleared of civilians.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Two fan pictures show a round shell over a flat belly, split fins at the tail and bright drives. We started from those words and built a tortoise that is in a hurry. Curved scutes cover the back, and no gun sits close to another. The flat belly has the docking collar and two hangar doors. Her length is our own.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'City of Fantoori', also: ['Fantoori'], note: 'Raided the Kristang at Feznako', book: 8.5 }],
    },
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'org/alien-legion', as: 'serves with', note: 'The Fantoori, at Feznako', book: 8.5 },
    ],
    sources: [
      shipList,
      exforcePicture('Ruhar_Cruiser_bow-rp-callahan.jpg', 'Ruhar cruiser from the bow', callahan),
      exforcePicture('Ruhar_Cruiser_stern-rp-callahan.jpg', 'Ruhar cruiser from the stern', callahan),
    ],
  },

  'ruhar-heavy-cruiser': {
    summary:
      'Three round hulls flying as one, with a dome of glass in the lead. She has the weight to push through a fight that would turn a lighter cruiser back.',
    aliases: ['Warshon'],
    facts: [
      { label: 'Class', value: 'Heavy cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      between,
      { label: 'Weapons', value: 'None listed', tier: 'wiki' },
      { label: 'Weapons on our model', value: '2 railguns, 4 twin turrets, 20 missile silos', tier: 'ours' },
      { label: 'Drives on our model', value: '2 large, 1 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'Sweeping the road',
        book: 8.5,
        text: [
          'Three heavy cruisers went to Feznako in support of the Alien Legion, and the Warshon is the one whose name we know. She worked near the asteroid belt, where an enemy can hide a great many unpleasant things among the rocks.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'What we had was a class name and two fan pictures of a broad ship with three rounded hulls and a dome. From above, our version is a clover leaf, and you can see the stars between the leaves. Missiles and the big drives fill the outer hulls. The bridge, the dome and two railguns belong to the one in the middle. Her guns and her length are our invention.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Warshon', note: 'Cleared the approach at Feznako', book: 8.5 }],
    },
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'org/alien-legion', as: 'serves with', note: 'The Warshon, at Feznako', book: 8.5 },
    ],
    sources: [
      shipList,
      exforcePicture('Ruhar_Heavy_Cruiser-rp-callahan.jpg', 'Ruhar heavy cruiser', callahan),
      exforcePicture('Ruhar_Heavy_Cruiser3-rp-callahan.jpg', 'Ruhar heavy cruiser, another view', callahan),
    ],
  },

  'ruhar-battlecruiser': {
    summary:
      'Lighter than a battleship and better armed than a cruiser. When the Ruhar need a flagship, this is the kind of ship they send.',
    aliases: ['Gastalo', 'Amadur', 'Tularus', 'Illuniasus', 'Kostigan'],
    facts: [
      { label: 'Class', value: 'Battlecruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Ships known by name', value: 5, tier: 'measured' },
      between,
      { label: 'Weapons on our model', value: '2 railguns, 2 heavy masers, 6 turrets', tier: 'ours' },
      { label: 'Drives on our model', value: 5, tier: 'ours' },
    ],
    sections: [
      {
        title: 'The flagship at Gehtanu',
        book: 3,
        text: [
          'Ruh Gastalo led the task force that watched over the planet humans call Paradise, under Commodore Ferlant. The wiki does not agree with itself about her. Its ship list has her as a battlecruiser and its page on the Ruhar as a destroyer. We follow the list.',
        ],
      },
      {
        title: 'Four over Squidworld',
        book: 9.5,
        text: [
          'Admiral Kune brought the other four to Stiglord with the 7th Fleet, to cover the landing of the Alien Legion. The enemy had guns waiting in orbit that nobody had seen.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We found no picture and no description, so all you see is ours. She is the longest curve in their fleet. The hull swells at the shoulders and runs back to four blades in an X, with five drives between them. Two railguns lie half sunk in grooves along her sides, and the glazed deck takes up a third of her length.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'Ruh Gastalo', also: ['Gastalo'], note: 'Flagship of the Gehtanu Task Force', book: 3 },
        { name: 'Amadur', note: '7th Fleet', book: 9.5 },
        { name: 'Del Tularus', also: ['Tularus'], note: '7th Fleet', book: 9.5 },
        { name: 'Illuniasus', note: '7th Fleet', book: 9.5 },
        { name: 'Kostigan', note: '7th Fleet', book: 9.5 },
      ],
    },
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'org/gehtanu-task-force', as: 'part of', note: 'Its flagship, the Gastalo', book: 3 },
      { to: 'org/ruhar-7th-fleet', as: 'part of', book: 9.5 },
    ],
    sources: [shipList, exforceWiki('Ruhar')],
  },

  'ruhar-battleship': {
    summary:
      'The heaviest class of warship the Ruhar are known to have. We know only one of them by name.',
    aliases: ['Voltana'],
    facts: [
      { label: 'Class', value: 'Battleship', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Ships known by name', value: 1, tier: 'measured' },
      between,
      { label: 'Weapons on our model', value: '8 twin turrets, all round the hull', tier: 'ours' },
      { label: 'Drives on our model', value: 6, tier: 'ours' },
    ],
    sections: [
      {
        title: 'The one we know',
        book: 9.5,
        text: [
          'Voltana sailed with the 7th Fleet under Admiral Kune and was the heaviest ship over Stiglord, which human soldiers call Squidworld. She was there to protect the landing. The wiki has nothing else to say about her.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Only the class and one name are known, so the design is ours from end to end. The idea is the belt: thick round plates at the widest part of the hull, each with a turret, so there is no safe side to come from. Steel petals close over the glass dome of the bow, because she expects to be hit. You can open them and look in. Six drives stand in a ring at the stern.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Voltana', note: '7th Fleet, at Stiglord', book: 9.5 }],
    },
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'org/ruhar-7th-fleet', as: 'part of', book: 9.5 },
      { to: 'ruhar-battlecruiser', as: 'serves with', book: 9.5 },
    ],
    sources: [shipList],
  },

  'ruhar-assault-carrier': {
    summary:
      'She brings an army to an enemy planet and throws it at the ground. Dodos, Whales and Vultures leave her one after another, and she would rather be gone before the last is away.',
    aliases: ['Big Mac', 'Old McDonald', 'Mecdunnue', 'Mecadonn', 'Turnaden'],
    facts: [
      { label: 'Class', value: 'Assault carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers and point defense', tier: 'wiki' },
      { label: 'Craft carried', value: 'Dodos, Whales and Vultures', tier: 'wiki' },
      { label: 'Control', value: 'Standard Ruhar control AI', tier: 'wiki' },
      between,
      { label: 'Hangars on our model', value: '3, in the bow and on both sides', tier: 'ours' },
      { label: 'Troop modules on our model', value: 12, tier: 'ours' },
    ],
    sections: [
      {
        title: 'The worst minutes of the job',
        text: [
          'A landing needs the carrier low and slow. Down there the planet is too close for a jump, so until she has climbed away again she is a very large target with very small guns.',
        ],
      },
      {
        title: 'The Big Mac',
        book: 9.5,
        text: [
          'Emily Perkins and the Mavericks rode to Squidworld in the Tig Mecdunnue. Hidden guns opened fire and the Dal Turnaden died first. Captain Rennul turned the Big Mac for open space with her engines past their limit, still throwing out dropships as she climbed. An X-ray laser cut her in two.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'No reliable picture exists. We drew a broad, flat whale. The bow is one hangar behind a visor that slides up over the brow, and it is wide enough for a Whale with a Dodo on each side. Nine landing places are marked on its floor. Another deck opens in each flank, with three more. The twelve round houses on her back are for the troops. All of that is invented, and so is her length.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'Dal Turnaden', also: ['Turnaden'], note: 'First to be lost at Stiglord', book: 9.5 },
        { name: 'Ras Howlert', note: '7th Fleet', book: 9.5 },
        { name: 'Tig Mecdunnue', also: ['Big Mac'], note: 'Carried the Mavericks. Cut in two', book: 9.5 },
        { name: 'Tol Brandaru', note: '7th Fleet', book: 9.5 },
        { name: 'Url Mecadonn', also: ['Old McDonald'], note: 'Carried Major General Ross and his staff', book: 9.5 },
      ],
    },
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'org/ruhar-7th-fleet', as: 'part of', book: 9.5 },
      { to: 'org/alien-legion', as: 'serves with', note: 'Brought the Legion to Stiglord', book: 9.5 },
    ],
    sources: [exforceWiki('The_Mecdunnue'), shipList],
  },

  dodo: {
    summary:
      'As big as an airliner, and found wherever the Ruhar are. They call it the Lotentix. Human soldiers took one look and called it the Dodo.',
    aliases: ['Lotentix', 'Ruhar dropship'],
    facts: [
      { label: 'Role', value: 'Dropship', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Size', value: 'About that of a Boeing 777', tier: 'wiki' },
      { label: 'Weapons', value: 'Point defense', tier: 'wiki' },
      { label: 'Special gear', value: 'Shields and stealth', tier: 'wiki' },
      { label: 'Drives on our model', value: '2 in the wing roots, 2 at the tail', tier: 'ours' },
    ],
    sections: [
      {
        title: 'The most common ride in Ruhar space',
        text: [
          'No other Ruhar dropship is used as much. Soldiers, crates, prisoners and diplomats all travel in the same hold. It has shields and can hide from sensors, and it can swat a missile. For real trouble it brings a Vulture.',
        ],
      },
      {
        title: 'The one that got away',
        book: 1,
        text: [
          'Joe Bishop and three others escaped from a Ruhar base on Paradise in a Dodo. Captain Desai became the first human to fly an alien craft alone. Then she used it to wreck the bridge of a Kristang frigate, and that is how the Pirates came by their first ship.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The books give the size, and we took our 64 meters from the airliner. We have no picture we trust. So we drew what the nickname promises: a round body, stubby wings, and a face you could be fond of. The ramp comes down under the tail. Shut, it hides in the belly.',
        ],
      },
    ],
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'ruhar-destroyer', as: 'carried by' },
      { to: 'ruhar-assault-carrier', as: 'carried by' },
      { to: 'vulture', as: 'protected by' },
      { to: 'org/pirates', as: 'operated by', note: 'Their first one came from Paradise', book: 1 },
      { to: 'valkyrie', as: 'carried by', note: 'Two of them', book: 9.5 },
    ],
    sources: [exforceWiki('Dodo')],
  },

  whale: {
    summary:
      'The biggest thing the Ruhar land on a planet. It can bring down six hundred people at once, and hover while it looks for somewhere to put them.',
    aliases: ['Ruhar heavy lander', 'Heavy dropship'],
    facts: [
      { label: 'Role', value: 'Heavy lander for troops and cargo', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Passengers', value: 600, unit: 'at most', tier: 'wiki' },
      { label: 'Weapons', value: 'Point defense', tier: 'wiki' },
      { label: 'Special gear', value: 'Shields, belly jets to hover on', tier: 'wiki' },
      { label: 'Seats that fit our model', value: '616, on two decks of 22 rows by 14', tier: 'measured' },
      { label: 'Lift jets on our model', value: 8, tier: 'ours' },
    ],
    sections: [
      {
        title: 'A town at a time',
        text: [
          'Moving a planet full of settlers takes more than dropships with folding seats. The Whale carries a village in one trip, or the machines to build one.',
        ],
      },
      {
        title: 'Two missiles',
        book: 1,
        text: [
          'On Paradise a sergeant named Joe Bishop shot down two loaded Whales with Zinger missiles. More than a thousand Ruhar died with them.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We know of no picture. The passengers, the shields and the hovering are in the sources, and we made up the rest. Four drives hang from a high wing. The eight jets have burnt the paint around them. The whole nose lifts on a hinge, and vehicles drive straight out. One is waiting in the hold.',
        ],
      },
    ],
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'ruhar-assault-carrier', as: 'carried by' },
      { to: 'vulture', as: 'protected by' },
    ],
    sources: [exforceWiki('Whale'), exforceWiki('Timeline')],
  },

  vulture: {
    summary:
      'The escort. It clears the way for Dodos and Whales, stays beside them on the way down, and can land a few soldiers of its own.',
    aliases: ['Ruhar gunship'],
    facts: [
      { label: 'Role', value: 'Gunship that can carry troops', tier: 'wiki' },
      { label: 'Built by', value: 'Ruhar', tier: 'wiki' },
      { label: 'Weapons', value: 'Missiles, masers, point defense', tier: 'wiki' },
      { label: 'Special gear', value: 'Shields and stealth', tier: 'wiki' },
      { label: 'Crew on our model', value: 2, tier: 'ours' },
      { label: 'Seats in our cabin', value: 8, tier: 'ours' },
      { label: 'Missiles on our model', value: '16, in four boxes', tier: 'ours' },
    ],
    sections: [
      {
        title: 'Escort and hunter',
        text: [
          'Its usual place is beside a Dodo or a Whale, looking for whoever wants to shoot at them. Sometimes the escort is let off the leash and sent to attack.',
        ],
      },
      {
        title: 'Ser-Kotreh Tutula',
        book: 6,
        text: [
          'At Camp Alpha a missile was closing on the craft of Irene Striebich and Derek Bonsu. Tutula put her own Vulture in its path. The two humans lived.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We trust no picture of it, so the shape is ours. The body is a slim orca, down to the pale patch behind the eye. The wings sweep forward and hold four boxes of missiles. A twin maser under the chin can turn all the way round. Look at the landed view to see the engines tilted and the cabin open. The 32 meters are our choice.',
        ],
      },
    ],
    links: [
      { to: 'species/ruhar', as: 'built by' },
      { to: 'ruhar-destroyer', as: 'carried by' },
      { to: 'ruhar-assault-carrier', as: 'carried by' },
    ],
    sources: [exforceWiki('Vulture')],
  },
};
