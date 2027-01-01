import { describe, expect, it } from 'vitest';
import { sites } from './claims';
import { deedFacts, deedPaper, deedWords, whereOf, DEED_HEIGHT, DEED_WIDTH } from './deed-paper';
import { markup } from './drawing';
import { newGame } from './game';
import { jdFromUnixMs } from '../astro/time';
import { cr, DAY, HOUR, type Deed } from './types';

const game = { ...newGame(7), epoch: jdFromUnixMs(Date.UTC(2027, 0, 1, 19, 19)), at: 40 * DAY, assays: { 'the-sisters': { day: 4, low: 340, high: 410 } } };
const held: Deed = { site: 'the-sisters', day: 5, price: 13_900, taken: 36, state: 'held' };
const empty: Deed = { site: 'kerwan-shelf', day: 2, price: 2_200, taken: 104, state: 'empty' };
const texts = (deed: Deed, back?: { paid: number; at: number }) =>
  deedPaper(game, deed, back).parts.flatMap((p) => p.marks.flatMap((m) => (m.is === 'text' ? [m.s] : [])));

describe('a deed of claim', () => {
  it('is one card of 640 by 400 for every site', () => {
    for (const site of sites) {
      const drawing = deedPaper(game, { site: site.id, day: 0, price: site.price, taken: 0, state: 'held' });
      expect([drawing.w, drawing.h]).toEqual([DEED_WIDTH, DEED_HEIGHT]);
      expect([drawing.w, drawing.h]).toEqual([640, 400]);
      expect(drawing.parts).toHaveLength(1);
      expect(drawing.name).toContain(site.name);
      expect(markup(drawing)).toContain(site.name);
      // No line of it runs off the card: about 0.56 of its size a letter.
      for (const m of drawing.parts[0].marks) if (m.is === 'text' && !m.anchor) expect(m.x + m.s.length * 25 * 0.56, m.s).toBeLessThan(640 + 60);
    }
  });

  it('writes the figures of the save and no other', () => {
    const f = deedFacts(game, held);
    expect(f).toMatchObject({ look: 'held', price: 13_900, bought: '7 Jan 2027', taken: 36, holder: game.name, listed: [300, 520], assay: [340, 410] });
    const on = texts(held);
    expect(on).toContain(cr(13_900));
    expect(on).toContain('7 Jan 2027');
    // A deed of today knows its second. An older save knows the day, which began at the hour of the voyage.
    expect(deedFacts(game, { ...held, at: 5 * DAY + HOUR }).bought).toBe('6 Jan 2027');
    expect(deedFacts({ ...game, at: 5 * DAY + HOUR }, held).bought).toBe('6 Jan 2027');
    expect(on).toContain('36 pods');
    expect(on).toContain('300 to 520 pods');
    expect(on).toContain('340 to 410 pods');
    expect(on).toContain('The Sisters');
    expect(on.some((s) => s.includes(game.name))).toBe(true);
    // What the deed cost on the day is on it, not what the cabinet asks today.
    expect(on).not.toContain(cr(14_500));
    expect(texts(empty)).toContain('None made');
    expect(texts({ ...held, taken: 1 })).toContain('1 pod');
    expect(texts(held).join(' ')).not.toMatch(/left|remain/i);
    expect(markup(deedPaper({ ...game, name: 'Plain Jane' }, held))).toContain('Held by Plain Jane');
  });

  it('has three looks: held, empty with a stamp, handed back with a punched corner', () => {
    expect(deedPaper(game, held).parts.map((p) => p.k)).toEqual(['deed-sheet']);
    const stamped = deedPaper(game, empty);
    expect(stamped.parts.map((p) => p.k)).toEqual(['deed-sheet', 'deed-stamp']);
    expect(stamped.parts[1].name).toBe('Stamp: worked out');
    expect(texts(empty)).toContain('WORKED OUT');
    const back = deedPaper(game, held, { paid: 8_350, at: 29 * DAY });
    expect(back.parts.map((p) => p.k)).toEqual(['deed-sheet', 'deed-punch']);
    expect(back.parts[0].state).toBe('back');
    expect(back.parts[1].name).toContain('Punched corner');
    expect(texts(held, { paid: 8_350, at: 29 * DAY })).toContain('Handed back on 30 Jan 2027 for ' + cr(8_350));
    // An empty deed handed back is a deed handed back.
    expect(deedPaper(game, empty, { paid: 0, at: 3 * DAY }).parts.map((p) => p.k)).toEqual(['deed-sheet', 'deed-punch']);
    for (const d of [deedPaper(game, held), stamped, back]) for (const p of d.parts) expect(p.name && p.line).toBeTruthy();
  });

  it('says where each ring of site lies, and reads aloud as one line', () => {
    expect(whereOf(sites.find((s) => s.id === 'kerwan-shelf')!)).toBe('Ceres ground · 10.8° S 123.9° E');
    expect(whereOf(sites.find((s) => s.id === 'haulani-rim')!)).toBe('Ceres ground · 5.8° N 10.8° E');
    expect(whereOf(sites.find((s) => s.id === 'the-sisters')!)).toBe('Ceres drift · 5600 km out');
    expect(whereOf(sites.find((s) => s.id === 'panthia-lode')!)).toBe('Deep belt · beside Psyche');
    expect(deedWords(deedFacts(game, held))).toBe(
      'Ceres drift · 5600 km out. Iron-nickel, grade B. Reserve as listed 300 to 520 pods. Assay 340 to 410 pods. Paid ' + cr(13_900) + ' on 7 Jan 2027. 36 pods taken out. Held by ' + game.name + '.',
    );
  });
});
