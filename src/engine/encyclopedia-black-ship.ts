import type { Introduction } from '~/data/encyclopedia/introduction';
import type { Fact } from '~/data/encyclopedia/page';
import { battles } from '~/data/black-ship/battles';
import { emblems } from '~/data/black-ship/emblems';
import { guides } from '~/data/black-ship/guides';
import { introduction } from '~/data/black-ship/introduction';
import { sides } from '~/data/black-ship/org';
import { places } from '~/data/black-ship/places';
import { shipTexts } from '~/data/black-ship/ships';
import { peoples as people } from '~/data/black-ship/species';
import { technology } from '~/data/black-ship/technology';
import {
  battlePage,
  peoplePage,
  placePage,
  sideOf,
  sidePage,
  techPage,
  type PeopleId,
  type TopicText,
} from '~/data/black-ship/text';
import { builtHulls, hulls } from './black-ship/hulls';
import { blackShipCraft, blackShipFleets, blackShipSize, blackShipStations } from './black-ship-fleet';
import { credits, fromArticle, sized, type Category, type Entry, type Picture } from './encyclopedia-entry';
import { storyShip } from './encyclopedia-web-story';

// The pages of The Black Ship, Book one, a story by u/EkhidnaWritez: her
// peoples, powers, battles, places and every ship we have built. The ships are
// guests. None of them is in the game's own list, so none ever flies on a
// live chart. The universe waits for the author's yes in data/black-ship/universe.ts.
const universe = 'black-ship' as const,
  story = 'The Black Ship';

/** Where something is first seen is a chapter, and so its own place in the book. */
const placed = <T extends { facts?: Fact[] }>(text: T): T => ({
  ...text,
  facts: text.facts?.map((f) =>
    f.label === 'First seen' && !f.at ? { ...f, at: 'ch ' + /\d+/.exec(String(f.value)) } : f,
  ),
});

const ships = builtHulls.map((hull) => {
  const { fleet } = blackShipSize(hull);
  return storyShip({
    hull,
    universe,
    category: blackShipStations.includes(hull) ? 'Stations' : blackShipCraft.includes(hull) ? 'Small craft' : 'Ships',
    fleet: blackShipFleets[fleet],
    power: sidePage(sideOf[fleet]),
    color: hulls[hull]!.spec.color,
    text: shipTexts[hull] && placed(shipTexts[hull]),
    people: (id) => peoplePage(id as PeopleId),
    sisters: 'wiki',
  });
});

const peoples = people.map((p): Entry => {
  const facts: Fact[] = [
    { label: 'Height', value: p.height.metres, unit: 'm', tier: p.height.tier, at: p.height.at },
  ];
  return fromArticle(placed(p), {
    id: peoplePage(p.id),
    name: p.name,
    category: 'Species',
    type: p.type,
    origin: sides.find((s) => s.id === p.side)?.name ?? story,
    universe,
    color: p.color,
    ...sized(facts[0]),
    height: p.height,
    facts,
    links: [{ to: sidePage(p.side), as: 'part of' }],
    sources: credits(universe, [...facts, ...p.facts]),
    source: { scene: 'people', topic: p.id },
  });
});

const topicPage = (id: string, category: Category, topic: TopicText, source: Picture): Entry =>
  fromArticle(placed(topic), {
    id,
    name: topic.name,
    category,
    type: topic.type,
    origin: story,
    universe,
    color: topic.color,
    sources: credits(universe, topic.facts),
    source,
  });

const powers = sides.map((s) => ({
  ...topicPage(sidePage(s.id), 'Organizations', s, { emblem: emblems[s.id] }),
  emblem: emblems[s.id],
}));

export const blackShipEntries: Entry[] = [
  ...ships,
  ...peoples,
  ...powers,
  ...technology.map((t) => topicPage(techPage(t.id), 'Technology', t, { scene: 'technology', topic: t.id })),
  ...battles.map((b) => topicPage(battlePage(b.id), 'Battles', b, { scene: 'battle', topic: b.id })),
  ...places.map((p) => topicPage(placePage(p.id), 'Worlds', p, { scene: 'place', topic: p.id })),
  ...guides.map((g) => topicPage(g.id, 'Overviews', g, g.scene ? { scene: g.scene, topic: g.id } : { text: true })),
];

/** Her row in the table of encyclopedia-introduction.ts. */
export const blackShipIntroduction: Record<typeof universe, [text: Introduction, source: Picture]> = {
  [universe]: [introduction, { hull: 'tbs-noir-navio' }],
};
