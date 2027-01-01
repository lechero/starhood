import { blackShipMoved } from '../data/black-ship/universe';
import type { Class } from '../lib/flight/registry';
import type { FactionId } from '../lib/world/factions';

// The addresses of the encyclopedia's pages. Any screen may import this file:
// it knows where a page is and nothing of what is on it.
export const entryLink = (id: string, name?: string) =>
  '/encyclopedia?object=' + encodeURIComponent(id).replaceAll('%2F', '/') + (name ? '&at=' + encodeURIComponent(name) : '');

// Pages that have another address now. A link from before still finds them.
const moved: Record<string, string> = {
  'guide/tns-start': 'about/new-species',
  'guide/tns-credits': 'about/new-species',
  ...blackShipMoved,
};
export const movedTo = (id: string) => (Object.hasOwn(moved, id) ? moved[id] : id);

export const powerPage = (id: FactionId) => `org/${id}` as const;
export const portPage = (id: string) => 'port/' + id;
export const classPage = (c: Class) => 'class-' + c.toLowerCase().replaceAll(' ', '-');

// What the game calls a force, and the page it has.
export const forcePages: Record<string, string> = {
  'Earth Navy': 'org/earth-navy',
  'Orbital Guard': 'org/orbital-guard',
  'Mars Navy': 'org/mars-navy',
  'Phobos Watch': 'org/phobos-watch',
  'Combine Security': 'org/combine-security',
  'Halden Security': 'org/halden-security',
  'Port guard': 'org/occator-port-guard',
  'Ironvale escort wing': 'org/ironvale-escorts',
  'Raider crews': 'org/raiders',
  'Still Watch': 'org/still-watch',
};

// The faction beside a ship of the Frontiers books. Takaran and Ta’Akar are one
// power: the name of the world and the name of the ruling family.
const powers: Record<string, string> = {
  EDF: 'org/edf',
  Alliance: 'org/karuzari-alliance',
  Karuzari: 'org/karuzari',
  Takaran: 'org/takaran-empire',
  'Ta’Akar': 'org/takaran-empire',
  Corinair: 'org/corinair',
  Jung: 'org/jung-empire',
};
export const frontiersPage = (faction: string): string | undefined => powers[faction];
