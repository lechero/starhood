import type { Fact, Link, Named, Source, Tier } from '~/data/encyclopedia/page';
import { organisations } from '~/data/frontiers/organisations';
import { livingSol } from '../lib/world/system';
import { drawn, sources as sheets, spec } from './aurora/canon';
import { lengthM } from './aurora/airframes';
import { rounds } from './aurora/ordnance-flight';
import { canonFleet, inferredLength } from './canon-fleet';
import { jungFighter, seiiki } from './canon-craft';
import { capitals, craft, fleetRuns, isCanon, isCraft, isHostile, plies, squadrons, type Capital } from './capital-table';
import { entry, hex, metres, type Entry } from './encyclopedia-entry';
import { frontiersPage } from './encyclopedia-links';
import { organisationEntry } from './encyclopedia-exforce';
import { isJungShip } from './jung-fleet';

// Aurora, her allies and the Jung. The author owns the names, and publishes
// drawings of some of the ships. A fact from a drawing says so, and every
// number that is ours says that.
const world = (id: string) => livingSol.bodies.find((b) => b.id === id)?.name ?? id;

const official = (title: string, url: string): Source => ({ title, url, tier: 'official' });
function lengthOf(c: Capital): Tier {
  if (isCanon(c.hull)) return inferredLength(c.hull) ? 'ours' : 'measured';
  return 'ours';
}
function sheetOf(c: Capital): Source[] {
  if (isCanon(c.hull))
    return [
      c.hull === 'ev-01'
        ? official('Book covers of Part 3, by the author’s artist', canonFleet[c.hull].source)
        : official('Concept sheet on the author’s site', canonFleet[c.hull].source),
    ];
  if (c.hull === 'jung') return [official('Development drawing of the Jung fighter', jungFighter.source)];
  if (c.hull === 'seiiki')
    return [
      official('Cover of Rescue, Part 2 Episode 2', seiiki.source),
      { title: 'The author on her floor area', url: seiiki.statement, tier: 'author' },
    ];
  if (c.hull === 'eagle' || c.hull === 'corinari' || c.hull === 'takaran')
    return [official('Concept art on the author’s site', sheets.concept)];
  return [];
}

// The sisters of a class fly the leader's hull under names of their own. Each
// has a line on the page of the class, and a link to her lands on it.
const sisters = (hull: string): Named[] =>
  [...squadrons, ...fleetRuns]
    .filter((s) => s.hull === hull)
    .map((s) => ({
      name: s.name,
      note: plies(s) ? `${s.role} She runs between ${world(s.id)} and ${world(s.run.to)}.` : `${s.role} At ${world(s.id)}.`,
    }));

const fleet = [...capitals, ...craft].map((c): Entry => {
  const tier = lengthOf(c);
  const names = sisters(c.hull);
  const label = c.hull === 'karuzara' ? 'Model span' : c.hull === 'ton-emora' ? 'Diameter' : 'Length';
  const page = frontiersPage(c.faction);
  const facts: Fact[] = [
    { label, value: c.span, unit: 'm', tier },
    ...(c.orbit ? [{ label: 'In this game', value: 'In orbit of ' + world(c.id), tier: 'ours' as const }] : []),
  ];
  const links: Link[] = page ? [{ to: page, as: 'operated by' }] : [];
  if (c.orbit) links.push({ to: c.id, as: 'stands at' });
  return entry({
    id: c.hull,
    name: c.name,
    category: isCraft(c.hull) ? 'Small craft' : 'Ships',
    type: c.kind,
    origin: c.faction,
    // Two frigates of the Earth fleet are our own. The rest come from the books.
    universe: c.hull === 'vigil' || c.hull === 'wayfarer' ? 'starhood' : 'frontiers',
    description: c.role,
    color: hex(c.color),
    size: metres(c.span),
    sizeLabel: inferredLength(c.hull) ? 'Inferred length' : label,
    metres: c.span,
    aliases: c.hull === 'vigil' ? 'Talon' : c.hull === 'wayfarer' ? 'Rook' : undefined,
    facts,
    named: names.length ? [{ title: 'Sisters', list: names }] : [],
    sections:
      isJungShip(c.hull) || (isHostile(c.hull) && c.hull !== 'jung')
        ? [
            {
              title: 'Our design',
              tier: 'ours',
              text: [
                'The books name some classes of the Jung fleet and show almost none of them. The shape, the length and every gun on this model are Starhood’s own.',
              ],
            },
          ]
        : [],
    links,
    sources: sheetOf(c),
    source: { capital: c },
  });
});

const aurora = entry({
  id: 'aurora',
  name: 'UES Aurora',
  type: 'Explorer · CV-01',
  origin: 'EDF',
  universe: 'frontiers',
  category: 'Ships',
  color: '#83e8ff',
  description:
    'Aurora carries two closed fighter bays, a shuttle apron in her waist and six torpedo tubes. Her 1,477 m hull is the reference for fleet scale comparisons.',
  size: metres(spec.length),
  metres: spec.length,
  aliases: 'flagship carrier',
  facts: [
    { label: 'Length', value: spec.length, unit: 'm', tier: 'official' },
    { label: 'Length on the drawing', value: drawn.length, unit: 'm', tier: 'official' },
    { label: 'Beam', value: spec.beam, unit: 'm', tier: 'official' },
    { label: 'Height', value: spec.height, unit: 'm', tier: 'official' },
    { label: 'Crew', value: spec.crew, tier: 'official' },
    { label: 'Fighters', value: spec.fighters, tier: 'official' },
    { label: 'Shuttles', value: spec.tacticalShuttles + spec.cargoShuttles, tier: 'official' },
    { label: 'Torpedo tubes', value: spec.torpedoTubesForward + spec.torpedoTubesAft, tier: 'official' },
    { label: 'Torpedoes', value: spec.torpedoes, tier: 'official' },
    { label: 'Missiles', value: spec.missiles, tier: 'official' },
    { label: 'Rail guns', value: spec.quadRailGuns + spec.miniRailGuns, tier: 'official' },
  ],
  sections: [
    {
      title: 'Two lengths',
      text: [
        `The table on the technical poster says ${spec.length.toLocaleString('en-US')} m. The drawing on the same poster measures ${drawn.length.toLocaleString('en-US')} m. We build her to the table and show both.`,
      ],
    },
  ],
  links: [{ to: 'org/edf', as: 'operated by' }],
  sources: [official('Technical details of the Aurora', sheets.spec), official('Schematics of the Aurora', sheets.drawings)],
  source: { model: 'aurora' },
});

const petrel = entry({
  id: 'petrel',
  name: 'Petrel',
  category: 'Small craft',
  type: 'Shuttle',
  origin: 'Aurora',
  universe: 'starhood',
  color: '#76dfff',
  size: metres(lengthM.petrel),
  metres: lengthM.petrel,
  description:
    'A cargo shuttle with a rear loading ramp and two swivelling engine pods. The pods tilt for the short lift off Aurora’s apron.',
  facts: [
    { label: 'Length', value: lengthM.petrel, unit: 'm', tier: 'ours' },
    { label: 'Name and shape', value: 'Starhood’s own', tier: 'ours' },
  ],
  links: [{ to: 'aurora', as: 'carried by' }],
  source: { model: 'petrel' },
});

const ordnance = (['Missiles', 'Torpedoes'] as const).map((kind) => {
  const missile = kind === 'Missiles',
    round = rounds[kind];
  return entry({
    id: missile ? 'missile' : 'torpedo',
    name: missile ? 'Missile' : 'Torpedo',
    category: 'Ordnance',
    type: missile ? 'Vertical launch' : 'Tube launch',
    origin: 'Aurora',
    universe: 'frontiers',
    color: missile ? '#ff9679' : '#ffce87',
    size: metres(round.length),
    sizeLabel: 'Model length',
    metres: round.length,
    description: `${missile ? 'Leaves one of three dorsal launchers' : 'Clears a forward or aft tube'} at ${round.eject} m/s before ignition. The model spans ${round.span} m including fins and bands.`,
    aliases: kind,
    facts: [
      { label: 'Length', value: round.length, unit: 'm', tier: 'ours' },
      { label: 'Span', value: round.span, unit: 'm', tier: 'ours' },
      { label: 'Leaves the tube at', value: round.eject, unit: 'm/s', tier: 'ours' },
      { label: 'Aurora carries', value: missile ? spec.missiles : spec.torpedoes, tier: 'official' },
    ],
    links: [{ to: 'aurora', as: 'carried by' }],
    sources: [official('Technical details of the Aurora', sheets.spec)],
    source: { model: kind },
  });
});

const about = entry({
  id: 'about/frontiers',
  name: 'The Frontiers Saga',
  category: 'Overviews',
  type: 'Book universe',
  origin: 'Ryk Brown',
  universe: 'frontiers',
  color: '#ffb27a',
  description:
    'A series of science fiction novels by Ryk Brown about the UES Aurora, the first ship from Earth that can jump between stars, and what she finds when she does.',
  sections: [
    {
      title: 'Fan work',
      text: [
        'The books, their ships and their people belong to Ryk Brown. These pages and models are made by fans and are not made, checked or approved by him.',
        'He publishes drawings of Aurora and of some other ships. We measured them and built our own models from the numbers, and each page links to the drawing it used. Where there is no drawing, the design is Starhood’s own and the page says so.',
      ],
    },
  ],
  links: [{ to: 'chart/sizes', as: 'see also' }],
  sources: [{ title: 'The Frontiers Saga website', url: 'https://frontierssaga.com/', tier: 'author' }],
  source: { model: 'aurora' },
});

export const frontiersEntries: Entry[] = [
  aurora,
  ...fleet,
  petrel,
  ...ordnance,
  ...organisations.map((o) => organisationEntry(o)),
  about,
];
