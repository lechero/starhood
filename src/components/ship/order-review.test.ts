import { expect, it } from 'vitest';
import { repeatedPress } from './order-review';

const tap = (timeStamp: number, clientY = 620, detail = 1) => ({ timeStamp, clientX: 185, clientY, detail });

it('recognises a second tap on the original review button even when WebKit reports two single clicks', () => {
  expect(repeatedPress(tap(0), tap(135))).toBe(true);
  expect(repeatedPress(tap(0), tap(330, 632))).toBe(true);
  expect(repeatedPress(tap(0), tap(500, 620, 2))).toBe(true);
});

it('allows a deliberate confirmation, a distinct button or keyboard activation', () => {
  expect(repeatedPress(tap(0), tap(800))).toBe(false);
  expect(repeatedPress(tap(0), tap(135, 671))).toBe(false);
  expect(repeatedPress(tap(0), tap(135, 620, 0))).toBe(false);
  expect(repeatedPress(tap(0, 620, 0), tap(90, 620, 0))).toBe(false);
});
