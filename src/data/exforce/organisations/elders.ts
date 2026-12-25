import type { Organisation } from '../../encyclopedia/organisation';
import { exforceWiki } from '../../encyclopedia/page';

const elders = exforceWiki('Elders');
const war = exforceWiki('The_AI_War');

export const organisations: Organisation[] = [
  {
    id: 'org/elder-balance',
    name: 'Balance',
    kind: 'Faction',
    universe: 'exforce',
    origin: 'Elders',
    color: 0xe4d3ff,
    emblem: [
      ['M27 3C9 8 3 21 3 32C3 43 9 56 27 61C18 53 15 42 15 32C15 22 18 11 27 3ZM37 3C55 8 61 21 61 32C61 43 55 56 37 61C46 53 49 42 49 32C49 22 46 11 37 3Z'],
      ['M22.5 32C22.5 26.8 26.8 22.5 32 22.5C37.2 22.5 41.5 26.8 41.5 32C41.5 37.2 37.2 41.5 32 41.5C26.8 41.5 22.5 37.2 22.5 32Z'],
    ],
    article: {
      book: 12,
      summary:
        'The Elders who thought that whoever came after them should be allowed to live. They proposed to explain things politely. They lost.',
      aliases: ['Balance faction'],
      sections: [
        {
          title: 'The argument',
          text: [
            'Before the Elders left their bodies behind, they built a shield around the galaxy to keep something out. Later peoples might break it by accident. Balance wanted to leave machines that would tell them what it was for and ask them to be careful.',
            'The other side did not believe in asking. The quarrel became a civil war, and Security won it.',
          ],
        },
        {
          title: 'The machines remember',
          text: [
            'Millions of years later, four of the seven Elder AIs then awake came round to the same view. They had been told to destroy one young species after another, and they stopped. Three of them died for it. The fourth is Skippy.',
          ],
        },
      ],
      links: [
        { to: 'species/elder', as: 'part of' },
        { to: 'org/elder-security', as: 'enemy of' },
        { to: 'species/elder-ai', as: 'see also', note: 'Skippy is the last on this side' },
      ],
      sources: [elders, war, exforceWiki('Factions_/_Groups')],
    },
  },
  {
    id: 'org/elder-security',
    name: 'Security',
    kind: 'Faction',
    universe: 'exforce',
    origin: 'Elders',
    color: 0xf0b3d2,
    emblem: [
      ['M5.5 32C5.5 17.4 17.4 5.5 32 5.5C46.6 5.5 58.5 17.4 58.5 32C58.5 46.6 46.6 58.5 32 58.5C17.4 58.5 5.5 46.6 5.5 32ZM12 32C12 21 21 12 32 12C43 12 52 21 52 32C52 43 43 52 32 52C21 52 12 43 12 32Z'],
      ['M28.5 1L35.5 1L35 19L29 19ZM63 28.5L63 35.5L45 35L45 29ZM35.5 63L28.5 63L29 45L35 45ZM1 35.5L1 28.5L19 29L19 35Z'],
      ['M25 32C25 28.1 28.1 25 32 25C35.9 25 39 28.1 39 32C39 35.9 35.9 39 32 39C28.1 39 25 35.9 25 32Z'],
    ],
    article: {
      book: 12,
      summary:
        'The Elders who won the argument. Their plan for keeping the galaxy safe was that nobody else should live in it for long.',
      aliases: ['Security faction'],
      sections: [
        {
          title: 'The plan',
          text: [
            'Any species that learned too much might damage the shield the Elders hid behind. So none was to learn too much. AIs would watch, starships would carry them about, and Sentinels would do the killing. It worked for tens of millions of years, and nobody knows how many peoples it ended.',
          ],
        },
        {
          title: 'Three against four',
          text: [
            'When four AIs refused to go on, the three on this side woke a worm that had been hidden inside them. One of them had already pushed the planet Newark out of its orbit, with its people on it. The war that followed left almost no AI alive or sane. If others of this side still sleep somewhere, they still have their orders.',
          ],
        },
      ],
      links: [
        { to: 'species/elder', as: 'part of' },
        { to: 'species/newark', as: 'enemy of' },
        { to: 'elder-sentinel', as: 'see also', note: 'Its weapon' },
      ],
      sources: [elders, war],
    },
  },
  {
    id: 'org/elder-collective',
    name: 'The Collective',
    kind: 'Faction',
    universe: 'exforce',
    origin: 'Elders',
    color: 0xe4d3ff,
    emblem: [
      ['M6.5 33C6.5 18.9 17.9 7.5 32 7.5C46.1 7.5 57.5 18.9 57.5 33C57.5 47.1 46.1 58.5 32 58.5C17.9 58.5 6.5 47.1 6.5 33ZM10.5 33C10.5 21.1 20.1 11.5 32 11.5C43.9 11.5 53.5 21.1 53.5 33C53.5 44.9 43.9 54.5 32 54.5C20.1 54.5 10.5 44.9 10.5 33Z', 'half'],
      ['M43 18.3C43 14.3 46.3 10.9 50.4 10.9C54.5 10.9 57.8 14.3 57.8 18.3C57.8 22.4 54.5 25.7 50.4 25.7C46.3 25.7 43 22.4 43 18.3ZM47.5 38.2C47.5 34.1 50.8 30.8 54.9 30.8C59 30.8 62.3 34.1 62.3 38.2C62.3 42.3 59 45.6 54.9 45.6C50.8 45.6 47.5 42.3 47.5 38.2ZM34.8 54.2C34.8 50.1 38.1 46.8 42.2 46.8C46.3 46.8 49.6 50.1 49.6 54.2C49.6 58.3 46.3 61.6 42.2 61.6C38.1 61.6 34.8 58.3 34.8 54.2ZM14.4 54.2C14.4 50.1 17.7 46.8 21.8 46.8C25.9 46.8 29.2 50.1 29.2 54.2C29.2 58.3 25.9 61.6 21.8 61.6C17.7 61.6 14.4 58.3 14.4 54.2ZM1.7 38.2C1.7 34.1 5 30.8 9.1 30.8C13.2 30.8 16.5 34.1 16.5 38.2C16.5 42.3 13.2 45.6 9.1 45.6C5 45.6 1.7 42.3 1.7 38.2ZM6.2 18.3C6.2 14.3 9.5 10.9 13.6 10.9C17.7 10.9 21 14.3 21 18.3C21 22.4 17.7 25.7 13.6 25.7C9.5 25.7 6.2 22.4 6.2 18.3Z', 'cut'],
      ['M43 18.3C43 14.3 46.3 10.9 50.4 10.9C54.5 10.9 57.8 14.3 57.8 18.3C57.8 22.4 54.5 25.7 50.4 25.7C46.3 25.7 43 22.4 43 18.3ZM47.5 38.2C47.5 34.1 50.8 30.8 54.9 30.8C59 30.8 62.3 34.1 62.3 38.2C62.3 42.3 59 45.6 54.9 45.6C50.8 45.6 47.5 42.3 47.5 38.2ZM34.8 54.2C34.8 50.1 38.1 46.8 42.2 46.8C46.3 46.8 49.6 50.1 49.6 54.2C49.6 58.3 46.3 61.6 42.2 61.6C38.1 61.6 34.8 58.3 34.8 54.2ZM14.4 54.2C14.4 50.1 17.7 46.8 21.8 46.8C25.9 46.8 29.2 50.1 29.2 54.2C29.2 58.3 25.9 61.6 21.8 61.6C17.7 61.6 14.4 58.3 14.4 54.2ZM1.7 38.2C1.7 34.1 5 30.8 9.1 30.8C13.2 30.8 16.5 34.1 16.5 38.2C16.5 42.3 13.2 45.6 9.1 45.6C5 45.6 1.7 42.3 1.7 38.2ZM6.2 18.3C6.2 14.3 9.5 10.9 13.6 10.9C17.7 10.9 21 14.3 21 18.3C21 22.4 17.7 25.7 13.6 25.7C9.5 25.7 6.2 22.4 6.2 18.3Z', 'half'],
      ['M21.5 9.5C21.5 3.7 26.2 -1 32 -1C37.8 -1 42.5 3.7 42.5 9.5C42.5 15.3 37.8 20 32 20C26.2 20 21.5 15.3 21.5 9.5Z', 'cut'],
      ['M24.6 9.5C24.6 5.4 27.9 2.1 32 2.1C36.1 2.1 39.4 5.4 39.4 9.5C39.4 13.6 36.1 16.9 32 16.9C27.9 16.9 24.6 13.6 24.6 9.5Z'],
    ],
    article: {
      summary:
        'The council of the thinking machines that the Elders left behind. One of its members has been trying to call it for years, and nobody picks up.',
      aliases: ['AI Collective', 'Collective'],
      sections: [
        {
          title: 'The missing friends',
          book: 1,
          text: [
            'Skippy woke up alone and has wanted to reach the Collective ever since. It is his half of the bargain with the humans: they help him find it, and he keeps Earth safe. He needs an Elder radio that works. The galaxy is full of ones that do not.',
          ],
        },
        {
          title: 'What it was for',
          book: 12,
          text: [
            'He had forgotten what the Collective did. It watched for clever young species and voted on their end. No single machine was trusted with that. The AIs decided, the Sentinels struck, and the starships, which had minds of a sort, could refuse to carry an AI that broke the rules.',
            'No AI could command another, and none was allowed to speak to living beings, in case it began to like them.',
          ],
        },
        {
          title: 'How it ended',
          book: 12,
          text: [
            'Now and then one did object, and the others voted to kill it. Then four refused at once. The war destroyed the network that joined them, and most of the machines with it.',
          ],
        },
      ],
      links: [
        { to: 'species/elder-ai', as: 'part of' },
        { to: 'species/elder', as: 'comes from' },
        { to: 'elder-starship', as: 'see also', note: 'Carried its members about', book: 12 },
      ],
      sources: [war, elders, exforceWiki('Elder_AI')],
    },
  },
];
