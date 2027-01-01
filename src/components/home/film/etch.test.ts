import { describe, expect, it } from 'vitest';

import { MOGUL, ORBITS, STAR, VOID } from '../logo';
import { beamsOf, etcher, loops, plan, REACH, SECONDS, SHEET, sheetOf, WHOLE, worldsAt } from './etch';
import { CLAIM } from './flight-plan';

const pieces = plan();
const strokes = pieces.flatMap((piece) => piece.strokes);
const FINE = 20;
const sheet = await sheetOf(pieces, FINE);
const spot = (x: number, y: number) =>
  Math.floor((y + SHEET[1] / 2) * FINE) * sheet.wide + Math.floor((x + SHEET[0] / 2) * FINE);

describe('the logo on the rock', () => {
  it('reads the artwork', () => {
    expect(loops('M4 72 39 61 33 82Z')).toEqual([
      [
        [4, 72],
        [39, 61],
        [33, 82],
      ],
    ]);
    expect(loops('M0 0H16V64H0Z')[0]).toEqual([
      [0, 0],
      [16, 0],
      [16, 64],
      [0, 64],
    ]);
    // An O has a hole.
    expect(loops(VOID.letters[1][1])).toHaveLength(2);
  });

  it('has every piece of it', () => {
    const filled = pieces.filter((piece) => piece.rings).length;
    expect(filled).toBe(Object.keys(STAR).length + VOID.letters.length + MOGUL.letters.length);
    expect(pieces.length - filled).toBe(4);
  });

  it('fits on the face of the rock', () => {
    for (const { way } of strokes)
      for (const [x, y] of way) {
        // The rim of the face is an ellipse with a little play in it.
        expect(Math.hypot(x / 9.15, y / 5.95), `${x}, ${y}`).toBeLessThan(0.96);
        expect(Math.abs(x)).toBeLessThan(SHEET[0] / 2 - 0.2);
        expect(Math.abs(y)).toBeLessThan(SHEET[1] / 2 - 0.2);
      }
    expect(CLAIM.r).toBeGreaterThan(9.15);
  });

  it('keeps both beams at work, each on its own stroke, from beginning to end', () => {
    for (const beam of [0, 1]) {
      const mine = strokes.filter((stroke) => stroke.beam === beam).sort((a, b) => a.from - b.from);
      expect(mine[0].from).toBe(0);
      expect(mine.at(-1)!.to).toBeCloseTo(1, 6);
      mine.forEach((stroke, i) => {
        expect(stroke.to).toBeGreaterThan(stroke.from);
        if (!i) return;
        expect(stroke.from).toBeGreaterThan(mine[i - 1].to);
        expect(stroke.from - mine[i - 1].to).toBeLessThan(0.03);
      });
    }
  });

  it('cuts the star on both sides at once', () => {
    const at = beamsOf(pieces);
    let both = 0;
    for (let now = 0; now < 0.43; now += 0.004) {
      const [left, right] = [at(0, now), at(1, now)];
      expect(left.on).toBe(right.on);
      if (!left.on) continue;
      both++;
      expect(left.x).toBeCloseTo(-right.x, 5);
      expect(left.y).toBeCloseTo(right.y, 5);
    }
    expect(both).toBeGreaterThan(80);
  });

  it('never lets a burning beam jump', () => {
    const at = beamsOf(pieces);
    for (const beam of [0, 1] as const) {
      let before = at(beam, 0);
      for (let now = 0.0005; now <= 1; now += 0.0005) {
        const here = at(beam, now);
        if (here.on && before.on)
          expect(Math.hypot(here.x - before.x, here.y - before.y), `at ${now}`).toBeLessThan(0.2);
        before = here;
      }
    }
  });

  it('knows for every place inside when it is cut', () => {
    let inside = 0;
    for (let i = 0; i < sheet.off.length; i++) {
      if (sheet.off[i] >= 0) continue;
      inside++;
      // Deeper than it looks for an edge, a place would never be cut.
      expect(sheet.off[i]).toBeGreaterThan(-REACH);
      expect(sheet.when[i]).toBeLessThanOrEqual(1);
    }
    const share = inside / sheet.off.length;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.3);
  });

  it('is cut where a beam has just been', () => {
    const at = beamsOf(pieces);
    let seen = 0;
    for (let now = 0.01; now < 1; now += 0.013)
      for (const beam of [0, 1] as const) {
        const { x, y, on } = at(beam, now);
        if (!on) continue;
        const i = spot(x, y);
        // Where two outlines are near each other, the place may belong to the other one.
        if (Math.abs(sheet.when[i] - now) < 0.02) seen++;
        else expect(Math.abs(sheet.off[i])).toBeLessThan(0.12);
      }
    expect(seen).toBeGreaterThan(90);
  });

  it('has gold and ivory for the star only', () => {
    for (let i = 0; i < sheet.off.length; i++) {
      if (sheet.off[i] >= 0) continue;
      const y = (Math.floor(i / sheet.wide) + 0.5) / FINE - SHEET[1] / 2;
      expect(sheet.tone[i] < 2).toBe(y > -2.5);
    }
  });

  it('sends the two worlds round on the orbits', () => {
    for (let time = 0; time < 40; time += 0.7)
      worldsAt(time).forEach(({ at: [x, y], front }, i) => {
        const orbit = i ? ORBITS.inner : ORBITS.outer;
        const tilt = (-ORBITS.tilt * Math.PI) / 180,
          u = (x * Math.cos(tilt) + (y - 0.98) * Math.sin(tilt)) / 0.044,
          v = ((y - 0.98) * Math.cos(tilt) - x * Math.sin(tilt)) / 0.044;
        expect((u / orbit.rx) ** 2 + (v / orbit.ry) ** 2).toBeCloseTo(1, 5);
        // In front of the star is the lower half.
        expect(front).toBe(v < 0);
      });
  });
});

describe('the time on the rock', () => {
  const run = (beatAt: (second: number) => number, seconds: number) => {
    const clock = etcher();
    return Array.from({ length: Math.round(seconds * 60) }, (_, i) => clock.step(1 / 60, beatAt(i / 60)));
  };

  it('takes its time when the reader stays', () => {
    const all = run(() => 14.3, SECONDS * WHOLE + 1);
    expect(all[60].now).toBeCloseTo(1 / SECONDS, 1);
    expect(all.findIndex((step) => step.now >= 1) / 60).toBeCloseTo(SECONDS, 0);
    expect(all.at(-1)).toMatchObject({ now: WHOLE, cuts: false });
    expect(all.at(-1)!.done).toBeGreaterThan(0.8);
  });

  it('waits for the camera, and is done before it leaves', () => {
    expect(run(() => 13.9, 5).at(-1)!.now).toBe(0);
    const fast = run((second) => 13.8 + second * 1.2, 1);
    expect(fast.find((_, i) => 13.8 + (i / 60) * 1.2 > 14.9)!.now).toBe(WHOLE);
  });

  it('closes again when the film is wound back, without the beams', () => {
    const clock = etcher();
    for (let i = 0; i < 500; i++) clock.step(1 / 60, 14.4);
    let last = WHOLE;
    for (let beat = 14.4; beat > 13.9; beat -= 0.01) {
      const { now, cuts } = clock.step(1 / 60, beat);
      expect(now).toBeLessThanOrEqual(last);
      if (now < last) expect(cuts).toBe(false);
      last = now;
    }
    expect(last).toBe(0);
  });
});
