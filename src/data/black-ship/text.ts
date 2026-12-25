import type { Fact, Level, Link, Section } from '../../lib/encyclopedia/page';
import type { BlackShipFleet } from '../../engine/black-ship-fleet';

// The shapes of the texts about The Black Ship. Chapter and time go with a
// fact, in our own words and never as a quote.

export type PeopleId = 'tbs-human' | 'tbs-drazzan' | 'tbs-ykanti';
export type SideId =
  | 'tbs-astor'
  | 'tbs-draymor'
  | 'tbs-cayston'
  | 'tbs-black-ships'
  | 'tbs-principality'
  | 'tbs-wood-shaft'
  | 'tbs-drazzan'
  | 'tbs-ykanti'
  | 'tbs-pirates'
  | 'tbs-others';
export const peoplePage = (id: PeopleId) => 'species/' + id;
export const sidePage = (id: SideId) => 'org/' + id;
export const techPage = (id: string) => 'technology/tbs-' + id;
export const battlePage = (id: string) => 'battle/tbs-' + id;
export const placePage = (id: string) => 'place/tbs-' + id;

/** The page that lists the ships of a fleet. Each ship stands under one side only. */
export const sideOf: Record<BlackShipFleet, SideId> = {
  black: 'tbs-black-ships',
  astor: 'tbs-astor',
  navy: 'tbs-astor',
  cayston: 'tbs-cayston',
  drazzan: 'tbs-drazzan',
  ykanti: 'tbs-ykanti',
  pirate: 'tbs-pirates',
  'wood-shaft': 'tbs-wood-shaft',
  civil: 'tbs-principality',
  others: 'tbs-others',
};

export type PeopleText = {
  id: PeopleId;
  name: string;
  type: string;
  description: string;
  color: string;
  /** Standing height in meters. */
  height: { meters: number; level: Level; at?: string };
  side: SideId;
  sections: Section[];
  facts: Fact[];
  links?: Link[];
  aliases?: string;
};
export type SideText = {
  id: SideId;
  name: string;
  type: string;
  description: string;
  color: string;
  sections: Section[];
  facts: Fact[];
  links?: Link[];
  aliases?: string;
};
/** Name, class and sizes of a ship come from the size table, and her guns from her mounts. */
export type ShipText = {
  /** What she is and did, then how she is built. */
  sections: Section[];
  crew?: PeopleId[];
  aboard?: { level: Level; at?: string };
  facts?: Fact[];
  links?: Link[];
  aliases?: string;
};
/** A page about an idea, a battle or a place. Its picture is drawn by the scene of the same id. */
export type TopicText = {
  id: string;
  name: string;
  type: string;
  description: string;
  color: string;
  sections: Section[];
  facts?: Fact[];
  links?: Link[];
  aliases?: string;
};
