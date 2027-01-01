import { pick } from '~/lib/uncharted/types';
import type { Visitor, VisitorBerth } from '~/lib/uncharted/visitors';

// The faces of the captains at the other berths. Each is one of the painted
// figures in other cloth and with other hair: `scripts/uncharted-visitors.ts`
// makes the files. The same captain has the same face on every visit.
//
// A station has one berth of each kind, and each kind of ship has figures of
// its own. So no two captains in a Lounge look alike, and the clothes suit the
// work: coats for traders, aprons and pressure suits for lighters, flight suits
// for couriers, uniforms for cutters.

/** Names whose bearers have one of the figures on the left. */
const his = new Set(['Alasdair', 'Anders', 'Ansel', 'Basil', 'Bjarne', 'Calum', 'Chidi', 'Conrad', 'Desmond', 'Eitan', 'Emil', 'Femi', 'Gideon', 'Hector',
  'Henrik', 'Isak', 'Jonas', 'Kenji', 'Kofi', 'Lars', 'Lorcan', 'Magnus', 'Mateo', 'Milos', 'Nils', 'Osman', 'Quentin', 'Renzo', 'Rurik', 'Samir', 'Soren',
  'Tariq', 'Teodor', 'Viktor', 'Yusuf']);
const figures: Record<VisitorBerth, readonly [readonly string[], readonly string[]]> = {
  trader: [['avendahl', 'brinicle', 'lodestone', 'spare-hand'], ['aureole', 'jackdaw', 'lee-shore', 'verdancy']],
  lighter: [['annealer', 'capstan', 'riveter'], ['karuzara', 'lamplighter', 'penumbra', 'talus']],
  courier: [['clavius', 'ev-01', 'wayfarer'], ['scout', 'thawline', 'tranquility']],
  cutter: [['cruiser', 'defender', 'vigil'], ['battleship', 'intrepid', 'shackleton', 'takaran-picket']],
};
const dresses = ['a', 'b', 'c'] as const;
const file = (figure: string, dress: string) => '/uncharted/visitors/' + figure + '-' + dress;

/** Every picture there is, for the test that looks for lost files. */
export const captainPictures = Object.values(figures).flat(2)
  .flatMap((figure) => dresses.flatMap((dress) => [file(figure, dress) + '.webp', file(figure, dress) + '-small.webp']));

function faceOf(v: Visitor) {
  const [left, right] = figures[v.berth];
  return file(pick(his.has(v.name.split(' ')[0]) ? left : right, v.id, 'figure'), pick(dresses, v.id, 'dress'));
}

/** The captain from the belt up, 420 high, on a clear ground. */
export const captainPicture = (v: Visitor) => faceOf(v) + '.webp';
/** Head and shoulders, 200 × 200, on a clear ground. */
export const captainFace = (v: Visitor) => faceOf(v) + '-small.webp';
