import { describe, expect, it } from 'vitest';
import { beaconBand, beaconBlockAt, beaconEdge, type Block } from './ship-beacon';

const size = { w: 120, h: 88 };
// Admiral's Formation zoom at 1440 x 900, from the centre of the window.
const heading: Block = { x: -612, y: 194, w: 155, h: 91 };
const presets: Block = { x: 562, y: 182, w: 155, h: 44 };
const rail: Block = { x: 668, y: -21, w: 44, h: 450 };
const blocks = [heading, presets, rail];
const window = (dx: number, dy: number) => Math.max(Math.abs(dx) / 547, Math.abs(dy) / 220, 1);
const covers = (x: number, y: number, b: Block) =>
  x + 60 > b.x - b.w / 2 && x - 60 < b.x + b.w / 2 && y + 66 > b.y - b.h / 2 && y - 22 < b.y + b.h / 2;

describe('beaconEdge', () => {
  // Targets behind the camera project a billion pixels away.
  it.each([5e3, 1e9])('keeps the marker off every control all the way round, on its bearing (%d px)', (far) => {
    let shortened = 0;
    for (let i = 0; i < 1440; i++) {
      const angle = (i * Math.PI) / 720;
      const dx = far * Math.cos(angle),
        dy = far * Math.sin(angle);
      const free = window(dx, dy);
      const edge = beaconEdge(dx, dy, free, blocks, size);
      expect(edge).toBeGreaterThanOrEqual(free);
      if (edge > free * (1 + 1e-9)) shortened++;
      else expect(edge).toBe(free);
      for (const block of blocks) expect(covers(dx / edge, dy / edge, block)).toBe(false);
    }
    expect(shortened).toBeGreaterThan(0);
  });

  it('leaves a clear path, and a target in clear view, alone', () => {
    expect(beaconEdge(0, -4000, window(0, -4000), blocks, size)).toBeCloseTo(4000 / 220, 9);
    expect(beaconEdge(120, 60, 1, blocks, size)).toBe(1);
    expect(beaconEdge(0, 0, 1, blocks, size)).toBe(1);
    expect(beaconEdge(5000, 900, 9, [], size)).toBeCloseTo(9, 9);
  });

  it('stops short of a control that the target itself is behind', () => {
    const edge = beaconEdge(-540, 200, 1, blocks, size);
    expect(edge).toBeGreaterThan(1);
    expect(covers(-540 / edge, 200 / edge, heading)).toBe(false);
  });

  it('ignores a sheet that covers the centre', () => {
    const sheet = { x: 0, y: 150, w: 390, h: 400 };
    expect(beaconEdge(300, 900, 5, [sheet], size)).toBeCloseTo(5, 9);
  });
});

describe('beaconBand', () => {
  const contact: Block = { x: 33, y: 245, w: 192, h: 82 };
  const strip: Block = { x: 60, y: 316, w: 144, h: 44 };

  it('moves the marker clear of stacked controls, towards the hull', () => {
    const { x, y } = beaconBand(40, 300, [strip, contact], size);
    expect(x).toBe(40);
    expect(y).toBeLessThan(300);
    expect(y).toBeGreaterThan(0);
    for (const block of [strip, contact]) expect(covers(x, y, block)).toBe(false);
  });

  it('moves aside from a column that runs past the hull', () => {
    // The view labels beside the zoom rail on a phone.
    const views: Block = { x: 102, y: 130, w: 62, h: 270 };
    const { x, y } = beaconBand(65, 170, [views, contact], size);
    for (const block of [views, contact]) expect(covers(x, y, block)).toBe(false);
    expect(y).toBeGreaterThan(0);
  });

  it('leaves the marker in place beside a control, or under a sheet over the hull', () => {
    expect(beaconBand(-150, 240, [contact], size)).toEqual({ x: -150, y: 240 });
    expect(beaconBand(0, 30, [{ x: 0, y: 10, w: 300, h: 200 }], size)).toEqual({ x: 0, y: 30 });
  });
});

it('reports the space the marker takes up around its reticle', () => {
  expect(beaconBlockAt(100, 50, size)).toEqual({ x: 100, y: 72, w: 120, h: 88 });
});
