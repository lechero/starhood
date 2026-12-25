import type { Body } from '../lib/astro/types';
import { livingSol } from '../lib/world/system';
import { shipSite } from '../lib/flight/ship-belt';
import { inferredLength } from './canon-fleet';
import { capitals, craft, isCraft, type Capital } from './capitals';
import { lengthM } from './aurora/airframes';
import { rounds, type Round } from './aurora/ordnance-flight';
import { designs, designFor, facilitiesFor, facilityKey } from './facilities';
import type { Port } from './ship-ports';
import { workboats } from './mining-shift';
import { sites, type Site } from './outposts/catalog';
import { classes, isWarship, registry, type Class } from '../lib/flight/registry';
import {
  covered,
  isOpen,
  kinds,
  lateDiscovery,
  linkIndex,
  universes,
  type Fact,
  type Kind,
  type Link,
  type Reading,
  type Section,
  type Universe,
} from '../lib/encyclopedia/page';
import type { LibraryId } from './library-hulls';
import type { Faction, SpeciesId } from '../data/new-species/text';
import { newSpeciesPages } from '../data/new-species';
import { blackShipPages } from '../data/black-ship';
import type { PeopleId, SideId } from '../data/black-ship/text';
import { classEntry, partPages } from './part-pages';
import { components } from '../lib/fitting/components';

export type Specimen = 'aurora' | 'petrel' | keyof typeof workboats | Round;
/** The picture of a page: a 3D model, a drawing, or none. */
export type Source =
  | { capital: Capital }
  | { port: Port }
  | { site: Site }
  | { body: Body }
  | { model: Specimen }
  | { vessel: Class }
  /** A ship that is in the encyclopedia and not in the game. */
  | { hull: LibraryId }
  /** A part of the catalog. */
  | { part: string }
  /** A flat drawing: the figure of a species, or the emblem and fleet of a faction. */
  | { figure: SpeciesId | PeopleId }
  | { fleet: Faction | SideId }
  /** A drawing that explains something: an idea, a battle, a place, a comparison. */
  | { scene: 'technology' | 'battle' | 'place' | 'line-up' | 'houses' | 'animals'; topic: string }
  | { text: true };
export type Entry = {
  id: string;
  name: string;
  kind: Kind;
  universe: Universe;
  type: string;
  origin: string;
  /** What a reader learns in one breath. Longer text goes into sections. */
  description: string;
  color: string;
  size?: string;
  sizeLabel?: string;
  aliases?: string;
  facts?: readonly Fact[];
  sections?: readonly Section[];
  /** Each link is written on one of its two pages. */
  links?: readonly Link[];
  /** The book this whole page gives away. */
  spoils?: number;
  /** Her name alone would give it away, so lists do not show it. */
  secret?: true;
  source: Source;
};
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const metres = (m: number) => m.toLocaleString('en-US') + ' m';
const worldName = (id: string) => livingSol.bodies.find((b) => b.id === id)?.name ?? id;

const everything: Entry[] = [
  {
    id: 'aurora',
    name: 'UES Aurora',
    type: 'Explorer · CV-01',
    origin: 'EDF',
    kind: 'ship',
    universe: 'frontiers',
    color: '#83e8ff',
    description:
      'Aurora carries two closed fighter bays, a shuttle apron in her waist and six torpedo tubes. Her 1,477 m hull is the reference for fleet scale comparisons.',
    size: metres(1477),
    source: { model: 'aurora' },
    aliases: 'flagship carrier',
  },
  ...[...capitals, ...craft].map((c): Entry => ({
    id: c.hull,
    name: c.name,
    kind: isCraft(c.hull) ? 'craft' : 'ship',
    // Two frigates of the Earth fleet are our own. The rest come from the books.
    universe: c.hull === 'vigil' || c.hull === 'wayfarer' ? 'starhood' : 'frontiers',
    type: c.kind,
    origin: c.faction,
    description: c.role,
    color: hex(c.color),
    size: metres(c.span),
    sizeLabel:
      c.hull === 'karuzara'
        ? 'Model span'
        : c.hull === 'ton-emora'
          ? 'Diameter'
          : inferredLength(c.hull)
            ? 'Inferred length'
            : 'Length',
    aliases: c.hull === 'vigil' ? 'Talon' : c.hull === 'wayfarer' ? 'Rook' : undefined,
    source: { capital: c },
  })),
  // The eleven classes that work Sol's lanes: the hulls of the ship registry,
  // the charts and the fleet. Each is shown with its default fit and a full hold.
  ...classes.map((hull): Entry => {
    const spec = registry[hull];
    return {
      id: classEntry(hull),
      name: hull,
      kind: 'ship',
      universe: 'starhood',
      type: spec.role + ' · ' + spec.code,
      origin: spec.operator,
      description: spec.description,
      color: spec.paint,
      source: { vessel: hull },
      aliases: ['class', spec.fitting, spec.assignment, isWarship(hull) ? 'warship' : 'civil'].join(' '),
    };
  }),
  {
    id: 'petrel',
    name: 'Petrel',
    kind: 'craft',
    universe: 'starhood',
    type: 'Shuttle',
    origin: 'Aurora',
    color: '#76dfff',
    size: metres(lengthM.petrel),
    description:
      'A cargo shuttle with a rear loading ramp and two swivelling engine pods. The pods tilt for the short lift off Aurora’s apron.',
    source: { model: 'petrel' },
  },
  ...(Object.keys(workboats) as (keyof typeof workboats)[]).map((id): Entry => {
    const boat = workboats[id];
    return {
      id: boat.name.toLowerCase(),
      name: boat.name,
      kind: 'craft',
      universe: 'starhood',
      type: boat.role,
      origin: 'Mining fleet',
      description: boat.description,
      color: '#ffbf7a',
      size: metres(boat.metres),
      source: { model: id },
    };
  }),
  ...(['Missiles', 'Torpedoes'] as const).map((kind): Entry => {
    const missile = kind === 'Missiles';
    return {
      id: missile ? 'missile' : 'torpedo',
      name: missile ? 'Missile' : 'Torpedo',
      kind: 'ordnance',
      universe: 'frontiers',
      type: missile ? 'Vertical launch' : 'Tube launch',
      origin: 'Aurora',
      color: missile ? '#ff9679' : '#ffce87',
      size: metres(rounds[kind].length),
      sizeLabel: 'Model length',
      description:
        (missile ? 'Leaves one of three dorsal launchers' : 'Clears a forward or aft tube') +
        ' at ' +
        rounds[kind].eject +
        ' m/s before ignition. The model spans ' +
        rounds[kind].span +
        ' m including fins and bands.',
      source: { model: kind },
      aliases: kind,
    };
  }),
  ...livingSol.bodies.filter(shipSite).flatMap((body) =>
    facilitiesFor(body.id).map((port): Entry => {
      const station = designs[designFor(port)];
      return {
        id: facilityKey(port),
        name: port.name,
        kind: 'station',
        universe: 'starhood',
        type: station.name,
        origin: body.name,
        description: station.role,
        color: hex(port.color),
        source: { port },
        aliases: station.modules.join(' '),
      };
    }),
  ),
  ...sites.map((site): Entry => ({
    id: 'site/' + site.id,
    name: site.name,
    kind: 'outpost',
    universe: 'starhood',
    type: site.type,
    origin: worldName(site.world),
    description: site.story,
    color: hex(site.color),
    source: { site },
  })),
  ...livingSol.bodies.map((body): Entry => ({
    id: body.id,
    name: body.name,
    kind: 'world',
    universe: 'real',
    type: body.kind.replace('-', ' '),
    origin: worldName(body.parentId ?? 'sun'),
    description:
      body.note ??
      (body.parentId ? 'Orbits ' + worldName(body.parentId) + '.' : 'The central star of the Solar System.'),
    size: (body.radiusKm * 2).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' km',
    sizeLabel: 'Diameter',
    color: body.color,
    source: { body },
  })),
  ...newSpeciesPages,
  ...blackShipPages,
  ...partPages(components),
];
export const encyclopedia = everything.filter((entry) => isOpen(entry.universe));
const byId = new Map(encyclopedia.map((entry) => [entry.id, entry]));
export const entryById = (id: string) => byId.get(id);

const links = linkIndex(encyclopedia);
/** The pages one page leads to, under their headings. Both ends of a link show it. */
export function relatedTo(id: string): { heading: string; entries: Entry[] }[] {
  return [...(links.get(id) ?? [])].map(([heading, ids]) => ({
    heading,
    entries: ids.flatMap((to) => byId.get(to) ?? []),
  }));
}

/** The name a list may show. Some names are a spoiler by themselves. */
export const hidden = (entry: Entry, reading: Reading) =>
  !!entry.secret && covered(entry.spoils, entry.universe, reading);
export const titleOf = (entry: Entry, reading: Reading) => (hidden(entry, reading) ? lateDiscovery : entry.name);

export type Search = { kind?: Kind; universe?: Universe; reading?: Reading };
export function searchEntries(query: string, { kind, universe, reading = {} }: Search = {}) {
  const tokens = query.toLowerCase().trim().split(/\s+/);
  return encyclopedia.filter((item) => {
    if (kind && item.kind !== kind) return false;
    if (universe && item.universe !== universe) return false;
    // A covered name must not be found by typing it.
    const words = hidden(item, reading)
      ? [lateDiscovery]
      : [item.name, item.type, item.origin, item.aliases, universes[item.universe].name];
    const text = [...words, kinds[item.kind]].join(' ').toLowerCase();
    return tokens.every((token) => text.includes(token));
  });
}
