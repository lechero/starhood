// The navies, the police and the company guards of the living Sol. Their
// squadrons, ships, bases and patrols are in src/lib/world/forces.ts and the
// page lists them from there, so a new squadron needs no work here.
import type { Organisation } from '../encyclopedia/organisation';

export const forces: Organisation[] = [
  {
    id: 'org/earth-navy',
    name: 'Earth Navy',
    kind: 'Navy',
    universe: 'starhood',
    origin: 'Earth Accord',
    color: 0x7aa2ff,
    // An anchor with the Earth for a ring. The Home Fleet has never left.
    emblem: [
      ['M21.5 13a10.5 10.5 0 1 0 21 0a10.5 10.5 0 1 0 -21 0Z'],
      ['M20.5 11C26 16.5 38 16.5 43.5 11V15.5C37 20.5 27 20.5 20.5 15.5Z', 'cut'],
      ['M28.3 22h7.4v34h-7.4Z'],
      ['M15 27 L49 27 L45 33.5 L19 33.5Z'],
      ['M3 35L17 40C19 48 25 53 32 54C39 53 45 48 47 40L61 35C59 51 47 61.5 32 61.5C17 61.5 5 51 3 35Z'],
    ],
    article: {
      summary:
        'The strongest navy in Sol, built round a carrier that never leaves home. It is at its best when nothing at all happens.',
      aliases: ['EAS', 'the Fleet'],
      facts: [
        { label: 'Motto', value: 'Still here' },
        { label: 'Called', value: 'Anchors, by the Mars Navy' },
        { label: 'Ship names', value: 'Virtues and birds. The new ones come from old ships of the sea' },
        { label: 'Harbor', value: 'Norfolk, on the Ring' },
        { label: 'Commissions', value: 'Taken at Highport, by captains the Accord trusts' },
      ],
      sections: [
        {
          title: 'The job',
          text: [
            'A navy cannot be everywhere, so Earth’s has decided to be somewhere. The Home Fleet holds Earth orbit and does not move for anyone. Other task groups go down to Venus and Mercury, or wait in reserve for a call. When raiders strike a port that Earth will defend, the reserve goes out at full drive. As a rule it arrives to find a very tidy patch of empty space.',
          ],
        },
        {
          title: 'The people',
          text: [
            'Watches are long and the coffee is famous. Officers are promoted for keeping a formation, and it shows: an Earth squadron on the plot looks as if it were drawn with a ruler. Mars calls them Anchors. They took it as a compliment and put one on the emblem.',
          ],
        },
        {
          title: 'Norfolk',
          text: [
            'The Navy has three kilometers of the Ring to itself, and painted them gray so that nobody would ask. Three piers hang off the quay: one for the carrier, one for the marines and one for two black boats that are not there. Next to them is a dry dock. It is the only part of the Ring where people still salute the furniture.',
            'A destroyer walks up and down in front of it all day, and four fighters go round the two of them. The Yorktown launches another one every minute, whether anybody is coming or not, and takes one back in between. You can watch from any berth at Highport. Lighters that come too close are asked, very politely, what they are for.',
            'Past the dry dock lies the next carrier, the Hornet. Her stern has paint on it, her middle has plates and her bow is an idea with scaffolding round it. The island has been hanging from a crane for two months, because nobody will sign for it.',
          ],
        },
        {
          title: 'Away from home',
          text: [
            'The newest ships are made for space and have no wish to lie at a quay. Eight bases keep them busy, from Halfway to Titan: a beehive of fighters, a rock with boats in it, a ring of islands with a bar, a town on a slab of ice. Their names come from harbors of the old sea. Each lies beside the berths of a place that you would go to anyway, so that nobody can say they were hiding.',
          ],
        },
        {
          title: 'The reserve list',
          text: [
            'Free captains of good standing can hold a reserve commission. They keep their own ship, draw a retainer and carry out orders from the board. An officer who does that well enough is lent a frigate of the line. The navy will want it back, in the same color.',
          ],
        },
      ],
      links: [
        { to: 'org/earth-accord', as: 'part of' },
        { to: 'org/mars-navy', as: 'rival of', note: 'Not at war. They only board each other’s customers' },
      ],
    },
  },
  {
    id: 'org/orbital-guard',
    name: 'Orbital Guard',
    kind: 'Agency',
    universe: 'starhood',
    origin: 'Earth Accord',
    color: 0x57bfff,
    // A lantern held up at the lock: who goes there?
    emblem: [
      ['M21.5 13.5A10.5 10.5 0 0 1 42.5 13.5H37A5 5.5 0 0 0 27 13.5Z'],
      ['M20 13 L44 13 L51 22 L13 22Z'],
      ['M16 25 L21.5 25 L21.5 52 L16 52Z'],
      ['M42.5 25 L48 25 L48 52 L42.5 52Z'],
      ['M32 26C38 34 39.5 37 39.5 41C39.5 46 36 49.5 32 49.5C28 49.5 24.5 46 24.5 41C24.5 37 26 34 32 26Z'],
      ['M13 54.5 L51 54.5 L53 61 L11 61Z'],
      ['M13 33 L3 27 L3 50 L13 44Z', 'half'],
      ['M51 33 L61 27 L61 50 L51 44Z', 'half'],
    ],
    article: {
      summary:
        'The police of the Accord. If you have ever been asked for your papers at two in the morning, a very long way from anywhere, it was the Orbital Guard.',
      aliases: ['OG', 'the Guard', 'Lamps'],
      facts: [
        { label: 'Motto', value: 'Show a light' },
        { label: 'Called', value: 'Lamps' },
        { label: 'Most common offence', value: 'A transponder that was “only off for a minute”' },
      ],
      sections: [
        {
          title: 'The job',
          text: [
            'The Guard reads transponders. It checks that a ship is who she says, that the hold matches the manifest, and that nobody is flying with a drive that ought to be in a museum. Its cutters work the approaches to Earth and the Moon. A few keep a beat much further out, and past the belt a single cutter may be the only law for a very long way.',
            'Where a cutter goes, she also keeps count of the raiders, and her report is what a bounty is posted on.',
          ],
        },
        {
          title: 'What it is like to be stopped',
          text: [
            'Polite, slow and thorough. The officer will take off their boots before coming aboard. They will find the thing you hoped they would not find, write it down in good handwriting and wish you a safe trip. Trying to pay an officer to look elsewhere has worked at small ports with thin security. At Highport it gets you a second form.',
          ],
        },
        {
          title: 'The lantern',
          text: [
            'The first Guard boats had no radio code for a small ship in trouble, so they hung a lamp in the forward window. Independents still call a cry for help a lamp call. The Guard still keeps one lit in every cutter, and has a regulation about dusting it.',
          ],
        },
      ],
      links: [{ to: 'org/earth-accord', as: 'part of' }],
    },
  },
  {
    id: 'org/mars-navy',
    name: 'Mars Navy',
    kind: 'Navy',
    universe: 'starhood',
    origin: 'Mars Commonwealth',
    color: 0xff7869,
    // A destroyer with a split bow and a round in the rail, between two moons.
    emblem: [
      ['M24 3 L29 10 L29 31 L35 31 L35 10 L40 3 L43 27 L60 48 L60 60 L43 52 L38 60 L26 60 L21 52 L4 60 L4 48 L21 27Z'],
      ['M32 12 L34 17 L34 26 L30 26 L30 17Z', 'half'],
      ['M4.5 17a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0Z'],
      ['M49.5 17a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z'],
    ],
    article: {
      summary:
        'Lighter than Earth’s navy, faster off the mark and usually further from home. It began as three ore tugs with guns bolted on, and still flies as if somebody might take them back.',
      aliases: ['MCS', 'the Red Navy'],
      facts: [
        { label: 'Motto', value: 'First there' },
        { label: 'Called', value: 'Tugs, by the Earth Navy' },
        { label: 'Ship names', value: 'Places on Mars' },
        { label: 'Commissions', value: 'Taken at Phobos Yard, by captains the Commonwealth trusts' },
      ],
      sections: [
        {
          title: 'The job',
          text: [
            'Mars has a long way to reach and few ships to do it with. A home squadron stays in orbit, and the rest go out to the belt: to Vesta, to show the flag, and to Ceres, where two pickets take turns so that there is never a day without one. The relief arrives before the old picket leaves. No captain has ever broken that rule, and one of them did it with a fire on board.',
          ],
        },
        {
          title: 'How it fights',
          text: [
            'It likes destroyers. A destroyer has one big gun down the middle and a crew who want to use it, and she gets there first. The doctrine fits on a card: arrive early, shoot straight and be gone before the big ships have finished turning.',
            'It is also how Mars talks to Earth. The pickets stop freighters bound for its rival and now and then close a port for a few weeks. Everybody is careful. Once in a while somebody is not careful enough, and there are talks.',
          ],
        },
        {
          title: 'The people',
          text: [
            'Crews are often from one dome, so a ship may have three cousins and a former teacher aboard. Every ship carries a planter of soil from the place that she is named after. It grows something edible. Losing the crop is held to be worse luck than losing an engine.',
          ],
        },
      ],
      links: [{ to: 'org/mars-commonwealth', as: 'part of' }],
    },
  },
  {
    id: 'org/phobos-watch',
    name: 'Phobos Watch',
    kind: 'Agency',
    universe: 'starhood',
    origin: 'Mars Commonwealth',
    color: 0xffa98a,
    // An eye whose iris is the lumpy moon, great crater and all.
    emblem: [
      ['M3 32C13 13 51 13 61 32C51 51 13 51 3 32ZM11 32C20 46 44 46 53 32C44 18 20 18 11 32Z'],
      ['M23 27C25 21 33 19 39 22C44 25 44 33 42 38C38 44 28 45 24 41C20 37 21 31 23 27Z'],
      ['M30.2 29a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0Z', 'cut'],
    ],
    article: {
      summary:
        'The police of Mars. They sit on a moon that goes round the planet three times a day, so nothing on the Mars approaches stays out of sight for long.',
      aliases: ['PW', 'the Watch'],
      facts: [
        { label: 'Motto', value: 'We saw that' },
        { label: 'Ship names', value: 'Craters on Phobos' },
        { label: 'Oldest rule', value: 'Nobody touches the air plant' },
      ],
      sections: [
        {
          title: 'The job',
          text: [
            'The Watch checks transponders on the way in to Mars, as the Orbital Guard does at Earth. The two forces do the same work with nearly the same cutters, and each thinks that the other is only doing it to be annoying. On a bad week both of them are right.',
            'Ships from Earth get the long inspection. Liners get it too, which is unpopular with four hundred people who have already packed.',
          ],
        },
        {
          title: 'Where it came from',
          text: [
            'During the air strike a few dozen people took turns to stand outside the air plants, day and night, and make sure that nobody closed a valve. They had whistles and no authority. When the Commonwealth was founded it gave them a uniform and a boat. They kept the whistles. An inspector who blows one is not asking.',
          ],
        },
        {
          title: 'What to declare',
          text: [
            'Seeds, soil, anything alive and anything that eats plastic. A captain who smuggles guns into Mars will be fined. A captain who brings in a plant louse will be remembered.',
          ],
        },
      ],
      links: [
        { to: 'org/mars-commonwealth', as: 'part of' },
        { to: 'org/orbital-guard', as: 'see also', note: 'The same job at the other end of the lane' },
      ],
    },
  },
  {
    id: 'org/combine-security',
    name: 'Combine Security',
    kind: 'Unit',
    universe: 'starhood',
    origin: 'Selene Combine',
    color: 0xaebfd6,
    // The key to the tank farm. Its bow is a crater, half in shadow.
    emblem: [
      ['M4 22a18 18 0 1 0 36 0a18 18 0 1 0 -36 0ZM11.5 22a10.5 10.5 0 1 0 21 0a10.5 10.5 0 1 0 -21 0Z'],
      ['M12 25.5A10.5 10.5 0 0 0 31.8 25.8A12 9 0 0 1 12 25.5Z', 'half'],
      ['M30.8 35.8 L35.8 30.8 L42.9 37.9 L50.3 30.5 L55.2 35.4 L47.8 42.9 L51.3 46.4 L58.8 39 L63.7 43.9 L51.3 56.3Z'],
    ],
    article: {
      summary:
        'The Selene Combine’s own guards. They look after the largest store of propellant in Sol, and the first thing they teach you is where not to smoke.',
      aliases: ['CS', 'the Keys'],
      facts: [
        { label: 'Motto', value: 'Not near the tanks' },
        { label: 'Ship names', value: 'Craters near the Moon’s poles' },
        { label: 'Badge', value: 'A real key, which opens nothing' },
      ],
      sections: [
        {
          title: 'The job',
          text: [
            'Shackleton Port is two things side by side: a shipyard, where people make sparks all day, and a tank farm, where nobody must ever make one. Combine Security is the space between them. Its cutters watch the berths and the pipe heads. Its people on foot watch the visitors’ pockets.',
            'It leaves papers and customs to the Orbital Guard, which has a station at the same port. The two share a canteen. They do not share a table.',
          ],
        },
        {
          title: 'Nineteen keys',
          text: [
            'The main valve of the first tank farm had nineteen locks, one for each crew that founded the company, so that no one of them could open it alone. It took a whole morning to refuel a ship. The locks went to a museum long ago, but every guard is still given a key on the first day. Losing it costs a round of drinks for nineteen people.',
          ],
        },
        {
          title: 'If you meet them',
          text: [
            'They do not chase, and they do not leave the Moon. They have had very little trouble with raiders so near to Earth. Most of what they catch is captains trying to top up a tank for nothing.',
          ],
        },
      ],
      links: [
        { to: 'org/selene', as: 'part of' },
        { to: 'org/orbital-guard', as: 'see also', note: 'Shares the port and the canteen' },
      ],
    },
  },
  {
    id: 'org/halden-security',
    name: 'Halden Security',
    kind: 'Unit',
    universe: 'starhood',
    origin: 'Halden Ore',
    color: 0xd99a3c,
    // The company’s guard dog, collar and all.
    emblem: [
      ['M18 6H46C49 12 50 20 50 28C54 34 54 42 50 46C46 50 40 50 36 47H28C24 50 18 50 14 46C10 42 10 34 14 28C14 20 15 12 18 6Z'],
      ['M14.5 5 L3 14 L5 32 L10 24Z', 'half'],
      ['M49.5 5 L61 14 L59 32 L54 24Z', 'half'],
      ['M19 21 L28 25 L28 30 L21 28Z', 'cut'],
      ['M45 21 L36 25 L36 30 L43 28Z', 'cut'],
      ['M26 34 L38 34 L34.3 40 L34.3 47 L29.7 47 L29.7 40Z', 'cut'],
      ['M12 53 L52 53 L50 58.5 L45 58.5 L42.5 63 L40 58.5 L34.5 58.5 L32 63 L29.5 58.5 L24 58.5 L21.5 63 L19 58.5 L14 58.5Z'],
    ],
    article: {
      summary:
        'The mining company’s guard dogs, with proper warships. They look after two worlds and have enough hulls for about one and a half.',
      aliases: ['HS', 'the Dogs'],
      facts: [
        { label: 'Motto', value: 'Wrong claim' },
        { label: 'Ship names', value: 'Craters on Vesta, which are named after Roman women' },
        { label: 'Mascot', value: 'Bolt, a mastiff. The ninth of that name' },
      ],
      sections: [
        {
          title: 'The job',
          text: [
            'One part of the force stays at Vesta and guards the works. The other, the Claims Patrol, goes out to Psyche and stays there for months, because a claim that nobody visits is a claim that somebody else will find. Then it has to come home, and the raiders know the timetable as well as anybody.',
            'In a claims campaign the same ships are the company’s navy. They board Occator’s tankers and turn back its prospectors, and nobody on either side enjoys it as much as they thought they would.',
          ],
        },
        {
          title: 'The dogs',
          text: [
            'The first guard at Rheasilvia was a real one, a mastiff called Bolt who had come out as somebody’s idea of a small dog. She slept across the lock of the assay office, and in six years nothing was stolen. There has been a Bolt on the payroll ever since. The present one has a pressure suit, a rank and a poor opinion of auditors.',
          ],
        },
        {
          title: 'The people',
          text: [
            'Most of them were miners first. They know what the ore is worth, because they have dug it. They will fight for a claim marker in the middle of nowhere, with a seriousness that puzzles visiting officers. Some of those they once dug beside now fly for the Tacks. Both sides know the names, and aim for the engines.',
          ],
        },
      ],
      links: [
        { to: 'org/halden', as: 'part of' },
        { to: 'org/occator-port-guard', as: 'rival of', note: 'Whenever the claims war is on' },
      ],
    },
  },
  {
    id: 'org/occator-port-guard',
    name: 'Occator Port Guard',
    kind: 'Unit',
    universe: 'starhood',
    origin: 'Occator Water Company',
    color: 0x43bfae,
    // A ship’s wheel that is also a snowflake.
    emblem: [
      ['M15 32a17 17 0 1 0 34 0a17 17 0 1 0 -34 0ZM21 32a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z'],
      ['M29.3 32 L34.7 32 L34.7 13 L38.3 8.5 L32 3 L25.7 8.5 L29.3 13Z'],
      ['M30.6 29.7 L33.4 34.3 L49.8 24.8 L55.5 25.7 L57.1 17.5 L49.2 14.8 L47.1 20.2Z'],
      ['M33.4 29.7 L30.6 34.3 L47.1 43.8 L49.2 49.2 L57.1 46.5 L55.5 38.3 L49.8 39.2Z'],
      ['M34.7 32 L29.3 32 L29.3 51 L25.7 55.5 L32 61 L38.3 55.5 L34.7 51Z'],
      ['M33.4 34.3 L30.6 29.7 L14.2 39.2 L8.5 38.3 L6.9 46.5 L14.8 49.2 L16.9 43.8Z'],
      ['M30.6 34.3 L33.4 29.7 L16.9 20.2 L14.8 14.8 L6.9 17.5 L8.5 25.7 L14.2 24.8Z'],
    ],
    article: {
      summary:
        'The smallest force in Sol, with the hardest job: to keep the peace on a pier where both sides of every war come to buy water.',
      aliases: ['OWC', 'the Brushes'],
      facts: [
        { label: 'Motto', value: 'Mind the line' },
        { label: 'Badge of office', value: 'A paintbrush' },
        { label: 'Shots fired at the pier', value: 'None that anyone will admit to' },
      ],
      sections: [
        {
          title: 'The job',
          text: [
            'A handful of guards and a few light cutters look after the busiest market in the belt. They could not win a fight with any of the navies that call there. They do not try. They walk up and down the yellow line with their hands behind their backs, and know everybody’s name.',
            'The threat they carry is a simple one. A crew that starts a fight at the Exchange is not sold water. Not that day, and not that year. In the belt there is no second well, so it has been necessary only once.',
          ],
        },
        {
          title: 'The brush',
          text: [
            'The senior guard carries the brush that first painted the line, or one that has replaced it. On the day the well came in, the whole force repaints the line and the captains in port are asked to help. Officers from both navies have done it, on their knees, a meter apart. It is thought to have prevented more trouble than any treaty.',
          ],
        },
        {
          title: 'When it goes wrong',
          text: [
            'Out beyond the pier the guards are less gentle. During a campaign with Halden they stop its freighters and have closed the approaches to them. Afterwards they sell the crews lunch.',
          ],
        },
      ],
      links: [{ to: 'org/occator', as: 'part of' }],
    },
  },
  {
    id: 'org/ironvale-escorts',
    name: 'Ironvale Escort Wings',
    kind: 'Fleet',
    universe: 'starhood',
    origin: 'Ironvale Security',
    color: 0x4fcbee,
    // A wing whose feathers are blades.
    emblem: [
      ['M17 54.4L35.7 53C44.9 47 54.6 50 60 57C51.9 55.5 43.8 60 33 60L17 59.6Z'],
      ['M14.5 49.5L31.8 38.8C37.5 28.9 48 26.7 56.3 30.2C48.1 32.9 42.6 40.9 32.6 46.3L16.9 54.1Z'],
      ['M9.8 46.4L19.7 28.5C20 17.1 28.1 10.2 37 9.2C31.1 15.5 30.2 25.2 24 34.7L14.2 49.2Z'],
      ['M4.2 45.8L4.1 27.1C-1.3 17.5 2.4 8 9.8 3.1C7.7 11.1 11.6 19.5 10.9 30.3L9.4 46.2Z'],
      ['M2.5 56.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z'],
    ],
    article: {
      summary:
        'The frigates that Ironvale rents out by the trip. Two wings, one at each end of the most dangerous road in Sol, sit with their engines warm and wait for somebody to be nervous.',
      aliases: ['IV', 'the Poles'],
      facts: [
        { label: 'Motto', value: 'Ahead and to one side' },
        { label: 'Ship names', value: 'Old weapons, most of them on long poles' },
        { label: 'Dress', value: 'Gray, pressed, no medals' },
      ],
      sections: [
        {
          title: 'The job',
          text: [
            'The wings do not patrol and do not guard ports. If raiders strike a ship on the next approach that has not paid, an Ironvale frigate will log it, with the time. This makes them unpopular. It is also exactly what the contract says, and the crews can quote it.',
            'A client who has paid gets something else. The escort learns the ship’s habits before she sails, flies close enough to be counted and far enough out to see, and stays until the clamps are shut. Raiders do count. Most trips are very quiet, and that is the product.',
          ],
        },
        {
          title: 'The people',
          text: [
            'Many of them left one navy or the other, and some left both. They like the hours. A pilot from Earth may fly with a gunner from Mars, and they do not talk about the time when they were on each other’s plot. New crews are sworn in at a bar table at Highport. The oath is one line long, and it is the motto of the company.',
          ],
        },
        {
          title: 'The names',
          text: [
            'Every ship is named after something with a long handle, to keep trouble at arm’s length. The exception is the oldest name in the list, which is a sword. Someone lost a bet.',
          ],
        },
      ],
      links: [
        { to: 'org/ironvale', as: 'part of' },
      ],
    },
  },
];
