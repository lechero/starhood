import { describe, expect, test } from 'vitest';
import { newGame } from './game';
import { aimAt, skyOver, skyWords } from './moon-look';
import { bankOf, LAKE, landOf, moonForm, PADS, RAIL, railLong, ROUTE } from './moon-ground';
import { moonAlt, moonLook, moonShot, moonWords, skyAt } from './moon-site-look';
import { moonSite, moonSites } from './moon-sites';
import { moons } from './moons';
import { DAY, type Game } from './types';

const BEGIN = 2_461_400.5;
const game: Game = { ...newGame(7, BEGIN), at: 400 * DAY };
/** The steepest way between two points a step apart, all round. */
const slope = (high: (x: number, y: number) => number, x: number, y: number, step = 4) =>
  Math.max(...Array.from({ length: 8 }, (_, i) => Math.abs(high(x + step * Math.cos(i * 0.785), y + step * Math.sin(i * 0.785)) - high(x, y)) / step));

describe('the lie of the land', () => {
  for (const s of moonSites) {
    test(s.name + ' has level ground for the base, the pad, the rover and the rail', () => {
      const form = moonForm(s), high = form.high;
      expect(landOf(s)).toBeTruthy();
      for (let i = 0; i < 24; i++) expect(Math.abs(high(30 * Math.cos(i), 30 * Math.sin(i)) - high(0, 0)), 'the yard').toBeLessThan(6);
      expect(slope(high, ...PADS.hopper), 'the pad').toBeLessThan(0.3);
      for (const [x, y] of ROUTE) {
        expect(slope(high, x, y), 'the way of the rover').toBeLessThan(0.45);
        expect(form.into(x, y), 'nothing stands in its way').toBeLessThan(0);
      }
      const at = (d: number) => high(RAIL.at[0] + RAIL.way[0] * d, RAIL.at[1] + RAIL.way[1] * d);
      for (let d = 0; d < Math.min(600, railLong(s)); d += 20) expect(Math.abs(at(d + 20) - at(d)), 'the rail').toBeLessThan(3);
    });
  }
  test('soil is heaped round every building, and no higher between two of them', () => {
    for (const s of moonSites) {
      const form = moonForm(s), bare = moonForm(s), heap = bankOf(s);
      form.bank(form.plots.map((_, i) => i));
      let most = 0;
      for (let x = -80; x <= 80; x += 4) for (let y = -44; y <= 80; y += 4) most = Math.max(most, form.high(x, y) - bare.high(x, y));
      expect(most, s.id).toBeLessThan(heap * 1.5 + 0.01);
      if (heap) expect(most, s.id).toBeGreaterThan(heap * 0.7);
    }
  });
  test('is the same every time it is made, and never a hole without a floor', () => {
    for (const s of moonSites) {
      const a = moonForm(s), b = moonForm(s);
      for (let r = 40; r < 4_000; r *= 1.7) for (let i = 0; i < 10; i++) {
        const x = r * Math.cos(i), y = r * Math.sin(i);
        expect(a.high(x, y)).toBe(b.high(x, y));
        expect(Number.isFinite(a.high(x, y)), s.id).toBe(true);
      }
    }
  });
  test('the lake of Titan and the lava of Io lie well off the last building', () => expect(LAKE).toBeGreaterThan(70));
  test('a rail is as long as the moon asks for, and there is none where a pod needs no push', () => {
    expect(railLong(moonSite('moon/procellarum')!)).toBe(3_000);
    expect(railLong(moonSite('moon/pele')!)).toBe(4_000);
    for (const id of ['stickney', 'swift', 'ligeia', 'cairo']) expect(railLong(moonSite('moon/' + id)!)).toBe(0);
  });
});

describe('what hangs over it', () => {
  test('right under the planet it stands overhead, and from behind it is never seen', () => {
    const over = aimAt(0, 0, 0);
    expect(over.high).toBeCloseTo(90, 0);
    expect(aimAt(0, 180, 0).high).toBeLessThan(-80);
  });
  test('the Earth stands where it should over the Sea of Tranquillity, and low over the south pole', () => {
    const sky = (id: string) => skyOver(moonSite('moon/' + id)!, BEGIN);
    expect(sky('tranquillity').at.high).toBeCloseTo(57, -1);
    expect(Math.abs(sky('haworth').at.high)).toBeLessThan(10);
  });
  test('every ground has a line for its sky, by day and by night', () => {
    for (const s of moonSites) {
      const said = new Set(Array.from({ length: 12 }, (_, i) => skyWords(s, BEGIN + i * 2.7)));
      for (const line of said) { expect(line, s.id).toMatch(/[.]$/); expect(line).not.toMatch(/undefined|NaN/); }
    }
    expect(new Set(Array.from({ length: 12 }, (_, i) => skyWords(moonSite('moon/tranquillity')!, BEGIN + i * 2.7))).size).toBeGreaterThan(1);
  });
  test('while weeks go by at once the Sun goes round no more than twice, and stops where it belongs', () => {
    const s = moonSite('moon/pele')!, from = game.at, until = game.at + 60 * DAY, skip = { from, until };
    const end = skyAt(s, game, until, skip), plain = skyAt(s, { ...game, at: until }, until);
    expect(end.sky.sun.high).toBeCloseTo(plain.sky.sun.high, 3);
    let turned = 0, last = skyAt(s, game, from, skip).stars;
    for (let i = 1; i <= 400; i++) { const now = skyAt(s, game, from + ((until - from) * i) / 400, skip).stars; turned += Math.abs(Math.atan2(Math.sin(now - last), Math.cos(now - last))); last = now; }
    expect(turned / (2 * Math.PI)).toBeLessThanOrEqual(2.05);
    expect(turned).toBeGreaterThan(1);
  });
});

describe('what the main view is told', () => {
  test('bare ground is ground, and a base with a driver shows it', () => {
    for (const s of moonSites) {
      const look = moonLook(game, s.id)!;
      expect(moonShot(look), s.id).toBe('plain');
      expect(look.driver).toBeUndefined();
      expect(moonWords(game, look)).toBeTruthy();
      expect(moonAlt(game, look)).toContain(moons[s.moon].said);
    }
    expect(moonLook(game, 'the-sisters')).toBeUndefined();
    const built: Game = { ...game, deeds: [{ site: 'moon/procellarum', day: 300, price: 1, taken: 0, state: 'held', outpost: { ready: 0, pods: 0, at: game.at, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 }, gallery: { bays: [{ id: 'habitat', since: 0, ready: 1, ran: 1 }, { id: 'massdriver', since: 0, ready: 1, ran: 1 }], store: {} } }] };
    const look = moonLook(built, 'moon/procellarum')!;
    expect(look.driver).toEqual({ runs: true });
    expect(look.people).toBe(6);
    expect(moonAlt(built, look)).toMatch(/mass driver throws/);
  });
});
