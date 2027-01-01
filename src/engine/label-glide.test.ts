import { expect, test } from 'vitest';
import { labelGlide } from './label-glide';

const mark = { x: 100, y: 50 };
const right = { x: 160, y: 50 };
const left = { x: 40, y: 50 };
const FRAME = 1 / 60;

test('a name is simply there in the first picture, and the view may rest', () => {
  const glide = labelGlide();
  glide.start(FRAME);
  expect(glide.place('a', mark, right, undefined)).toEqual({ ...right, ink: 1 });
  expect(glide.leaving()).toEqual([]);
  expect(glide.moving).toBe(false);
});

test('a name that changes sides travels there, and then rests', () => {
  const glide = labelGlide();
  glide.start(FRAME);
  glide.place('a', mark, right, undefined);
  let x = right.x;
  let frames = 0;
  do {
    glide.start(FRAME);
    const now = glide.place('a', mark, left, undefined);
    expect(now.x).toBeLessThan(x);
    expect(x - now.x).toBeLessThan(30);
    x = now.x;
    frames++;
  } while (glide.moving && frames < 100);
  expect(x).toBe(left.x);
  expect(frames).toBeLessThan(45);
});

test('it moves with its mark and does not trail behind', () => {
  const glide = labelGlide();
  glide.start(FRAME);
  glide.place('a', mark, right, undefined);
  glide.start(FRAME);
  expect(glide.place('a', { x: 300, y: 80 }, { x: 360, y: 80 }, undefined)).toEqual({ x: 360, y: 80, ink: 1 });
});

test('a new name comes in by its ink, and one without a place goes out where it was', () => {
  const glide = labelGlide<string>();
  glide.start(FRAME);
  glide.place('a', mark, right, 'A');
  glide.start(FRAME);
  expect(glide.place('b', mark, left, 'B').ink).toBeLessThan(0.2);
  const [gone] = glide.leaving();
  expect(gone).toMatchObject({ ...right, data: 'A' });
  expect(gone.ink).toBeLessThan(1);
  let frames = 0;
  while (glide.moving && frames++ < 60) {
    glide.start(FRAME);
    glide.place('b', mark, left, 'B');
    glide.leaving();
  }
  expect(glide.moving).toBe(false);
  expect(frames).toBeGreaterThan(3);
});

test('a viewer who wants no movement sees every name in its place at once', () => {
  const glide = labelGlide();
  glide.start(FRAME, true);
  glide.place('a', mark, right, undefined);
  glide.start(FRAME, true);
  expect(glide.place('a', mark, left, undefined)).toEqual({ ...left, ink: 1 });
  expect(glide.place('b', mark, right, undefined).ink).toBe(1);
  expect(glide.moving).toBe(false);
});
