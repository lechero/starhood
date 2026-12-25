import type { Fact } from '~/data/encyclopedia/page';
import { emblems } from '~/data/new-species/emblems';
import { factions } from '~/data/new-species/org';
import { shipTexts } from '~/data/new-species/ships';
import { species } from '~/data/new-species/species';
import { factionPage, speciesPage, type Faction, type SpeciesId } from '~/data/new-species/text';
import { credits, fromArticle, sized, type Entry } from './encyclopedia-entry';
import { storyShip } from './encyclopedia-web-story';
import { builtHulls, hulls } from './new-species/hulls';
import { fleetNames, newSpeciesCraft, sizeOfHull, type NewSpeciesHull, type Stock } from './new-species-fleet';

// The pages of The New Species, a story by u/itsdirector: her peoples, her
// powers and every ship we have built. None of these ships is in the game's
// own list, so none of them ever flies on a live chart.
const universe = 'new-species' as const,
  story = 'The New Species';

/** The old carrier is a museum of the United Systems today. */
const servesUnder = (fleet: Stock): Faction => (fleet === 'old-human' ? 'united-systems' : fleet);
const stations: readonly NewSpeciesHull[] = ['tns-urona-3', 'tns-mac-platform'];

const ships = builtHulls.map((hull) => {
  const { fleet } = sizeOfHull(hull);
  return storyShip({
    hull,
    universe,
    category: stations.includes(hull) ? 'Stations' : newSpeciesCraft.includes(hull) ? 'Small craft' : 'Ships',
    fleet: fleetNames[fleet],
    power: factionPage(servesUnder(fleet)),
    color: hulls[hull]!.spec.color,
    text: shipTexts[hull],
    people: (id) => speciesPage(id as SpeciesId),
    sisters: 'stated',
  });
});

const peoples = species.map((s): Entry => {
  const facts: Fact[] = s.height
    ? [{ label: 'Height', value: s.height.metres, unit: 'm', tier: s.height.tier, at: s.height.at }]
    : [];
  return fromArticle(s, {
    id: speciesPage(s.id),
    name: s.name,
    category: 'Species',
    type: s.type,
    origin: factions.find((f) => f.id === s.faction)?.name ?? story,
    universe,
    color: s.color,
    ...(facts.length ? sized(facts[0]) : {}),
    height: s.height,
    facts,
    links: s.faction ? [{ to: factionPage(s.faction), as: 'part of' }] : [],
    sources: credits(universe, [...facts, ...s.facts]),
    source: { figure: s.id },
  });
});

const powers = factions.map((f) =>
  fromArticle(f, {
    id: factionPage(f.id),
    name: f.name,
    category: 'Organizations',
    type: f.type,
    origin: story,
    universe,
    color: f.color,
    emblem: emblems[f.id],
    sources: credits(universe, f.facts),
    source: { emblem: emblems[f.id] },
  }),
);

export const newSpeciesEntries: Entry[] = [...ships, ...peoples, ...powers];
