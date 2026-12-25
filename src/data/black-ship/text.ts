import type { BlackShipFleet } from '../../engine/black-ship-fleet';
import type { Article, Fact, Height, Section, ShipArticle } from '../encyclopedia/page';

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

export type PeopleText = Article & {
  id: PeopleId;
  name: string;
  type: string;
  color: string;
  height: Height;
  side: SideId;
  sections: Section[];
  facts: Fact[];
};
export type SideText = Article & {
  id: SideId;
  name: string;
  type: string;
  color: string;
  sections: Section[];
  facts: Fact[];
};
export type ShipText = ShipArticle<PeopleId>;
/** A page about an idea, a battle or a place. Its picture is drawn by the scene of the same id. */
export type TopicText = Article & {
  id: string;
  name: string;
  type: string;
  color: string;
  sections: Section[];
};
