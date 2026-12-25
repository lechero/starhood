import type { Article, Fact, Link } from '~/data/encyclopedia/page';
import type { Organisation } from '~/data/encyclopedia/organisation';
import type { SpeciesRecord } from '~/data/exforce/species';
import { fromArticle, hex, sized, type Entry } from './encyclopedia-entry';
import { exforceFleet, exforceSpecies } from './exforce-fleet';

// Every file in these folders is part of the encyclopedia. There is no list to
// keep: a new species or a new clan shows up when its file is there.
const all = <T>(files: Record<string, T | T[]>) => Object.values(files).flat() as T[];
const articles: Record<string, Article> = Object.assign(
  {},
  ...Object.values(
    import.meta.glob<Record<string, Article>>('../data/exforce/ships/*.ts', { eager: true, import: 'ships' }),
  ),
);
export const species = all(
  import.meta.glob<SpeciesRecord>('../data/exforce/species/*.ts', { eager: true, import: 'species' }),
).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
export const exforceOrganisations = all(
  import.meta.glob<Organisation[]>('../data/exforce/organisations/*.ts', { eager: true, import: 'organisations' }),
);

const missing = (id: string): Article => ({ summary: `Nothing has been written about ${id} yet.` });

const ships = exforceFleet.map((ship): Entry => {
  const people = exforceSpecies[ship.species];
  const length: Fact = { label: ship.sizeLabel ?? 'Length', value: ship.metres, unit: 'm', tier: 'ours' };
  return fromArticle(articles[ship.id] ?? missing(ship.name), {
    id: ship.id,
    name: ship.name,
    category: ship.category,
    type: ship.type,
    origin: people.name,
    universe: 'exforce',
    color: hex(people.color),
    ...sized(length),
    metres: ship.metres,
    facts: [length],
    source: { exforce: ship },
  });
});

const coalitions = {
  rindhalu: 'Rindhalu coalition',
  maxolhx: 'Maxolhx coalition',
  none: 'No coalition',
} as const;
export const peopleOf = (id: string) => species.find((s) => s.id === id);

const peoples = species.map((s): Entry => {
  const height: Fact | undefined = s.height
    ? { label: 'Height', value: s.height, unit: 'm', tier: s.heightTier ?? 'ours' }
    : undefined;
  const facts: Fact[] = [
    { label: 'Technology', value: s.tier ? `Tier ${s.tier}` : 'Beyond every tier', tier: 'wiki' },
    { label: 'Side', value: coalitions[s.coalition], tier: 'wiki' },
    ...(s.nickname ? [{ label: 'Soldiers call them', value: s.nickname, tier: 'wiki' as const }] : []),
    ...(height ? [height] : []),
  ];
  const links: Link[] = s.patron
    ? [{ to: 'species/' + s.patron, as: 'client of', ...(s.patronBook && { book: s.patronBook }) }]
    : [];
  // The article may name the patron too. Once is enough.
  const article = {
    ...s.article,
    links: s.article.links?.filter((l) => !(l.as === 'client of' && l.to === 'species/' + s.patron)),
  };
  return fromArticle(article, {
    id: 'species/' + s.id,
    name: s.name,
    category: 'Species',
    type: s.tier ? `Tier ${s.tier}` : 'Beyond every tier',
    origin: coalitions[s.coalition],
    universe: 'exforce',
    color: hex(s.color),
    aliases: s.nickname,
    ...(height ? sized(height) : {}),
    height: s.height ? { metres: s.height, tier: s.heightTier ?? 'ours' } : undefined,
    emblem: s.emblem,
    facts,
    links,
    source: s.figure ? { species: s } : s.id === 'elder-ai' ? { skippy: true } : { emblem: s.emblem },
  });
});

export const organisationEntry = (o: Organisation, more: Partial<Entry> = {}): Entry =>
  fromArticle(o.article, {
    id: o.id,
    name: o.name,
    category: 'Organizations',
    type: o.kind,
    origin: o.origin,
    universe: o.universe,
    color: hex(o.color),
    emblem: o.emblem,
    source: { emblem: o.emblem },
    ...more,
  });

export const exforceEntries: Entry[] = [
  ...ships,
  ...peoples,
  ...exforceOrganisations.map((o) => organisationEntry(o)),
];
