import { introduction as blackShip } from '~/data/black-ship/introduction';
import type { Introduction } from '~/data/encyclopedia/introduction';
import { tierIn, tiers, type Fact, type Link, type Section, type Tier, type Universe } from '~/data/encyclopedia/page';
import { introduction as exforce } from '~/data/exforce/introduction';
import { introduction as frontiers } from '~/data/frontiers/introduction';
import { introduction as newSpecies } from '~/data/new-species/introduction';
import { introduction as starhood } from '~/data/starhood/introduction';
import { aboutPage, bookNumber, finished, settingOf } from '../lib/encyclopedia/universes';
import { livingSol } from '../lib/world/system';
import { credits, entry, hex, type Entry, type Picture } from './encyclopedia-entry';
import { exforceFleet } from './exforce-fleet';

// Each universe has its text, and the thing that stands on the stage beside it.
const introductions: Record<Universe, [text: Introduction, source: Picture]> = {
  starhood: [starhood, { body: livingSol.bodies.find((b) => b.id === 'earth')! }],
  frontiers: [frontiers, { model: 'aurora' }],
  exforce: [exforce, { exforce: exforceFleet.find((s) => s.id === 'dutchman-1')! }],
  'new-species': [newSpecies, { hull: 'tns-thanatos' }],
  'black-ship': [blackShip, { hull: 'tbs-noir-navio' }],
};

const lower = (text: string) => text[0].toLowerCase() + text.slice(1);

/** What the marks mean that a reader meets in this universe and on this page, the surest first. */
function marks(universe: Universe, pages: readonly Entry[], here: readonly { tier?: Tier }[]): string {
  const used = new Set(
    [...pages.flatMap((e) => [...e.facts, ...e.sections, ...e.named, ...e.sources]), ...here].map((part) => part.tier),
  );
  const known = (Object.keys(tiers) as Tier[]).filter((tier) => used.has(tier)).map((tier) => tierIn(universe, tier));
  return 'A mark beside a line says how sure we are of it. ' + known.map((t) => `${t.mark}: ${lower(t.note)}`).join(' ');
}

/** The page of a universe about itself. `pages` are the others, of any universe. */
export function introductionPage(universe: Universe, pages: readonly Entry[]): Entry {
  const [text, source] = introductions[universe],
    { credit, color, books } = settingOf(universe),
    start = finished(universe, {}),
    own = pages.filter((e) => e.universe === universe);
  const facts: Fact[] = [
    ...(credit ? [{ label: 'Author', value: credit.author, tier: 'official' as const }] : []),
    ...(text.facts ?? []),
  ];
  const sources = [...credits(universe, facts), ...(text.sources ?? [])];
  const sections: Section[] = [
    { title: 'What it is about', text: text.about },
    { title: 'Where to begin', text: text.begin.text },
    ...(text.whose ? [{ title: 'Whose it is', text: text.whose }] : []),
    { title: 'What is ours', text: text.ours },
    ...(credit ? [{ title: 'How sure we are', text: [marks(universe, own, [...facts, ...sources]), ...(text.sure ?? [])] }] : []),
    ...(books
      ? [
          {
            title: 'Reading without spoilers',
            text: [
              'Tell the encyclopedia how far you have read, and it covers everything that happens later: names, facts, whole pages. At first it assumes ' +
                (start ? `you have read ${lower(bookNumber(universe, start))} and no more.` : 'you have read none of it.'),
              ...(text.covered ?? []),
            ],
          },
        ]
      : []),
  ];
  return entry({
    id: aboutPage(universe),
    name: text.name,
    category: 'Overviews',
    type: credit ? 'Book universe' : 'Our universe',
    origin: credit?.author ?? 'Starhood',
    universe,
    color: hex(color),
    description: text.summary,
    aliases: text.aliases?.join(', '),
    facts,
    sections,
    links: [
      ...text.begin.pages.map((to): Link => ({ to, as: 'start with' })),
      ...(text.overviews ?? []).map((to): Link => ({ to, as: 'see also' })),
    ],
    sources,
    source,
  });
}
