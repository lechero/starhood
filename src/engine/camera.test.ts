import { expect, it, vi } from 'vitest';
import { OrbitInput } from './camera';

function fixture() {
  const surface = Object.assign(new EventTarget(), {
    setPointerCapture() {},
    hasPointerCapture: () => false,
  }) as unknown as HTMLElement;
  const input = new OrbitInput(surface, vi.fn());
  const send = (type: string, fields: Record<string, number | string | boolean>) =>
    surface.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields));
  const drag = (...shift: boolean[]) => {
    send('pointerdown', { pointerId: 1, button: 0, clientX: 100, clientY: 100, shiftKey: shift[0] });
    shift.forEach((shiftKey, i) =>
      send('pointermove', { pointerId: 1, buttons: 1, clientX: 110 + 10 * i, clientY: 105 + 5 * i, shiftKey }),
    );
    send('pointerup', { pointerId: 1, clientX: 100 + 10 * shift.length, clientY: 100, shiftKey: shift.at(-1)! });
  };
  return { input, send, drag };
}

it('pans with Shift instead of turning, to the end of the drag, and leaves Shift with the arrows to its owner', () => {
  const { input, send, drag } = fixture();
  const pan = vi.fn();
  input.onShiftPan = pan;
  drag(true, true, false);
  expect(pan.mock.calls).toEqual([
    [10, 5],
    [10, 5],
    [10, 5],
  ]);
  send('keydown', { key: 'ArrowLeft', shiftKey: true });
  expect(input.rotationGeneration).toBe(0);
  drag(false);
  send('keydown', { key: 'ArrowLeft', shiftKey: false });
  expect(input.rotationGeneration).toBe(2);
  expect(pan).toHaveBeenCalledTimes(3);
  input.onShiftPan = undefined;
  drag(true);
  send('keydown', { key: 'ArrowLeft', shiftKey: true });
  expect(input.rotationGeneration).toBe(4);
});

it('pans with Shift over a box selection, but still adds to one when Shift follows the button', () => {
  const { input, drag } = fixture();
  const pan = vi.fn();
  const box = vi.fn();
  input.onPan = input.onShiftPan = pan;
  input.onBox = (_, event, phase) => box(phase, event.shiftKey);
  drag(true);
  expect(pan).toHaveBeenCalledOnce();
  expect(box).not.toHaveBeenCalled();
  drag(false, true);
  expect(pan).toHaveBeenCalledOnce();
  expect(box.mock.calls).toEqual([
    ['drag', false],
    ['drag', true],
    ['end', true],
  ]);
});
