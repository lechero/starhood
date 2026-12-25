import { sidePage } from './text';

// The noble houses in the first weeks of the civil war, after the wiki's list.

export type House = {
  name: string;
  side: 'astor' | 'waiting' | 'draymor';
  /** What binds her to the house at the head of her side. */
  tie: 'head' | 'vassal' | 'friend' | 'none';
  note: string;
  page?: string;
  /** The book has to be read this far before the page may say so. */
  spoils?: number;
};
export const houses: readonly House[] = [
  {
    name: 'Astor',
    side: 'astor',
    tie: 'head',
    note: 'The royal house. The Prince leads, and Princess Clara speaks for him. Blond hair and violet eyes.',
    page: sidePage('tbs-astor'),
  },
  {
    name: 'Kalon',
    side: 'astor',
    tie: 'vassal',
    note: 'Redford Kalon commands the royal yacht and later all fighters.',
  },
  {
    name: 'Winfield',
    side: 'astor',
    tie: 'vassal',
    note: 'Two sisters with blue hair: Juliana commands the Marines, and Cynthia guards the Princess.',
  },
  { name: 'Valto', side: 'astor', tie: 'vassal', note: 'Damian Valto is an admiral of the Prince.' },
  {
    name: 'Finnegan',
    side: 'astor',
    tie: 'friend',
    note: 'Holds the space beyond Gint Trax, where the Prince wants to gather.',
  },
  {
    name: 'Gimor',
    side: 'astor',
    tie: 'friend',
    note: 'Rules Volantis, Wyatt’s home. The book calls her neutral and known for waiting. The wiki counts her with the Prince.',
  },
  { name: 'Lintar', side: 'astor', tie: 'friend', note: 'George Lintar, old and loyal, does not like commoners.' },
  { name: 'Tempest', side: 'astor', tie: 'friend', note: 'A friend of the Prince. We know no more.' },
  { name: 'Ionatti', side: 'waiting', tie: 'none', note: 'Has not chosen.' },
  { name: 'Emerald', side: 'waiting', tie: 'none', note: 'A duchess leads her. Has not chosen.' },
  {
    name: 'Draymor',
    side: 'draymor',
    tie: 'head',
    note: 'Duke Cornelius of Camrim, once an Astor and uncle of the Prince. He calls himself Lord Regent.',
    page: sidePage('tbs-draymor'),
  },
  {
    name: 'Cayston',
    side: 'draymor',
    tie: 'vassal',
    note: 'Baron Leno commands the Rightful Path, and Samuel the black destroyer. She holds the Lingering Systems.',
    page: sidePage('tbs-cayston'),
  },
  { name: 'Cintor', side: 'draymor', tie: 'vassal', note: 'A vassal of the Duke. We know no more.' },
  {
    name: 'Tigan',
    side: 'draymor',
    tie: 'vassal',
    note: 'Cornelius Tigan is Admiral of the Third Fleet. His older brother Hadrien is a marquis.',
  },
  { name: 'Anderson', side: 'draymor', tie: 'friend', note: 'A friend of the Duke. We know no more.', spoils: 1 },
  {
    name: 'Ishtal',
    side: 'draymor',
    tie: 'friend',
    note: 'The house went over to the Duke, and Lukax Ishtal did not. He is one of the commanders of the Prince.',
  },
  { name: 'Wunder', side: 'draymor', tie: 'friend', note: 'A friend of the Duke. We know no more.' },
];
export const sideNames = {
  astor: 'With the Prince',
  waiting: 'Undecided',
  draymor: 'With the Duke',
} as const satisfies Record<House['side'], string>;
