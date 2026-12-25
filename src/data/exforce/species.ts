import type { Emblem } from '../encyclopedia/emblem';
import type { Article } from '../encyclopedia/page';

// One file in ./species is one people. The patron chart and the height chart
// are drawn from these records, so a change here changes both.
export type SpeciesRecord = {
  // Its page is species/<id>.
  id: string;
  name: string;
  // What human soldiers call them.
  nickname?: string;
  // 0 is the Elders, 1 the two that lead the galaxy, 5 no spaceflight.
  tier: number;
  coalition: 'rindhalu' | 'maxolhx' | 'none';
  // The id of the species that rules or protects it.
  patron?: string;
  // The book that gives the bond away, if it is a spoiler.
  patronBook?: number;
  // Standing height in metres, for the ones whose body is known, and whether
  // the books say it or we worked it out.
  height?: number;
  heightTier?: 'wiki' | 'measured' | 'ours';
  color: number;
  emblem: Emblem;
  // There is a sculpted figure in src/engine/exforce/figures/<id>.ts.
  figure: boolean;
  article: Article;
};
