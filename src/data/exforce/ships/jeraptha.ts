import { exforcePicture, exforceWiki, type Article } from '../../encyclopedia/page';

// The warships of the Jeraptha line, and the one destroyer humans painted blue.
export const ships: Record<string, Article> = {
  'jeraptha-frigate': {
    summary: 'The smallest warship of the Jeraptha: a jewel beetle with its teeth showing.',
    aliases: ['Beetle frigate'],
    facts: [
      { label: 'Class', value: 'Frigate', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Guns in the books', value: 'Not listed', tier: 'wiki' },
      { label: 'Masers on our model', value: 2, tier: 'ours' },
      { label: 'Drives on our model', value: '1 large, 2 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'Only that there are such ships. The fan wiki lists frigates among the Jeraptha classes and names none from the ordinary fleet. That is odd for a people who put so much work into ship names.',
          'The frigates we can name all belong to the Ethics and Compliance Office, and those are a different, stealthy kind.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'One fan picture shows a dark blue ship in segments with thin antennas. We started from those words and drew our own. Two wing cases close over her back and part near the stern, where the drive glows green. The nose is three short rings. Two masers sit under it like jaws.',
          'She set the style for every other beetle here: a polished shell, one loud line of trim, and antennas because the crew would feel rude without them. Her length is our guess.',
        ],
      },
    ],
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/jeraptha-fleet', as: 'operated by' },
    ],
    sources: [
      exforceWiki('Jeraptha'),
      exforceWiki('Spacecraft'),
      exforcePicture('Jeraptha_Frigate-rp-callahan.jpg', 'a Jeraptha frigate', 'R.P. Callahan'),
    ],
  },

  'jeraptha-destroyer': {
    summary: 'A Jeraptha destroyer class named after the stake you pay before you see your cards.',
    aliases: ['Ante-Up', 'Ante-Up class', 'Jeraptha destroyer'],
    facts: [
      { label: 'Class', value: 'Destroyer, Ante-Up class', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Guns in the books', value: 'Not listed', tier: 'wiki' },
      { label: 'Guns on our model', value: '2 masers, 2 twin railguns', tier: 'ours' },
      { label: 'Launch tubes on our model', value: 6, tier: 'ours' },
      { label: 'Drives on our model', value: '2 large, 1 small', tier: 'ours' },
    ],
    sections: [
      {
        title: 'A name and not much else',
        text: [
          'The fan wiki mentions the Ante-Up class once, and says nothing of its guns, its crew or its battles. In a card game the ante is what everyone puts in to be dealt a hand. For a destroyer, first into a fight, it is a fair job description.',
        ],
      },
      {
        title: 'Second owners',
        book: 11,
        text: [
          'We know the class at all because humans have one. UNS Boston began as an Ante-Up. She is one of the old Jeraptha warships that ended up in Earth’s new navy.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'No picture exists, so the whole shape is ours. We took the bombardier beetle, which fires boiling spray from its tail. A narrow head with wide eyes sits on a real neck. The wing cases start slim and broaden to a square stern with two big drives. The antennas sweep out far beyond the hull.',
        ],
      },
    ],
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/jeraptha-fleet', as: 'operated by' },
    ],
    sources: [exforceWiki('United_Nations_Navy'), exforceWiki('Jeraptha')],
  },

  'uns-boston': {
    summary: 'A second-hand Jeraptha destroyer with human armour, a human number and a coat of blue paint.',
    book: 11,
    aliases: ['Boston', 'DD-07'],
    facts: [
      { label: 'Class', value: 'Destroyer, refitted Ante-Up class', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha, refitted for the United Nations Navy', tier: 'wiki' },
      { label: 'Hull number', value: 'DD-07', tier: 'wiki' },
      { label: 'Guns in the books', value: 'Not listed', tier: 'wiki' },
      { label: 'Guns on our model', value: '2 masers, 2 twin railguns', tier: 'ours' },
      { label: 'New on our model', value: 'Armour plates, radar mast, blue bow', tier: 'ours' },
    ],
    sections: [
      {
        title: 'How she got the job',
        text: [
          'Earth’s first star fleet came out of a trade. The Jeraptha gave old warships they no longer used, and humanity paid in technology. We take Boston to be one of them. Work to bring the ships up to date began at the navy’s base, FOB Jaguar.',
        ],
      },
      {
        title: 'Finished elsewhere',
        book: 12,
        text: ['The refit was completed at Ragnar Anchorage, an abandoned Maxolhx station that the Pirates had secured.'],
      },
      {
        title: 'Which ship is she?',
        text: [
          'Two pages of the fan wiki tell two stories. A gallery caption calls her a former Maxolhx battlecruiser. The page on the navy lists her as DD-07 of the Ante-Up class. We follow the navy page. Thirteen more destroyers stand in the same list. It does not give their class, so our model can only stand in for them.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Under the paint she is the same ship as our Ante-Up destroyer. Then the humans arrive. Square armour plates are bolted over the curved shell, some of them clearly from another batch. The antennas have been sawn off, and a plain radar mast does their work. The bow is United Nations blue. Nobody could change the green of the drives.',
        ],
      },
    ],
    named: {
      title: 'Destroyers of the navy',
      list: [
        { name: 'Boston', note: 'DD-07, the only one whose class is given' },
        { name: 'Bremen' },
        { name: 'Chicago' },
        { name: 'Cordova' },
        { name: 'Harbin' },
        { name: 'Jakarta' },
        { name: 'Janai' },
        { name: 'Lyon' },
        { name: 'Manchester' },
        { name: 'Marseille' },
        { name: 'Mombasa' },
        { name: 'Osaka' },
        { name: 'Sao Paulo' },
        { name: 'Wheng Jao' },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'jeraptha-destroyer', as: 'made from' },
      { to: 'org/un-navy', as: 'operated by' },
    ],
    sources: [exforceWiki('United_Nations_Navy')],
  },

  'jeraptha-light-cruiser': {
    summary: 'A long, lean cruiser with four folded fins. The best known type is named after a bet.',
    aliases: ['Trifecta', 'Trifecta class', 'Sucker Punch', 'Never Tell Me The Odds'],
    facts: [
      { label: 'Class', value: 'Light cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Known type', value: 'Trifecta class', tier: 'wiki' },
      { label: 'Arms of the stealth version', value: 'Ship-killer missiles, railguns, masers, point defence', tier: 'wiki', book: 11 },
      { label: 'Fins on our model', value: '4, with a maser on each', tier: 'ours' },
      { label: 'Drives on our model', value: 3, tier: 'ours' },
    ],
    sections: [
      {
        title: 'Names to remember',
        text: [
          'Two light cruisers of the Mighty 98th Fleet are known by name. Trifecta is a bet too: you must pick the first three finishers in the right order. Our model does everything in threes, from the back plates to the drives.',
        ],
      },
      {
        title: 'The perfect alibi',
        book: 11,
        text: [
          'The Ethics and Compliance Office put new technology into a Trifecta and expected rivals to come for it. The Bosphuraq did. They attacked, boarded her and helped themselves, and a hidden gift went along with what they stole. Then the ship blew herself up. A battleship, its star carrier and eight more ships went with her.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Glossy black, round heads, long antennas, fins with green edges: that much we took from a fan picture, in words only. The rest is new: a ball of a head, a short neck and a slim body in three plates. Swing the fins out to see her ready for battle. The stealth view is our idea of the secret version, with matt paint, folded antennas and every lamp off.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'Never Tell Me The Odds', also: ['The Odds'], note: 'Mighty 98th Fleet' },
        { name: 'Sucker Punch', note: 'Mighty 98th Fleet' },
        {
          name: 'Rock-Solid And Suspiciously Convenient Alibi',
          also: ['The Alibi'],
          note: 'Stealth version. Built to be stolen',
          book: 11,
        },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/jeraptha-fleet', as: 'operated by' },
      { to: 'org/eco', as: 'operated by', note: 'The stealth version', book: 11 },
    ],
    sources: [
      exforceWiki('Spacecraft'),
      exforceWiki('The_Alibi'),
      exforcePicture('Jeraptha_Light_Cruisers-rp-callahan.jpg', 'Jeraptha light cruisers', 'R.P. Callahan'),
    ],
  },

  'jeraptha-heavy-cruiser': {
    summary: 'A stag beetle five hundred metres long, with a railgun in each jaw and a rack of missiles in plain view.',
    aliases: ['All-In', 'Come Over Here and Say That Again'],
    facts: [
      { label: 'Class', value: 'Heavy cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Guns in the books', value: 'Not listed', tier: 'wiki' },
      { label: 'Main guns on our model', value: '2 railguns, 1 heavy maser', tier: 'ours' },
      { label: 'Missiles on our model', value: '10, in an open cage', tier: 'ours' },
      { label: 'Drives on our model', value: 3, tier: 'ours' },
    ],
    sections: [
      {
        title: 'Two names',
        text: [
          'All-In and Come Over Here and Say That Again are the only heavy cruisers we can name. Between them they cover most of Jeraptha battle doctrine.',
        ],
      },
      {
        title: 'Nubrentia',
        book: 9,
        text: [
          'Both served under Admiral Tashallo when the Mighty 98th met a joint force of Thuranin and Bosphuraq. He set the two enemies against each other, and both went home smaller. What the cruisers did in the battle is not recorded.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We know of no picture of this class, so everything you see is ours. Male stag beetles wrestle with jaws as long as their bodies, and that seemed right. Each jaw guards a long railgun, with a heavy maser between them. The wing cases are short and high. Behind them the hull opens into a cage of ribs that holds ten missiles, five on each side.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'All-In', note: 'Mighty 98th Fleet' },
        { name: 'Come Over Here and Say That Again', also: ['Come Over Here'], note: 'Mighty 98th Fleet' },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/jeraptha-fleet', as: 'operated by' },
    ],
    sources: [exforceWiki('Spacecraft'), exforceWiki('Jeraptha')],
  },

  'jeraptha-battlecruiser': {
    summary: 'A big ship shaped for speed, like a diving beetle. The best known of the class is named You Want A Piece Of This?',
    aliases: ['You Want A Piece Of This?', 'Piece Of This'],
    facts: [
      { label: 'Class', value: 'Battlecruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Guns in the books', value: 'Not listed', tier: 'wiki' },
      { label: 'Railguns on our model', value: 8, tier: 'ours' },
      { label: 'Drives on our model', value: '4, in pairs on two paddles', tier: 'ours' },
    ],
    sections: [
      {
        title: 'An admiral’s ship',
        book: 4,
        text: [
          'You Want A Piece Of This? led the 67th Fleet under Admiral Sashell. She was at Glark, where the Jeraptha knew the Thuranin plan of attack in advance and beat them badly.',
        ],
      },
      {
        title: 'Stolen by the ethics office',
        book: 12,
        text: [
          'The Regional Patrol gets the fleet’s old ships. Its flagship was a battlecruiser past her best, once called Is That All You’ve Got? and later given the dull name RGS Commandant Virelus. The Ethics and Compliance Office stole her from its own side and handed her to the humans.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Look at a diving beetle and you see a drop of water with oars. Ours has the same smooth body, with wing cases that run nearly the whole length to a point. Two broad paddles far aft carry two drives each. Eight railguns hide under the rim of the shell, and the antennas lie flat in grooves. None of this comes from the books, which give only the class and the names.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'You Want A Piece Of This?', also: ['Piece Of This'], note: 'Flagship of the 67th Fleet' },
        {
          name: 'RGS Commandant Virelus',
          also: ['Is That All You’ve Got?'],
          note: 'Flagship of the Regional Patrol, until she was stolen',
          book: 12,
        },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/jeraptha-fleet', as: 'operated by' },
      { to: 'org/regional-patrol', as: 'operated by', note: 'One old flagship', book: 12 },
    ],
    sources: [exforceWiki('Spacecraft'), exforceWiki('Jeraptha')],
  },

  'jeraptha-fast-battleship': {
    summary:
      'The class of the Beat-Down, in full I am Aching To Give Somebody A Beat-Down And Today Is YOUR Lucky Day. She means it.',
    aliases: ['Beat-Down', 'The Beat-Down', 'Last Guy', 'How’d That Work Out For You?'],
    facts: [
      { label: 'Class', value: 'Fast battleship', tier: 'wiki' },
      { label: 'Built by', value: 'Jeraptha', tier: 'wiki' },
      { label: 'Arms of the Beat-Down', value: 'Ship-killer missiles, railguns, masers, point defence', tier: 'wiki' },
      { label: 'Craft carried', value: 'Dropships', tier: 'wiki' },
      { label: 'Captain of the Beat-Down', value: 'Dahmen', tier: 'wiki' },
      { label: 'Missile doors on our model', value: 24, tier: 'ours' },
      { label: 'Drives on our model', value: 6, tier: 'ours' },
    ],
    sections: [
      {
        title: 'Flagship of the Mighty 98th',
        book: 4,
        text: [
          'Admiral Gost-Ren Tashallo flies his flag in the Beat-Down, with two sister ships in the same fleet. All three fought at Glark. An unknown friend had told the Jeraptha what was coming, and two Thuranin fleets flew into an ambush.',
        ],
      },
      {
        title: 'Later work',
        book: 9,
        text: [
          'The sisters met the Thuranin again at Nubrentia, this time with the Bosphuraq beside them. In the same campaign a team from the Beat-Down landed to deal with a force of Kristang. The Admiral keeps a bottle of forty-year-old burgoze in his quarters.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The rhinoceros beetle was the only choice. A great horn rises from her shoulders and holds the main railgun, and a smaller one hooks down from the chin. Three thick plates and a pair of short wing cases make up her back. Open the doors along the seams to see the ship-killers. Six drives are too many for a ship of her size, which is the point of a fast battleship. The books give her arms but not her looks, so the horns, the gold and the count of doors are ours.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        {
          name: 'I am Aching To Give Somebody A Beat-Down And Today Is YOUR Lucky Day',
          also: ['Beat-Down'],
          note: 'Flagship of the Mighty 98th Fleet',
        },
        { name: 'How’d That Work Out For You?', also: ['How’d That Work'], note: 'Her sister' },
        { name: 'You Should See The Last Guy Who Tried That Shit', also: ['Last Guy'], note: 'Her other sister' },
      ],
    },
    links: [
      { to: 'species/jeraptha', as: 'built by' },
      { to: 'org/jeraptha-fleet', as: 'operated by' },
    ],
    sources: [exforceWiki('The_Beat-Down'), exforceWiki('Spacecraft'), exforceWiki('Jeraptha'), exforceWiki('Timeline')],
  },
};
