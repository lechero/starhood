import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rules as read, sheets, type Rule } from '../uncharted/sheet-rules';
import { deckWords } from './deck-words';

// The deck says what is up on it (`deck-words.ts`), so no sheet has to ask it
// with `:has()`. One rule that does is enough to bring the whole cost back.

const folders = ['src/components/ship', 'src/components/uncharted'];
const rules = folders.flatMap(sheets);

/** Cut at the signs that stand outside every bracket. */
function cut(text: string, at: RegExp) {
  const parts = [''];
  let depth = 0;
  for (const sign of text) {
    if ('(['.includes(sign)) depth++;
    if (')]'.includes(sign)) depth--;
    if (!depth && at.test(sign)) parts.push('');
    else parts[parts.length - 1] += sign;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}
/** The selectors of a rule with the blocks it is nested in written out. */
const whole = (rule: Rule) =>
  rule.selector.split(' ⟩ ').map((head) => cut(head, /,/)).reduce((outer, inner) =>
    outer.flatMap((parent) => inner.map((own) => own.includes('&') ? own.replaceAll('&', parent) : parent + ' ' + own)));
/** A step of a selector without what it asks or rules out. */
function bare(step: string) {
  let text = step;
  for (let from = text.search(/:(has|not)\(/); from >= 0; from = text.search(/:(has|not)\(/)) {
    let depth = 0, to = text.indexOf('(', from);
    do {
      if (text[to] === '(') depth++;
      if (text[to] === ')') depth--;
      to++;
    } while (depth);
    text = text.slice(0, from) + text.slice(to);
  }
  return text;
}
/** What is asked with `:has()` to style something else: everything but the last step of a selector. */
const asked = (selector: string) => cut(selector, /[\s>+~]/).slice(0, -1).filter((step) => step.includes(':has('));
const isDeck = (step: string) => /\.sd(?![\w-])|^(main|body|html|:root)(?![\w-])/.test(bare(step));

/** Whether a step names a class, an id, an attribute or a tag. What it rules out names nothing. */
const names = (step: string) => /[.#[]|(^|[(,]\s*)[a-z]/.test(bare(step).replace(/:nth-[\w-]+\([^)]*\)/g, ''));
/** The browser finds what to style again by the last step, in one list for all `:has()` and one for all `* + *`. */
function findsAll(selector: string) {
  const steps = cut(selector, /[\s>+~]/), last = steps.at(-1)!;
  if (steps.length < 2 || names(last)) return false;
  const sibling = /[+~]$/.test(selector.slice(0, selector.lastIndexOf(last)).trim());
  return asked(selector).length > 0 || (sibling && !names(steps.at(-2)!));
}

const code = folders.flatMap((folder) =>
  readdirSync(folder).filter((name) => name.endsWith('.tsx')).map((name) => readFileSync(join(folder, name), 'utf8'))).join('\n');
const named = new Set(rules.flatMap((rule) => [...rule.selector.matchAll(/\[data-has-([\w-]+)\]/g)].map((found) => found[1])));

describe('what the deck says about itself', () => {
  it('reads a selector as the browser does', () => {
    const rule = (selector: string): Rule => ({ file: '', selector, media: [], body: '' });
    const dear = (selector: string) => whole(rule(selector)).some((one) => asked(one).some(isDeck));
    expect(dear('.sd:has(.am-leg) .sb-hud')).toBe(true);
    expect(dear('.sd[data-hud]:not(:has(.am-leg)) > .sb-hud')).toBe(true);
    expect(dear('.sd[data-hud] ⟩ .am-zoom, &:has(.am-leg) .am-zoom')).toBe(true);
    // The deck alone is styled, or something small is asked.
    expect(dear('.sd:has(.am-leg)')).toBe(false);
    expect(dear('.sd[data-has-leg] .sb-hud')).toBe(false);
    expect(dear('.sd .am-zoom:has(.ad-ruler) .ad-back')).toBe(false);
    expect(dear('.sd-zoom:has(.ad-ruler) .ad-back')).toBe(false);
  });
  it('is never asked with :has() to style a part of it', () => {
    const dear = rules.flatMap((rule) => whole(rule).filter((one) => asked(one).some(isDeck)).map((one) => rule.file + ': ' + one));
    // The site's header is not on a page with a deck of her own.
    expect(dear.filter((one) => !/^viewport\.css: body:has\(.*\) \.sh-header$/.test(one))).toEqual([]);
  });
  it('has no rule that makes the browser style everything under it again', () => {
    // One `* + *` in a list of figures did that to the whole deck, whenever anything came or went anywhere on it.
    expect(findsAll('.vc-readings > * + *')).toBe(true);
    expect(findsAll('.sh-detail:has(> .panel) > *')).toBe(true);
    expect(findsAll('.a:has(.b) > :not(.c)')).toBe(true);
    expect(findsAll('.vc-readings > :where(:not(:first-child))')).toBe(false);
    expect(findsAll('.sh-detail:has(> .panel) > :where(.panel)')).toBe(false);
    expect(findsAll('.sd-list > * + button')).toBe(false);
    const everywhere = [...rules, ...read('App.css', readFileSync('src/App.css', 'utf8'))];
    expect(everywhere.flatMap((rule) => whole(rule).filter(findsAll).map((one) => rule.file + ': ' + one))).toEqual([]);
  });
  it('leaves no more :has() rules than there were', () => {
    // Take the number down when a rule goes. For a new state of the deck, add a word.
    const count = rules.filter((rule) => rule.selector.split(' ⟩ ').at(-1)!.includes(':has(')).length;
    expect(count).toBeLessThanOrEqual(285);
  });
  it('has a word for everything the sheets read, and says each one', () => {
    const words = Object.keys(deckWords);
    expect([...named].filter((word) => !words.includes(word))).toEqual([]);
    expect(words.filter((word) => !named.has(word))).toEqual([]);
    const said = (word: string) => code.includes(`useDeckWord('${word}'`) || code.includes(`<Says word="${word}"`) || code.includes(`data-has-${word}=`);
    expect(words.filter((word) => !said(word))).toEqual([]);
  });
});
