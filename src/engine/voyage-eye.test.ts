import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { shipOrbit } from './ship-transit';
import { EyeSwing, clearOf, eyeFor, globeAt, globeEye, nightEye, voyageWorld, type Eye } from './voyage-eye';
import type { Course } from '../lib/flight/navigation';

/** Where a direction comes out on the view, in radians right and up of its middle. */
function onView(way: readonly number[], eye: Eye) {
  const seen = new Vector3(...(way as [number, number, number])).normalize()
    .applyQuaternion(shipOrbit(eye.azimuth, eye.polar, new Quaternion()).invert());
  return { off: Math.acos(-seen.z), angle: Math.atan2(seen.y, seen.x) };
}
const phone = { width: 390, height: 620, focal: 850 }, desk = { width: 1280, height: 640, focal: 900 };
const ways = [[1, 0, 0], [-3, 2, 0.1], [0.2, -5, -0.4], [-1, -1, 0.3]] as const;

describe('the voyage eye', () => {
  it.each(ways)('puts a world where it is asked to, from any side (%s, %s, %s)', (...way) => {
    for (const [off, angle] of [[0.1, 1.9], [0.25, 1.2], [0.6, 0.4], [1.2, 2]]) {
      const seen = onView(way, eyeFor(way, off, angle));
      expect(seen.off).toBeCloseTo(off, 6);
      expect(Math.sin(seen.angle - angle)).toBeCloseTo(0, 6);
    }
  });
  it.each([['a phone', phone], ['a desk', desk]])('keeps a far world whole and clear of her on %s', (_, room) => {
    for (const side of [1, -1] as const) {
      const { off, angle } = globeAt(0.01, room, side);
      const x = Math.tan(off) * Math.cos(angle) * room.focal, y = Math.tan(off) * Math.sin(angle) * room.focal;
      expect(Math.sign(x)).toBe(side);
      expect(Math.abs(x)).toBeLessThan(room.width * 0.3);
      expect(y).toBeGreaterThan(room.height * 0.12);
      expect(y).toBeLessThan(room.height * 0.3);
    }
  });
  it('has the edge of a near world pass close behind her', () => {
    for (const radius of [0.3, 0.6, 1.1]) expect(globeAt(radius, phone, -1).off - radius).toBeLessThan(0.08);
  });
  it('looks at the lit side, and does not change its mind over a little', () => {
    const at = [1.5e8, 0, 0] as const;
    // Ahead of her along her orbit, with the Sun to the left.
    const eye = globeEye([0, 9000, 0], 1737, at, phone);
    expect(globeEye([0, 9000, 0], 1737, at, phone, eye.side).side).toBe(eye.side);
    expect(globeEye([0, -9000, 0], 1737, at, phone).side).not.toBe(eye.side);
    expect(globeEye([400, 9000, 0], 1737, at, phone, eye.side).side).toBe(eye.side);
  });
  it('turns from the world behind to the one ahead half way to the turn', () => {
    const c = { origin: 'earth', target: 'moon', departure: 100, flip: 1100 } as Course;
    expect(voyageWorld(c, 599)).toBe('earth');
    expect(voyageWorld(c, 601)).toBe('moon');
  });
  it('has her move clear of a card, up on a phone and over on its side, and never far', () => {
    const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
    const tall = box(0, 0, 320, 520), wide = box(0, 0, 812, 375);
    expect(clearOf(undefined, tall)).toEqual({ x: 0, y: 0 });
    // Pip's card with a key on it, and folded to a line.
    expect(clearOf(box(8, 250, 260, 405), tall).y).toBeLessThan(-60);
    expect(clearOf(box(8, 60, 260, 405), tall).y).toBeGreaterThan(-110);
    expect(clearOf(box(8, 380, 260, 420), tall)).toEqual({ x: 0, y: 0 });
    expect(clearOf(box(54, 98, 344, 245), wide)).toMatchObject({ y: 0 });
    expect(clearOf(box(54, 98, 344, 245), wide).x).toBeGreaterThan(100);
    // A card on the other side sends her the other way.
    expect(clearOf(box(468, 98, 758, 245), wide).x).toBeLessThan(-100);
    expect(clearOf(box(740, 98, 800, 245), wide)).toEqual({ x: 0, y: 0 });
    // A desk has room for both.
    expect(clearOf(box(27, 455, 347, 625), box(0, 0, 1280, 800))).toEqual({ x: 0, y: 0 });
  });
  it('gets used to the dark over the night side only', () => {
    const at = [1.5e8, 0, 0] as const;
    // Sunward of the globe is its day. The far side is its night.
    expect(nightEye([5000, 0, 0], at)).toBe(0);
    expect(nightEye([-5000, 0, 0], at)).toBe(1);
    expect(nightEye([0, 5000, 0], at)).toBeGreaterThan(0);
    expect(nightEye([0, 5000, 0], at)).toBeLessThan(0.5);
  });
  it('swings by the shorter way, the same in small steps as in large ones, and comes to rest', () => {
    const from = { azimuth: 3, polar: 1 }, to = { azimuth: -3, polar: 0.6 };
    const fine = new EyeSwing(), coarse = new EyeSwing();
    let eye: Eye = from;
    for (let i = 0; i < 60; i++) eye = fine.step(eye, to, 1 / 60);
    const once = coarse.step(from, to, 1);
    expect(eye.azimuth).toBeCloseTo(once.azimuth, 6);
    expect(eye.polar).toBeCloseTo(once.polar, 6);
    expect(Math.abs(eye.azimuth)).toBeGreaterThan(2.9);
    expect(fine.moving).toBe(true);
    for (let i = 0; i < 480; i++) eye = fine.step(eye, to, 1 / 60);
    expect(eye.azimuth).toBeCloseTo(-3, 3);
    expect(fine.moving).toBe(false);
  });
  it('cuts instead of swinging for whoever wants no motion', () => {
    const swing = new EyeSwing();
    const eye = swing.step({ azimuth: 3, polar: 1 }, { azimuth: -1, polar: 0.6 }, 1e3);
    expect([eye.azimuth, eye.polar, swing.moving]).toEqual([-1, 0.6, false]);
  });
});
