import type { Bay, BayId } from './company-types';
import { outline, surfaceAt, type Point } from './rock-look';
import type { Rock } from './rocks';
import type { RoomId } from './types';

// A base cut open, 340 by 236: the rig on the ground, the shaft with the first
// rooms on its landings, and the gallery at its foot with the bays above and
// below. The rock is larger than the picture, so only its crown is round.

export const CUTAWAY = { w: 340, h: 236, cx: 170, shaft: 7, foot: 174, hall: 166, hallTall: 9 };
const MID = { y: 236, rx: 236, ry: 172 };
/** The ground. It is as uneven as the rock is on every other picture of it, and half as much, so that no bay looks out of it. */
export function crown(rock: Pick<Rock, 'id'>): Point[] {
  const { cx } = CUTAWAY, n = 40;
  return outline(rock, cx, MID.y, MID.rx, MID.ry, n).map(([x, y], i) => {
    const t = (i / n) * 2 * Math.PI;
    return [(x + cx + Math.cos(t) * MID.rx) / 2, (y + MID.y + Math.sin(t) * MID.ry) / 2];
  });
}
export const groundAt = (points: Point[], x: number) => surfaceAt(points, x);

/** The rooms of the base, small, on the landings of the shaft. */
export const landings: Record<Exclude<RoomId, 'shaft'>, { x: number; y: number; w: number; h: number }> = {
  dock: { x: 100, y: 84, w: 56, h: 15 },
  watch: { x: 184, y: 84, w: 56, h: 15 },
  quarters: { x: 100, y: 104, w: 56, h: 15 },
  vault: { x: 184, y: 104, w: 56, h: 15 },
};
const W = 74, H = 36;
/** Eight places along the gallery, the ones by the shaft first. */
const niches = [1, 2, 0, 3].flatMap((column) => {
  const x = [7, 87, 179, 259][column];
  return [{ x, y: CUTAWAY.hall - 4 - H, w: W, h: H, up: true }, { x, y: CUTAWAY.hall + CUTAWAY.hallTall + 4, w: W, h: H, up: false }];
});
/** Mirrors stand on the ground, left and right of the rig. */
const meadow = [-62, 62, -92, 92, -122, 122, -150, 150].map((dx) => CUTAWAY.cx + dx);

export interface Placed { bay?: Bay; index: number; id?: BayId; x: number; y: number; w: number; h: number; up: boolean }
/** Where each bay is drawn, and the places that are still free. A sun field takes one of them as well, and stands outside. */
export function placed(list: readonly Bay[], of: number, ground: Point[]): { inside: Placed[]; outside: { bay: Bay; index: number; x: number; y: number }[] } {
  const inside: Placed[] = [], outside: { bay: Bay; index: number; x: number; y: number }[] = [];
  list.forEach((bay, index) => {
    if (bay.id === 'sun') outside.push({ bay, index, x: meadow[outside.length % meadow.length], y: groundAt(ground, meadow[outside.length % meadow.length]) });
    else inside.push({ bay, index, id: bay.id, ...niches[inside.length % niches.length] });
  });
  for (let free = of - list.length; free > 0 && inside.length < niches.length; free--) inside.push({ index: -1, ...niches[inside.length] });
  return { inside, outside };
}
/** How far the gallery is cut to the left and right of the shaft: to the last place that is taken or free. */
export function hallOf(inside: readonly Placed[]) {
  return inside.length ? { from: Math.min(...inside.map((p) => p.x)) + 8, to: Math.max(...inside.map((p) => p.x + p.w)) - 8 } : undefined;
}

/** What stands in a bay, drawn small round its middle. */
export const bayMarks: Record<BayId, string> = {
  sun: 'M-12 2 -4-10M4-10 12 2M-12 2h9l7-12M-8-4h8',
  reactor: 'M0-7a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM0-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM-12 0h5m14 0h5',
  habitat: 'M-13 6v-6a5 5 0 0 1 10 0v6M3 6v-6a5 5 0 0 1 10 0v6M-15 6h30M-8 6v-4m16 4v-4',
  greenhouse: 'M-13 6h26M-13-7h26M-8 6c0-4-1-6-4-7M-8 6c0-4 1-6 4-7M1 6c0-4-1-6-4-7M1 6c0-4 1-6 4-7M10 6c0-4-1-6-4-7M10 6c0-4 1-6 4-7',
  drill: 'M-5-8h10v5h-10ZM-3-3v4h6v-4M-3 1 0 8 3 1M-3 4h5',
  still: 'M-9 7h7v-9l-2-5h-3l-2 5ZM-4-6c6-3 9 0 9 5M1 7h8v-7h-8Z',
  smelter: 'M-9-7h18l-4 9h-10ZM-2 2v5M2 2v5M-8 7h16',
  kiln: 'M-11 7v-7a11 8 0 0 1 22 0v7ZM-4 7v-4a4 4 0 0 1 8 0v4',
  workshop: 'M-11-7v14M-11-7h14v5M0-2h6l-1 4h-4ZM-13 7h26M6 7v-3h5v3',
  slip: 'M-15 5h30M-12 1c3-6 12-7 22-3l3 3ZM-8 5v-4m14 4v-4',
};
