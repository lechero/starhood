import type { BookPage } from '../../engine/encyclopedia-books';
import { inferredLength } from '../../engine/canon-fleet';
import {
  fleetNames,
  newSpeciesCraft,
  sizeOfHull,
  type Basis,
  type NewSpeciesHull,
  type Stock,
} from '../../engine/new-species-fleet';
import { armamentText } from '../../engine/armament';
import { builtHulls, hulls, newSpeciesShip } from '../../engine/new-species/hulls';
import { factText, type Fact, type Level } from '../../lib/encyclopedia/page';
import { emblems } from './emblems';
import { guides } from './guides';
import { factions } from './org';
import { shipTexts } from './ships';
import { species } from './species';
import { factionPage, speciesPage, type Faction } from './text';

// The pages of The New Species, a story by u/itsdirector: her peoples, her
// powers and every ship we have built. None of these ships is in the game's
// own list, so none of them ever flies on a live chart.

const levelOf: Record<Basis, Level> = { stated: 'official', inferred: 'worked', ours: 'ours' };
/** The old carrier is a museum of the United Systems today. */
export const servesUnder = (fleet: Stock): Faction => (fleet === 'old-human' ? 'united-systems' : fleet);
export const stations: readonly NewSpeciesHull[] = ['tns-urona-3', 'tns-mac-platform'];
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

function shipPage(hull: NewSpeciesHull): BookPage {
  const size = sizeOfHull(hull),
    text = shipTexts[hull],
    round = size.metres >= 100_000,
    level = levelOf[size.basis],
    guns = armamentText(newSpeciesShip(hull)!);
  const measure = (metres: number) => (round ? { value: metres / 1000, unit: 'km' } : { value: metres, unit: 'm' });
  const facts: Fact[] = [
    { label: round ? 'Diameter' : 'Length', ...measure(size.metres), level, at: size.at },
    ...(round
      ? []
      : [
          { label: 'Beam', ...measure(size.beam), level: 'ours' as const },
          { label: 'Height', ...measure(size.height), level: 'ours' as const },
        ]),
    ...(size.crew ? [{ label: 'Crew', value: size.crew, ...(text?.aboard ?? { level: 'worked' as const }) }] : []),
    ...(guns ? [{ label: 'Weapons on our model', value: guns, level: 'ours' as const }] : []),
    ...(size.sisters?.length
      ? [{ label: 'Sister ships', value: size.sisters.join(', '), level: 'official' as const }]
      : []),
    ...(text?.facts ?? []),
  ];
  return {
    id: hull,
    name: size.name,
    kind: stations.includes(hull) ? 'station' : newSpeciesCraft.includes(hull) ? 'craft' : 'ship',
    universe: 'new-species',
    type: size.kind,
    origin: fleetNames[size.fleet],
    description: size.role,
    color: hex(hulls[hull]!.spec.color),
    size: factText(measure(size.metres)),
    sizeLabel: round
      ? 'Diameter'
      : size.basis === 'ours'
        ? 'Our length'
        : inferredLength(hull)
          ? 'Inferred length'
          : 'Length',
    aliases: [text?.aliases, ...(size.sisters ?? [])].join(' '),
    facts,
    sections: [...(text?.sections ?? []), { title: 'How we found the size', text: size.why }],
    links: [
      { to: factionPage(servesUnder(size.fleet)), as: 'serves' },
      ...(text?.crew ?? []).map((id) => ({ to: speciesPage(id), as: 'crewed by' as const })),
      ...(text?.links ?? []),
    ],
    ...(size.spoiler ? { spoils: size.spoiler, secret: true as const } : {}),
    source: { hull },
  };
}

export const newSpeciesPages: BookPage[] = [
  ...builtHulls.map(shipPage),
  ...species.map((s): BookPage => ({
    id: speciesPage(s.id),
    name: s.name,
    kind: 'species',
    universe: 'new-species',
    type: s.type,
    origin: factions.find((f) => f.id === s.faction)?.name ?? 'The New Species',
    description: s.description,
    color: s.color,
    aliases: s.aliases,
    height: s.height,
    facts: [
      ...(s.height
        ? [{ label: 'Average height', value: s.height.meters, unit: 'm', level: s.height.level, at: s.height.at }]
        : []),
      ...s.facts,
    ],
    sections: s.sections,
    links: [...(s.faction ? [{ to: factionPage(s.faction), as: 'member of' as const }] : []), ...(s.links ?? [])],
    source: { figure: s.id },
  })),
  ...factions.map((f): BookPage => ({
    id: factionPage(f.id),
    name: f.name,
    kind: 'organization',
    universe: 'new-species',
    type: f.type,
    origin: 'The New Species',
    description: f.description,
    color: f.color,
    aliases: f.aliases,
    facts: f.facts,
    sections: f.sections,
    links: f.links,
    emblem: emblems[f.id],
    source: { emblem: emblems[f.id] },
  })),
  ...guides,
];
