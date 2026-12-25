import type { BookPage } from '../../engine/encyclopedia-books';
import {
  blackShipCraft,
  blackShipFleets,
  blackShipSize,
  blackShipStations,
  type BlackShipHull,
} from '../../engine/black-ship-fleet';
import { blackShipShip, builtHulls, hulls } from '../../engine/black-ship/hulls';
import { armamentText } from '../../engine/armament';
import { factText, type Fact, type Level } from '../../lib/encyclopedia/page';
import type { Basis } from '../../engine/fleet-table';
import { battles } from './battles';
import { emblems } from './emblems';
import { guideTexts } from './guides';
import { sides } from './org';
import { places } from './places';
import { shipTexts } from './ships';
import { peoples } from './species';
import { technology } from './technology';
import { battlePage, peoplePage, placePage, sideOf, sidePage, techPage, type TopicText } from './text';

// The pages of The Black Ship, Book one, a story by u/EkhidnaWritez: her
// peoples, powers, battles, places and every ship we have built. The ships are
// guests. None of them is in the game's own list, so none ever flies on a
// live chart. The universe waits for the author's yes in lib/encyclopedia/page.

const universe = 'black-ship' as const,
  story = 'The Black Ship';
const levelOf: Record<Basis, Level> = { stated: 'official', inferred: 'worked', ours: 'ours' };
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
/** Where something is first seen is a chapter, and so its own place in the book. */
const placed = (facts: readonly Fact[] = []) =>
  facts.map((f) => (f.label === 'First seen' && !f.at ? { ...f, at: 'ch ' + /\d+/.exec(String(f.value)) } : f));
/** Ships of the later books. */
const later = { spoils: 2, secret: true } as const;

function shipPage(hull: BlackShipHull): BookPage {
  const size = blackShipSize(hull),
    text = shipTexts[hull],
    level = levelOf[size.basis],
    guns = armamentText(blackShipShip(hull)!);
  // A length from the book does not make the beam one.
  const cross: Level = size.cross === 'stated' ? 'official' : (size.cross ?? 'ours');
  const crossAt = cross === 'official' ? size.at : undefined;
  const facts: Fact[] = [
    { label: 'Length', value: size.metres, unit: 'm', level, at: size.at },
    { label: 'Beam', value: size.beam, unit: 'm', level: cross, at: crossAt },
    { label: 'Height', value: size.height, unit: 'm', level: cross, at: crossAt },
    ...(size.crew ? [{ label: 'Crew', value: size.crew, ...(text?.aboard ?? { level: 'worked' as const }) }] : []),
    ...(guns ? [{ label: 'Weapons on our model', value: guns, level: 'ours' as const }] : []),
    ...(size.sisters?.length ? [{ label: 'Known ships', value: size.sisters.join(', '), level: 'wiki' as const }] : []),
    ...placed(text?.facts),
  ];
  return {
    id: hull,
    name: size.name,
    kind: blackShipStations.includes(hull) ? 'station' : blackShipCraft.includes(hull) ? 'craft' : 'ship',
    universe,
    type: size.kind,
    origin: blackShipFleets[size.fleet],
    description: size.role,
    color: hex(hulls[hull]!.spec.color),
    size: factText({ value: size.metres, unit: 'm' }),
    sizeLabel: size.basis === 'stated' ? 'Length' : size.basis === 'inferred' ? 'Inferred length' : 'Our length',
    aliases: [text?.aliases, ...(size.sisters ?? [])].join(' '),
    facts,
    sections: [...(text?.sections ?? []), { title: 'How we found the size', text: size.why }],
    links: [
      { to: sidePage(sideOf[size.fleet]), as: 'serves' },
      ...(text?.crew ?? []).map((id) => ({ to: peoplePage(id), as: 'crewed by' as const })),
      ...(text?.links ?? []),
    ],
    ...(size.spoiler ? later : {}),
    source: { hull },
  };
}

const topicPage = (id: string, kind: BookPage['kind'], topic: TopicText, source: BookPage['source']): BookPage => ({
  id,
  name: topic.name,
  kind,
  universe,
  type: topic.type,
  origin: story,
  description: topic.description,
  color: topic.color,
  aliases: topic.aliases,
  facts: placed(topic.facts),
  sections: topic.sections,
  links: topic.links,
  source,
});

export const blackShipPages: BookPage[] = [
  ...builtHulls.map(shipPage),
  ...peoples.map((p): BookPage => ({
    id: peoplePage(p.id),
    name: p.name,
    kind: 'species',
    universe,
    type: p.type,
    origin: sides.find((s) => s.id === p.side)?.name ?? story,
    description: p.description,
    color: p.color,
    aliases: p.aliases,
    height: p.height,
    facts: [
      { label: 'Average height', value: p.height.meters, unit: 'm', level: p.height.level, at: p.height.at },
      ...placed(p.facts),
    ],
    sections: p.sections,
    links: [{ to: sidePage(p.side), as: 'member of' }, ...(p.links ?? [])],
    source: { scene: 'people', topic: p.id },
  })),
  ...sides.map((s): BookPage => ({
    id: sidePage(s.id),
    name: s.name,
    kind: 'organization',
    universe,
    type: s.type,
    origin: story,
    description: s.description,
    color: s.color,
    aliases: s.aliases,
    facts: placed(s.facts),
    sections: s.sections,
    links: s.links,
    emblem: emblems[s.id],
    source: { emblem: emblems[s.id] },
  })),
  ...technology.map((t) => topicPage(techPage(t.id), 'technology', t, { scene: 'technology', topic: t.id })),
  ...battles.map((b) => topicPage(battlePage(b.id), 'battle', b, { scene: 'battle', topic: b.id })),
  ...places.map((p) => topicPage(placePage(p.id), 'world', p, { scene: 'place', topic: p.id })),
  ...guideTexts.map((g) => topicPage(g.id, 'guide', g, g.scene ? { scene: g.scene, topic: g.id } : { text: true })),
];
