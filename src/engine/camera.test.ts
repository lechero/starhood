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

it('pans with Shift and the arrows too where the owner leaves them to the camera', () => {
  const { input, send } = fixture();
  const pan = vi.fn();
  input.onShiftPan = pan;
  input.shiftKeysPan = true;
  send('keydown', { key: 'ArrowRight', shiftKey: true });
  send('keydown', { key: 'ArrowUp', shiftKey: true });
  expect(pan.mock.calls).toEqual([
    [-60, 0],
    [0, 60],
  ]);
  expect(input.rotationGeneration).toBe(0);
  send('keydown', { key: 'ArrowRight', shiftKey: false });
  expect(input.rotationGeneration).toBe(1);
  expect(pan).toHaveBeenCalledTimes(2);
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

it('reports a wheel turn or a pinch as the same zoom wherever on the view it happens', () => {
  const gestures = (x: number, y: number) => {
    const { input, send } = fixture();
    const zoom = vi.fn();
    input.onZoom = zoom;
    // A mouse wheel, its momentum, then a trackpad pinch.
    send('wheel', { deltaY: 100, deltaMode: 0, clientX: x, clientY: y });
    send('wheel', { deltaY: -100, deltaMode: 0, clientX: x, clientY: y });
    send('wheel', { deltaY: 40, deltaMode: 0, ctrlKey: true, clientX: x, clientY: y });
    // Two fingers open about the same place, then close again.
    send('pointerdown', { pointerId: 1, button: 0, pointerType: 'touch', clientX: x - 40, clientY: y });
    send('pointerdown', { pointerId: 2, button: 0, pointerType: 'touch', clientX: x + 40, clientY: y });
    send('pointermove', { pointerId: 2, clientX: x + 120, clientY: y });
    send('pointermove', { pointerId: 2, clientX: x + 40, clientY: y });
    send('pointerup', { pointerId: 2, clientX: x + 40, clientY: y });
    send('pointerup', { pointerId: 1, clientX: x - 40, clientY: y });
    return zoom.mock.calls;
  };
  const middle = gestures(640, 400);
  // A change of scale, whether it starts a gesture, and whether it is a
  // step. Nothing says where it happened, so no view can depend on that.
  expect(middle).toEqual([
    [0.16, true, false],
    [-0.16, false, false],
    [0.4, false, false],
    [Math.log(80 / 160), true, false],
    [Math.log(160 / 80), false, false],
  ]);
  for (const [x, y] of [
    [8, 8],
    [1272, 8],
    [8, 792],
    [1272, 792],
    [640, 8],
    [200, 180],
  ])
    expect(gestures(x, y)).toEqual(middle);
});

it('reserves the Local selection drag for Shift or an armed box, including touch, while keeping pinch zoom', () => {
  const { input, drag, send } = fixture();
  const box = vi.fn(),
    zoom = vi.fn();
  input.onBox = (_, e, phase) => box(phase, e.pointerType);
  input.onZoom = zoom;
  input.boxWhen = (e) => e.shiftKey;
  drag(false);
  expect(input.rotationGeneration).toBe(1);
  expect(box).not.toHaveBeenCalled();
  drag(true);
  expect(box).toHaveBeenLastCalledWith('end', undefined);
  input.boxWhen = () => true;
  const touch = { pointerId: 1, button: 0, pointerType: 'touch', clientX: 40, clientY: 20 };
  send('pointerdown', touch);
  send('pointermove', { ...touch, clientX: 80 });
  send('pointerup', { ...touch, clientX: 80 });
  expect(box).toHaveBeenLastCalledWith('end', 'touch');
  send('pointerdown', touch);
  send('pointermove', { ...touch, clientX: 80 });
  send('pointerdown', { ...touch, pointerId: 2, clientX: 120 });
  send('pointermove', { ...touch, pointerId: 2, clientX: 140 });
  expect(box).toHaveBeenLastCalledWith('cancel', 'touch');
  expect(zoom).toHaveBeenCalledOnce();
  expect(input.rotationGeneration).toBe(1);
});

it('hands over at the far end only when one goes on outwards from there', () => {
  const { input } = fixture(), past = vi.fn();
  input.maxDistance = 20;
  input.onFarZoom = past;
  input.setDistance(10);
  input.zoomBy(4);
  for (let i = 0; i < 300; i++) input.update(1 / 60);
  expect(input.distance).toBeCloseTo(20, 1);
  expect(past).not.toHaveBeenCalled();
  input.zoomBy(0.9);
  expect(past).not.toHaveBeenCalled();
  input.setDistance(20);
  input.zoomBy(1.1);
  expect(past).toHaveBeenCalledOnce();
});
