import type { Fact, Link } from '~/data/encyclopedia/page';
import type { Organisation } from '~/data/encyclopedia/organisation';
import { classArticles } from '~/data/starhood/classes';
import { forces } from '~/data/starhood/forces';
import { portArticles } from '~/data/starhood/ports';
import { powers } from '~/data/starhood/powers';
import type { Body } from '../lib/astro/types';
import { classes, registry } from '../lib/flight/registry';
import { holdingAt, takingsOf } from '../lib/flight/ship-holdings';
import { beltSite, shipSite } from '../lib/flight/ship-belt';
import { portFamily } from '../lib/flight/ship-stations';
import { operatorOf } from '../lib/vessel/raid-report';
import { FACTIONS, FACTION_IDS, initialRelations, relation, type FactionId } from '../lib/world/factions';
import { FACTION_COLOR, SQUADRONS, type Squadron } from '../lib/world/forces';
import { PORT_IDS, PORTS, type PortId } from '../lib/world/ports';
import { NAVIES, NAVY } from '../lib/world/service';
import { livingSol } from '../lib/world/system';
import { entry, fromArticle, hex, metres, type Entry } from './encyclopedia-entry';
import { classPage, forcePages, powerPage } from './encyclopedia-links';
import { organisationEntry } from './encyclopedia-exforce';
import { designs, designFor, facilitiesFor, facilityKey } from './facilities';
import { workboats } from './mining-shift';
import { sites } from './outposts/catalog';

// The Living Sol: its powers, their ships and places. The names, the owners and
// the numbers are read from the game's own tables, so a new squadron or a new
// station has its line here without any work. Only the prose is in src/data.
const bodies = livingSol.bodies;
export // 6.42 × 10²³, with real raised digits.
const scientific = (n: number) =>
  n.toExponential(2).replace(/e\+?(-?\d+)/, (_, power: string) => ' × 10' + [...power].map((d) => (d === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)])).join(''));
const worldName = (id: string) => bodies.find((b) => b.id === id)?.name ?? id;

const forcePage = (s: Squadron) => forcePages[s.force] ?? powerPage(s.faction);
const flown = (list: Squadron[]) => list.flatMap((s) => s.ships.map((ship) => ({ ...ship, squadron: s })));

// The names on the page of a force: each squadron, then her ships.
const muster = (list: Squadron[]) =>
  list.map((s) => ({
    title: s.name,
    list: s.ships.map((ship) => ({ name: ship.name, note: ship.hull, id: classPage(ship.hull) })),
  }));

// Two powers that are neither friends nor rivals have nothing to say here.
const relations = initialRelations();
const stances = { allied: 'ally of', friendly: 'ally of', rival: 'rival of', hostile: 'enemy of' } as const;
function bonds(id: FactionId): Link[] {
  return FACTION_IDS.slice(FACTION_IDS.indexOf(id) + 1).flatMap((other): Link[] => {
    const { stance, tension } = relation(relations, id, other);
    if (stance === 'neutral') return [];
    const note = stance === 'rival' ? `Tension ${tension} of 100 at the start` : stance === 'friendly' ? 'Friendly' : '';
    return [{ to: powerPage(other), as: stances[stance], ...(note && { note }) }];
  });
}

const captains: Partial<Record<FactionId, string>> = { independents: 'Free captains' };

const governs: Partial<Record<FactionId, Organisation['kind']>> = {
  'earth-accord': 'Government',
  'mars-commonwealth': 'Government',
  raiders: 'Crew',
  independents: 'People',
};
const powerEntries = FACTION_IDS.map((id) => {
  const faction = FACTIONS[id];
  const mine = SQUADRONS.filter((s) => s.faction === id);
  const ships = flown(mine).length;
  const facts: Fact[] = [
    { label: 'Home', value: faction.home ? PORTS[faction.home].name : 'None' },
    { label: 'Wants', value: faction.wants },
    ...(ships ? [{ label: 'Armed ships', value: ships }] : []),
  ];
  const power: Organisation = {
    id: powerPage(id),
    name: faction.name,
    kind: governs[id] ?? 'Company',
    universe: 'starhood',
    origin: faction.home ? worldName(PORTS[faction.home].bodyId) : 'Everywhere',
    color: parseInt(FACTION_COLOR[id].slice(1), 16),
    ...powers[id],
  };
  return organisationEntry(power, {
    facts,
    named: id === 'raiders' ? muster(mine) : [],
    links: [...(faction.home ? [{ to: 'port/' + faction.home, as: 'based at' } as Link] : []), ...bonds(id)],
  });
});

const forceEntries = forces.map((o) => {
  const mine = SQUADRONS.filter((s) => forcePage(s) === o.id);
  const navy = NAVIES.find((n) => forcePages[NAVY[n].force] === o.id);
  const facts: Fact[] = [
    { label: 'Ships', value: flown(mine).length },
    { label: 'Squadrons', value: mine.length },
    ...(navy ? [{ label: 'Recruiting offices', value: NAVY[navy].offices.map((p) => PORTS[p].name).join(', ') }] : []),
  ];
  const bases = [...new Set(mine.map((s) => s.base))];
  return organisationEntry(o, {
    facts,
    named: muster(mine),
    sections: [
      { title: 'Where they serve', text: mine.map((s) => `${s.name}, from ${PORTS[s.base].name}. ${s.duty}`) },
    ],
    links: bases.map((b): Link => ({ to: 'port/' + b, as: 'based at' })),
  });
});

// A ship class, and every ship of it the game knows by name.
const classEntries = classes.map((c): Entry => {
  const spec = registry[c];
  const known = flown(SQUADRONS).filter((ship) => ship.hull === c);
  const operator =
    Object.keys(forcePages).includes(spec.operator)
      ? forcePages[spec.operator]
      : powerPage(
          FACTION_IDS.find((id) => FACTIONS[id].name === spec.operator || captains[id] === spec.operator) ??
            'independents',
        );
  const others = [...new Set(known.map((ship) => forcePage(ship.squadron)))].filter((page) => page !== operator);
  return fromArticle(classArticles[c], {
    id: classPage(c),
    name: c,
    category: 'Ships',
    type: spec.role,
    origin: spec.operator,
    universe: 'starhood',
    color: spec.paint,
    aliases: `${spec.code} ${spec.assignment}`,
    facts: [
      { label: 'Code', value: spec.code },
      { label: 'Dry mass', value: spec.dry, unit: 't' },
      { label: 'Fuel', value: spec.tank, unit: 't' },
      ...(spec.hold ? [{ label: 'Hold', value: spec.hold, unit: 't' }] : []),
      ...(spec.price ? [{ label: 'Price', value: spec.price, unit: 'cr' }] : []),
      { label: 'Fitted with', value: spec.fitting },
      { label: 'Usual work', value: spec.assignment },
    ],
    named: known.length
      ? [
          {
            title: 'Ships by name',
            list: known.map((ship) => ({
              name: ship.name,
              note: ship.squadron.name,
              id: forcePage(ship.squadron),
            })),
          },
        ]
      : [],
    links: [
      { to: operator, as: 'operated by' },
      ...others.map((to): Link => ({ to, as: 'operated by' })),
    ],
    source: { sol: c },
  });
});

const portEntries = PORT_IDS.map((id: PortId): Entry => {
  const port = PORTS[id];
  const body = bodies.find((b) => b.id === port.bodyId)!;
  const here = SQUADRONS.filter((s) => s.base === id && !s.dark);
  return fromArticle(portArticles[id], {
    id: 'port/' + id,
    name: port.name,
    category: 'Ports',
    type: port.owner ? FACTIONS[port.owner].name : 'Nobody’s port',
    origin: body.name,
    universe: 'starhood',
    color: FACTION_COLOR[port.owner ?? 'independents'],
    aliases: port.services.join(' '),
    facts: [
      { label: 'World', value: body.name },
      { label: 'Owner', value: port.owner ? FACTIONS[port.owner].name : 'Nobody' },
      ...(port.licensedBy ? [{ label: 'Licensed by', value: FACTIONS[port.licensedBy].name }] : []),
      { label: 'Services', value: port.services.join(', ') },
      ...(here.length ? [{ label: 'Ships based here', value: flown(here).length }] : []),
    ],
    links: [
      { to: port.bodyId, as: 'stands at' },
      ...(port.owner ? [{ to: powerPage(port.owner), as: 'owned by' } as Link] : []),
    ],
    source: { body },
  });
});

// Two places can share a name: Occator is a port, a company and a mining yard.
const twin = (name: string) => PORT_IDS.map((id) => PORTS[id]).find((p) => p.name.startsWith(name));
const stations = bodies.filter(shipSite).flatMap((body) =>
  facilitiesFor(body.id).map((port): Entry => {
    const design = designs[designFor(port)],
      owner = operatorOf(port),
      key = facilityKey(port),
      family = portFamily(body.id);
    const port2 = port.name.startsWith(family) ? twin(family) : undefined;
    const ore = beltSite(body.id);
    return entry({
      id: key,
      name: port.name,
      category: 'Stations',
      type: design.name,
      origin: body.name,
      universe: 'starhood',
      description: design.role,
      color: hex(port.color),
      aliases: design.modules.join(' '),
      facts: [
        { label: 'World', value: body.name },
        { label: 'Run by', value: FACTIONS[owner].name },
        { label: 'Built with', value: design.modules.join(', ') },
        { label: 'Takes in', value: takingsOf(key, holdingAt({}, key)), unit: 'cr a shift' },
        ...(ore && designFor(port) === 'mining' ? [{ label: 'Ore', value: ore.ore }] : []),
      ],
      sections: port2
        ? [
            {
              title: 'The name',
              text: [
                `The numbered stations round ${body.name} are all called ${family}. This one is not ${port2.name}, which is the port on the same world.`,
              ],
            },
          ]
        : [],
      links: [
        { to: powerPage(owner), as: 'operated by' },
        { to: body.id, as: 'stands at' },
        ...(port2 ? [{ to: 'port/' + port2.id, as: 'see also' } as Link] : []),
      ],
      source: { port },
    });
  }),
);

const outposts = sites.map((site) =>
  entry({
    id: 'site/' + site.id,
    name: site.name,
    category: 'Outposts',
    type: site.type,
    origin: worldName(site.world),
    universe: 'starhood',
    description: site.story,
    color: hex(site.color),
    facts: [{ label: 'World', value: worldName(site.world) }],
    links: [{ to: site.world, as: 'stands at' }],
    source: { site },
  }),
);

const boats = (Object.keys(workboats) as (keyof typeof workboats)[]).map((id) => {
  const boat = workboats[id];
  return entry({
    id: boat.name.toLowerCase(),
    name: boat.name,
    category: 'Small craft',
    type: boat.role,
    origin: 'Mining fleet',
    universe: 'starhood',
    description: boat.description,
    color: '#ffbf7a',
    size: metres(boat.metres),
    metres: boat.metres,
    facts: [{ label: 'Length', value: boat.metres, unit: 'm' }],
    links: [{ to: powerPage('halden'), as: 'operated by' }],
    source: { model: id },
  });
});

const round = (n: number, digits = 3) => Number(n.toPrecision(digits));
function worldFacts(body: Body): Fact[] {
  const hours = body.rotationHours && Math.abs(body.rotationHours);
  const year = body.orbit && 360 / body.orbit.n;
  const moons = bodies.filter((b) => b.parentId === body.id && b.kind === 'moon').length;
  return [
    { label: 'Diameter', value: round(body.radiusKm * 2, 5), unit: 'km' },
    ...(body.massKg ? [{ label: 'Mass', value: scientific(body.massKg), unit: 'kg' }] : []),
    ...(hours
      ? [hours < 72 ? { label: 'Turns in', value: round(hours), unit: 'hours' } : { label: 'Turns in', value: round(hours / 24), unit: 'days' }]
      : []),
    ...(year
      ? [year < 800 ? { label: 'Year', value: round(year), unit: 'days' } : { label: 'Year', value: round(year / 365.25), unit: 'years' }]
      : []),
    ...(body.tempK ? [{ label: 'Temperature', value: Math.round(body.tempK - 273.15), unit: '°C' }] : []),
    ...(moons ? [{ label: 'Moons shown', value: moons }] : []),
    ...(body.discovery?.year ? [{ label: 'Discovered', value: String(body.discovery.year) }] : []),
  ];
}
const worlds = bodies.map((body) =>
  entry({
    id: body.id,
    name: body.name,
    category: 'Worlds',
    type: body.kind.replace('-', ' '),
    origin: worldName(body.parentId ?? 'sun'),
    universe: 'starhood',
    description:
      body.note ??
      (body.parentId ? `Orbits ${body.parentId === 'sun' ? 'the Sun' : body.parentId === 'moon' ? 'the Moon' : worldName(body.parentId)}.` : 'The central star of the Solar System.'),
    size: (body.radiusKm * 2).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' km',
    sizeLabel: 'Diameter',
    color: body.color,
    facts: worldFacts(body),
    links: body.parentId && body.parentId !== 'sun' ? [{ to: body.parentId, as: 'part of' }] : [],
    source: { body },
  }),
);

const about = entry({
  id: 'about/starhood',
  name: 'Starhood’s own Sol',
  category: 'Overviews',
  type: 'Our universe',
  origin: 'Starhood',
  universe: 'starhood',
  color: '#8be4ff',
  description:
    'The Solar System with real orbits and an invented crowd in it: two governments, four companies that matter, four raider crews, and a great many people with one ship and a loan.',
  sections: [
    {
      title: 'What is real',
      text: [
        'The worlds are real. Their sizes, orbits and days come from published measurements. The powers, ports, stations and ships are made up for this game, and none of them stands for a real company or country.',
        'What a page says about friends and rivals is how things stand on the first day. In a career it moves.',
      ],
    },
  ],
  source: { body: bodies.find((b) => b.id === 'earth')! },
});

export const starhoodEntries: Entry[] = [
  ...classEntries,
  ...boats,
  ...stations,
  ...outposts,
  ...portEntries,
  ...worlds,
  ...powerEntries,
  ...forceEntries,
  about,
];
