import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { OPENING_PURSE } from '~/lib/uncharted/money';
import { unchartedProfile } from '~/lib/uncharted/profile';
import { cr } from '~/lib/uncharted/types';

// Starting again. The deck asks and does it, but the deck's own buttons for
// it stand in panels this page hides, so her frame must carry one.

const frame = readFileSync(join(__dirname, 'Frame.tsx'), 'utf8');

it('has a settings key on the chart, and the way to restart behind it', () => {
  expect(frame).toMatch(/data-tool="settings"/);
  expect(frame).toMatch(/board\(\) === 'settings'/);
  expect(frame).toMatch(/onClick=\{\(\) => props\.deck\.reset\(\)\}/);
});

it('says what a restart loses and what she begins with, before it is done', () => {
  const words = unchartedProfile.reset!;
  expect(words.title).toBe('Restart the game?');
  expect(words.go).toBe('Restart');
  expect(words.note).toContain('begin again at Highport with ' + cr(OPENING_PURSE));
  expect(words.note).toContain('can’t be undone');
});
