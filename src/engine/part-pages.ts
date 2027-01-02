import { figuresOf } from '../lib/fitting/bench';
import { familyNames, partById } from '../lib/fitting/components';
import type { Basis, Component } from '../lib/fitting/components';
import { fits } from '../lib/fitting/hardpoints';
import type { Ship } from '../lib/fitting/locker';
import { forSale, partRecipes, priceOf } from '../lib/fitting/recipes';
import { gunReach, partReach } from '../lib/flight/ranges';
import { classes, type Class } from '../lib/flight/registry';
import type { Fact, Link, Tier } from '../data/encyclopedia/page';
import { credits, entry, sized, type Entry } from './encyclopedia-entry';
import { classPage } from './encyclopedia-links';
import { framed, frameFor } from './fitting/fleet-frames';
import { isLibraryHull, librarySize, libraryShip, openHulls } from './library';

// A page for every part of the catalog. All of it is read from the catalog,
// the recipes and the ships that carry the part, so nothing is written twice.

export const partPage = (id: string) => 'part/' + id;
const pageOfShip = (id: string) => ((classes as string[]).includes(id) ? classPage(id as Class) : id);

const mountNames = {
  turret: 'turret',
  fixed: 'fixed gun',
  bay: 'bay',
  internal: 'inside the hull',
  external: 'outside',
};
const tierOf: Record<Basis['level'], Tier> = {
  stated: 'stated',
  wiki: 'wiki',
  'worked-out': 'worked',
  ours: 'ours',
};
const tones: Partial<Record<Component['family'], string>> = {
  mac: '#ffd9a0',
  rail: '#ffbe55',
  energy: '#39ffdf',
  gun: '#ffcf83',
  laser: '#ff8d7a',
  launcher: '#ffa367',
  shield: '#83c9ff',
  disruptor: '#a796ff',
};

/** Which ships carry a part as they were built. */
function carriers(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  const ships = [...framed.map(frameFor), ...openHulls.map(libraryShip)].filter((ship): ship is Ship => !!ship);
  for (const { id, standard } of ships)
    for (const part of new Set(Object.values(standard.fit))) {
      if (!part) continue;
      const list = found.get(part);
      if (list) list.push(pageOfShip(id));
      else found.set(part, [pageOfShip(id)]);
    }
  return found;
}

function factsOf(part: Component): Fact[] {
  const { effect } = part;
  const ours = (label: string, value: string | number, unit?: string): Fact => ({ label, value, unit, tier: 'ours' });
  const reach = effect.kind === 'gun' ? gunReach(effect) : 'reach' in effect && effect.reach ? partReach[effect.reach] : undefined;
  const material = partRecipes[part.id]?.cost;
  return [
    ours(
      'Mount',
      'Size ' + part.size + ', ' + (part.indoors ? 'weapons bay with doors' : part.mounts.map((m) => mountNames[m]).join(' or ')),
    ),
    ours('Length', part.length, 'm'),
    ours('Mass', part.mass, 't'),
    ours('Figures', figuresOf(part).join(', ')),
    ...(reach ? [ours('Reach', reach, 'km')] : []),
    ...(part.crew ? [ours('Crew', part.crew)] : []),
    ...(material
      ? [
          ours(
            'Material',
            Object.entries(material)
              .map(([name, kg]) => kg.toLocaleString('en-US') + ' kg ' + name)
              .join(', '),
          ),
        ]
      : []),
    ours(
      'Where to get one',
      part.bound
        ? 'Laid down with the ship and never sold'
        : part.from === 'wreck'
          ? 'Only out of a wreck'
          : part.from === 'drawing'
            ? 'No yard sells it. The drawing turns up in the hold of a raider, with the pay for an order of material, or as a present from a world you fly for'
            : forSale(part.id)
              ? 'Any shipyard, for ' + priceOf(part.id).toLocaleString('en-US') + ' cr, or your own fabricators'
              : 'No yard sells it',
    ),
    {
      label: 'The idea',
      value:
        part.basis.level === 'ours' ? 'Our own' : part.basis.level === 'wiki' ? 'On the writers’ wiki' : 'In the story',
      tier: tierOf[part.basis.level],
      at: part.basis.at,
    },
  ];
}

export function partPages(all: readonly Component[]): Entry[] {
  const carried = carriers();
  return all.map((part) => {
    const facts = factsOf(part);
    return entry({
      id: partPage(part.id),
      name: part.name,
      category: 'Parts',
      universe: part.universe,
      type: 'Size ' + part.size,
      origin: familyNames[part.family],
      color: tones[part.family] ?? '#a9c4dd',
      description: part.text,
      ...sized(facts.find((f) => f.label === 'Length')!),
      metres: part.length,
      aliases: [part.family, part.id, 'component weapon part'].join(' '),
      facts,
      links: (carried.get(part.id) ?? []).map((to): Link => ({ to, as: 'standard on' })),
      sources: credits(part.universe, facts),
      source: { part: part.id },
    });
  });
}

// ── Trying parts on ─────────────────────────────────────────────────────
export const shipToTry = (id: string): Ship | undefined => (isLibraryHull(id) ? libraryShip(id) : frameFor(id));
/** Every ship with a mount one can change. A ship that is a spoiler is not offered. */
export const refittable: readonly Ship[] = [...framed, ...openHulls.filter((hull) => !librarySize(hull).spoiler)]
  .map(shipToTry)
  .filter((ship): ship is Ship => !!ship?.frame.hardpoints.some((point) => !point.builtIn));
/** The smallest ship that can take a part as she is, and the mount for it: on a small ship it shows best. */
export function shipFor(id: string): { ship: Ship; mount: string } | undefined {
  const part = partById(id);
  if (!part) return;
  for (const ship of [...refittable].sort((a, b) => a.frame.length - b.frame.length)) {
    const { frame, standard } = ship;
    const mount = frame.hardpoints.find(
      (point) => !point.builtIn && !standard.fit[point.id] && !fits(frame, standard, point.id, part, partById),
    );
    if (mount) return { ship, mount: mount.id };
  }
}
