import type { Body } from '../astro/types';
import { livingSol } from '../world/system';

// The long way round the asteroid belt. Ceres goes round the Sun in 4.6 years,
// and eleven places go round with her on the same ellipse, turned ahead of her
// or behind her in steps of thirty degrees. One step is about 1.4 AU, which is
// five weeks at the speed these ships fly.
//
// Three of them are balance points of the Sun and Ceres: L4 and L5 sixty
// degrees ahead and behind, and L3 on the other side of the Sun. The pull of
// Ceres is so faint that the others stay in place nearly as well. What keeps
// them all is a buoy with an engine.

export type Arm = 'ahead' | 'astern' | 'opposite';
export const reachIds = [
  'ahead-30', 'ahead-60', 'ahead-90', 'ahead-120', 'ahead-150',
  'astern-30', 'astern-60', 'astern-90', 'astern-120', 'astern-150', 'far-side',
] as const;
export type ReachId = (typeof reachIds)[number];

interface Row {
  id: ReachId;
  name: string;
  /** What its numbered stations are called. */
  family: string;
  /** Degrees along the orbit from Ceres: ahead of her above nought, behind her below. */
  turn: number;
  /** People live there and sell fuel. The others have a ring of buoys and nobody. */
  camp: boolean;
  color: string;
  note: string;
}

const rows: Row[] = [
  {
    id: 'ahead-30', name: 'Bow Shoals', family: 'Bow', turn: 30, camp: false, color: '#8fd3ff',
    note: 'The first step ahead of Ceres. Surveyed twice, and both surveys missed things.',
  },
  {
    id: 'ahead-60', name: 'Larkspur Camp', family: 'Larkspur', turn: 60, camp: true, color: '#7ff0c0',
    note: 'The prospectors’ own camp at the balance point ahead of Ceres. The company that answers to nobody runs the pump.',
  },
  {
    id: 'ahead-90', name: 'Fore Quarter', family: 'Quarter', turn: 90, camp: false, color: '#a9c2ff',
    note: 'A quarter of the way round. The buoys are old, and nobody has been back to count them.',
  },
  {
    id: 'ahead-120', name: 'Long Lamp', family: 'Lamp', turn: 120, camp: true, color: '#62d6ff',
    note: 'Occator Water keeps a light and a tank farm here, a third of the way round the Sun from home.',
  },
  {
    id: 'ahead-150', name: 'The Unlit', family: 'Unlit', turn: 150, camp: false, color: '#9a9bff',
    note: 'Past the last light. One expedition dropped eight buoys here and did not stay for dinner.',
  },
  {
    id: 'astern-30', name: 'Wake Shoals', family: 'Wake', turn: -30, camp: false, color: '#ffd79a',
    note: 'The first step behind Ceres. Halden surveyed it, and published the half that was empty.',
  },
  {
    id: 'astern-60', name: 'Anchor Camp', family: 'Anchor', turn: -60, camp: true, color: '#ffb35c',
    note: 'Halden Ore’s camp at the balance point behind Ceres. There is a slip, a pump and a fence.',
  },
  {
    id: 'astern-90', name: 'Aft Quarter', family: 'Aft', turn: -90, camp: false, color: '#ffc4a0',
    note: 'A quarter of the way round, going back. Two ships a year pass it, and neither stops.',
  },
  {
    id: 'astern-120', name: 'Last Kettle', family: 'Kettle', turn: -120, camp: true, color: '#ff8f70',
    note: 'Freeholders who went out until nobody followed. The last warm meal before the far side.',
  },
  {
    id: 'astern-150', name: 'The Hush', family: 'Hush', turn: -150, camp: false, color: '#e39bd0',
    note: 'So quiet that the buoys have been checked for faults. They have none.',
  },
  {
    id: 'far-side', name: 'The Far Side', family: 'Far Side', turn: 180, camp: false, color: '#d6a6ff',
    note: 'Right across the Sun from Ceres, where no telescope at home can ever look.',
  },
];

/** Buoys and camps circle the middle this far out, as at the balance points near Earth. */
const HALO_KM = 24;
const HOLDING_KG = 2.4e16;

const ceres = livingSol.bodies.find((b) => b.id === 'ceres')!;

/** The place a step along the orbit of Ceres. On her own ellipse it keeps the
 * same angle to her, and the same distance from the Sun as she has that day. */
function reachBody(row: Row): Body {
  const orbit = ceres.orbit!;
  return {
    id: row.id,
    name: row.name,
    kind: 'lagrange',
    parentId: ceres.parentId,
    radiusKm: 0.2,
    massKg: HOLDING_KG,
    haloKm: HALO_KM,
    orbit: { ...orbit, peri: orbit.peri + row.turn, quality: 'estimated' },
    look: 'rocky',
    color: row.color,
    note: row.note,
  };
}

/** L3, L4 or L5 of the Sun and Ceres, where one of those it is. */
const balanceOf = (turn: number) => (turn === 60 ? 4 : turn === -60 ? 5 : Math.abs(turn) === 180 ? 3 : undefined);
const bearingWord = (turn: number) =>
  Math.abs(turn) === 180 ? 'Opposite Ceres' : Math.abs(turn) + '° ' + (turn > 0 ? 'ahead of' : 'behind') + ' Ceres';

export const beltReaches = rows.map((row) => {
  const balance = balanceOf(row.turn);
  return {
    ...row,
    world: 'ceres',
    point: balance,
    arm: (Math.abs(row.turn) === 180 ? 'opposite' : row.turn > 0 ? 'ahead' : 'astern') as Arm,
    /** How a pilot writes it down. */
    designation: balance ? 'Sun–Ceres L' + balance : bearingWord(row.turn),
    /** Where it is, said in words. */
    bearing: bearingWord(row.turn),
    body: reachBody(row),
  };
});
export type BeltReach = (typeof beltReaches)[number];
const byId = new Map<string, BeltReach>(beltReaches.map((reach) => [reach.id, reach]));
export const beltReach = (id: string | undefined) => (id === undefined ? undefined : byId.get(id));

/** Whether a reach is within two steps of a place in the belt, so that somebody who lies there would think of it. */
export function alongBelt(from: string | undefined, to: string): boolean {
  const here = from === 'ceres' ? 0 : beltReach(from)?.turn, there = to === 'ceres' ? 0 : beltReach(to)?.turn;
  return here !== undefined && there !== undefined && Math.abs(((there - here + 540) % 360) - 180) <= 60;
}
