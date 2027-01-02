import { classmates, type Fact, type Link } from '~/data/encyclopedia/page';
import type { Organisation } from '~/data/encyclopedia/organisation';
import { classArticles, classLengths, larkArticle, wrenArticle } from '~/data/starhood/classes';
import { forces } from '~/data/starhood/forces';
import { navyArticles } from '~/data/starhood/navy';
import { navyBaseArticles } from '~/data/starhood/navy-bases';
import { pointArticles, stillWatch } from '~/data/starhood/points';
import { spaceNavyArticles } from '~/data/starhood/space-navy';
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
import { navy, navyIds } from '../lib/world/navy';
import { navyBaseIds, navyBases } from '../lib/world/navy-bases';
import { pointNames, pointShipIds, pointShips } from '../lib/world/point-ships';
import { PORT_IDS, PORTS, type PortId } from '../lib/world/ports';
import { NAVIES, NAVY } from '../lib/world/service';
import { shipNames, spaceNavy, spaceNavyIds } from '../lib/world/space-navy';
import { livingSol } from '../lib/world/system';
import { lark as larkSheet, wren as wrenSheet } from '../lib/uncharted/ship';
import { entry, fromArticle, hex, sized, type Entry } from './encyclopedia-entry';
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
    named: classmates(
      known.map((ship) => ({ name: ship.name, note: ship.squadron.name, id: forcePage(ship.squadron) })),
    ),
    links: [
      { to: operator, as: 'operated by' },
      ...others.map((to): Link => ({ to, as: 'operated by' })),
    ],
    source: { sol: c },
    metres: classLengths[c],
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
    ...sized({ label: 'Length', value: boat.metres, unit: 'm' }),
    metres: boat.metres,
    facts: [{ label: 'Length', value: boat.metres, unit: 'm' }],
    links: [{ to: powerPage('halden'), as: 'operated by' }],
    source: { model: id },
  });
});

// The Magpie's own boats: one for cargo and one for people.
const wren = fromArticle(wrenArticle, {
  id: 'wren',
  name: wrenSheet.class,
  category: 'Small craft',
  type: 'Cargo shuttle',
  origin: registry.Magpie.operator,
  universe: 'starhood',
  color: registry.Magpie.paint,
  ...sized({ label: 'Length', value: wrenSheet.metres, unit: 'm' }),
  metres: wrenSheet.metres,
  facts: [
    { label: 'Length', value: wrenSheet.metres, unit: 'm' },
    { label: 'Carries', value: `${wrenSheet.pods} pods, or ${wrenSheet.seats} passengers, or a drill pack` },
    { label: 'A second one', value: wrenSheet.price, unit: 'cr' },
  ],
  links: [{ to: classPage('Magpie'), as: 'carried by' }],
  source: { model: 'wren' },
});
const lark = fromArticle(larkArticle, {
  id: 'lark',
  name: larkSheet.class,
  category: 'Small craft',
  type: 'Personnel shuttle',
  origin: registry.Magpie.operator,
  universe: 'starhood',
  color: registry.Magpie.paint,
  ...sized({ label: 'Length', value: larkSheet.metres, unit: 'm' }),
  metres: larkSheet.metres,
  facts: [
    { label: 'Length', value: larkSheet.metres, unit: 'm' },
    { label: 'Carries', value: `${larkSheet.seats} passengers` },
    { label: 'A second one', value: larkSheet.price, unit: 'cr' },
  ],
  links: [{ to: classPage('Magpie'), as: 'carried by' }],
  source: { model: 'lark' },
});

// The ships at Norfolk, the harbor of the Earth Navy on the Ring.
const navyShips = navyIds.map((id) => {
  const ship = navy[id],
    fighter = id === 'yellowjacket';
  const length: Fact = { label: 'Length', value: ship.metres, unit: 'm' };
  return fromArticle(navyArticles[id], {
    id,
    name: ship.class,
    category: fighter ? 'Small craft' : 'Ships',
    type: ship.role,
    origin: 'Earth Navy',
    universe: 'starhood',
    color: '#9fb0bd',
    ...sized(length),
    metres: ship.metres,
    facts: [
      length,
      { label: 'Crew', value: ship.crew },
      { label: 'Carries', value: ship.carries },
      { label: 'Weapons', value: ship.armament },
      ...(ship.ship ? [{ label: 'At Norfolk', value: `${ship.ship}, number ${ship.number}` }] : []),
    ],
    links: [
      { to: 'org/earth-navy', as: 'operated by' },
      ...(fighter ? [{ to: 'yorktown', as: 'carried by' } as Link] : []),
    ],
    source: { model: id },
  });
});

// Her second flight: the same ships, as they are when nobody has put them in water.
const carriers = { 'yellowjacket-ii': 'yorktown-ii', mudskipper: 'tarawa-ii' } as const;
const spaceNavyShips = spaceNavyIds.map((id) => {
  const ship = spaceNavy[id],
    small = id in carriers,
    carrier = carriers[id as keyof typeof carriers];
  const length: Fact = { label: 'Length', value: ship.metres, unit: 'm' };
  return fromArticle(spaceNavyArticles[id], {
    id,
    name: ship.class,
    category: small ? 'Small craft' : 'Ships',
    type: ship.role,
    origin: 'Earth Navy',
    universe: 'starhood',
    color: '#9fb0bd',
    ...sized(length),
    metres: ship.metres,
    facts: [
      length,
      { label: 'Crew', value: ship.crew },
      { label: 'Carries', value: ship.carries },
      { label: 'Weapons', value: ship.armament },
      ...(ship.ship ? [{ label: 'At Norfolk', value: `${ship.ship}, number ${ship.number}` }] : []),
    ],
    links: [
      { to: 'org/earth-navy', as: 'operated by' },
      ...(ship.before ? [{ to: ship.before, as: 'sister of', note: 'The first flight, as long as she is' } as Link] : []),
      ...(small && spaceNavyIds.includes(carrier) ? [{ to: carrier, as: 'carried by' } as Link] : []),
      ...navyBaseIds.flatMap((base): Link[] => {
        const here = navyBases[base].ships.filter((resident) => resident.ship === id);
        return here.length ? [{ to: 'base/' + base, as: 'based at', note: here.map(({ number }) => shipNames[number]).join(', ') }] : [];
      }),
    ],
    source: { model: id },
  });
});

// Where they lie when they are not at Norfolk.
const navyBaseEntries = navyBaseIds.map((id) => {
  const base = navyBases[id];
  const across: Fact = { label: 'Across', value: base.metres, unit: 'm' };
  return fromArticle(navyBaseArticles[id], {
    id: 'base/' + id,
    name: base.name,
    category: 'Stations',
    type: base.role,
    origin: 'Earth Navy',
    universe: 'starhood',
    color: '#9fb0bd',
    ...sized(across),
    facts: [
      across,
      { label: 'Where', value: base.where },
      { label: 'People', value: base.people },
      ...base.ships.map(({ ship, number, note }) => ({
        label: spaceNavy[ship].role,
        value: `EAS ${shipNames[number]}, number ${number}${note ? `. ${note}` : ''}`,
      })),
      { label: 'Small craft', value: base.craft },
    ],
    links: [
      { to: 'org/earth-navy', as: 'operated by' },
      // A balance point has no page, so the world that it belongs to has to do.
      bodies.some((body) => body.id === base.world)
        ? { to: base.world, as: 'stands at' }
        : { to: base.world.startsWith('sun') ? 'earth' : 'moon', as: 'see also' },
    ],
    source: { base: id },
  });
});

// The ships of the balance points: the Still Watch, those who trade there, and those who should not.
const fleets = {
  watch: { origin: stillWatch.name, page: stillWatch.id },
  trade: { origin: FACTIONS.independents.name, page: powerPage('independents') },
  raider: { origin: FACTIONS.raiders.name, page: powerPage('raiders') },
};
const pointEntries = pointShipIds.map((id) => {
  const ship = pointShips[id],
    { origin, page } = fleets[ship.fleet],
    fighter = id === 'whistle' || id === 'truncheon';
  const length: Fact = { label: 'Length', value: ship.metres, unit: 'm' };
  return fromArticle(pointArticles[id], {
    id,
    name: ship.name,
    category: ship.metres < 50 ? 'Small craft' : 'Ships',
    type: ship.role,
    origin,
    universe: 'starhood',
    color: ship.color,
    ...sized(length),
    metres: ship.metres,
    facts: [
      length,
      { label: 'Crew', value: ship.crew },
      { label: 'Carries', value: ship.carries },
      ...(ship.armament ? [{ label: 'Weapons', value: ship.armament }] : []),
    ],
    named: fighter ? [] : classmates((pointNames[id] ?? []).map((name) => ({ name }))),
    links: [{ to: page, as: 'operated by' }, ...(id === 'whistle' ? [{ to: 'bailiff', as: 'carried by' } as Link] : [])],
    source: { model: id },
  });
});
const watchEntry = organisationEntry(stillWatch, {
  facts: [{ label: 'Found at', value: 'Every balance point with a way station' }],
  named: pointShipIds
    .filter((id) => pointShips[id].fleet === 'watch' && pointNames[id])
    .map((id) => ({
      title: pointShips[id].name,
      list: pointNames[id]!.map((name) => ({ name, note: pointShips[id].role, id })),
    })),
});

const round = (n: number, digits = 3) => Number(n.toPrecision(digits));
function worldFacts(body: Body): Fact[] {
  const hours = body.rotationHours && Math.abs(body.rotationHours);
  const year = body.orbit && 360 / body.orbit.n;
  const moons = bodies.filter((b) => b.parentId === body.id && b.kind === 'moon').length;
  return [
    { label: 'Diameter', value: round(body.radiusKm * 2, 6), unit: 'km' },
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
    type: body.kind[0].toUpperCase() + body.kind.slice(1).replace('-', ' '),
    origin: worldName(body.parentId ?? 'sun'),
    universe: 'starhood',
    description:
      body.note ??
      (body.parentId ? `Orbits ${body.parentId === 'sun' ? 'the Sun' : body.parentId === 'moon' ? 'the Moon' : worldName(body.parentId)}.` : 'The central star of the Solar System.'),
    ...sized(worldFacts(body)[0]),
    color: body.color,
    facts: worldFacts(body),
    links: body.parentId && body.parentId !== 'sun' ? [{ to: body.parentId, as: 'part of' }] : [],
    source: { body },
  }),
);

export const starhoodEntries: Entry[] = [
  ...classEntries,
  ...boats,
  wren,
  lark,
  ...navyShips,
  ...spaceNavyShips,
  ...navyBaseEntries,
  ...pointEntries,
  ...stations,
  ...outposts,
  ...portEntries,
  ...worlds,
  ...powerEntries,
  ...forceEntries,
  watchEntry,
];
