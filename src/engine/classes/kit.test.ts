import { describe, expect, it } from 'vitest';
import { strokes } from './kit';

describe('the letters on a deck', () => {
  it('are drawn in few bars that cover their cells once, and no other', () => {
    // M, G and the first letters of the other classes.
    for (const rows of ['101111101101101', '111100101101111', '111101111100100', '111100111001111', '111010010010010']) {
      const cells = Array.from(rows, () => 0), bars = strokes(rows);
      for (const [x, y, w, h] of bars) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) cells[(y + j) * 3 + x + i]++;
      expect(cells.join('')).toBe(rows);
      expect(bars.length).toBeLessThan([...rows].filter((v) => v === '1').length * 0.6);
    }
  });
});
