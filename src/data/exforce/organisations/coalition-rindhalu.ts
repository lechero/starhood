import type { Organisation } from '../../encyclopedia/organisation';
import { exforceWiki } from '../../encyclopedia/page';

const factions = exforceWiki('Factions_/_Groups');

export const organisations: Organisation[] = [
  {
    id: 'org/eco',
    name: 'Ethics and Compliance Office',
    kind: 'Agency',
    universe: 'exforce',
    origin: 'Jeraptha',
    color: 0x58f0a0,
    emblem: [
      ['M24.5 23.9Q24.3 20.6 24.1 19Q23.8 17.4 23.4 15.9Q23 14.5 22.3 13.2Q21.7 11.8 20.8 10.7Q20 9.5 18.9 8.6Q17.8 7.6 16.6 6.9Q15.3 6.1 13.9 5.6Q12.5 5.1 9.5 4.5L8.5 9.5Q11.2 9.9 12.2 10.3Q13.2 10.7 14.1 11.2Q14.9 11.6 15.6 12.3Q16.3 12.9 16.8 13.7Q17.4 14.4 17.8 15.3Q18.3 16.3 18.6 17.4Q19 18.5 19.2 19.8Q19.4 21.1 19.5 24.1Z'],
      ['M39.5 23.9Q39.7 20.6 39.9 19Q40.2 17.4 40.6 15.9Q41 14.5 41.7 13.2Q42.3 11.8 43.2 10.7Q44 9.5 45.1 8.6Q46.2 7.6 47.4 6.9Q48.7 6.1 50.1 5.6Q51.5 5.1 54.5 4.5L55.5 9.5Q52.8 9.9 51.8 10.3Q50.8 10.7 49.9 11.2Q49.1 11.6 48.4 12.3Q47.7 12.9 47.2 13.7Q46.6 14.4 46.2 15.3Q45.7 16.3 45.4 17.4Q45 18.5 44.8 19.8Q44.6 21.1 44.5 24.1Z'],
      ['M4 8C4 5.2 6.2 3 9 3C11.8 3 14 5.2 14 8C14 10.8 11.8 13 9 13C6.2 13 4 10.8 4 8ZM50 8C50 5.2 52.2 3 55 3C57.8 3 60 5.2 60 8C60 10.8 57.8 13 55 13C52.2 13 50 10.8 50 8Z'],
      ['M5 40C5 28.1 17.1 18.5 32 18.5C46.9 18.5 59 28.1 59 40C59 51.9 46.9 61.5 32 61.5C17.1 61.5 5 51.9 5 40Z'],
      ['M12.5 37C12.5 32.6 16.1 29 20.5 29C24.9 29 28.5 32.6 28.5 37C28.5 41.4 24.9 45 20.5 45C16.1 45 12.5 41.4 12.5 37Z', 'cut'],
      ['M17.9 37C17.9 35 19.5 33.4 21.5 33.4C23.5 33.4 25.1 35 25.1 37C25.1 39 23.5 40.6 21.5 40.6C19.5 40.6 17.9 39 17.9 37Z'],
      ['M34 41C37 31 49 31 53 40L49 42C46 36 40 37 38 43Z', 'cut'],
      ['M20 50C27 56 38 56 45 48L48 51C41 60 26 60 17 53Z', 'cut'],
    ],
    article: {
      summary:
        'The Jeraptha bureau that keeps gambling honest. It owns stealth battleships, which says a lot about Jeraptha gambling, or about the bureau.',
      aliases: ['ECO'],
      facts: [
        { label: 'On paper', value: 'Enforces the law on wagers', tier: 'wiki' },
        { label: 'Best known officer', value: 'Uhtavio Scorandum', tier: 'wiki', book: 10 },
      ],
      sections: [
        {
          title: 'The brass plate',
          text: [
            'The Office is a branch of the military. It reads wagering contracts, checks that debts are paid and sees that everyone obeys the law in spirit. In Jeraptha law, the spirit is that somebody should make a profit.',
          ],
        },
        {
          title: 'The back room',
          text: [
            'It is also what passes for a secret service. It has frigates, cruisers and battleships that are built not to be seen, and it names them We Were Never Here, Plausible Deniability, Out On Bail and Parole Violation. Other spies hide their guilt. The Office paints it on the bow and hides the bow.',
          ],
        },
        {
          title: 'Shopping at the boneyard',
          book: 9.5,
          text: [
            'Friends of the Office once needed some warships, so it visited a Wurgalan scrapyard. Its ships crept in, ran power cables to the wrecks on their list and tested every jump drive. Three failed and were swapped for better ones. Then the shopping flew away by itself.',
          ],
        },
        {
          title: 'The alibi',
          book: 11,
          text: [
            'The stealth cruiser Rock-Solid And Suspiciously Convenient Alibi went on tour to show off new technology. The Bosphuraq attacked her and sent a party aboard to steal it. She blew herself up and took a battlecruiser, its star carrier and most of a squadron with her. What the thieves had already copied was a trap as well.',
          ],
        },
        {
          title: 'Generous to friends',
          book: 12,
          text: [
            'The Office stole fifteen warships from the Jeraptha’s own Regional Patrol and gave them to the humans. It also put on a human accent, claimed to be the 2nd Fleet of the United Nations and scared 68 Bosphuraq warships off the planet Funandeng. A grateful admiral sent Scorandum a case of good burgoze.',
          ],
        },
        {
          title: 'Under inquiry',
          book: 16,
          text: [
            'Scorandum rose to admiral, and an Inquisitor came aboard to ask about the SkipWay Corporation, whose members were winning rather too many bets. There was a warrant. He left by dropship, and the flagship’s controls stopped working until he was gone.',
          ],
        },
      ],
      links: [
        { to: 'species/jeraptha', as: 'part of' },
        { to: 'org/central-wagering', as: 'see also', note: 'Whose customers it is meant to police' },
        { to: 'org/achakai', as: 'see also', note: 'Received the ships from the boneyard', book: 9.5 },
      ],
      sources: [
        exforceWiki('Jeraptha'),
        exforceWiki('The_Plausible_Deniability'),
        exforceWiki('The_Alibi'),
        exforceWiki('The_You_Can%27t', 'The You Can’t'),
      ],
    },
  },
  {
    id: 'org/central-wagering',
    name: 'Central Wagering',
    kind: 'Agency',
    universe: 'exforce',
    origin: 'Jeraptha',
    color: 0xf5d04c,
    emblem: [
      ['M27.5 17.8Q27.2 14.7 26.8 13.2Q26.4 11.7 25.8 10.4Q25.1 9 24.2 7.9Q23.3 6.7 22.1 5.8Q21 4.9 19.6 4.2Q18.3 3.6 16.8 3.2Q15.3 2.8 12.2 2.5L11.8 7.5Q14.4 7.7 15.5 8Q16.5 8.2 17.4 8.7Q18.3 9.1 19 9.7Q19.7 10.3 20.3 11Q20.9 11.7 21.3 12.6Q21.8 13.5 22 14.5Q22.3 15.6 22.5 18.2Z'],
      ['M36.5 17.8Q36.8 14.7 37.2 13.2Q37.6 11.7 38.2 10.4Q38.9 9 39.8 7.9Q40.7 6.7 41.9 5.8Q43 4.9 44.4 4.2Q45.7 3.6 47.2 3.2Q48.7 2.8 51.8 2.5L52.2 7.5Q49.6 7.7 48.5 8Q47.5 8.2 46.6 8.7Q45.7 9.1 45 9.7Q44.3 10.3 43.7 11Q43.1 11.7 42.7 12.6Q42.2 13.5 42 14.5Q41.7 15.6 41.5 18.2Z'],
      ['M7.6 6C7.6 3.6 9.6 1.6 12 1.6C14.4 1.6 16.4 3.6 16.4 6C16.4 8.4 14.4 10.4 12 10.4C9.6 10.4 7.6 8.4 7.6 6ZM47.6 6C47.6 3.6 49.6 1.6 52 1.6C54.4 1.6 56.4 3.6 56.4 6C56.4 8.4 54.4 10.4 52 10.4C49.6 10.4 47.6 8.4 47.6 6Z'],
      ['M13 24L3 19L3 25L13 31ZM51 24L61 19L61 25L51 31ZM3 35.5L13 35.5L13 41L3 41ZM61 35.5L51 35.5L51 41L61 41ZM13 45L3 52L3 58L13 52ZM51 45L61 52L61 58L51 52Z'],
      ['M20 16L44 16Q53 16 53 25L53 52Q53 61 44 61L20 61Q11 61 11 52L11 25Q11 16 20 16Z'],
      ['M16.9 27C16.9 24.5 19 22.4 21.5 22.4C24 22.4 26.1 24.5 26.1 27C26.1 29.5 24 31.6 21.5 31.6C19 31.6 16.9 29.5 16.9 27ZM37.9 27C37.9 24.5 40 22.4 42.5 22.4C45 22.4 47.1 24.5 47.1 27C47.1 29.5 45 31.6 42.5 31.6C40 31.6 37.9 29.5 37.9 27ZM27.4 38.5C27.4 36 29.5 33.9 32 33.9C34.5 33.9 36.6 36 36.6 38.5C36.6 41 34.5 43.1 32 43.1C29.5 43.1 27.4 41 27.4 38.5ZM16.9 50C16.9 47.5 19 45.4 21.5 45.4C24 45.4 26.1 47.5 26.1 50C26.1 52.5 24 54.6 21.5 54.6C19 54.6 16.9 52.5 16.9 50ZM37.9 50C37.9 47.5 40 45.4 42.5 45.4C45 45.4 47.1 47.5 47.1 50C47.1 52.5 45 54.6 42.5 54.6C40 54.6 37.9 52.5 37.9 50Z', 'cut'],
    ],
    article: {
      summary:
        'The bookmaker of the Jeraptha is the state. It will take your bet on a race, a war or your own arrest.',
      facts: [
        { label: 'Run by', value: 'The Jeraptha government', tier: 'wiki' },
        { label: 'Limit on losses', value: 'None', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'Everything goes in the book',
          text: [
            'The Jeraptha bet on any event worth noticing, and the state records the bets, holds the stakes and pays the winners. A ship too far out to call home drops a buoy that lists its wagers, and they are entered later. A crew may be lost in deep space, but its debts are not.',
          ],
        },
        {
          title: 'Reading the odds',
          text: [
            'Odds come in two parts, a ratio and a number of points: seven to four, say, with no points. The first part is clear enough. No one in the books explains the second. The fan wiki guesses that it is a fixed sum on top.',
          ],
        },
        {
          title: 'Bets as evidence',
          book: 4,
          text: [
            'Spies use it too. A report goes out with odds on it, and the money shows how far people believe it. An officer who bets on such a report has to tell the crew first.',
            'Skippy understood this at once. When he forged an order from the high command, he added sixty to one and no points. The Jeraptha had never seen anyone so sure, and went to war on it.',
          ],
        },
        {
          title: 'No safety net',
          text: [
            'Nobody stops a loser. Captains who cannot pay the wages and the winnings they owe wake up without a crew. Port officials may overlook a crime if they have money on it staying hidden.',
          ],
        },
        {
          title: 'The insiders',
          book: 17,
          text: [
            'There was a scandal over a company whose members kept getting better odds than anyone else. Later, a certain admiral of the Ethics and Compliance Office went a long way in a stealth cruiser to place one bet with Central Wagering, and it helped to clear the road for a human attack. The wiki does not give the odds.',
          ],
        },
        {
          title: 'What we do not know',
          text: [
            'The name itself appears only once on the fan wiki. The rest of this page is about Jeraptha betting as a whole, and we assume that the bets end up here.',
          ],
        },
      ],
      links: [
        { to: 'species/jeraptha', as: 'part of' },
        { to: 'sure-thing', as: 'see also', note: 'Her owners bet more than she was worth', book: 6 },
      ],
      sources: [exforceWiki('Jeraptha'), exforceWiki('The_Forget_Hard'), exforceWiki('The_You_Can%27t', 'The You Can’t')],
    },
  },
  {
    id: 'org/regional-patrol',
    name: 'Regional Patrol',
    kind: 'Navy',
    universe: 'exforce',
    origin: 'Jeraptha',
    color: 0x7cc7a4,
    emblem: [
      ['M32 3C40 8 49 10 57 10C58 34 50 53 32 62C14 53 6 34 7 10C15 10 24 8 32 3Z'],
      ['M11.8 35.3L38.7 12.6Q46.7 6 53.4 13.9L53.5 14.1Q60.2 22 52.2 28.7L25.3 51.4Q17.3 58 10.6 50.1L10.5 49.9Q3.8 42 11.8 35.3Z', 'cut'],
      ['M14 37.6L40.6 15.3Q46.1 10.7 50.7 16.2L50.8 16.3Q55.4 21.8 50 26.4L23.4 48.7Q17.9 53.3 13.3 47.8L13.2 47.7Q8.6 42.2 14 37.6Z'],
      ['M24.8 32.8L34 25.1Q34.8 24.4 35.4 25.2L39.3 29.8Q39.9 30.6 39.2 31.2L30 38.9Q29.2 39.6 28.6 38.8L24.7 34.2Q24.1 33.4 24.8 32.8Z', 'cut'],
      ['M46 5L62 5L62 22L54 19L55 14L48 14Z', 'cut'],
    ],
    article: {
      summary:
        'The home guard of the outer Jeraptha colonies. It has old ships, little money and officers who are very good at dinner.',
      facts: [{ label: 'Paid for by', value: 'The colonies it protects', tier: 'wiki' }],
      sections: [
        {
          title: 'A sound idea',
          text: [
            'The Home Fleet cannot be everywhere, so the far colonies were given a force of their own. They got the ships the Home Fleet no longer wanted and most of the bill. With time, promotion came to depend on whom an officer knew.',
            'One custom does it credit. An inspection crew leaves a bottle of burgoze on board for the next one.',
          ],
        },
        {
          title: 'Fifteen ships short',
          book: 12,
          text: [
            'Its 116th Shock Fleet lay at Mardasta until the Ethics and Compliance Office stole fifteen of its warships and passed them to the humans. The Patrol’s flagship, the old battlecruiser RGS Commandant Virelus, went the same way.',
          ],
        },
      ],
      links: [
        { to: 'species/jeraptha', as: 'part of' },
        { to: 'org/eco', as: 'rival of', note: 'Robbed by it', book: 12 },
        { to: 'org/un-navy', as: 'see also', note: 'Has its missing ships', book: 12 },
      ],
      sources: [exforceWiki('Jeraptha'), exforceWiki('Spacecraft'), factions],
    },
  },
  {
    id: 'org/jeraptha-fleet',
    name: 'Jeraptha Home Fleet',
    kind: 'Navy',
    universe: 'exforce',
    origin: 'Jeraptha',
    color: 0x58f0a0,
    emblem: [
      ['M32 2C38 14 59 23 59 37C59 49 45 53 36 44L40 52L24 52L28 44C19 53 5 49 5 37C5 23 26 14 32 2Z'],
      ['M30.3 14L33.7 14L33.7 40L30.3 40Z', 'cut'],
      ['M22 54L42 54C40 58 36 61 32 63C28 61 24 58 22 54Z', 'half'],
    ],
    article: {
      summary:
        'The main battle fleet of the Jeraptha. Its crews bet on the battle first and then do everything they can to win the bet.',
      aliases: ['Jeraptha Navy', 'Mighty 98th', '98th Fleet', '35th Fleet', '67th Fleet', '116th Shock Fleet'],
      facts: [{ label: 'Best known fleet', value: 'The Mighty 98th', tier: 'wiki' }],
      sections: [
        {
          title: 'Manners',
          text: [
            'The Jeraptha do not care for ceremony. Their warships are named like the first line of a bar fight: You Want A Piece Of This?, Come Over Here and Say That Again. Under the jokes sits one of the most capable fleets of its class. It has its own star carriers, and spy devices no bigger than pebbles.',
          ],
        },
        {
          title: 'The Mighty 98th',
          book: 4,
          text: [
            'Admiral Gost-Ren Tashallo leads it from the fast battleship Beat-Down. At Glark a tip from an unknown friend told him where two Thuranin fleets would strike and when. He was waiting for them, with odds on how many would get away.',
          ],
        },
        {
          title: 'Nubrentia',
          book: 9,
          text: [
            'Here the 98th met Thuranin and Bosphuraq fighting side by side. Those two hate each other more than they hate the Jeraptha. Tashallo saw to it that they remembered, and they did much of his work for him.',
          ],
        },
      ],
      named: {
        title: 'Fleets',
        list: [
          { name: '35th Fleet', note: 'Gold Squadron' },
          { name: '67th Fleet', note: 'Blue Squadron. Admiral Sashell, flagship You Want A Piece Of This?', book: 4 },
          { name: 'Mighty 98th Fleet', also: ['98th Fleet'], note: 'Admiral Gost-Ren Tashallo', book: 4 },
          { name: '116th Shock Fleet', note: 'Part of the Regional Patrol, stationed at Mardasta', book: 12 },
        ],
      },
      links: [
        { to: 'species/jeraptha', as: 'part of' },
        { to: 'org/regional-patrol', as: 'see also', note: 'Gets its old ships' },
      ],
      sources: [exforceWiki('Jeraptha'), exforceWiki('Thuranin'), exforceWiki('The_Beat-Down'), factions],
    },
  },
  {
    id: 'org/ruhar-7th-fleet',
    name: 'Ruhar 7th Fleet',
    kind: 'Fleet',
    universe: 'exforce',
    origin: 'Ruhar',
    color: 0xffe3b8,
    emblem: [
      ['M17 53C17 44 23 38 32 38C41 38 47 44 47 53Z'],
      ['M13.1 51.2L3.1 50.6L4.3 44.4L13.8 47.6ZM15.8 43.1L1.9 35.1L6.5 29L18 40.1ZM21.9 36.9L8.2 16L16.7 11.7L25.2 35.3ZM30.2 34.1L26.6 3.3L37.4 3.3L33.8 34.1ZM38.8 35.3L47.3 11.7L55.8 16L42.1 36.9ZM46 40.1L57.5 29L62.1 35.1L48.2 43.1ZM50.2 47.6L59.7 44.4L60.9 50.6L50.9 51.2Z'],
      ['M6 56L58 56Q60 56 60 58L60 59Q60 61 58 61L6 61Q4 61 4 59L4 58Q4 56 6 56Z', 'half'],
    ],
    article: {
      summary: 'A Ruhar war fleet under Admiral Kune, known for one landing that went wrong from the first minute.',
      aliases: ['7th Fleet'],
      facts: [
        { label: 'Commander', value: 'Admiral Kune', tier: 'wiki' },
        { label: 'Ships known by name', value: 10, tier: 'measured' },
      ],
      sections: [
        {
          title: 'Above Squidworld',
          book: 9.5,
          text: [
            'The fleet carried the Alien Legion to Stiglord. The Wurgalan had hidden guns in orbit, which opened fire just as the assault carriers were dropping their troops. The Dal Turnaden and the Tig Mecdunnue were lost, and dropships fell all over the planet.',
            'The 7th later destroyed the remaining guns and sent help. Then two Bosphuraq destroyers appeared, and it thought again. The soldiers below had opinions about that.',
          ],
        },
      ],
      named: {
        title: 'Ships at Stiglord',
        book: 9.5,
        list: [
          { name: 'Voltana', note: 'Battleship' },
          { name: 'Amadur', note: 'Battlecruiser' },
          { name: 'Del Tularus', note: 'Battlecruiser' },
          { name: 'Illuniasus', note: 'Battlecruiser' },
          { name: 'Kostigan', note: 'Battlecruiser' },
          { name: 'Dal Turnaden', note: 'Assault carrier, lost' },
          { name: 'Ras Howlert', note: 'Assault carrier' },
          { name: 'Tig Mecdunnue', also: ['Big Mac'], note: 'Assault carrier, lost' },
          { name: 'Tol Brandaru', note: 'Assault carrier' },
          { name: 'Url Mecadonn', also: ['Old McDonald'], note: 'Assault carrier, headquarters of the Legion' },
        ],
      },
      links: [
        { to: 'species/ruhar', as: 'part of' },
        { to: 'org/alien-legion', as: 'serves with', book: 9.5 },
      ],
      sources: [exforceWiki('Spacecraft'), exforceWiki('The_Mecdunnue'), exforceWiki('Timeline'), factions],
    },
  },
  {
    id: 'org/gehtanu-task-force',
    name: 'Gehtanu Task Force',
    kind: 'Fleet',
    universe: 'exforce',
    origin: 'Ruhar',
    color: 0xf0cf8a,
    emblem: [
      ['M2 32C2 15.4 15.4 2 32 2C48.6 2 62 15.4 62 32C62 48.6 48.6 62 32 62C15.4 62 2 48.6 2 32ZM6.8 32C6.8 18.1 18.1 6.8 32 6.8C45.9 6.8 57.2 18.1 57.2 32C57.2 45.9 45.9 57.2 32 57.2C18.1 57.2 6.8 45.9 6.8 32Z', 'half'],
      ['M43.3 9.4L49 3.7L60.3 15L54.6 20.7ZM20.7 54.6L15 60.3L3.7 49L9.4 43.3Z', 'cut'],
      ['M46.1 6.5L57.5 12.2L50.4 19.3ZM17.9 57.5L6.5 51.8L13.6 44.7Z'],
      ['M30 34L34 34L34 57L30 57Z'],
      ['M32 22C26 18 26 11 32 5C38 11 38 18 32 22ZM30 32C22.8 32.5 18.5 27 19.5 18.6C28 19.6 32.3 25.2 30 32ZM30 42C22.9 43 18.2 37.8 18.6 29.4C27.1 29.8 31.8 35 30 42ZM30 52C23 53.5 17.9 48.7 17.8 40.2C26.3 40 31.3 44.9 30 52ZM34 32C41.2 32.5 45.5 27 44.5 18.6C36 19.6 31.7 25.2 34 32ZM34 42C41.1 43 45.8 37.8 45.4 29.4C36.9 29.8 32.2 35 34 42ZM34 52C41 53.5 46.1 48.7 46.2 40.2C37.7 40 32.7 44.9 34 52Z'],
    ],
    article: {
      book: 3,
      summary:
        'The Ruhar ships that guard Gehtanu, a quiet farm world that the Kristang call Pradassis and the humans call Paradise. Everyone who names it wants it.',
      facts: [
        { label: 'Commander', value: 'Commodore Ferlant, later admiral', tier: 'wiki' },
        { label: 'Flagship', value: 'Ruh Gastalo', tier: 'wiki' },
      ],
      sections: [
        {
          title: 'Holding on',
          text: [
            'Ferlant had a small force and a larger enemy. The Kristang jumped in, hit a frigate and jumped away again, until someone on the ground woke up the giant guns buried in the planet. The task force then saw the survivors off, and spent some time hunting for those who had stayed behind.',
          ],
        },
      ],
      named: {
        title: 'Ships',
        list: [
          { name: 'Ruh Gastalo', note: 'Flagship. The wiki calls her a battlecruiser on one page and a destroyer on another' },
          { name: 'City of Fah Lentan', note: 'Destroyer' },
          { name: 'City of MecMurro', note: 'Destroyer' },
          { name: 'Mem Hertall', note: 'Frigate' },
          { name: 'Sas Dalandu', note: 'Frigate' },
          { name: 'Tolen Grathur', note: 'Frigate, badly damaged in an ambush' },
        ],
      },
      links: [
        { to: 'species/ruhar', as: 'part of' },
        { to: 'org/pradassis-task-force', as: 'enemy of' },
      ],
      sources: [exforceWiki('Spacecraft'), exforceWiki('The_Glory'), exforceWiki('Timeline'), factions],
    },
  },
];
