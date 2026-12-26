import { Quaternion, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { AdmiralMap } from './admiral-map';
import { arena, patrol } from './battle-trials';
import { FleetPlot } from './fleet-plot';

it('selects by projected position and routes right-click, shift and armed taps independently of follow', () => {
  const map = new AdmiralMap(vi.fn(), vi.fn());
  const plot = new FleetPlot(map, vi.fn());
  const game = arena();
  const fleet = game.commands!;
  const control = { select: fleet.select.bind(fleet), issue: fleet.issue.bind(fleet) };
  map.enable(true);
  map.update(game, new Quaternion(), new Quaternion(), new Vector3(), 20, 500);
  plot.bind({ game, control, focus: game.flag });
  const rect = { left: 70, top: 50, width: 800, height: 600 } as DOMRect;
  const ctx = {
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
  plot.draw(
    ctx,
    ([x, y]) => ({ x: 400 + x / 20, y: 300 - y / 20, visible: true }),
    rect,
    () => 12,
  );
  const event = (clientX: number, clientY: number, shiftKey = false) =>
    ({ clientX, clientY, shiftKey }) as PointerEvent;
  plot.drag({ x: 800, y: 400 }, event(75, 220), 'cancel');
  expect(fleet.members).toEqual([game.flag]);
  plot.drag({ x: 800, y: 400 }, event(75, 220), 'end');
  expect(fleet.members.map((u) => u.name)).toEqual(['Aurora', 'Vigil', 'Eagle 1']);
  const wing = game.units.find((u) => u.name === 'Eagle 2')!;
  expect(plot.click(event(0, 0, true), 'battle/' + wing.id, rect)).toBe(true);
  expect(fleet.members).toHaveLength(4);
  expect(plot.click(event(0, 0), 'battle/' + wing.id, rect)).toBe(false);
  expect(plot.click(event(550, 250), undefined, rect, true)).toBe(true);
  // The goal is kept against the frame it was given in.
  const goal = () => {
    const task = fleet.tasks.get(game.flag.id);
    if (task?.kind !== 'Move') throw Error('Expected movement');
    return task.goal.map((x, i) => Math.round(x + task.frame.position[i]));
  };
  expect(goal()).toEqual([-5200, 1500, 0]);
  const enemy = game.targets[1];
  plot.click(event(0, 0), 'battle/' + enemy.id, rect, true);
  expect(fleet.tasks.get(wing.id)).toMatchObject({ kind: 'Attack', target: enemy.id });
  plot.bind({ game, control: { ...control, armed: 'Move' }, focus: game.flag });
  expect(plot.click(event(500, 350), undefined, rect)).toBe(true);
  expect(goal()).toEqual([-6200, -500, 0]);
  expect(map.pivot).toBeUndefined();
  plot.bind();
  expect(plot.click(event(500, 350), undefined, rect, true)).toBe(false);
});

it('can order the rest of a boxed squadron while one pilot is returning', () => {
  const { game } = patrol();
  game.engage('Close pass');
  game.order('Wing');
  const [returning, ...active] = game.deck!.squadron(0);
  const fleet = game.commands;
  const plot = new FleetPlot(new AdmiralMap(vi.fn(), vi.fn()), vi.fn());
  plot.bind({ game, control: { select: fleet.select.bind(fleet), issue: fleet.issue.bind(fleet) }, focus: game.flag });
  const pilots = new Set([returning, ...active].map((u) => u.position));
  fleet.select([]);
  plot.draw(
    { save: vi.fn(), restore: vi.fn(), translate: vi.fn() } as unknown as CanvasRenderingContext2D,
    (position) => ({ x: pilots.has(position) ? 50 : 200, y: 50, visible: true }),
    { left: 0, top: 0, width: 800, height: 600 } as DOMRect,
    () => 12,
  );
  game.deck!.recall([returning]);
  plot.drag({ x: 0, y: 0 }, { clientX: 100, clientY: 100 } as PointerEvent, 'end');
  expect([...fleet.selected]).toEqual(active.map((u) => u.id));
  expect(fleet.issue({ kind: 'Defend', target: game.flag.id, priority: 'Ordnance' })).toBe(true);
  expect(fleet.tasks.has(returning.id)).toBe(false);
});

it('sends an attack to the hull under a round, unless the selection can shoot that round', () => {
  const plot = new FleetPlot(new AdmiralMap(vi.fn(), vi.fn()), vi.fn());
  const game = arena();
  const [rook] = game.targets;
  const fleet = game.commands;
  plot.bind({ game, focus: game.flag, control: { armed: 'Attack', select: vi.fn(), issue: vi.fn() } });
  const round = (kind: 'Missile' | 'Slug', friendly: boolean) =>
    game.create(kind[0] + '01', `${kind}s`, kind, friendly, [0, 0, 0], [0, 0, 0], 1);
  const mark = (id: number, x: number) => ({ id: 'battle/' + id, x, y: 0, w: 28, h: 28 });
  const missile = mark(round('Missile', false).id, 3);
  const slug = mark(round('Slug', false).id, 3);
  const ours = mark(round('Missile', true).id, 3);
  const hull = mark(rook.id, 0);
  const hits = [hull, missile, slug, ours, mark(game.flag.id, 3)];
  // Aurora cannot catch a round, so the click was meant for the raider.
  for (const cover of [missile, slug, ours]) expect(plot.attackHit(cover, hits, 3, 0)).toEqual(hull);
  // Beside the raider's mark it was not, though a finger has some margin.
  expect(plot.attackHit(missile, hits, 16, 0)).toEqual(missile);
  expect(plot.attackHit(hull, hits, 3, 0)).toEqual(hull);
  const fighter = game.units.find((u) => u.friendly && u.kind === 'Fighter')!;
  fleet.select([fighter.id]);
  expect(plot.attackHit(missile, hits, 3, 0)).toEqual(missile);
  // Nothing stops a slug, and our own rounds are not targets.
  for (const cover of [slug, ours]) expect(plot.attackHit(cover, hits, 3, 0)).toEqual(hull);
  fleet.select([game.flag.id], true);
  expect(plot.attackHit(missile, hits, 3, 0)).toEqual(hull);
});

it('projects local patrol orders onto an angled focal plane without enabling map panning', () => {
  const map = new AdmiralMap(vi.fn(), vi.fn());
  const plot = new FleetPlot(map, vi.fn());
  const { game } = patrol();
  game.assemble();
  const fleet = game.commands!;
  const camera = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 4);
  map.update(game, new Quaternion(), camera, new Vector3(), 10, 500);
  plot.bind({ game, control: { select: fleet.select.bind(fleet), issue: fleet.issue.bind(fleet) }, focus: game.flag });
  const click = { clientX: 450, clientY: 200 } as MouseEvent;
  const rect = { left: 0, top: 0, width: 800, height: 600 } as DOMRect;
  expect(map.active).toBe(false);
  expect(plot.click(click, undefined, rect, true)).toBe(true);
  const task = fleet.tasks.get(game.flag.id);
  if (task?.kind !== 'Move') throw Error('Expected movement');
  // A point is kept against the frame it was given in.
  expect(task.frame.position).toEqual(game.flag.position);
  expect(task.goal[0]).toBeCloseTo(500);
  expect(task.goal[1]).toBeCloseTo(Math.SQRT1_2 * 1000);
  expect(task.goal[2]).toBeCloseTo(Math.SQRT1_2 * 1000);
  game.engage();
  expect(plot.click(click, undefined, rect, true)).toBe(false);
});

it('tells a finger what an order costs before it gives it, and a mouse once it rests', () => {
  vi.useFakeTimers();
  try {
    const map = new AdmiralMap(vi.fn(), vi.fn());
    const plot = new FleetPlot(map, vi.fn());
    const game = arena();
    const [rook] = game.targets;
    const issue = vi.fn(),
      ask = vi.fn();
    const control = { select: vi.fn(), issue, ask, armed: 'Move' as 'Move' | 'Attack' };
    // The orbital chart is under the pointer: a place for every pixel.
    plot.bind({ game, control, focus: game.flag }, (x, y) => [1000 * x, 1000 * y, 0]);
    const rect = { left: 0, top: 0, width: 800, height: 600 } as DOMRect;
    const at = (clientX: number, clientY: number, pointerType: string) =>
      ({ clientX, clientY, pointerType, buttons: 0 }) as PointerEvent;
    plot.click(at(300, 200, 'touch'), undefined, rect);
    expect(issue).not.toHaveBeenCalled();
    const first = { kind: 'Move', point: [300_000, 200_000, 0] };
    expect(ask).toHaveBeenLastCalledWith(first, 'Tap again');
    // Somewhere else is another question. The same place is the answer.
    plot.click(at(500, 200, 'touch'), undefined, rect);
    expect(issue).not.toHaveBeenCalled();
    plot.click(at(508, 196, 'touch'), undefined, rect);
    expect(issue).toHaveBeenCalledExactlyOnceWith({ kind: 'Move', point: [500_000, 200_000, 0] });
    issue.mockClear();
    ask.mockClear();
    control.armed = 'Attack';
    for (let x = 0; x < 20; x++) plot.hover(at(x, 5, 'mouse'), undefined, rect);
    plot.hover(at(21, 5, 'mouse'), 'battle/' + rook.id, rect);
    vi.advanceTimersByTime(500);
    expect(ask).toHaveBeenCalledExactlyOnceWith({ kind: 'Attack', target: rook.id }, 'Click');
    plot.click(at(21, 5, 'mouse'), 'battle/' + rook.id, rect);
    expect(issue).toHaveBeenCalledExactlyOnceWith({ kind: 'Attack', target: rook.id });
  } finally {
    vi.useRealTimers();
  }
});
