import type { Organisation } from '../../encyclopedia/organisation';
import { exforceWiki } from '../../encyclopedia/page';

// The clans share one rough way of drawing, as if hacked out with a claw. Each
// sign is the picture in the clan's name.
const kristang = exforceWiki('Kristang');
const factions = exforceWiki('Factions_/_Groups');
const timeline = exforceWiki('Timeline');

export const organisations: Organisation[] = [
  {
    id: 'org/kristang-clans',
    name: 'Kristang clans',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xff5a3c,
    emblem: [
      ['M19 4L26.1 3.2L37 2L40 7.3L41.1 12.3L40.8 17.4L37.2 22.5L32 27L32.6 20.3L30.7 14.1L25.8 8.8ZM54.6 11L58.8 19.5L62.1 27.5L58 32.1L53.9 34.6L48.3 35.5L42.6 34.3L36.8 30.5L42.9 29.4L48.5 24.7L52.2 18.8ZM59 47L53.8 51.3L45.6 59.2L39.7 56.8L36.1 53.7L33.7 48.6L33.1 42.9L34.9 36L38.4 41.7L43.8 45.6L51 47.1ZM26.1 62.3L18.1 57.8L10.3 53.3L10.3 47.6L12.8 42.2L16.8 38.5L22 36.5L29.1 36L24.5 40.7L23 47.5L23.9 54.6ZM1.4 35.7L3.3 24.4L5 18L10.4 16.4L16 17.1L20.6 19.2L24.6 23.9L27.2 30.5L21.4 28L14.6 28.3L7.7 31.1Z'],
    ],
    article: {
      summary:
        'One people, thirteen known clans, and a very long list of grudges. The Kristang are at war with the Ruhar whenever they can spare the time from each other.',
      aliases: ['Kristang clan system', 'Warrior caste', 'Civilian caste'],
      facts: [
        { label: 'Clans known by name', value: 13, tier: 'measured' },
        { label: 'Ruled by', value: 'The warrior caste', tier: 'wiki' },
        { label: 'Ruled from outside by', value: 'The Thuranin', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'What a clan is',
          text: [
            'A clan holds planets, warships and everyone who lives between them. It makes its own treaties and breaks them. Trade is by barter, and anything will do: a secret, a machine, the use of a wormhole, a whole world.',
            'Even people can be let out for hire. The White Wind clan had the claim on Earth, and it rented Earth’s soldiers to the Swift Arrow.',
          ],
        },
        {
          title: 'Two castes',
          text: [
            'Warriors rule. The civilian caste is everybody else: women, children and any man without a fighting job. They work, and they are not asked.',
            'It was not always like this. Long ago the clans were led by women, and after a nuclear war they had sense enough to keep the warriors in the back seat. Then the Thuranin came, wanted soldiers and put the warriors on top. The males were bred to be larger and stronger. The females were bred to be small and quiet. The Verd-kris are the ones who refused.',
            'There is one more rule from above. A commander who fails is put to death, so very few of them learn from a mistake.',
          ],
        },
        {
          title: 'The great and the small',
          text: [
            'Three clans tower over the rest: Black Trees, Fire Dragon and a third. The wiki’s page on the Kristang says the third is Spike Tail. Its time line says Swift Arrow. The smaller clans live by picking a big friend and watching for a bigger one.',
          ],
        },
        {
          title: 'The civil war',
          book: 4,
          text: [
            'The Fire Dragon clan was about to buy a ride to Earth, and that had to be stopped. So the Merry Band of Pirates landed on Kobamik, where the great clans live side by side, attacked them, and let each believe that another had done it. It took one push. The war went on for years, and planets changed hands in it long after everyone had forgotten the first shot.',
          ],
        },
      ],
      links: [
        { to: 'species/kristang', as: 'part of' },
        { to: 'org/pirates', as: 'see also', note: 'Started the war, and is not sorry', book: 4 },
      ],
      sources: [kristang, factions, timeline],
    },
  },
  {
    id: 'org/clan-black-trees',
    name: 'Black Trees',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xa49a86,
    emblem: [
      ['M14 60.1L13.5 51.6L13 43.1L12.5 34.6L12 26L10 26L9 34.4L8 42.9L7 51.4L6 59.9Z', 'half'],
      ['M13.1 42.6L8.5 37L3.8 31.4L2.2 32.6L5.5 39L8.9 45.4Z', 'half'],
      ['M58 59.9L57 50.9L56 41.9L55 33L54 24L52 24L51.5 33L51 42.1L50.5 51.1L50 60.1Z', 'half'],
      ['M55.1 43.4L58.5 37L61.8 30.6L60.2 29.4L55.5 35L50.9 40.6Z', 'half'],
      ['M38.5 60.8L37.5 51.1L36.5 41.5L35.5 32.1L35.2 22.2L34.8 12.2L34.5 2.1L31.5 1.9L29.8 11.8L28.2 21.8L26.5 31.9L26.2 41.8L25.8 51.5L25.5 61.2L32.2 60.4Z'],
      ['M34 37.3L28.4 31.6L22.7 25.9L17.4 20.9L16.3 14.9L15 7.9L13 8.1L12.7 15.1L12.6 23.1L17.9 30.1L23 36.4L28 42.7Z'],
      ['M35.8 34.8L42.5 27.5L46.3 23L49.6 19.6L50.5 11.4L51 4.2L49 3.8L46.5 10.6L44.4 16.4L37.5 22.5L30.2 29.2Z'],
      ['M34.5 49.6L41.9 44.8L48.8 39.8L56.2 37L55.8 35L47.2 36.2L39.1 40.2L31.5 44.4Z'],
      ['M21.2 25.8L14.3 23L7.5 20.1L6.5 21.9L12.7 26L18.8 30.2Z'],
    ],
    article: {
      summary:
        'One of the three great Kristang clans. Its name comes from an old test: a youth who came through the trial of the black trees was a warrior.',
      aliases: ['Black Trees clan'],
      sections: [
        {
          title: 'The guns they left behind',
          book: 3,
          text: [
            'The Black Trees held Paradise until the Ruhar took it from them. They had buried a set of giant maser cannons in the ground first. Nobody else knew, and the cannons were later used against another Kristang fleet.',
          ],
        },
        {
          title: 'Kobamik',
          book: 4,
          text: ['The clan is strong on Kobamik, which made it one of the targets when the Pirates set out to start a civil war.'],
        },
      ],
      links: [{ to: 'org/kristang-clans', as: 'part of' }],
      sources: [kristang, timeline],
    },
  },
  {
    id: 'org/clan-blood-fang',
    name: 'Blood Fang',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xf03c36,
    emblem: [
      ['M15 3L22.2 2.5L33.8 3.7L38.8 3.1L50 3L51 9.2L51.2 15.7L50 22.2L48 28.7L45.6 33.6L41.3 39L35.3 44.1L29 49L28.3 44.3L26.9 38.6L25.4 32.1L22.5 25.1L20.5 17.5L17.9 10.4Z'],
      ['M27 49L30.9 54L32.1 57.9L31.1 60.9L27 62L23.1 60.8L21.7 57.9L23 53.8Z'],
      ['M39 8L44 9L40 27L37 25Z', 'cut'],
    ],
    article: {
      summary: 'A Kristang clan with patience. It is the owner of the transport Ice Cold Dagger to the Heart.',
      aliases: ['Blood Fang clan'],
      sections: [
        {
          title: 'The long sleep',
          book: 7.5,
          text: [
            'The Blood Fang planned to betray the White Wind and take Earth for themselves. A shipload of them slept for years in orbit around Pluto and waited for the right day. The mercenaries they had brought along woke first and killed them all.',
          ],
        },
      ],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'org/clan-white-wind', as: 'enemy of', note: 'In secret', book: 7.5 },
        { to: 'org/achakai', as: 'see also', note: 'Hired them once', book: 7.5 },
        { to: 'kristang-transport', as: 'see also', note: 'The Dagger is one' },
      ],
      sources: [kristang, exforceWiki('The_Dagger')],
    },
  },
  {
    id: 'org/clan-bright-claws',
    name: 'Bright Claws',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xffd868,
    emblem: [
      ['M17 12.2L17.2 20.6L16.1 28.3L13.9 35.6L12.3 43.5L9.2 51.6L4.6 59.7L5.4 60.3L12.7 54.1L19 47.1L24.3 39.4L26.6 30.3L27.5 21L27 11.8Z'],
      ['M31 20.1L31.1 29L29.5 36.8L27.4 44.6L24.5 53.1L19.6 61.7L20.4 62.3L28.5 56L35.4 48.7L39.9 39.7L41.4 29.7L41 19.9Z'],
      ['M45 28.2L45.4 35.9L44.3 42.3L42.7 48.6L40.2 55.2L35.7 61.6L36.3 62.4L43.6 58.3L49.8 52.6L53.9 45.1L55.4 36.4L55 27.8Z'],
      ['M48 1L51 10L62 13L51 16.5L48 26L44.5 16.5L34 13L44.5 10Z'],
    ],
    article: {
      summary: 'A Kristang clan that holds the planet Tohmaran and has to keep proving it.',
      aliases: ['Bright Claws clan'],
      sections: [
        {
          title: 'Tohmaran',
          book: 10,
          text: [
            'During the civil war the Swift Arrow saw that the Bright Claws were weak, and hired the Alien Legion to take the planet from them. Two Maxolhx cruisers put an end to that. The Bright Claws kept their world without having to win.',
          ],
        },
      ],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'org/clan-swift-arrow', as: 'enemy of' },
      ],
      sources: [kristang, exforceWiki('Alien_Legion')],
    },
  },
  {
    id: 'org/clan-death-stalkers',
    name: 'Death Stalkers',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xb7c26c,
    emblem: [
      ['M29.8 29.6L20.3 26.6L13.5 25.3L9.4 24.1L6.2 29.2L3.2 33.4L4.8 34.6L10.6 27.9L18.7 31.4L28.2 34.4Z'],
      ['M29 34.5L20 34.5L10 35.3L5.8 41.4L4.2 45.4L5.8 46.6L12 38.7L20 39.5L29 39.5Z'],
      ['M29.1 39.7L21.6 42.7L13.6 46.6L12.1 50.3L10.1 56.6L11.9 57.4L16.4 49.4L23.4 47.3L30.9 44.3Z'],
      ['M35.8 34.4L45.3 31.4L53.4 27.9L59.2 34.6L60.8 33.4L58.1 30L54.6 24.1L49 25.4L43.7 26.6L34.2 29.6Z'],
      ['M35 39.5L43.5 39.5L52 39.5L52 34.5L43.5 34.5L35 34.5Z'],
      ['M26 20L38 20L42 32L39.9 36.8L37 45L27 45L23.8 37L22 32Z'],
      ['M27.4 44.9L31.4 53.7L38.9 60.4L48.4 62.2L56.8 57.1L57.8 47.4L51.4 42.6L50.6 43.4L53.9 48.4L51.2 52.9L47.4 54.2L43.3 52.6L39.2 48.4L36.6 41.1Z'],
      ['M28.7 20.5L22.7 16.5L16.7 12.5L13.3 17.5L19.3 21.5L25.3 25.5Z'],
      ['M38.7 25.5L44.7 21.5L50.7 17.5L47.3 12.5L41.3 16.5L35.3 20.5Z'],
      ['M20 17L13.4 16.2L9.2 13.3L7.6 8.2L9 2L12.2 7.6L16 9L22 3L24 10.9ZM44 17L50.6 16.2L54.8 13.3L56.4 8.2L55 2L51.8 7.6L48 9L42 3L40 10.9Z'],
    ],
    article: {
      summary:
        'A small, independent Kristang clan, loosely allied with the Black Trees. Its word is good for exactly as long as nobody makes a better offer.',
      aliases: ['Death Stalkers clan'],
      sections: [
        {
          title: 'The collectors',
          book: 15,
          text: [
            'The clan bought, traded and stole human slaves until it had the only large group of them left in captivity. They are Keepers of the Faith, held on a planet of its own.',
          ],
        },
      ],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'org/clan-black-trees', as: 'ally of', note: 'For now' },
      ],
      sources: [kristang],
    },
  },
  {
    id: 'org/clan-fire-dragon',
    name: 'Fire Dragon',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xff7d26,
    emblem: [
      ['M32 1L35.7 7.8L39 16L47 7L49 20L61 12L59.3 22L57 30L62 40L50 45L45.1 54.5L42 60L32 63L22 60L18.5 54.5L14 45L2 40L7 30L5.3 20.2L3 12L15 20L17 7L25 16L27.9 9.5Z'],
      ['M12 28L28 36L26 42L16 38ZM52 28L36 36L38 42L48 38Z', 'cut'],
      ['M25 51L29.5 49L29 56ZM39 51L34.5 49L35 56Z', 'cut'],
    ],
    article: {
      summary: 'One of the three great Kristang clans, rich enough to bargain with whole planets.',
      aliases: ['Fire Dragons', 'Fire Dragon clan'],
      sections: [
        {
          title: 'The price of a ride',
          book: 4,
          text: [
            'The clan wanted to fetch the White Wind leaders from Earth and offered the Ruhar a planet or a wormhole for the trip. The Pirates could not let anyone make that trip. Kobamik, where the clan is strong, was soon at war, and two of its leaders were still trying to get out.',
          ],
        },
        {
          title: 'The camp on Rikers',
          book: 9,
          text: [
            'Together with the Thuranin, the clan used about 180 kidnapped humans, most of them children, to develop a biological weapon. The Pirates brought them home.',
          ],
        },
      ],
      links: [{ to: 'org/kristang-clans', as: 'part of' }],
      sources: [kristang, exforceWiki('The_Stand'), timeline],
    },
  },
  {
    id: 'org/clan-great-claw',
    name: 'Great Claw',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xd99263,
    emblem: [
      ['M23.2 27.3L27.4 26.3L30.5 26L33.1 26L35.3 26.4L37 26.9L38.4 27.4L39.7 28L40.9 28.8L41.9 29.9L42.8 31.6L43.4 33.8L44 36.8L44.3 40.7L43.6 45.2L42 50.3L39.4 55.8L35.6 61.6L36.4 62.4L42.2 58.4L47.4 54.2L51.9 49.9L55.7 45.3L58.7 40.4L60.7 35.1L61.1 29.6L60.5 24.2L58.9 18.9L56.1 14L52.4 9.7L47.8 6.3L42.5 3.9L36.8 2.4L30.8 1.7L24.5 1.9L18.8 2.7L20.6 11.7L22.2 20.8Z'],
      ['M17 2L17.2 12.9L17.7 18.8L18 30L9 31L5 27.1L2.8 20.9L1.9 14.4L4.5 8L8 4Z'],
    ],
    article: {
      summary:
        'A Kristang clan known for one thing: it hates the Swift Arrow. Only one page of the fan wiki mentions it, and that is all the page says.',
      aliases: ['Great Claw clan'],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'org/clan-swift-arrow', as: 'enemy of' },
      ],
      sources: [kristang],
    },
  },
  {
    id: 'org/clan-razor-tail',
    name: 'Razor Tail',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xaebcc6,
    emblem: [
      ['M16.4 60.6L14.9 54.6L15 51.6L15.8 49.9L17.5 48.5L20.6 47.5L25.9 47.9L32.6 48.7L39.3 47.4L44.7 43.7L47.6 37.9L48 31L46.5 23.5L39.5 24.5L40.2 31.3L39.4 35.5L38 37.3L36.3 37.9L33.3 37.7L28.1 36.1L20.8 34.5L12.9 35.3L5.7 39.1L0.6 46L-1.4 54.8L-0.4 63.4L10.1 62.2Z'],
      ['M10 26L12.6 19.5L17.1 14.3L22.1 9.7L27.4 5.9L34 3L40.9 1.5L47.5 1.4L54.6 2.2L62 4L57.3 10.3L54.5 17.5L54 25.5L55 36L50.8 30.2L45.6 25.2L38.9 22L32.2 20.1L25.3 20.3L17.8 22.3Z'],
    ],
    article: {
      summary: 'A minor Kristang clan with the ambition of a great one and less caution than any of them.',
      aliases: ['Razor Tail clan'],
      sections: [
        {
          title: 'The Glory',
          book: 3.5,
          text: [
            'The clan was said to have a hand in getting back the frigate To Seek Glory in Battle is Glorious. The wiki itself is not sure.',
          ],
        },
      ],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'kristang-glory', as: 'see also', book: 3.5 },
      ],
      sources: [kristang],
    },
  },
  {
    id: 'org/clan-red-stone',
    name: 'Red Stone',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xe0604a,
    emblem: [
      ['M12 15L20.2 10.5L32 4L29.1 14.7L28 21L35 33L27 45L29.8 53.6L32 60L25.8 59.6L17 58L11.6 50.5L3 40L6.5 31.2L8 25.6Z'],
      ['M37 4L45.4 8.4L54 14L57 25.9L61 37L55.7 47.1L51 55L37 60L35.3 52.9L32 45L36.1 38.4L41 33L33 21L35.3 12.9Z', 'half'],
    ],
    article: {
      summary: 'A Kristang clan. Its name stands on one list on the fan wiki, and nothing else is known.',
      aliases: ['Red Stone clan'],
      links: [{ to: 'org/kristang-clans', as: 'part of' }],
      sources: [factions],
    },
  },
  {
    id: 'org/clan-shining-dagger',
    name: 'Shining Dagger',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xffe6a6,
    emblem: [
      ['M32 62L28.3 53.8L25 46L25.1 33.1L26 24L38 24L38.9 35.9L39 46L35.3 53.7Z'],
      ['M16 17L24.8 17.2L30.1 16.7L40.5 16.6L48 17L45 24L36.1 23.9L25.5 24.1L19 24Z'],
      ['M28.5 3L35.5 3L35.5 17L28.5 17Z'],
      ['M20.9 31.1L12.6 29.6L4.3 28L3.7 30L11.4 33.4L19.1 36.9Z'],
      ['M18.7 41.3L12.7 45.2L6.6 49.1L7.4 50.9L14.3 48.8L21.3 46.7Z'],
      ['M44.9 36.9L52.6 33.4L60.3 30L59.7 28L51.4 29.6L43.1 31.1Z'],
      ['M42.7 46.7L49.7 48.8L56.6 50.9L57.4 49.1L51.3 45.2L45.3 41.3Z'],
    ],
    article: {
      book: 9.5,
      summary:
        'The youngest Kristang clan. Until they took a planet of their own, its people were the Achakai, mercenaries whom no clan would own.',
      aliases: ['Shining Dagger clan'],
      sections: [
        {
          title: 'A clan by conquest',
          text: [
            'The planet is Stiglord, which belonged to the Wurgalan. The new clan won it with stolen Wurgalan ships and the Alien Legion. After that the other clans had to put its name on the list.',
          ],
        },
      ],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'org/achakai', as: 'comes from' },
        { to: 'species/wurgalan', as: 'enemy of', note: 'Took a planet from them' },
      ],
      sources: [kristang, exforceWiki('Wurgalan'), timeline],
    },
  },
  {
    id: 'org/clan-spike-tail',
    name: 'Spike Tail',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xcf8a42,
    emblem: [
      ['M18 61.2L17.1 55L17.1 50.3L17.9 46.3L19.2 42.9L21.1 39.9L24 37.2L28.1 35.1L33.4 33.8L39.7 33.4L47.4 34L48.6 24L40.3 22.8L32.3 22.6L24.9 23.7L18 25.9L11.9 29.3L6.7 34.2L2.8 40.3L0.6 47.5L-0.3 55.2L0 62.8L7.4 62.6Z'],
      ['M8 42L6 34L2 21L9.8 26.7L18 32L14.2 35.6Z'],
      ['M16 32L17.1 25.7L18.7 17.7L20 8L23.6 14.6L30 26L21.5 29.7Z'],
      ['M29 26L32.3 19.6L38.6 9.7L42 3L43.1 11L45 25L37.3 25.6Z'],
      ['M42 27L48.1 23.8L55.8 19.6L63 15L55.4 26.5L51 33Z'],
      ['M40 31L52 30L54.3 38.9L57 50L52.5 45.5L44.1 35.7Z'],
    ],
    article: {
      summary: 'The third of the great Kristang clans, at least on the days when nobody counts the Swift Arrow.',
      aliases: ['Spike Tail clan'],
      sections: [
        {
          title: 'Kobamik',
          book: 4,
          text: [
            'Like the other great clans it is strong on Kobamik, and the wiki names it as a target of the Pirates’ raid. The wiki’s own time line gives that place to the Swift Arrow.',
          ],
        },
      ],
      links: [{ to: 'org/kristang-clans', as: 'part of' }],
      sources: [kristang, timeline],
    },
  },
  {
    id: 'org/clan-swift-arrow',
    name: 'Swift Arrow',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xffa552,
    emblem: [
      ['M62 2L59.6 13.8L56.4 22L54 34L46 26L39 33.7L30.9 41.1L22 50L14 42L22.3 34.1L30.4 26.4L38 18L30 10L43.5 7.2L51.5 5.2Z'],
      ['M9 44.2L5.6 52.3L2.1 60.5L3.9 61.5L9.4 54.7L15 47.8Z'],
      ['M15.1 51.1L15.1 57.5L14 61.7L16 62.3L17.6 58.1L20.9 52.9Z'],
      ['M25.2 12.2L19.3 18.9L13.3 25.6L7.3 32.3L8.7 33.7L15.4 27.7L22.1 21.7L28.8 15.8Z', 'half'],
      ['M48.2 35.2L42.3 41.9L36.3 48.6L30.3 55.3L31.7 56.7L38.4 50.7L45.1 44.7L51.8 38.8Z', 'half'],
    ],
    article: {
      summary:
        'The Kristang clan that rented Earth’s army from the White Wind to help it take a planet. It has a gift for making enemies.',
      aliases: ['Swift Arrow clan'],
      sections: [
        {
          title: 'Paradise',
          book: 3,
          text: [
            'The Black Trees had lost Paradise to the Ruhar, and the Swift Arrow set out to win it back for itself. The human soldiers were part of the price. It also paid the Thuranin to fetch the White Wind leaders from Earth, because their signatures were needed. That ship never arrived.',
          ],
        },
        {
          title: 'A change of mind',
          book: 10,
          text: [
            'In the civil war it was talking peace with the Black Trees when it noticed that the Bright Claws were weak. It dropped the talks and hired the Alien Legion to take Tohmaran.',
          ],
        },
      ],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'org/unef', as: 'see also', note: 'Rented it', book: 1 },
      ],
      sources: [kristang, exforceWiki('The_Taanab'), timeline],
    },
  },
  {
    id: 'org/clan-white-wind',
    name: 'White Wind',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xf1ece2,
    emblem: [
      ['M2.3 25.9L10.4 24.4L17.3 25.7L24.5 27.3L33.1 28.4L43.5 27L51.3 20.6L52.4 12L47 6.6L39.9 8L40.1 10L45.4 10.5L46.1 13.2L45 16.2L40.5 19L33 19.6L25.6 19L17.8 18.3L9.6 19.8L1.7 24.1Z'],
      ['M7.3 40L16.1 38.7L23.8 39.7L31.6 40.9L40 41.6L49.2 40.1L53.4 38.6L58.6 35.3L63.2 27.9L61.4 20.8L55.4 19.1L54.6 20.9L58 23.3L57.1 25.9L54 29.2L46.8 31.9L39.6 32.8L32.1 32.6L24 32.4L15.3 34.1L6.7 38Z'],
      ['M3.3 54L12.9 52.5L21.5 54L30.1 55L38.1 54.5L45 54.1L46.5 55.1L47.2 56.9L42.6 60.1L43.4 61.9L50.4 60L53.2 52.9L47.5 46.5L37.9 45.5L30.1 46.5L21.8 46L12.1 47.5L2.7 52Z'],
    ],
    article: {
      summary:
        'The Kristang clan that beat the Ruhar over Earth and then stayed. The trip had not been cheap, and it meant Earth to pay for it.',
      aliases: ['White Wind clan'],
      sections: [
        {
          title: 'Paying for Earth',
          book: 2,
          text: [
            'The White Wind got its transport and a space elevator from the Thuranin. It let out Earth’s soldiers to the Swift Arrow. Then Earth went silent with the clan’s leaders on it. Others needed those leaders to sign papers and kept trying to send a ship. The leaders were dead, and the Pirates were very keen that nobody should come and check.',
          ],
        },
      ],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'species/human', as: 'enemy of', note: 'It called this protection', book: 1 },
      ],
      sources: [kristang, exforceWiki('Skippy'), timeline],
    },
  },
  {
    id: 'org/clan-yellow-fang',
    name: 'Yellow Fang',
    kind: 'Clan',
    universe: 'exforce',
    origin: 'Kristang',
    color: 0xf0c43c,
    emblem: [
      ['M3 4L11.5 4.1L23.4 4L30.4 3.9L43 4.4L48.7 3.4L61 4L59 15L51.1 15L39.8 14.7L28.8 14.5L15.8 15.5L5 15Z'],
      ['M7 18L14.9 18.5L25.8 18.1L32 18L32.2 25.3L32.6 32.7L31.5 39.3L30 44.9L27.5 51L24.3 56.5L20 62L16.4 56.2L13.5 51.3L10.7 44.3L9.5 38.5L7.4 31.3L6.9 24.6Z'],
      ['M36 18L57 18L56 35L50 29L43 40L38 32Z'],
    ],
    article: {
      summary: 'A small Kristang clan inside a larger one. The fan wiki does not say which.',
      aliases: ['Yellow Fang clan', 'Yellow Tail'],
      sections: [
        {
          title: 'Fresno',
          book: 8.5,
          text: [
            'The wiki’s time line has a “Yellow Tail” sub-clan on Feznako. We think it is the same one. Its leader tried to draw out the Mavericks by hunting human slaves for sport. Emily Perkins answered with a railgun from orbit. Nobody on the ground lived, and that includes the slaves.',
          ],
        },
      ],
      links: [
        { to: 'org/kristang-clans', as: 'part of' },
        { to: 'org/mavericks', as: 'enemy of', book: 8.5 },
      ],
      sources: [factions, timeline],
    },
  },
];
