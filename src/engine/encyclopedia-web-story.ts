import { classmates, type Fact, type ShipArticle, type Tier, type Universe } from '~/data/encyclopedia/page';
import { armamentText } from './armament';
import { credits, fromArticle, hex, sized, type Category, type Entry } from './encyclopedia-entry';
import type { Basis } from './fleet-table';
import { librarySize, libraryShip, type LibraryId } from './library';

// The page of a ship from a story that is told on the web. Such a story has a
// table of sizes with a reason for each, and every ship we built has mounts
// that say what she shoots with. The New Species and The Black Ship share it.

const tierOf: Record<Basis, Tier> = { stated: 'stated', inferred: 'worked', ours: 'ours' };

export type StoryShip = {
  hull: LibraryId;
  universe: Universe;
  category: Category;
  /** The name of her fleet, and the page of the power that flies her. */
  fleet: string;
  power: string;
  color: number;
  text?: ShipArticle<string>;
  /** The page of a people that is aboard. */
  people: (id: string) => string;
  /** How sure the names of her sisters are. */
  sisters: Tier;
};

export function storyShip({ hull, universe, category, fleet, power, color, text, people, sisters }: StoryShip): Entry {
  const size = librarySize(hull),
    { crew = [], aboard, ...article } = text ?? { sections: [] },
    // Kilometers across is a world and has no bow.
    round = size.metres >= 100_000,
    // A length from the source does not make the beam one.
    cross: Tier = size.cross ?? 'ours',
    crossAt = cross === 'stated' ? size.at : undefined,
    guns = armamentText(libraryShip(hull)!);
  const measure = (metres: number) => (round ? { value: metres / 1000, unit: 'km' } : { value: metres, unit: 'm' });
  const length: Fact = {
    label: round ? 'Diameter' : 'Length',
    ...measure(size.metres),
    tier: tierOf[size.basis],
    at: size.at,
  };
  const facts: Fact[] = [
    length,
    ...(round
      ? []
      : [
          { label: 'Beam', ...measure(size.beam), tier: cross, at: crossAt },
          { label: 'Height', ...measure(size.height), tier: cross, at: crossAt },
        ]),
    ...(size.crew ? [{ label: 'Crew', value: size.crew, ...(aboard ?? { tier: 'worked' as const }) }] : []),
    ...(guns ? [{ label: 'Weapons on our model', value: guns, tier: 'ours' as const }] : []),
  ];
  return fromArticle(
    { ...article, summary: size.role, book: size.spoiler },
    {
      id: hull,
      name: size.name,
      category,
      type: size.kind,
      origin: fleet,
      universe,
      color: hex(color),
      ...sized(length),
      metres: size.metres,
      facts,
      named: classmates((size.sisters ?? []).map((name) => ({ name })), sisters),
      sections: [{ title: 'How we found the size', text: [size.why] }],
      links: [
        { to: power, as: 'operated by' },
        ...crew.map((id) => ({ to: people(id), as: 'crewed by' as const })),
      ],
      sources: credits(universe, [...facts, ...(article.facts ?? [])]),
      source: { hull },
    },
  );
}
