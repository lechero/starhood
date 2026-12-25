import { describe, expect, it, vi } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { openSpace } from './battle-trials';
import { canCommand, plannedPosition, type Task } from './fleet-orders';
import { formationGoals, gridShapes } from './grid-formation';
import { LocalBox } from './local-box';
import { VesselBattle } from './vessel-battle';

describe('Local formations', () => {
  const target: Vec3 = [-8000, 4000, -500];
  const distance = (a: Vec3, b: Vec3) => Math.hypot(...subtract(a, b));

  it.each(gridShapes)('centers a %s on the chosen block and respects neighboring spacing', (shape) => {
    for (const n of [2, 3, 4, 5, 12]) {
      const positions = Array.from({ length: n }, (_, i): Vec3 => [i * 125, i * 30, i - 1]);
      const goals = formationGoals(positions, target, { shape, spacing: 250 });
      if (typeof goals === 'string') throw Error(goals);
      for (let k = 0; k < 3; k++) expect(goals.reduce((total, g) => total + g[k] / n, 0)).toBeCloseTo(target[k], 7);
      for (const goal of goals) {
        expect(Math.min(...goals.filter((other) => other !== goal).map((other) => distance(goal, other)))).toBeCloseTo(
          250,
          7,
        );
        if (shape === 'Stack') expect(goal.slice(0, 2)).toEqual(target.slice(0, 2));
        else expect(goal[2]).toBe(target[2]);
      }
    }
  });

  it('distinguishes a column from a line and keeps a single ship on its original destination', () => {
    const ships: Vec3[] = [
      [0, -8, 0],
      [0, 8, 0],
    ];
    const to: Vec3 = [20, 0, 0];
    expect(formationGoals(ships, to, { shape: 'Line', spacing: 10 })).toEqual([
      [20, -5, 0],
      [20, 5, 0],
    ]);
    expect(formationGoals(ships, to, { shape: 'Column', spacing: 10 })).toEqual([
      [15, 0, 0],
      [25, 0, 0],
    ]);
    expect(formationGoals([ships[0]], to, { shape: 'Stack', spacing: 10 })).toEqual([to]);
    for (const spacing of [0, -5, Infinity, NaN])
      expect(formationGoals(ships, to, { shape: 'Ring', spacing })).toMatch(/positive/);
  });

  it('uses the previewed stack for combat, including a common arrival, without changing ordinary fleet orders', () => {
    const game = new VesselBattle('eagle', openSpace());
    const fleet = game.commands!;
    fleet.select(
      game.units
        .filter(canCommand)
        .slice(0, 2)
        .map((u) => u.id),
    );
    const native = fleet.previewMove(target);
    const layout = { shape: 'Stack', spacing: 1500 } as const;
    const move = fleet.previewMove(target, layout);
    expect(move.error).toBeUndefined();
    expect(distance(move.goals[0], move.goals[1])).toBeCloseTo(1500);
    expect(fleet.issue({ kind: 'Move', point: target, layout, beside: true })).toBe(true);
    for (const [i, unit] of fleet.members.entries()) {
      // The order is flown in a frame that coasts with the flagship.
      const { plan, frame } = fleet.tasks.get(unit.id) as Extract<Task, { kind: 'Move' }>;
      const arrival = plan!.start + plan!.duration;
      expect(arrival - game.time).toBeCloseTo(move.seconds);
      const end = plannedPosition(plan!, arrival).map((x, k) => x + frame.position[k]) as Vec3;
      expect(distance(end, move.goals[i])).toBeLessThan(1e-6);
      expect(distance(move.paths[i].at(-1)!, move.goals[i])).toBeLessThan(1e-6);
      expect(distance(move.paths[i][0], unit.position)).toBeLessThan(1e-6);
    }
    const before = [...fleet.tasks];
    expect(fleet.issue({ kind: 'Move', point: target, layout: { ...layout, spacing: 1 }, beside: true })).toBe(false);
    expect([...fleet.tasks]).toEqual(before);
    expect(fleet.formation).toBe('Screen');
    expect(fleet.previewMove(target)).toEqual(native);
  });
});

it('box-selects only painted targets in the inset scope, in either direction, and cancels on frame changes', () => {
  const box = new LocalBox(vi.fn());
  const selectBox = vi.fn();
  const tools = { frameId: 'earth', boxing: false, selectBox };
  const rect = { left: 70, top: 90, width: 500, height: 300 } as DOMRect;
  const targets = [
    { key: 'a', x: 0, y: 0 },
    { key: 'b', x: -20, y: 10 },
    { key: 'c', x: 55, y: 0 },
  ];
  const pointer = (clientX: number, clientY: number, shiftKey = false) =>
    ({ clientX, clientY, shiftKey }) as PointerEvent;
  box.bind(tools, rect, targets);
  expect(box.accepts(pointer(285, 225))).toBe(false);
  expect(box.accepts(pointer(285, 225, true))).toBe(true);
  box.drag({ x: 285, y: 225 }, pointer(340, 265, true), 'drag');
  expect(selectBox).not.toHaveBeenCalled();
  box.drag({ x: 285, y: 225 }, pointer(340, 265, true), 'end');
  expect(selectBox).toHaveBeenLastCalledWith(['a', 'b'], true);
  box.bind({ ...tools, boxing: true }, rect, targets);
  expect(box.accepts(pointer(340, 265))).toBe(true);
  box.drag({ x: 340, y: 265 }, pointer(285, 225), 'end');
  expect(selectBox).toHaveBeenLastCalledWith(['a', 'b'], false);
  box.accepts(pointer(340, 265));
  box.drag({ x: 340, y: 265 }, pointer(285, 225), 'cancel');
  box.accepts(pointer(340, 265));
  box.bind({ ...tools, frameId: 'battle' }, rect, targets);
  box.drag({ x: 340, y: 265 }, pointer(285, 225), 'end');
  expect(selectBox).toHaveBeenCalledTimes(2);
});
