import type { Bill, Material } from '../flight/ship-industry';
import { loose, partById, type Component, type Family } from './components';
import type { Size } from './hardpoints';

// What it takes to make a part, to store it, to fit it and to buy it.
// Material is on the scale of Aurora's bunkers, which hold 2 to 5 tonnes. It
// is never the weight of the part. All of it is game balance of our own.

// One medium part of each family. The other sizes follow from it, so a row
// here prices a whole family.
const medium: Record<Family, { cost: Bill; hours: number }> = {
  mac: { cost: { metal: 420, basalt: 60, pgm: 12 }, hours: 24 },
  rail: { cost: { metal: 360, basalt: 60, pgm: 10 }, hours: 22 },
  energy: { cost: { metal: 280, hydrate: 60, pgm: 16 }, hours: 24 },
  gun: { cost: { metal: 400, basalt: 50, pgm: 5 }, hours: 20 },
  laser: { cost: { metal: 225, basalt: 75, ice: 50, pgm: 20 }, hours: 25 },
  launcher: { cost: { metal: 260, basalt: 80, hydrate: 30 }, hours: 16 },
  shield: { cost: { metal: 300, basalt: 40, ice: 60, pgm: 25 }, hours: 30 },
  armor: { cost: { metal: 300, basalt: 200 }, hours: 14 },
  reactor: { cost: { metal: 380, basalt: 120, hydrate: 80, ice: 80, pgm: 30 }, hours: 36 },
  drive: { cost: { metal: 340, basalt: 60, ice: 40, pgm: 40 }, hours: 36 },
  thruster: { cost: { metal: 200, basalt: 40, hydrate: 60 }, hours: 12 },
  cooling: { cost: { metal: 160, ice: 120 }, hours: 10 },
  disruptor: { cost: { metal: 300, ice: 40, pgm: 40 }, hours: 36 },
  sensor: { cost: { metal: 120, basalt: 40, pgm: 20 }, hours: 18 },
  electronics: { cost: { metal: 90, basalt: 30, pgm: 20 }, hours: 16 },
  bay: { cost: { metal: 240, basalt: 120 }, hours: 20 },
};
type Terms = {
  material: number;
  hours: number;
  /** Places a part takes in the store aboard. */
  slots: number;
  /** Hours a yard needs to fit it, and what it asks for the work. */
  fit: number;
  fee: number;
  /** Credits a yard adds to the price of the material. */
  base: number;
};
export const terms: Record<Size, Terms> = {
  XS: { material: 0.15, hours: 0.25, slots: 1, fit: 1, fee: 0, base: 100 },
  S: { material: 0.4, hours: 0.4, slots: 2, fit: 1, fee: 0, base: 400 },
  M: { material: 1, hours: 1, slots: 6, fit: 6, fee: 150, base: 1000 },
  L: { material: 3, hours: 2.5, slots: 20, fit: 48, fee: 900, base: 6000 },
  XL: { material: 8, hours: 5, slots: 60, fit: 120, fee: 5000, base: 40000 },
};
/** Parts that need more or less than others of their size. */
const effort: Record<string, number> = {
  'autocannon-50': 0.6,
  pylon: 0.4,
  'mac-heavy': 0.8,
  magazine: 0.5,
  'pdl-grid': 1.2,
  'plating-light': 0.5,
  'ftl-precise': 1.4,
  'ai-core': 3,
  decoys: 0.5,
  'decoys-xs': 0.5,
  emitter: 0.4,
  'cargo-frame': 0.4,
  'cargo-frame-l': 0.4,
  'pd-kinetic': 0.6,
  'coil-xs': 0.8,
  'mine-clip': 0.4,
  'pd-xs': 0.6,
  'captains-chair': 4,
  'skin-m': 3,
  'skin-l': 3,
  'skin-xl': 3,
  'pulse-beam': 2,
  'pulse-beam-turret': 2,
  'shield-twin-l': 1.6,
  'shield-twin-xl': 1.6,
  'hangar-field': 0.4,
};
/** What the career's four refits cost before they were parts. */
const listed: Record<string, number> = {
  'pdl-grid': 1500,
  'plating-light': 2500,
  'sensor-suite': 4000,
  'cells-m': 7500,
};
const worth: Record<Material, number> = { metal: 2, basalt: 1, hydrate: 2, ice: 1, pgm: 40 };

export type PartRecipe = { cost: Bill; hours: number };
const round = (n: number, to: number) => Math.max(to, Math.round(n / to) * to);
function price(part: Component): PartRecipe {
  const { cost, hours } = medium[part.family];
  const size = terms[part.size],
    by = effort[part.id] ?? 1;
  return {
    cost: Object.fromEntries(
      Object.entries(cost).map(([id, kg]) => [id, round(kg * size.material * by, id === 'pgm' ? 1 : 10)]),
    ),
    hours: round(hours * size.hours * by, 1),
  };
}
/** Material and time for every part that can be made at all. */
export const partRecipes: Record<string, PartRecipe> = Object.fromEntries(loose.map((part) => [part.id, price(part)]));

// The disruptors are built and tested, and no shop has them: whether Starhood
// wants ships held back from a jump in live play is still to be decided.
const held = new Set(['disruptor', 'disruptor-buoy']);
/** What yards deal in, finished or as drawings. */
export const forSale = (id: string) => id in partRecipes && !held.has(id) && !partById(id)!.from;

/** Drawings that no yard sells and that can still be found. */
export const rareDrawings = () => Object.keys(partRecipes).filter((id) => partById(id)!.from === 'drawing');

/** Credits a yard asks for a finished part. */
export function priceOf(id: string): number {
  const part = partById(id)!;
  if (listed[id]) return listed[id];
  const material = Object.entries(partRecipes[id].cost).reduce((sum, [m, kg]) => sum + kg * worth[m as Material], 0);
  return round(terms[part.size].base + material * 1.3 + part.rating * 2500, 50);
}
/** Yards take a part back for half of what they ask. */
export const RESALE = 0.5;
export const resaleOf = (id: string) => Math.floor(priceOf(id) * RESALE);
/** The drawings cost as much as three of the part. */
export const planPrice = (id: string) => priceOf(id) * 3;

/** The share of its material that a scrapped part gives back. */
export const SCRAP = 0.4;
export const scrapOf = (id: string): Bill =>
  Object.fromEntries(Object.entries(partRecipes[id].cost).map(([m, kg]) => [m, Math.floor(kg * SCRAP)]));

// ── Where the work is done ──────────────────────────────────────────────
/** What lies alongside: nothing, any dock, a shipyard, or a navy yard with a slipway. */
export const places = ['none', 'dock', 'yard', 'navy'] as const;
export type Place = (typeof places)[number];
export const atLeast = (place: Place, needed: Place) => places.indexOf(place) >= places.indexOf(needed);
const yards: Record<'yard' | 'navy', string> = {
  yard: 'Dock at a shipyard for a part of this size.',
  navy: 'Only a navy yard with a slipway can handle a part of this size.',
};
/** Why a part cannot be made here, or ''. M needs a bay with better tools. */
export function makeIssue(part: Component, tooling: number, place: Place): string {
  if (part.from === 'wreck') return 'Nobody knows how to make this. It comes out of a wreck.';
  if (part.size === 'M' && tooling < 2 && !atLeast(place, 'yard')) return 'Needs fabricator tooling of tier 2';
  if (part.size === 'L' && !atLeast(place, 'yard')) return yards.yard;
  if (part.size === 'XL' && place !== 'navy') return yards.navy;
  return '';
}
/** Where a part can be fitted. A ship with a workshop does the small ones herself. */
export const fitPlace = (part: Component): Place =>
  part.size === 'XL'
    ? 'navy'
    : part.size === 'M' || part.size === 'L' || part.mounts[0] === 'internal'
      ? 'yard'
      : 'none';
export function yardIssue(part: Component, place: Place): string {
  const needed = fitPlace(part);
  return needed === 'none' || atLeast(place, needed) ? '' : needed === 'navy' ? yards.navy : yards.yard;
}
/** Hours for a list of parts. Gangs work side by side, and the largest job sets the pace. */
export function fittingHours(parts: readonly string[]): number {
  const hours = parts.map((id) => terms[partById(id)!.size].fit).sort((a, b) => b - a);
  return hours.length ? Math.ceil(hours[0] + hours.slice(1).reduce((n, h) => n + h, 0) / 10) : 0;
}
export const fittingFee = (parts: readonly string[]) =>
  parts.reduce((sum, id) => sum + terms[partById(id)!.size].fee, 0);

/** The drawings every captain starts with. */
export const firstPlans = ['chain-gun', 'pdl', 'mac-mini', 'cells-m', 'shield-s', 'radiator', 'cargo-frame'] as const;
