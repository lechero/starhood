import { expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { bundle, findKnot, freshMemory, knownAs, outline, place, spread, type PlotMark, type Tag } from './layout';
import type { AirFlight, AirPicture, AirTrack } from './types';
import { openingView, plotFrame } from './view';

const track = (id: number, at: Vec3, more: Partial<AirTrack> = {}) =>
  ({ id, at, name: 'T' + id, kind: 'Fighter', friendly: true, lost: false, ...more }) as AirTrack;
const view = { ...openingView, reach: 200_000 };
const frame = plotFrame(1000, 700, view);
const sceneOf = (tracks: AirTrack[], more: { chosen?: AirFlight; marked?: AirTrack } = {}) => ({
  air: { carrier: { id: 0, length: 400 }, tracks } as unknown as AirPicture,
  frame,
  view,
  memory: freshMemory(),
  ...more,
});
const markAt = (id: number, x: number, y: number, more: Partial<PlotMark> = {}): PlotMark => {
  const lead = track(id, [0, 0, 0]);
  return {
    key: 'T' + id,
    lead,
    members: [lead],
    p: { x, y, depth: 0 },
    x,
    y,
    width: 20,
    mine: false,
    hot: false,
    ...more,
  };
};

it('draws a flight as one mark until there is room for each of them', () => {
  const four = (gap: number) => [0, 1, 2, 3].map((i) => track(i + 1, [90_000, i * gap, 0], { flight: 'A' }));
  expect(bundle(sceneOf(four(300))).map((m) => m.members.length)).toEqual([4]);
  expect(bundle(sceneOf(four(60_000))).length).toBeGreaterThan(2);
});
it('never puts ours and theirs in one mark', () => {
  const both = [track(1, [90_000, 0, 0], { flight: 'A' }), track(2, [90_000, 0, 0], { friendly: false, group: 'G' })];
  expect(bundle(sceneOf(both))).toHaveLength(2);
});
it('leaves those on the lift aboard, unless they are in hand', () => {
  const held = track(1, [0, 0, 0], { flight: 'A', held: true });
  expect(bundle(sceneOf([held]))).toHaveLength(0);
  expect(bundle(sceneOf([held], { chosen: { id: 'A' } as AirFlight }))).toHaveLength(1);
  expect(bundle(sceneOf([held], { marked: held }))).toHaveLength(1);
});
it('pulls marks apart, near their true places, and then rests', () => {
  const marks = [1, 2, 3, 4].map((id) => markAt(id, 300 + id, 200));
  const memory = freshMemory();
  spread(marks, { x: 700, y: 500 }, 26, memory, 0);
  for (const a of marks)
    for (const b of marks) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(20);
  for (const m of marks) expect(Math.hypot(m.x - m.p.x, m.y - m.p.y)).toBeLessThan(60);
  let steps = 0;
  do {
    memory.moving = false;
    spread(marks, { x: 700, y: 500 }, 26, memory, 1 / 30);
  } while (memory.moving && ++steps < 200);
  expect(steps).toBeLessThan(200);
});
it('keeps a round where it is', () => {
  const round = markAt(1, 300, 200, { lead: track(1, [0, 0, 0], { kind: 'Missile' }) });
  spread([round, markAt(2, 301, 200)], { x: 700, y: 500 }, 26, freshMemory(), 0);
  expect([round.x, round.y]).toEqual([300, 200]);
});

const bounds = { x: 0, y: 0, w: 1000, h: 700 };
const tag = (key: string, x: number, y: number, more: Partial<Tag> = {}): Tag => ({
  key,
  x,
  y,
  rx: 12,
  ry: 12,
  w: 90,
  h: 18,
  ...more,
});
it('puts labels where nothing else is, and inside the free part', () => {
  const tags = [tag('a', 500, 300), tag('b', 520, 310), tag('c', 995, 300), tag('d', 510, 330)];
  const placed = place(tags, [], bounds, freshMemory(), 0);
  expect(placed.length).toBeGreaterThan(2);
  for (const a of placed) {
    expect(a.x + a.tag.w).toBeLessThanOrEqual(bounds.w);
    for (const b of placed)
      if (a !== b)
        expect(a.x < b.x + b.tag.w && a.x + a.tag.w > b.x && a.y < b.y + b.tag.h && a.y + a.tag.h > b.y).toBe(false);
  }
});
it('keeps a label on its side while another only brushes past', () => {
  const memory = freshMemory();
  const settle = (taken: { x: number; y: number; w: number; h: number }[], seconds: number) => {
    let last;
    for (let t = 0; t < seconds; t += 1 / 30) [last] = place([tag('a', 500, 300)], [...taken], bounds, memory, 1 / 30);
    return last;
  };
  settle([], 1);
  const { side } = memory.slots.get('a')!;
  const wall = { x: 510, y: 280, w: 120, h: 40 };
  settle([wall], 0.1);
  expect(memory.slots.get('a')!.side).toBe(side);
  settle([], 0.5);
  expect(memory.slots.get('a')!.side).toBe(side);
  // Whoever stays there makes it go, and it does not come straight back.
  settle([wall], 1);
  const moved = memory.slots.get('a')!.side;
  expect(moved).not.toBe(side);
  settle([], 1);
  expect(memory.slots.get('a')!.side).toBe(moved);
});
it('fades a label over to a far place and does not fly it across the plot', () => {
  const memory = freshMemory();
  for (let i = 0; i < 30; i++) place([tag('a', 500, 300)], [], bounds, memory, 1 / 30);
  const wall = { x: 510, y: 200, w: 300, h: 200 };
  let before = { ...memory.slots.get('a')! };
  for (let i = 0; i < 40; i++) {
    place([tag('a', 500, 300)], [wall], bounds, memory, 1 / 30);
    const slot = memory.slots.get('a')!;
    // A long way is only ever gone while nobody can see it.
    if (Math.abs(slot.dx - before.dx) > 24) expect(before.alpha).toBeLessThan(0.15);
    before = { ...slot };
  }
  expect(before.dx).toBeLessThan(0);
  expect(before.alpha).toBe(1);
});
it('comes to rest where there is no room, with the label that has to be there', () => {
  const memory = freshMemory();
  const wall = { x: 0, y: 0, w: 1000, h: 700 };
  for (let i = 0; i < 60; i++) {
    memory.moving = false;
    place([tag('a', 500, 300, { must: true }), tag('b', 200, 300)], [wall], bounds, memory, 1 / 30);
  }
  expect(memory.moving).toBe(false);
  expect(memory.slots.get('a')!.alpha).toBe(1);
  expect(memory.slots.get('b')!.alpha).toBe(0);
});
it('goes round every mark of a group and follows it smoothly', () => {
  const memory = freshMemory();
  const marks = [
    { x: 100, y: 100 },
    { x: 160, y: 120 },
  ];
  const middle = { x: 130, y: 110 };
  const line = outline('G', middle, marks, 14, memory, 0);
  for (const m of marks) expect(Math.min(...line.map(([x, y]) => Math.hypot(x - m.x, y - m.y)))).toBeGreaterThan(9);
  const wide = [...marks, { x: 230, y: 110 }];
  const reach = (l: [number, number][]) => Math.max(...l.map(([x]) => x));
  const step = reach(outline('G', middle, wide, 14, memory, 1 / 30));
  expect(step - reach(line)).toBeLessThan(25);
  let last = step;
  for (let i = 0; i < 60; i++) last = reach(outline('G', middle, wide, 14, memory, 1 / 30));
  expect(last).toBeGreaterThan(235);
});
it('calls a group by the name it had when its first member is lost', () => {
  const memory = freshMemory();
  const group = (id: string, ...ids: number[]) => ({ id, members: ids.map((n) => ({ id: n })) });
  knownAs([group('G1', 1, 2, 3), group('G9', 9)], memory);
  const names = knownAs([group('G2', 2, 3), group('G9', 9)], memory);
  expect(names.get('G2')).toBe('G1');
  // Two halves of one group cannot both have its name.
  const halves = knownAs([group('G2', 2), group('G3', 3)], memory);
  expect(new Set(halves.values()).size).toBe(2);
});

it('sees a merge where ours and theirs meet, and not where they only line up', () => {
  const at = (id: number, place: Vec3, more: Partial<AirTrack>) => {
    const lead = track(id, place, more);
    const p = frame.project(place);
    return markAt(id, p.x, p.y, { lead, members: [lead], p });
  };
  const ours = at(1, [90_000, 0, 0], { flight: 'A' });
  const near = at(2, [91_000, 500, 0], { friendly: false });
  expect(findKnot([ours, near], frame)?.length).toBe(2);
  // On the same spot of the screen, and a hundred kilometres behind her.
  const { x, y } = ours.p;
  const behind = at(3, frame.ground(x, y, 100_000), { friendly: false });
  expect(Math.hypot(behind.p.x - x, behind.p.y - y)).toBeLessThan(2);
  expect(findKnot([ours, behind], frame)).toBeUndefined();
  expect(findKnot([ours, at(4, [90_500, 0, 0], { flight: 'B' })], frame)).toBeUndefined();
  expect(findKnot([ours, at(5, [91_000, 0, 0], { friendly: false, lost: true })], frame)).toBeUndefined();
});
