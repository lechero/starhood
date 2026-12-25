import type { Organisation } from '../../encyclopedia/organisation';
import { exforceWiki } from '../../encyclopedia/page';

const factions = exforceWiki('Factions_/_Groups');

export const organisations: Organisation[] = [
  {
    id: 'org/unef',
    name: 'United Nations Expeditionary Force',
    kind: 'Unit',
    universe: 'exforce',
    origin: 'Humanity',
    color: 0x6fb2ff,
    emblem: [
      ['M2 61C10 47 21 41 32 41C43 41 54 47 62 61Z'],
      ['M32 24L51 34.5L51 42.5L32 32L13 42.5L13 34.5Z', 'half'],
      ['M32 3L51 13.5L51 22.5L32 12L13 22.5L13 13.5Z'],
      ['M32 14L51 24.5L51 32.5L32 22L13 32.5L13 24.5Z'],
    ],
    article: {
      summary:
        'Earth’s army abroad. Soldiers from five nations shipped out to a farm world far from home, to fight for allies nobody had checked.',
      aliases: ['UNEF', 'ExForce', 'Expeditionary Force'],
      facts: [
        { label: 'Nations', value: 'United States, Britain, France, India and China', tier: 'wiki' },
        { label: 'Command on Paradise', value: 'Passes to another nation every two months', tier: 'wiki', book: 3 },
      ],
      sections: [
        {
          title: 'The wrong side',
          book: 1,
          text: [
            'The Ruhar came first and broke Earth’s power plants and factories. Then the Kristang arrived, chased them away and looked like rescuers. A grateful planet raised an army to help them.',
            'The troops rode a space elevator in Ecuador up to a waiting ship, trained for three weeks on a world called Camp Alpha and landed on a green planet they named Paradise. The gratitude lasted until the rescuers ordered them to shoot farmers.',
          ],
        },
        {
          title: 'Left behind',
          book: 3,
          text: [
            'When the Ruhar took the planet back, the army stayed, as prisoners with fields to plough. Three years after the landing, seventeen human children had been born there and forty more were on the way. No plan had mentioned that.',
          ],
        },
        {
          title: 'Head office',
          book: 7,
          text: [
            'The half that stayed on Earth has its own ideas. It once sent a Delta Force team to take the Flying Dutchman away from her crew. One Pirate in a suit of captured Kristang armour ended the discussion.',
          ],
        },
      ],
      links: [
        { to: 'species/human', as: 'part of' },
        { to: 'species/kristang', as: 'serves with', note: 'Until the first orders nobody could obey', book: 1 },
      ],
      sources: [exforceWiki('Humans'), exforceWiki('Timeline'), factions],
    },
  },
  {
    id: 'org/un-navy',
    name: 'United Nations Navy',
    kind: 'Navy',
    universe: 'exforce',
    origin: 'Humanity',
    color: 0x5a9cf2,
    emblem: [
      ['M1 34C5.6499999999999995 28 11.85 28 16.5 34C21.15 28 27.35 28 32 34C36.65 28 42.85 28 47.5 34C52.15 28 58.35 28 63 34L63 40.5C58.35 34.5 52.15 34.5 47.5 40.5L47.5 40.5C42.85 34.5 36.65 34.5 32 40.5L32 40.5C27.35 34.5 21.15 34.5 16.5 40.5L16.5 40.5C11.85 34.5 5.6499999999999995 34.5 1 40.5Z', 'half'],
      ['M26 17L38 17L38 55L26 55Z', 'cut'],
      ['M29 14L35 14L35 56L29 56Z'],
      ['M24.5 9C24.5 4.9 27.9 1.5 32 1.5C36.1 1.5 39.5 4.9 39.5 9C39.5 13.1 36.1 16.5 32 16.5C27.9 16.5 24.5 13.1 24.5 9ZM29 9C29 7.3 30.3 6 32 6C33.7 6 35 7.3 35 9C35 10.7 33.7 12 32 12C30.3 12 29 10.7 29 9Z'],
      ['M21 19L43 19Q45 19 45 21L45 22.5Q45 24.5 43 24.5L21 24.5Q19 24.5 19 22.5L19 21Q19 19 21 19Z'],
      ['M5 38L20 40L16 44C19 50 24 53 29 53L35 53C40 53 45 50 48 44L44 40L59 38L58 53L54 49C49 57 41 61 32 62C23 61 15 57 10 49L6 53Z'],
    ],
    article: {
      book: 11,
      summary:
        'Humanity’s first star fleet. It was not built. It was swapped, borrowed, stolen and then given sensible names.',
      aliases: ['UN Navy', 'UNN', 'UNS', 'First Fleet'],
      facts: [
        { label: 'First strength', value: 42, unit: 'ships', tier: 'measured' },
        { label: 'Later strength', value: 65, unit: 'ships', tier: 'wiki', book: 12 },
        { label: 'Commander', value: 'Admiral Zhao', tier: 'wiki' },
        { label: 'Home base', value: 'FOB Jaguar on Jiayuguan', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'Off the second-hand shelf',
          text: [
            'The Jeraptha had old warships gathering dust. Humanity had technology to trade. The deal brought 29 warships, six assault transports with their dropships, four star carriers, three support ships and a floating service platform.',
            'Every hull was past its best, and every one had been laid out for a crew with four legs and two antennas.',
          ],
        },
        {
          title: 'A base with good weather',
          text: [
            'The fleet lives at Jiayuguan, some 70,000 light years from Earth, where the galaxy thins out into nothing. Its first name was Club Skippy, because the Pirates went there on holiday. Few navies can say that about their main base.',
          ],
        },
        {
          title: 'How the fleet grew',
          book: 12,
          text: [
            'The refit was finished at Ragnar Anchorage, an empty Maxolhx station deep in Rindhalu space. Zhao then split the fleet, kept the 1st and gave the 2nd to Admiral Chatterji.',
            'New ships came by less regular ways. Joe Bishop borrowed two Jeraptha star carriers whose owners had not offered them, with five Ruhar transports still attached. The Jeraptha Ethics and Compliance Office then delivered fifteen warships it had stolen from its own side. The count reached eight star carriers, 44 warships, ten transports and three tenders.',
          ],
        },
        {
          title: 'The naming rule',
          text: [
            'Ships are named after rivers. The rule holds for most carriers and cruisers, slips at the assault carriers, which are bays and a sea, and gives up at the destroyers, which are mostly cities. The support ships are Mario, Marvin and Milo. No source says why.',
          ],
        },
        {
          title: 'The 3rd Fleet',
          book: 16,
          text: [
            'Fourteen battlecruisers of the Courageous class are known by name. The United States, France, China and Britain named three each, and the United Nations named two. The wiki gives neither their size nor their builder.',
          ],
        },
        {
          title: 'Losses',
          book: 16,
          text: ['Two destroyers, Lyon and Harbin, are listed as destroyed. The wiki does not say where.'],
        },
      ],
      named: {
        title: 'Ships',
        list: [
          { name: 'UNS Ganges', note: 'Star carrier' },
          { name: 'UNS Mississippi', note: 'Star carrier' },
          { name: 'UNS Rhine', note: 'Star carrier' },
          { name: 'UNS Yangtze', note: 'Star carrier' },
          { name: 'UNS High Roller', note: 'Star carrier, taken from her Jeraptha owners', book: 12 },
          { name: 'UNS Let It Ride', note: 'Star carrier, taken from her Jeraptha owners', book: 12 },
          { name: 'UNS Fal Desai', also: ['CV-71'], note: 'Star carrier, once the Sure Thing', book: 15, id: 'sure-thing' },
          { name: 'UNS Adriatic Sea', note: 'Assault carrier, once the Double Down' },
          { name: 'UNS Chesapeake Bay', note: 'Assault carrier' },
          { name: 'UNS Hudson Bay', also: ['CV-03'], note: 'Assault carrier' },
          { name: 'UNS Atlantic', note: 'Battleship' },
          { name: 'UNS Pacific', note: 'Battleship' },
          { name: 'UNS Amazon', also: ['CC-03'], note: 'Battlecruiser' },
          { name: 'UNS Loire', note: 'Battlecruiser' },
          { name: 'UNS Thames', note: 'Battlecruiser' },
          { name: 'UNS Volga', note: 'Battlecruiser' },
          { name: 'UNS Congo', note: 'Heavy cruiser' },
          { name: 'UNS Danube', note: 'Heavy cruiser' },
          { name: 'UNS Huang-He', note: 'Heavy cruiser' },
          { name: 'UNS Indus', note: 'Heavy cruiser' },
          { name: 'UNS Ishikari', note: 'Heavy cruiser' },
          { name: 'UNS Murray-Darling', also: ['Murray'], note: 'Heavy cruiser' },
          { name: 'UNS Nile', note: 'Heavy cruiser' },
          { name: 'UNS Orinoco', note: 'Heavy cruiser' },
          { name: 'UNS Yukon', note: 'Heavy cruiser' },
          { name: 'UNS Boston', also: ['DD-07'], note: 'Destroyer, refitted Ante-Up class', id: 'uns-boston' },
          { name: 'UNS Bremen', note: 'Destroyer' },
          { name: 'UNS Chicago', note: 'Destroyer' },
          { name: 'UNS Cordova', note: 'Destroyer' },
          { name: 'UNS Harbin', note: 'Destroyer' },
          { name: 'UNS Jakarta', note: 'Destroyer' },
          { name: 'UNS Janai', note: 'Destroyer' },
          { name: 'UNS Lyon', note: 'Destroyer' },
          { name: 'UNS Manchester', note: 'Destroyer' },
          { name: 'UNS Marseille', note: 'Destroyer' },
          { name: 'UNS Mombasa', note: 'Destroyer' },
          { name: 'UNS Osaka', note: 'Destroyer' },
          { name: 'UNS Sao Paulo', note: 'Destroyer' },
          { name: 'UNS Wheng Jao', note: 'Destroyer' },
          { name: 'UNS Mario', note: 'Support ship' },
          { name: 'UNS Marvin', note: 'Support ship' },
          { name: 'UNS Milo', note: 'Support ship' },
          { name: 'UNS Constellation', note: 'Courageous class battlecruiser, United States', book: 16 },
          { name: 'UNS Freedom', note: 'Courageous class battlecruiser, United States', book: 16 },
          { name: 'UNS Independence', note: 'Courageous class battlecruiser, United States', book: 16 },
          { name: 'UNS Liberté', note: 'Courageous class battlecruiser, France', book: 16 },
          { name: 'UNS Republique', note: 'Courageous class battlecruiser, France', book: 16 },
          { name: 'UNS Vérité', note: 'Courageous class battlecruiser, France', book: 16 },
          { name: 'UNS Courageous', also: ['Qianghan'], note: 'Courageous class battlecruiser, China', book: 16 },
          { name: 'UNS Dauntless', also: ['Dawuwei'], note: 'Courageous class battlecruiser, China', book: 16 },
          { name: 'UNS Intrepid', also: ['Yonggan'], note: 'Courageous class battlecruiser, China', book: 16 },
          { name: 'UNS Furious', note: 'Courageous class battlecruiser, Britain', book: 16 },
          { name: 'UNS Glorious', note: 'Courageous class battlecruiser, Britain', book: 16 },
          { name: 'UNS Vanguard', note: 'Courageous class battlecruiser, Britain', book: 16 },
          { name: 'UNS Defiant', note: 'Courageous class battlecruiser, United Nations', book: 16 },
          { name: 'UNS Valiante', note: 'Courageous class battlecruiser, United Nations', book: 16 },
        ],
      },
      links: [
        { to: 'species/human', as: 'part of' },
        { to: 'org/unef', as: 'serves with' },
        { to: 'species/jeraptha', as: 'see also', note: 'Sold it the first ships' },
        { to: 'org/eco', as: 'see also', note: 'Supplied fifteen more, no receipt', book: 12 },
      ],
      sources: [exforceWiki('United_Nations_Navy'), exforceWiki('Club_Skippy'), exforceWiki('The_Sure_Thing')],
    },
  },
  {
    id: 'org/pirates',
    name: 'Merry Band of Pirates',
    kind: 'Crew',
    universe: 'exforce',
    origin: 'Humanity',
    color: 0xffd27a,
    emblem: [
      ['M12.1 19.9L55.7 48.2L51.9 54.1L8.3 25.8Z'],
      ['M8.5 17C9.9 14.9 12.8 14.3 14.9 15.6C17 17 17.6 19.9 16.2 22C14.9 24.1 12 24.7 9.9 23.3C7.8 22 7.2 19.1 8.5 17Z'],
      ['M4.2 23.7C5.5 21.6 8.4 21 10.5 22.3C12.6 23.7 13.2 26.6 11.9 28.7C10.5 30.8 7.6 31.4 5.5 30.1C3.4 28.7 2.8 25.8 4.2 23.7Z'],
      ['M52.1 45.3C53.5 43.2 56.4 42.6 58.5 43.9C60.6 45.3 61.2 48.2 59.8 50.3C58.5 52.4 55.6 53 53.5 51.7C51.4 50.3 50.8 47.4 52.1 45.3Z'],
      ['M47.8 52C49.1 49.9 52 49.3 54.1 50.7C56.2 52 56.8 54.9 55.5 57C54.1 59.1 51.2 59.7 49.1 58.4C47 57 46.4 54.1 47.8 52Z'],
      ['M8.3 48.2L51.9 19.9L55.7 25.8L12.1 54.1Z'],
      ['M4.2 50.3C2.8 48.2 3.4 45.3 5.5 43.9C7.6 42.6 10.5 43.2 11.9 45.3C13.2 47.4 12.6 50.3 10.5 51.7C8.4 53 5.5 52.4 4.2 50.3Z'],
      ['M8.5 57C7.2 54.9 7.8 52 9.9 50.7C12 49.3 14.9 49.9 16.2 52C17.6 54.1 17 57 14.9 58.4C12.8 59.7 9.9 59.1 8.5 57Z'],
      ['M47.8 22C46.4 19.9 47 17 49.1 15.6C51.2 14.3 54.1 14.9 55.5 17C56.8 19.1 56.2 22 54.1 23.3C52 24.7 49.1 24.1 47.8 22Z'],
      ['M52.1 28.7C50.8 26.6 51.4 23.7 53.5 22.3C55.6 21 58.5 21.6 59.8 23.7C61.2 25.8 60.6 28.7 58.5 30.1C56.4 31.4 53.5 30.8 52.1 28.7Z'],
      ['M15.7 6.7C15.7 -3.8 48.4 -3.8 48.4 6.7L48.4 57C48.4 68.7 15.7 68.7 15.7 57Z', 'cut'],
      ['M18 10C18 1 46 1 46 10L46 53C46 63 18 63 18 53Z'],
      ['M18 9.5C20 16.5 44 16.5 46 9.5L46 13C44 19.8 20 19.8 18 13Z', 'cut'],
      ['M31 8.6C31 7.5 33.2 6.6 36 6.6C38.8 6.6 41 7.5 41 8.6C41 9.7 38.8 10.6 36 10.6C33.2 10.6 31 9.7 31 8.6Z', 'cut'],
      ['M20 30C20 26.6 22.4 23.8 25.4 23.8C28.4 23.8 30.8 26.6 30.8 30C30.8 33.4 28.4 36.2 25.4 36.2C22.4 36.2 20 33.4 20 30ZM33.2 30C33.2 26.6 35.6 23.8 38.6 23.8C41.6 23.8 44 26.6 44 30C44 33.4 41.6 36.2 38.6 36.2C35.6 36.2 33.2 33.4 33.2 30Z', 'cut'],
      ['M32 36L35.6 43L28.4 43Z', 'cut'],
      ['M24.2 47L27.4 47L27.4 56L24.2 56ZM30.4 47L33.6 47L33.6 57L30.4 57ZM36.6 47L39.8 47L39.8 56L36.6 56Z', 'cut'],
    ],
    article: {
      summary:
        'Soldiers from five nations, a starship that is not theirs, and an ancient mind the size and shape of a beer can. They are the reason Earth is still there.',
      aliases: ['Pirates', 'MBoP', 'Crew of the Flying Dutchman'],
      facts: [
        { label: 'Commander', value: 'Joseph Bishop', tier: 'wiki' },
        { label: 'First crew', value: 'About two dozen', tier: 'wiki', book: 1 },
        { label: 'Second voyage', value: 70, unit: 'people, about', tier: 'wiki', book: 2 },
      ],
      sections: [
        {
          title: 'Three thefts',
          book: 1,
          text: [
            'It began with a jailbreak on Paradise: Joe Bishop, Margaret Adams, Fal Desai, Chang Kong and a talking can named Skippy. They picked up twenty volunteers and took a Kristang frigate. They used the frigate to take a Thuranin star carrier. They used the star carrier to take back Earth.',
            'All of that took about two months.',
          ],
        },
        {
          title: 'The deal',
          book: 1,
          text: [
            'Skippy is an AI left by the Elders, and he wants to find others like himself. The humans carry him about, since he cannot walk. In return he keeps the galaxy’s bullies away from Earth and tells the crew every day that they are monkeys.',
          ],
        },
        {
          title: 'Somebody else did it',
          book: 8,
          text: [
            'If the great powers learned that humans fly a starship, Earth would not last a week. So whatever the Pirates do, another must have done it. They made the Kristang clans blame each other and got a civil war. They robbed the Maxolhx and left clues that pointed at the Bosphuraq.',
            'Most of the plans come from Bishop. They sound foolish, and then Skippy checks the physics and goes quiet.',
          ],
        },
        {
          title: 'Ships',
          book: 8,
          text: [
            'The Flying Dutchman has been broken so often that she is now in her fourth version, with parts from several navies. Valkyrie, the warship, was put together from pieces of Maxolhx cruisers that Skippy had cut up with a wormhole.',
          ],
        },
        {
          title: 'The price',
          book: 8,
          text: [
            'The jokes cover a long list. Yu Qishan died taking the very first ship. Fal Desai and Renee Giraud, two of the originals, were killed on the raid for Valkyrie’s power units, and Adams and Jeremy Smythe were badly hurt. The crew names ships after its dead.',
          ],
        },
      ],
      links: [
        { to: 'species/human', as: 'part of' },
        { to: 'org/unef', as: 'comes from', note: 'Its first members were all soldiers of the force' },
      ],
      sources: [exforceWiki('Skippy'), exforceWiki('The_Flying_Dutchman'), exforceWiki('Valkyrie'), exforceWiki('Timeline'), factions],
    },
  },
  {
    id: 'org/mavericks',
    name: 'Mavericks',
    kind: 'Unit',
    universe: 'exforce',
    origin: 'Humanity',
    color: 0xf29a5c,
    emblem: [
      ['M22 27C10 28 2 20 4 5C9 14 15 17 24 16ZM42 27C54 28 62 20 60 5C55 14 49 17 40 16Z'],
      ['M21 16C28 13 36 13 43 16L45 31L40 45L40 55C36 61 28 61 24 55L24 45L19 31Z'],
      ['M20 30L5 31C8 38 14 40 21 37ZM44 30L59 31C56 38 50 40 43 37Z', 'half'],
      ['M23 29L30 33L25 35ZM41 29L34 33L39 35Z', 'cut'],
      ['M26.6 54C26.6 52.7 27.5 51.6 28.5 51.6C29.5 51.6 30.4 52.7 30.4 54C30.4 55.3 29.5 56.4 28.5 56.4C27.5 56.4 26.6 55.3 26.6 54ZM33.6 54C33.6 52.7 34.5 51.6 35.5 51.6C36.5 51.6 37.4 52.7 37.4 54C37.4 55.3 36.5 56.4 35.5 56.4C34.5 56.4 33.6 55.3 33.6 54Z', 'cut'],
    ],
    article: {
      book: 6,
      summary:
        'Emily Perkins’s small team from Paradise. They are sent on training exercises, and training exercises keep turning into battles.',
      facts: [
        { label: 'Leader', value: 'Emily Perkins', tier: 'wiki' },
        { label: 'Named', value: 'After winning an exercise the other side cheated in', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'From farm to orbit',
          text: [
            'They first worked together on Paradise, digging up giant guns that the Kristang had buried there, on the word of a helper they knew only as Emby.',
            'Then the Ruhar lent them a retired destroyer, the Ruh Tostella, to practise on. The Bosphuraq attacked, the last adult Ruhar aboard handed Perkins the ship, and she brought a crew of cadets home. The humans called the destroyer the Toaster.',
          ],
        },
        {
          title: 'Trouble by post',
          book: 10,
          text: [
            'Each of their successes gave the great powers a new reason to look at Paradise. The Pirates spent years quietly cleaning up after them, and when the two crews finally met, Joe Bishop had a list.',
          ],
        },
      ],
      named: {
        title: 'The team',
        list: [
          { name: 'Emily Perkins', note: 'Leader' },
          { name: 'Irene Striebich', note: 'Pilot' },
          { name: 'Derek Bonsu', note: 'Pilot' },
          { name: 'Jesse Colter', note: 'Soldier' },
          { name: 'Dave Czajka', note: 'Soldier, later a contractor' },
          { name: 'Shauna Jarrett', note: 'Soldier' },
          { name: 'Nert Dandurff', note: 'Ruhar cadet' },
          { name: 'Krok-aus-tal Jates', note: 'Verd-kris soldier' },
        ],
      },
      links: [
        { to: 'org/unef', as: 'part of' },
        { to: 'org/alien-legion', as: 'part of', book: 8.5 },
        { to: 'species/ruhar', as: 'serves with' },
        { to: 'ruhar-destroyer', as: 'see also', note: 'The Toaster was one' },
      ],
      sources: [exforceWiki('Timeline'), exforceWiki('Alien_Legion'), exforceWiki('The_Tostella'), factions],
    },
  },
  {
    id: 'org/task-force-black',
    name: 'Task Force Black',
    kind: 'Unit',
    universe: 'exforce',
    origin: 'Humanity',
    color: 0xa9b7cc,
    emblem: [
      ['M3 32C3 16 16 3 32 3C48 3 61 16 61 32C61 48 48 61 32 61C16 61 3 48 3 32Z'],
      ['M11.5 29C11.5 15.5 22.5 4.5 36 4.5C49.5 4.5 60.5 15.5 60.5 29C60.5 42.5 49.5 53.5 36 53.5C22.5 53.5 11.5 42.5 11.5 29Z', 'cut'],
      ['M37 5L42 15L41 36L33 36L32 15Z'],
      ['M26 36L48 36L48 41L26 41Z'],
      ['M34.5 41L39.5 41L39.5 52L34.5 52Z'],
    ],
    article: {
      book: 15,
      summary:
        'The United Nations Special Mission Group, under Joseph Bishop. The fan wiki gives its name and its commander and not one word more, which for a secret unit is good work.',
      aliases: ['UN Special Mission Group', 'Special Mission Group'],
      facts: [{ label: 'Commander', value: 'Major General Joseph Bishop', tier: 'wiki' }],
      links: [
        { to: 'species/human', as: 'part of' },
        { to: 'org/pirates', as: 'see also', note: 'The same commander' },
      ],
      sources: [factions],
    },
  },
  {
    id: 'org/keepers',
    name: 'Keepers of the Faith',
    kind: 'Faction',
    universe: 'exforce',
    origin: 'Humanity',
    color: 0xc58a8a,
    emblem: [
      ['M14 30L14 21C14 10 22 3 32 3C42 3 50 10 50 21L50 30L42 30L42 21C42 15 38 11 32 11C26 11 22 15 22 21L22 30Z'],
      ['M14 27L50 27Q56 27 56 33L56 55Q56 61 50 61L14 61Q8 61 8 55L8 33Q8 27 14 27Z'],
      ['M32 57C19 49 17 43 18 38C19 32 27 31 32 38C37 31 45 32 46 38C47 43 45 49 32 57Z', 'cut'],
    ],
    article: {
      book: 3,
      summary:
        'Humans who stayed loyal to the Kristang after everyone else had seen what the Kristang were. It was the last thing they were allowed to choose.',
      aliases: ['Keepers'],
      sections: [
        {
          title: 'Loyal to the end',
          text: [
            'When the Ruhar retook Paradise, most of the human army laid down its arms. The Keepers would not. They had sworn to serve the Kristang, and they meant it.',
            'Neither the Ruhar nor the other humans wanted them on the planet. The Kristang came and took away all who wished to go.',
          ],
        },
        {
          title: 'What happened to them',
          book: 6,
          text: [
            'Most were sold to the clans, as slaves or as game to hunt. Others were kept on Camp Alpha for research into biological weapons, and some were infected and sent back towards Paradise as carriers. The Pirates caught them in time, and used them to make the vaccine.',
          ],
        },
        {
          title: 'The last large group',
          book: 15,
          text: ['The biggest group still alive was held on a world of the Death Stalkers clan.'],
        },
      ],
      links: [
        { to: 'org/unef', as: 'comes from' },
        { to: 'species/human', as: 'part of' },
        { to: 'species/kristang', as: 'serves with' },
        { to: 'org/clan-death-stalkers', as: 'see also', note: 'Holds the last large group', book: 15 },
      ],
      sources: [exforceWiki('Keepers_of_the_Faith'), exforceWiki('Kristang'), exforceWiki('Timeline')],
    },
  },
  {
    id: 'org/alien-legion',
    name: 'Alien Legion',
    kind: 'Unit',
    universe: 'exforce',
    origin: 'Humans and Verd-kris',
    color: 0x9fd06a,
    emblem: [
      ['M30.74944729826153 39.93146052744739L30.24944729826153 8.931460527447394C30.15897519449209 3.322190093742175 21.66008059796903 3.4592690388473875 21.75055270173847 9.068539472552606L22.25055270173847 40.06853947255261Z'],
      ['M21.04421508771179 39.32596415204804L17.04421508771179 15.325964152048035C16.154487768415198 9.987600236268474 8.066057592991617 11.335671932172405 8.95578491228821 16.674035847951966L12.95578491228821 40.67403584795196Z'],
      ['M20.939213778509952 49.28687958906774L8.939213778509952 36.28687958906774C5.357894836079364 32.407117401434604 -0.5205327209405395 37.83335822329913 3.0607862214900483 41.71312041093226L15.060786221490048 54.71312041093226Z'],
      ['M12.5 38L30.7 36L30.7 61L24 61C17 58 13 52 12.5 44Z'],
      ['M34.5 14C35 8 39 4 45 2C42 8 43 12 43 18L43 34L46 34L49 20C50 15 54 12 60 11C57 15 57 19 57 24L53 40C54 50 48 58 41 61L34.5 61Z', 'half'],
    ],
    article: {
      book: 8.5,
      summary:
        'Humans and Verd-kris in one army, sent by the Ruhar to do the jobs the Ruhar would rather not. They are not mercenaries, though the difference can be hard to see from the ground.',
      facts: [
        { label: 'Idea', value: 'Emily Perkins', tier: 'wiki' },
        { label: 'Human commander', value: 'Major General Jeff Ross', tier: 'wiki' },
        { label: 'Verd-kris commander', value: 'Emmit Zaring', tier: 'wiki' },
        { label: 'Motto', value: 'Anytime. Anywhere. Any fight.', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'An army looking for work',
          text: [
            'The human force on Paradise was falling apart. It had weapons, training and nothing to do but farm. Perkins wanted to show the Ruhar that humans were worth having around, so she proposed something like the French Foreign Legion, with aliens in it.',
            'The other half came from the Verd-kris, Kristang who had rejected the warrior caste long ago and lived under Ruhar rule. They had a grudge and millions of possible recruits. That number is what frightened people. The old balance between Ruhar and Kristang rested on nobody ever arming them.',
          ],
        },
        {
          title: 'Fresno',
          text: [
            'The first test was the planet Feznako, which every human calls Fresno. The Legion covered the Ruhar as they left it. A Ruhar contractor tried to sabotage the mission, and the Kristang threw everything they had at its headquarters. The Legion won, which nobody had planned for.',
          ],
        },
        {
          title: 'Hired out',
          book: 9.5,
          text: [
            'Next it helped a band of Kristang outcasts, the Achakai, take the world Stiglord from the Wurgalan. Humans call the place Squidworld and do not wish to go back.',
            'Then the Swift Arrow clan hired it to take Tohmaran from the Bright Claws. Two Maxolhx heavy cruisers turned up. The Ruhar support ships left, and the Mavericks were told to give themselves up.',
          ],
        },
        {
          title: 'Sent home',
          book: 11,
          text: [
            'The Rindhalu ordered their whole coalition to break off contact with humans, and the Legion was dissolved. The human troops went back to Paradise and the Verd-kris to their own worlds. Ross and the Mavericks did not go.',
          ],
        },
        {
          title: 'Called back',
          book: 12,
          text: [
            'It did not stay dissolved. The human navy’s First Fleet fetched Verd-kris from the worlds Kasternul and Rentenoh, and the Legion began again.',
          ],
        },
      ],
      links: [
        { to: 'species/human', as: 'part of' },
        { to: 'species/verd-kris', as: 'part of' },
        { to: 'species/ruhar', as: 'serves with', note: 'Under Ruhar command' },
        { to: 'org/unef', as: 'comes from' },
        { to: 'org/un-navy', as: 'serves with', book: 12 },
      ],
      sources: [exforceWiki('Alien_Legion'), exforceWiki('Verd-kris'), exforceWiki('Timeline')],
    },
  },
];
