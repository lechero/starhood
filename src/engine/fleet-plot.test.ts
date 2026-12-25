import { Quaternion, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { AdmiralMap } from './admiral-map';
import { BattleField } from './battle-field';
import { FleetPlot } from './fleet-plot';
import { VesselBattle } from './vessel-battle';

it('lets Aurora attack a hull under a missile while fighters can still pick that missile', () => {
  const game = new VesselBattle('eagle', new BattleField());
  const fleet = game.commands!;
  const plot = new FleetPlot(new AdmiralMap(vi.fn(), vi.fn()), vi.fn());
  plot.bind({ game, focus: game.flag, control: { armed: 'Attack', select: vi.fn(), issue: vi.fn() } });
  const mark = (id: number, x: number) => ({ id: 'battle/' + id, x, y: 0, w: 28, h: 28 });
  const hull = mark(game.lock, 0);
  const missile = mark(game.units.find((u) => !u.friendly && u.kind === 'Missile')!.id, 3);
  const hits = [hull, missile, mark(game.flag.id, 3)];
  expect(plot.attackHit(missile, hits, 3, 0)).toEqual(hull);
  expect(plot.attackHit(missile, hits, 16, 0)).toEqual(missile);
  fleet.select([game.units.find((u) => u.friendly && u.kind === 'Fighter')!.id]);
  expect(plot.attackHit(missile, hits, 3, 0)).toEqual(missile);
});

it('selects by projected position and routes right-click, shift and armed taps independently of follow', () => {
  const map = new AdmiralMap(vi.fn(), vi.fn());
  const plot = new FleetPlot(map, vi.fn());
  const game = new VesselBattle('eagle', new BattleField());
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
  expect(fleet.tasks.get(game.flag.id)).toMatchObject({ kind: 'Move', goal: [-5200, 1500, 0] });
  const enemy = game.targets[1];
  plot.click(event(0, 0), 'battle/' + enemy.id, rect, true);
  expect(fleet.tasks.get(wing.id)).toMatchObject({ kind: 'Attack', target: enemy.id });
  plot.bind({ game, control: { ...control, armed: 'Move' }, focus: game.flag });
  expect(plot.click(event(500, 350), undefined, rect)).toBe(true);
  expect(fleet.tasks.get(game.flag.id)).toMatchObject({ kind: 'Move', goal: [-6200, -500, 0] });
  expect(map.pivot).toBeUndefined();
  plot.bind();
  expect(plot.click(event(500, 350), undefined, rect, true)).toBe(false);
});

it('projects local patrol orders onto an angled focal plane without enabling map panning', () => {
  const map = new AdmiralMap(vi.fn(), vi.fn());
  const plot = new FleetPlot(map, vi.fn());
  const game = new VesselBattle('eagle', new BattleField(), true);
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
  expect(task.goal[0]).toBe(game.flag.position[0] + 500);
  expect(task.goal[1]).toBeCloseTo(game.flag.position[1] + Math.SQRT1_2 * 1000);
  expect(task.goal[2]).toBeCloseTo(Math.SQRT1_2 * 1000);
  game.engage();
  expect(plot.click(click, undefined, rect, true)).toBe(false);
});
