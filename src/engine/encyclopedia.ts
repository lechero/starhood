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

export const categories = ['Ships', 'Small craft', 'Ordnance', 'Stations', 'Outposts', 'Worlds'] as const;
export type Category = (typeof categories)[number];
export type Specimen = 'aurora' | 'petrel' | keyof typeof workboats | Round;
type Source =
  { capital: Capital } | { port: Port } | { site: Site } | { body: Body } | { model: Specimen } | { vessel: Class };
export type Entry = {
  id: string;
  name: string;
  category: Category;
  type: string;
  origin: string;
  description: string;
  color: string;
  size?: string;
  sizeLabel?: string;
  aliases?: string;
  source: Source;
};
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
// A class shares its name with other entries, so its link says what it is.
export const classEntry = (hull: Class) => 'class-' + hull.toLowerCase().replace(/ /g, '-');
const metres = (m: number) => m.toLocaleString('en-US') + ' m';
const worldName = (id: string) => livingSol.bodies.find((b) => b.id === id)?.name ?? id;

export const encyclopedia: Entry[] = [
  {
    id: 'aurora',
    name: 'UES Aurora',
    type: 'Explorer · CV-01',
    origin: 'EDF',
    category: 'Ships',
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
    category: isCraft(c.hull) ? 'Small craft' : 'Ships',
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
      category: 'Ships',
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
    category: 'Small craft',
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
      category: 'Small craft',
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
      category: 'Ordnance',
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
        category: 'Stations',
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
    category: 'Outposts',
    type: site.type,
    origin: worldName(site.world),
    description: site.story,
    color: hex(site.color),
    source: { site },
  })),
  ...livingSol.bodies.map((body): Entry => ({
    id: body.id,
    name: body.name,
    category: 'Worlds',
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
];

export function searchEntries(query: string, group?: Category) {
  const tokens = query.toLowerCase().trim().split(/\s+/);
  return encyclopedia.filter((item) => {
    if (group && item.category !== group) return false;
    const text = [item.name, item.type, item.origin, item.category, item.aliases].join(' ').toLowerCase();
    return tokens.every((token) => text.includes(token));
  });
}
