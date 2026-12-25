import type { Emblem } from './emblem';
import type { Article, Universe } from './page';

export const organisationKinds = [
  'Government',
  'Company',
  'Navy',
  'Fleet',
  'Agency',
  'Crew',
  'Clan',
  'Unit',
  'Faction',
  'People',
] as const;

// A page for any body of people. What the game already knows about its own
// powers (home, aims, relations, ships, ports, colour) is not repeated here:
// src/engine/encyclopedia.ts reads it from the game's tables.
export type Organisation = {
  id: `org/${string}`;
  name: string;
  kind: (typeof organisationKinds)[number];
  universe: Universe;
  // Whose it is: "Jeraptha", "Humanity", "Mars", "Independent".
  origin: string;
  color: number;
  emblem: Emblem;
  article: Article;
};
