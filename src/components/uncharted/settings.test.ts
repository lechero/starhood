import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { OPENING_PURSE } from '~/lib/uncharted/money';
import { unchartedProfile } from '~/lib/uncharted/profile';
import { cr } from '~/lib/uncharted/types';

// Starting again. The deck does it, but the deck's own buttons for it stand
// in panels this page hides, so her settings carry one, and ask first.

const read = (name: string) => readFileSync(join(__dirname, name), 'utf8');
const frame = read('Frame.tsx');
const settings = read('Settings.tsx');

it('has a settings key on the chart, and the way to restart behind it', () => {
  expect(frame).toMatch(/data-tool="settings"/);
  expect(frame).toMatch(/board\(\) === 'settings'/);
  expect(frame).toMatch(/<Settings\b/);
  // The key only raises the question. The answer in the card begins again.
  expect(settings).toMatch(/onClick=\{\(\) => props\.ui\.setRestarting\(true\)\}/);
  expect(settings.match(/props\.deck\.reset\(\)/g)).toHaveLength(1);
  expect(settings.indexOf('props.deck.reset()')).toBeGreaterThan(settings.indexOf("key: 'restart'"));
  expect(frame).toMatch(/<Show when=\{props\.ui\.restarting\(\)\}>\s*<RestartCard\b/);
});

it('says what a restart loses and what she begins with, before it is done', () => {
  const words = unchartedProfile.reset!;
  expect(words.title).toBe('Restart the game?');
  expect(words.go).toBe('Restart');
  expect(words.note).toContain('begin again at Highport with ' + cr(OPENING_PURSE));
  expect(words.note).toContain('can’t be undone');
  // Players only know this page.
  expect(words.note).not.toMatch(/Admiral|Aurora/);
});
