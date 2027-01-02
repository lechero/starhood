import { expect, it } from 'vitest';
import { TurnRound, turnRound, workOf, type TurnJob } from './turn-round';

const dry = (slot: number, landed = 0, more: Partial<TurnJob> = {}): TurnJob => ({
  slot,
  bay: -1,
  landed,
  from: 0,
  to: 5000,
  arms: 0,
  holes: 0,
  ...more,
});
const fuelling = 5000 / turnRound.flow;

it('takes a dry fighter in, fuels her and gives her back full', () => {
  const turn = new TurnRound(2);
  turn.add(dry(0, 100), 100);
  expect(workOf(dry(0))).toBe(turnRound.stow + fuelling);
  expect(turn.step(0, 110)).toEqual({ step: 'Stow', left: turnRound.stow - 10 });
  expect(turn.stowed(0, 110)).toBe(false);
  const hosed = 100 + turnRound.stow + 60;
  expect(turn.stowed(0, hosed)).toBe(true);
  expect(turn.fuel(0, hosed)).toBe(60 * turnRound.flow);
  expect(turn.settle(hosed)).toEqual([]);
  const done = turn.readyAt(0)!;
  expect(turn.settle(done - 0.01)).toEqual([]);
  expect(turn.settle(done).map((job) => job.slot)).toEqual([0]);
  expect(turn.size).toBe(0);
});

it('arms and patches her after the fuel, each for its own time', () => {
  const turn = new TurnRound(1);
  turn.add(dry(0, 0, { from: 4000, arms: 50, holes: 3 }), 0);
  const fuelled = turnRound.stow + 1000 / turnRound.flow;
  expect(turn.step(0, fuelled - 1)!.step).toBe('Fuel');
  expect(turn.step(0, fuelled + 1)!.step).toBe('Arms');
  expect(turn.step(0, fuelled + 51)!.step).toBe('Patch');
  expect(turn.readyAt(0)).toBe(fuelled + 50 + 3 * turnRound.patch);
  // Wanted in a hurry, she goes with what has been done by now.
  expect(turn.pull(0, fuelled + 51 + turnRound.patch)).toEqual({ fuel: 5000, armed: true, patched: 1 });
});

it('lets the next one wait until a crew of her own bay is free', () => {
  const turn = new TurnRound(2);
  for (const slot of [0, 1, 2]) turn.add(dry(slot), 0);
  turn.add(dry(3, 0, { bay: 1 }), 0);
  const whole = workOf(dry(0));
  expect([0, 1, 2, 3].map((slot) => turn.readyAt(slot))).toEqual([whole, whole, 2 * whole, whole]);
  expect(turn.step(2, 10)).toEqual({ step: 'Waiting', left: whole - 10 });
  expect(turn.fuel(2, whole - 1)).toBe(0);
  // A clock that runs in strides of a minute loses nobody any time.
  expect(turn.settle(whole + 47).map((job) => job.slot)).toEqual([0, 1, 3]);
  expect(turn.readyAt(2)).toBe(2 * whole);
});

it('takes the flight on alert first, but never a craft out of a crew’s hands', () => {
  const turn = new TurnRound(1);
  for (const slot of [0, 1, 2]) turn.add(dry(slot, slot), slot);
  const whole = workOf(dry(0));
  turn.hurry([2], true, 10);
  expect([0, 1, 2].map((slot) => turn.readyAt(slot))).toEqual([whole, 3 * whole, 2 * whole]);
  turn.hurry([2], false, 20);
  expect([0, 1, 2].map((slot) => turn.readyAt(slot))).toEqual([whole, 2 * whole, 3 * whole]);
});

it('gives her crew to the next one as soon as she is called away', () => {
  const turn = new TurnRound(1);
  turn.add(dry(0), 0);
  turn.add(dry(1), 0);
  expect(turn.pull(0, 100)).toEqual({ fuel: 60 * turnRound.flow, armed: false, patched: 0 });
  expect(turn.readyAt(1)).toBe(100 + workOf(dry(1)));
});

it('goes into a save and comes back with the same times', () => {
  const turn = new TurnRound(1);
  turn.add(dry(0), 0);
  turn.add(dry(1, 5), 5);
  turn.pull(0, 100);
  const save = JSON.parse(JSON.stringify(turn.checkpoint(100))) as TurnJob[];
  const again = new TurnRound(1);
  again.restore(save);
  expect(again.readyAt(1)).toBe(turn.readyAt(1));
  expect(again.fuel(1, 200)).toBe(turn.fuel(1, 200));
  expect(again.finish()).toHaveLength(1);
  expect(again.size).toBe(0);
});
