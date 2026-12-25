import type { Organisation } from '../../encyclopedia/organisation';
import { exforceWiki } from '../../encyclopedia/page';

const factions = exforceWiki('Factions_/_Groups');

export const organisations: Organisation[] = [
  {
    id: 'org/pradassis-task-force',
    name: 'Pradassis Task Force',
    kind: 'Fleet',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xff5a3c,
    emblem: [
      ['M2 32L3.4 22.5L7.5 14L14.5 7.7L22.5 3.4L32 2L41.4 3.3L49.6 7.6L56.1 14.3L60.6 22.5L62 32L60.5 41.7L56.4 49.9L49.7 56.2L41.5 60.4L32 62L22.4 60.6L14.5 56L7.8 49.8L3.6 41.3Z'],
      ['M24.5 -0.1L23.7 6.3L22.3 12L20.5 17.4L18.4 22.7L15.6 27.7L12.1 32.9L7.8 38.1L2.4 43.2L3.6 44.8L10.1 40.7L15.8 36.3L20.6 31.4L24.4 25.8L27.3 19.9L29 13.6L29.6 6.9L29.5 0.1ZM43 3.8L42.2 10.1L40.8 15.8L38.7 21.3L36.4 26.5L33.7 31.7L30.3 36.7L26.4 41.8L22.1 47L17.2 52.2L11.4 57.2L12.6 58.8L19.4 55.2L25.8 51.2L31.7 46.9L36.7 41.8L40.8 36.3L44.3 30.4L46.9 24.2L48.4 17.6L49.1 10.9L49 4.2ZM58.5 16.6L57 22.9L54.8 28.8L52.2 34.4L49.4 39.9L45.9 45.3L42 50.7L37.6 56L32.4 61.2L33.6 62.8L39.9 58.7L45.7 54.2L50.8 49.1L55.1 43.6L58.8 37.6L61.3 31.1L62.8 24.3L63.5 17.4Z', 'cut'],
    ],
    article: {
      book: 3,
      summary:
        'The Kristang fleet sent to take Pradassis, the planet humans call Paradise. It had more ships than the defenders. It did not have the guns under the ground.',
      facts: [
        { label: 'Commander', value: 'Admiral Jet-au-Bes Kekrando', tier: 'wiki' },
        { label: 'Flagship', value: 'He Who Pushes Aside Fear Shall Always Be Victorious', tier: 'wiki' },
        { label: 'Ships known by name', value: 8, tier: 'measured' },
      ],
      sections: [
        {
          title: 'A bad morning for the flagship',
          text: [
            'Another Kristang clan had once buried huge maser cannons on the planet and told no one. Emily Perkins’s team found them and switched them on. The first shot cut the flagship nearly in half, the second hit her reactor, and what was left was about the size of a dropship.',
            'Admiral Kekrando was visiting one of his destroyers at the time. He lived, lost half his force and went home under escort. In his service that was not much better than dying.',
          ],
        },
      ],
      named: {
        title: 'Ships',
        list: [
          { name: 'He Who Pushes Aside Fear Shall Always Be Victorious', also: ['Victorious'], note: 'Battlecruiser, flagship' },
          { name: 'A Fearless Warrior’s Honor Is His Greatest Weapon', also: ['Fearless'], note: 'Light cruiser' },
          {
            name: 'We Are Proud To Follow The Shining Example Of Combat Rifleman Tuut-uas-Val Kedwala',
            also: ['Kedwala'],
            note: 'Destroyer. The admiral was aboard her when it mattered',
          },
          { name: 'We Are Proud To Follow The Shining Example Of Warrior Pilot Austenval Pentat', also: ['Pentat'], note: 'Destroyer' },
          { name: 'We Are Proud To Honor Clan Sub-Leader Bell-den-Oosh Vikran Who Inspires Us Every Day', also: ['Vikran'], note: 'Destroyer' },
          { name: 'We Are Proud To Honor Clan Sub-Leader Rash-au-Tal Vergent Who Inspires Us Every Day', also: ['Vergent'], note: 'Destroyer' },
          { name: 'Every Day is a Good Day to Die in Battle', also: ['Good Day'], note: 'Frigate' },
          { name: 'To Seek Glory in Battle is Glorious', also: ['Glory'], note: 'Frigate' },
        ],
      },
      links: [
        { to: 'species/kristang', as: 'part of' },
        { to: 'org/clan-swift-arrow', as: 'see also', note: 'The clan that came for the planet' },
        { to: 'kristang-glory', as: 'see also', note: 'Its most stubborn frigate' },
      ],
      sources: [exforceWiki('The_Victorious'), exforceWiki('The_Glory'), exforceWiki('Spacecraft'), factions],
    },
  },
  {
    id: 'org/39-commando',
    name: '39 Commando',
    kind: 'Unit',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xe2705a,
    emblem: [
      ['M4 4L60 4L59 13L53 26L47 14L42 23L37 13L32 21L27 13L22 23L17 14L11 26L5 13Z'],
      ['M4 60L60 60L59 51L53 38L47 50L42 41L37 51L32 43L27 51L22 41L17 50L11 38L5 51Z'],
      ['M1 25.5L48 25.5L64 32L48 38.5L1 38.5Z', 'cut'],
      ['M20 28L47 28L61 32L47 36L20 36Z'],
      ['M15 25.5L19 25.5L19 38.5L15 38.5Z'],
      ['M3 29L15 29L15 35L3 35Z'],
    ],
    article: {
      book: 3.5,
      summary:
        'A Kristang commando team left behind on Paradise with one job: dig out the last buried cannon and use it on the Ruhar.',
      sections: [
        {
          title: 'Tavalen Island',
          text: [
            'The cannon stood on an island far from anyone. The team meant to turn it on troop ships with 39,864 Ruhar aboard. Shauna Jarrett blew up the island first. The frigate Glory, sent to bring the commandos home, had nobody to collect.',
          ],
        },
      ],
      links: [
        { to: 'species/kristang', as: 'part of' },
        { to: 'org/pradassis-task-force', as: 'serves with' },
        { to: 'org/mavericks', as: 'enemy of', note: 'Before they had that name', book: 6 },
      ],
      sources: [exforceWiki('The_Glory'), exforceWiki('Timeline'), factions],
    },
  },
  {
    id: 'org/achakai',
    name: 'Achakai',
    kind: 'Unit',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xb9a08c,
    emblem: [
      ['M3 32L3.5 25.7L5.8 19.8L9.9 13.8L14.4 9.1L19.7 5.6L25.2 4.2L32 3L39 4L44.6 6.3L50.4 9.9L54.7 13.8L57.9 19.7L60.2 25.2L61 32L60.3 39.2L58.2 44.9L54.4 50.5L50.5 54.4L45.2 57.8L38.8 60.5L32 61L25 60.7L19.8 58.2L13.8 55.1L9.1 49.7L6 44.9L3.7 38.1ZM10.5 32L12.2 24.8L14.7 19.6L19.6 14.8L24.8 11.2L32 10.5L38.5 11.5L44.7 14.6L49 19.7L52.8 24.8L53.5 32L52.6 38.9L49.8 44.8L44.7 49.2L39.3 52.5L32 53.5L25.3 52.5L19 49.6L14.6 44.5L11.8 38.3Z'],
      ['M10.1 70.1L13.7 66.6L17.2 63.1L20.7 59.5L24.2 56L27.8 52.5L31.3 49L34.8 45.4L38.4 41.9L41.9 38.4L45.4 34.8L49 31.3L52.5 27.8L56 24.2L59.5 20.7L63.1 17.2L66.6 13.7L70.1 10.1L53.9 -6.1L50.3 -2.6L46.8 0.9L43.3 4.5L39.8 8L36.2 11.5L32.7 15L29.2 18.6L25.6 22.1L22.1 25.6L18.6 29.2L15 32.7L11.5 36.2L8 39.8L4.5 43.3L0.9 46.8L-2.6 50.3L-6.1 53.9Z', 'cut'],
      ['M60 3L59.3 9.1L58.1 15L55.8 20.8L52.2 26.8L48.6 31.7L44.1 36.8L39.3 41.2L34 45.1L27.3 49L21 52L15 44L21.3 41L27.1 37.1L32.7 33.8L37.8 29.8L42.7 24.7L47.2 20.2L51.4 15L55.8 9.3Z'],
      ['M9 42L13 38L26 53L21 57Z'],
      ['M11 49L16 54L8 62L3 57Z'],
    ],
    article: {
      book: 7.5,
      summary:
        'Kristang without a clan. Their ancestors were cast out for crimes that nobody can remember, and they have lived ever since as the best soldiers money can rent.',
      facts: [{ label: 'Trade', value: 'Mercenaries and assassins', tier: 'wiki' }],
      sections: [
        {
          title: 'The guests on the Dagger',
          text: [
            'Warriors of the Blood Fang clan slept their way to Earth aboard the transport Ice Cold Dagger to the Heart. They had taken Achakai along as hired help. The hired help woke first and killed them.',
            'Then the Achakai attacked on their own account, one party against a ship near Mars and another against an air base in Ohio where Elder devices were kept. The Pirates stopped both and kept the Dagger.',
          ],
        },
        {
          title: 'A planet of their own',
          book: 9.5,
          text: [
            'What they wanted most was to be a clan, and a clan needs a world. They hired the Alien Legion, talked the disgraced Admiral Kekrando out of house arrest and, with quiet Jeraptha help, stole a fleet of scrapped Wurgalan destroyers. Then they took Stiglord.',
            'Two of their houses had meanwhile accepted money to kill Emily Perkins. An Achakai ended the contracts, out of thanks for what she had done. They are now the Shining Dagger clan.',
          ],
        },
      ],
      named: {
        title: 'Ships of the attack fleet',
        book: 9.5,
        list: [
          { name: 'Battle of Lithoria Gundo', note: 'Stolen Wurgalan destroyer, flagship' },
          { name: 'Battle of Hungorastad', note: 'Stolen Wurgalan destroyer' },
          { name: 'Battle of Nageratus', note: 'Stolen Wurgalan destroyer' },
          { name: 'Battle of Azjakanda', note: 'Very old frigate, a gift from the Ruhar' },
        ],
      },
      links: [
        { to: 'species/kristang', as: 'part of' },
        { to: 'org/alien-legion', as: 'serves with', note: 'Hired it for one campaign', book: 9.5 },
        { to: 'wurgalan-destroyer', as: 'see also', note: 'Stole several', book: 9.5 },
        { to: 'kristang-transport', as: 'see also', note: 'The Dagger was one' },
      ],
      sources: [exforceWiki('Kristang'), exforceWiki('The_Dagger'), exforceWiki('The_Lithoria_Gundo'), exforceWiki('Timeline')],
    },
  },
  {
    id: 'org/ard',
    name: 'Advanced Research Directorate',
    kind: 'Agency',
    universe: 'exforce',
    origin: 'Thuranin',
    color: 0xc9d6d2,
    emblem: [
      ['M32 1.5L58.4 16.7L58.4 47.2L32 62.5L5.6 47.3L5.6 16.7ZM32 8.5L52.4 20.3L52.4 43.7L32 55.5L11.6 43.8L11.6 20.3Z', 'half'],
      ['M28 28L66 -8L68 12L38 38Z', 'cut'],
      ['M60.8 3.2L37.8 31.4L46 35L37.8 38.6L41 47L32.6 43.8L29 52L25.4 43.8L17 47L20.2 38.6L12 35L20.2 31.4L17 23L25.4 26.2L29 18L32.6 26.2Z'],
    ],
    article: {
      summary:
        'The Thuranin office that takes other people’s better technology apart. Its staff study things made by the Elders, from what they hope is a safe distance.',
      aliases: ['ARD', 'Advanced Research Division'],
      sections: [
        {
          title: 'Unplugged',
          text: [
            'Thuranin run their lives through implants in the brain and are ashamed of the rest of the body. Those who work on Elder devices have the implants taken out, so that no one can hack them. It must be the loneliest job they have.',
          ],
        },
        {
          title: 'The station on Jumbo',
          book: 9,
          text: [
            'The Directorate keeps a small post on Jumbo, a heavy, burnt planet. The Maxolhx once had a colony there. They used Elder weapons in a war, the machines of the Elders woke, and Jumbo’s own sun threw off part of its surface and scorched the world bare. The post is there to find out how that was done.',
          ],
        },
        {
          title: 'The name',
          text: ['The fan wiki says Directorate on one page and Division on another. We use the first.'],
        },
      ],
      links: [
        { to: 'species/thuranin', as: 'part of' },
        { to: 'elder-sentinel', as: 'see also', note: 'The machines it studies', book: 9 },
      ],
      sources: [exforceWiki('Thuranin'), exforceWiki('Jumbo')],
    },
  },
  {
    id: 'org/funandeng',
    name: 'Joint Task Group Funandeng',
    kind: 'Fleet',
    universe: 'exforce',
    origin: 'Bosphuraq',
    color: 0xffb04a,
    emblem: [
      ['M7 62C14 48 50 48 57 62Z', 'half'],
      ['M29 23C20 20 10 14 3 4C2 13 5 20 11 24L4 24C6 31 11 35 18 36L12 38C16 43 22 44 28 42L32 50L36 42C42 44 48 43 52 38L46 36C53 35 58 31 60 24L53 24C59 20 62 13 61 4C54 14 44 20 35 23L36 16L45 14C42 8 36 5 32 7C28 9 27 14 29 23Z'],
      ['M32.6 12C32.6 11 33.5 10.1 34.5 10.1C35.5 10.1 36.4 11 36.4 12C36.4 13 35.5 13.9 34.5 13.9C33.5 13.9 32.6 13 32.6 12Z', 'cut'],
    ],
    article: {
      book: 12,
      summary:
        'Sixty-eight Bosphuraq warships that held a captured Jeraptha planet, until a smaller fleet asked them very firmly to leave.',
      aliases: ['Task Group Funandeng'],
      facts: [
        { label: 'Strength', value: 68, unit: 'warships', tier: 'wiki' },
        { label: 'Command ship', value: 'Battle of Tashamabung, heavy cruiser', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'The visitors',
          text: [
            'The strangers said they were the 2nd Fleet of the United Nations, under Admiral Chatterji, and read out terms. The Bosphuraq had almost five ships to every one of theirs. They also had orders never again to fight humans, after a beating at Baspent.',
            'A few captains wanted to fight. The others offered them a rifle and an airlock. The task group gave up the planet and was gone half a day early.',
            'There had been no humans. It was the Jeraptha Ethics and Compliance Office.',
          ],
        },
      ],
      links: [
        { to: 'species/bosphuraq', as: 'part of' },
        { to: 'org/eco', as: 'enemy of', note: 'Has still not been told' },
        { to: 'bosphuraq-heavy-cruiser', as: 'see also', note: 'The Tashamabung is one' },
      ],
      sources: [exforceWiki('The_Tashamabung'), factions],
    },
  },
  {
    id: 'org/maxolhx-hegemony',
    name: 'Maxolhx Hegemony',
    kind: 'Government',
    universe: 'exforce',
    origin: 'Maxolhx',
    color: 0x9fc4ff,
    emblem: [
      ['M5 3L21 15L43 15L59 3L58 30L48 40L44 62L38 43L26 43L20 62L16 40L6 30Z'],
      ['M13 23L28 30L27 34L16 31ZM51 23L36 30L37 34L48 31Z', 'cut'],
    ],
    article: {
      summary:
        'The state of the Maxolhx, and in its own opinion the only state the galaxy needs. Everyone else is a servant or a delay.',
      facts: [
        { label: 'Clients', value: 'Thuranin, Bosphuraq and Esselgin', tier: 'wiki' },
        { label: 'Former patron', value: 'Rindhalu', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'How it got here',
          book: 5,
          text: [
            'The Maxolhx began as clients of the Rindhalu. They learned, and they took what they were not taught. Then came a war with weapons left by the Elders. Each side says that the other fired first. The Elders’ machines answered by nearly wiping out both.',
            'Since then neither side dares to strike the other directly. Their clients do the fighting. When the two must talk, there are six neutral places set aside for it.',
          ],
        },
        {
          title: 'How it treats its friends',
          text: [
            'The Thuranin are tools. The Bosphuraq are tools that are sometimes asked for advice. The Hegemony likes to be in control, and leaves at once when it is not.',
          ],
        },
        {
          title: 'Rebels',
          book: 15,
          text: [
            'Not every Maxolhx agrees. The wiki mentions rebels, to whom the Jeraptha officer Scorandum tried to hand a stolen Elder AI. It says little more about them.',
          ],
        },
      ],
      links: [{ to: 'species/maxolhx', as: 'part of' }],
      sources: [exforceWiki('Maxolhx'), exforceWiki('The_Telaxion'), exforceWiki('The_Brag_About'), factions],
    },
  },
  {
    id: 'org/fleet-authority',
    name: 'Maxolhx Fleet Authority',
    kind: 'Navy',
    universe: 'exforce',
    origin: 'Maxolhx',
    color: 0x86a8e8,
    emblem: [
      ['M32 2L40 28L40 50L24 50L24 28Z'],
      ['M12 17L20 36L20 50L5 50L5 33ZM52 17L44 36L44 50L59 50L59 33Z'],
      ['M5 54L59 54L59 61L5 61Z'],
    ],
    article: {
      summary:
        'The strongest navy that anybody has actually fought. It fights seldom, because big battles with big weapons might wake something worse.',
      aliases: ['Fleet Authority', 'Third Fleet', 'Eighth Fleet', 'Fourteenth Fleet'],
      sections: [
        {
          title: 'Kept on a chain',
          book: 4,
          text: [
            'The Maxolhx leave most of the war to their clients. Their own warships are too advanced. Enough of that power in one place can bring out the Sentinels, and the Sentinels do not ask who started it.',
          ],
        },
        {
          title: 'The Eighth Fleet',
          book: 11,
          text: [
            'It had some 1,600 ships, and most of them were once in the same battle as Valkyrie, a warship that humans had built out of Maxolhx wreckage. They were not on her side. She got away, in need of a great deal of repair.',
          ],
        },
      ],
      named: {
        title: 'Fleets',
        list: [
          { name: 'Third Fleet', also: ['3rd Fleet'], note: 'Senior Admiral Zeverent', book: 15 },
          { name: 'Eighth Fleet', also: ['8th Fleet'], note: 'Senior Admiral Reichert', book: 11 },
          { name: 'Fourteenth Fleet', also: ['14th Fleet'], note: 'Admiral Chuflack. Also called a strike group', book: 15 },
        ],
      },
      links: [
        { to: 'org/maxolhx-hegemony', as: 'part of' },
        { to: 'species/maxolhx', as: 'part of' },
        { to: 'valkyrie', as: 'see also', note: 'Made from its ships, against its wishes', book: 11 },
      ],
      sources: [exforceWiki('Maxolhx'), exforceWiki('Valkyrie'), factions],
    },
  },
  {
    id: 'org/science-ministry',
    name: 'Science and Intelligence Ministry',
    kind: 'Agency',
    universe: 'exforce',
    origin: 'Maxolhx',
    color: 0xb4a8ff,
    emblem: [
      ['M2 32L32 14L62 32L32 50Z'],
      ['M32 16L39 32L32 48L25 32Z', 'cut'],
      ['M32 2L54 15L49 18L32 8L15 18L10 15Z', 'half'],
      ['M32 62L54 49L49 46L32 56L15 46L10 49Z', 'half'],
    ],
    article: {
      summary:
        'The Maxolhx keep science and spying in one ministry, and see no reason for two. It has starships of its own.',
      aliases: ['S&I', 'Science Ministry'],
      sections: [
        {
          title: 'A strange truce',
          book: 6,
          text: [
            'When the wormhole near Earth went quiet, the Ministry wanted to know why. A fault in the wormholes would hurt everybody, so even the enemy stood aside. Ruhar ships were told to let the Ministry’s people through without a shot. This was very bad news for Earth.',
          ],
        },
      ],
      links: [
        { to: 'org/maxolhx-hegemony', as: 'part of' },
        { to: 'species/maxolhx', as: 'part of' },
      ],
      sources: [exforceWiki('Maxolhx')],
    },
  },
  {
    id: 'org/red-section',
    name: 'Red Section',
    kind: 'Agency',
    universe: 'exforce',
    origin: 'Maxolhx',
    color: 0xff6673,
    emblem: [
      ['M32 2L62 32L51 43L21 13Z', 'half'],
      ['M18 16L48 46L32 62L2 32Z'],
    ],
    article: {
      summary:
        'A Maxolhx body that the fan wiki lists by name and never explains. We do not know what it does, and we call it an agency only because it sounds like one.',
      links: [
        { to: 'org/maxolhx-hegemony', as: 'part of' },
        { to: 'species/maxolhx', as: 'part of' },
      ],
      sources: [factions],
    },
  },
  {
    id: 'org/blockade-force-three',
    name: 'Blockade Force Three',
    kind: 'Fleet',
    universe: 'exforce',
    origin: 'Maxolhx',
    color: 0x9fc4ff,
    emblem: [
      ['M1.5 32C1.5 15.2 15.2 1.5 32 1.5C48.8 1.5 62.5 15.2 62.5 32C62.5 48.8 48.8 62.5 32 62.5C15.2 62.5 1.5 48.8 1.5 32ZM10.5 32C10.5 20.1 20.1 10.5 32 10.5C43.9 10.5 53.5 20.1 53.5 32C53.5 43.9 43.9 53.5 32 53.5C20.1 53.5 10.5 43.9 10.5 32Z', 'half'],
      ['M14 0L20 7L20 57L14 64L8 57L8 7ZM32 -4L38 3L38 61L32 68L26 61L26 3ZM50 0L56 7L56 57L50 64L44 57L44 7Z', 'cut'],
      ['M14 7L17.8 14L17.8 50L14 57L10.2 50L10.2 14ZM32 1L35.8 8L35.8 56L32 63L28.2 56L28.2 8ZM50 7L53.8 14L53.8 50L50 57L46.2 50L46.2 14Z'],
    ],
    article: {
      book: 9,
      summary:
        'Nearly two hundred Maxolhx warships posted at one end of a dead wormhole, to make sure that nothing comes out. Earth is at the other end.',
      facts: [
        { label: 'Warships', value: 196, tier: 'wiki' },
        { label: 'Support ships', value: 24, tier: 'wiki' },
        { label: 'Command ship', value: 'Telaxion, heavy cruiser', tier: 'wiki' },
        { label: 'Post', value: 'The Gateway wormhole', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'The long way home',
          book: 10,
          text: [
            'When client fleets came to relieve it, the force set off for home and waited at the next wormhole. The wormhole did not come. Elder wormholes keep better time than any clock, so the ships spent nineteen hours chasing it from place to place.',
            'It was running perfectly, almost a Maxolhx light day away from where it should have been. No wormhole had ever moved before. The force had come out to learn why one had closed, and went home with a worse question.',
          ],
        },
      ],
      links: [
        { to: 'org/fleet-authority', as: 'part of' },
        { to: 'species/maxolhx', as: 'part of' },
        { to: 'maxolhx-heavy-cruiser', as: 'see also', note: 'The Telaxion is one' },
      ],
      sources: [exforceWiki('The_Telaxion'), exforceWiki('The_Rexakan'), factions],
    },
  },
  {
    id: 'org/wormhole-task-force',
    name: 'Wormhole Task Force',
    kind: 'Fleet',
    universe: 'exforce',
    origin: 'Maxolhx',
    color: 0x9fc4ff,
    emblem: [
      ['M1 27C1 -7 55 -7 55 27L43 27C43 9 13 9 13 27Z'],
      ['M9 37C9 71 63 71 63 37L51 37C51 55 21 55 21 37Z'],
      ['M1 29.5L48 29.5L63 32L48 34.5L1 34.5Z', 'half'],
    ],
    article: {
      book: 10,
      summary:
        'Admiral Denoth’s ships, sent to find out why wormholes near Earth were waking up. They found Earth instead.',
      facts: [
        { label: 'Commander', value: 'Admiral Denoth', tier: 'wiki' },
        { label: 'Flagship', value: 'Arvoxita, Vengeance-class battlecruiser', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'A look at Earth',
          text: [
            'The force came through a wormhole called Broomstick, hid, and listened to Earth’s broadcasts. The Kristang were gone, and the humans had their ships. When the Flying Dutchman arrived, Denoth could see Maxolhx engines on her.',
            'He told her to surrender. Then Valkyrie jumped in between them, and Joe Bishop explained that he had hidden Elder weapons all over Maxolhx space, on timers. Denoth went home. Humanity had stopped being a secret and become a problem.',
          ],
        },
      ],
      links: [
        { to: 'org/fleet-authority', as: 'part of' },
        { to: 'species/maxolhx', as: 'part of' },
        { to: 'org/pirates', as: 'enemy of' },
        { to: 'maxolhx-vengeance', as: 'see also', note: 'The Arvoxita is one' },
      ],
      sources: [exforceWiki('The_Arvoxita'), exforceWiki('The_Vortan'), exforceWiki('Timeline'), factions],
    },
  },
];
