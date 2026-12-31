import { describe, expect, it } from 'vitest';

import { alike, carving, placeOf, type Line } from './carving';

/** A name in type that is as wide as it is high, in the middle of the plaque. */
function line(name: string): Line {
  const letters = [...name],
    wide = Math.min(0.1, 0.9 / letters.length);
  const start = 0.5 - (letters.length * wide) / 2;
  return {
    letters,
    size: wide * 1000,
    edges: Array.from({ length: letters.length + 1 }, (_, i) => start + i * wide),
    ink: (_, t) => t - 0.5,
  };
}
const DT = 1 / 60;

/** Lets the work go on for some seconds, and gives every moment of it. */
function run(work: ReturnType<typeof carving>, seconds: number, goal = 1) {
  const all: ReturnType<ReturnType<typeof carving>['step']>[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const s = work.step(DT, goal);
    all.push({ ...s, frame: { ...s.frame } });
  }
  return all;
}
const started = (name: string) => {
  const work = carving(line(name));
  run(work, 4);
  return work;
};

describe('cutting a name', () => {
  it('knows how many letters two names share, and where each is', () => {
    expect(alike([...'HELIOS'], [...'HELIX'])).toBe(4);
    expect(alike([], [...'A'])).toBe(0);
    const l = line('ABCD');
    expect(placeOf(l, 0)).toBeCloseTo(0.3);
    expect(placeOf(l, 2.5)).toBeCloseTo(0.55);
    expect(placeOf(l, 4)).toBeCloseTo(0.7);
    expect(placeOf(l, 9)).toBeCloseTo(0.7);
  });

  it('follows the page down, and back up', () => {
    const work = carving(line('YOUR CORP'));
    expect(run(work, 1, 0).at(-1)!.cut).toBeCloseTo(0.05);
    expect(run(work, 3, 0.5).at(-1)!.cut).toBeCloseTo(0.5);
    expect(run(work, 3, 1).at(-1)!.cut).toBeCloseTo(0.95);
    expect(run(work, 0.1, 0.2).at(-1)!.cut).toBeLessThan(0.3);
  });

  it('keeps the letters that stay, and only cuts the new one', () => {
    const work = started('HELI');
    const before = placeOf(line('HELIO'), 4);
    work.write(line('HELIO'));
    const all = run(work, 1);
    expect(all.every((s) => s.cut >= before - 1e-9)).toBe(true);
    expect(all.some((s) => s.work === 'rub')).toBe(false);
    expect(all.at(-1)!.cut).toBeCloseTo(0.75);
    // A letter is there within a third of a second.
    expect(all.findIndex((s) => s.work === undefined)).toBeLessThan(20);
  });

  it('moves the letters over without a jump', () => {
    const work = started('HELI');
    let last = work.step(0, 1).frame.x;
    work.write(line('HELIO'));
    for (const s of run(work, 1)) {
      expect(Math.abs(s.frame.x - last)).toBeLessThan(0.01);
      last = s.frame.x;
    }
    expect(last).toBeCloseTo(line('HELIO').edges[0], 3);
  });

  it('rubs out a letter from its end and leaves the others alone', () => {
    const work = started('HELIOS');
    expect(work.write(line('HELIO'))).toBe(true);
    const all = run(work, 1);
    expect(all[0].work).toBe('rub');
    expect(all.some((s) => s.work === 'cut')).toBe(false);
    for (let i = 1; i < all.length; i++) expect(all[i].left).toBeLessThanOrEqual(all[i - 1].left);
    expect(all.at(-1)!.left).toBeCloseTo(all.at(-1)!.kept);
  });

  it('rubs out all of the old name before the first letter of another', () => {
    const work = started('YOUR CORP');
    work.write(line('H'));
    const all = run(work, 2);
    const cut = all.findIndex((s) => s.work === 'cut');
    expect(cut).toBeGreaterThan(5);
    expect(cut).toBeLessThan(45);
    expect(all.slice(0, cut).every((s) => s.work === 'rub')).toBe(true);
    // The old name does not move while it goes.
    expect(all[0].frame.x).toBeCloseTo(line('YOUR CORP').edges[0]);
  });

  it('never lets a letter vanish at once, however fast somebody types', () => {
    const work = started('YOUR CORP');
    let left = 9;
    for (const name of ['H', 'HE', 'HEL', 'HELI']) {
      work.write(line(name));
      for (const s of run(work, 0.05)) {
        if (s.work !== 'rub') continue;
        expect(s.old!.letters.join('')).toBe('YOUR CORP');
        const now = (s.left - 0.05) / 0.1;
        expect(left - now).toBeLessThan(1.2);
        left = now;
      }
    }
    expect(run(work, 3).at(-1)!.cut).toBeCloseTo(placeOf(line('HELI'), 4));
  });

  it('keeps what is still there of a letter that comes back', () => {
    const work = started('HELIOS');
    work.write(line('HELIO'));
    run(work, 0.04);
    work.write(line('HELIOS'));
    const s = work.step(0, 1);
    expect(s.work).toBe('cut');
    expect(s.cut).toBeGreaterThan(placeOf(line('HELIOS'), 5.2));
  });

  it('lets a glint run over a finished name, once', () => {
    const all = run(carving(line('ACE')), 6);
    const glints = all.filter((s) => s.shine < 2);
    expect(glints.length).toBeGreaterThan(50);
    expect(glints.length).toBeLessThan(65);
    expect(all.at(-1)!.shine).toBe(2);
  });
});
