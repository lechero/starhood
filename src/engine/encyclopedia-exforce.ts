import { exforceWiki, type Article, type Fact, type Link } from '~/data/encyclopedia/page';
import type { Organisation } from '~/data/encyclopedia/organisation';
import type { SpeciesRecord } from '~/data/exforce/species';
import { entry, fromArticle, hex, metres, type Entry } from './encyclopedia-entry';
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
  return fromArticle(articles[ship.id] ?? missing(ship.name), {
    id: ship.id,
    name: ship.name,
    category: ship.category,
    type: ship.type,
    origin: people.name,
    universe: 'exforce',
    color: hex(people.color),
    size: metres(ship.metres),
    sizeLabel: ship.sizeLabel ?? 'Length, ours',
    metres: ship.metres,
    facts: [{ label: ship.sizeLabel ?? 'Length', value: ship.metres, unit: 'm', tier: 'ours' }],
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
  const facts: Fact[] = [
    { label: 'Technology', value: s.tier ? `Tier ${s.tier}` : 'Beyond every tier', tier: 'wiki' },
    { label: 'Side', value: coalitions[s.coalition], tier: 'wiki' },
    ...(s.nickname ? [{ label: 'Soldiers call them', value: s.nickname, tier: 'wiki' as const }] : []),
    ...(s.height ? [{ label: 'Height', value: s.height, unit: 'm', tier: s.heightTier ?? ('ours' as const) }] : []),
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
    size: s.height ? s.height.toLocaleString('en-US') + ' m' : undefined,
    sizeLabel: 'Height',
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
    category: 'Organisations',
    type: o.kind,
    origin: o.origin,
    universe: o.universe,
    color: hex(o.color),
    emblem: o.emblem,
    source: { emblem: o.emblem },
    ...more,
  });

const cover = entry({
  id: 'about/exforce',
  name: 'Expeditionary Force',
  category: 'Overviews',
  type: 'Book universe',
  origin: 'Craig Alanson',
  universe: 'exforce',
  color: '#b9f27c',
  description:
    'A run of science fiction novels by Craig Alanson, in which humanity learns that the galaxy is at war, that everybody in it is stronger, and that a talking beer can may be its only hope.',
  sections: [
    {
      title: 'Fan work',
      text: [
        'The books, their people and their ships belong to Craig Alanson. These pages are written by fans in their own words. They are not made, checked or approved by him or his publisher.',
        'The books have few pictures and give almost no measurements. Every model and figure here is Starhood’s own design, drawn from what the text is said to say. The fan wiki is our main source, and each fact shows how sure we are of it.',
      ],
    },
    {
      title: 'Reading without spoilers',
      text: [
        'Tell the encyclopedia how far you have read, and it covers everything that happens later: names, facts, whole pages. At first it assumes you have read book 1 and no more.',
      ],
    },
  ],
  links: [
    { to: 'chart/patrons', as: 'see also' },
    { to: 'chart/heights', as: 'see also' },
    { to: 'chart/sizes', as: 'see also' },
  ],
  sources: [
    { title: 'Craig Alanson’s website', url: 'https://www.craigalanson.com/', tier: 'author' },
    exforceWiki('Expeditionary_Force_by_Craig_Alanson_Wiki', 'Expeditionary Force fan wiki'),
  ],
  source: { chart: 'patrons' },
});

export const exforceEntries: Entry[] = [
  ...ships,
  ...peoples,
  ...exforceOrganisations.map((o) => organisationEntry(o)),
  cover,
];
