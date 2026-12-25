import type { Setting } from '../../lib/encyclopedia/universes';

// The row of The Black Ship in the table of universes. While `waiting` stands
// here, the universe shows in development only, and a production build leaves
// out every file with black-ship in its path. When the author says yes, take
// that one line away. docs/ENCYCLOPEDIA.md, "A universe can wait", has the rest.
export const blackShipSetting = {
  'black-ship': {
    name: 'The Black Ship',
    short: 'Black Ship',
    color: 0xff9ba3,
    credit: {
      author: 'u/EkhidnaWritez',
      about: 'A fan work, and not official. The models are our own, built to the sizes the author has published.',
      links: [
        { label: 'The story, read by SciFi Stories', url: 'https://www.youtube.com/watch?v=YWEGUfIptxI' },
        { label: 'The author on Ko-fi', url: 'https://ko-fi.com/ekhidnawritez', tier: 'author' },
        { label: 'The writers’ own wiki, CC BY-SA', url: 'https://tbsu.fandom.com', tier: 'wiki' },
      ],
    },
    books: [
      [1, 'Book one'],
      [2, 'Book two'],
      [3, 'Book three'],
      [4, 'The later books'],
    ],
    finished: 0,
    waiting: true,
    wiki: { mark: 'Wiki', note: 'From the writers’ own wiki.' },
  },
} as const satisfies Record<string, Setting>;

/** Pages that have another address now. */
export const blackShipMoved = {
  'guide/tbs-start': 'about/black-ship',
  'guide/tbs-credits': 'about/black-ship',
};
