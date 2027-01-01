import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// Her style sheets and the shared deck's reach the browser in an order that is
// not ours to choose. The dev server reads hers last. A direct load of the
// built page reads hers first. A move from Admiral's page to hers reads hers
// last again. A rule of hers that weighs the same as one of the deck's would
// win in one and lose in the other: on the live site the town lay under the
// chart's keys and its small print took the deck's size and colour, while the
// dev server showed nothing wrong.
//
// So each sheet of hers stands in one scope of the whole page. A scoped rule
// wins a tie with an unscoped one wherever it stands, and weighs no more than
// it did. These tests keep a new sheet, or a rule added under the closing
// brace, from slipping out of it.

const sheets = readdirSync(__dirname).filter((name) => name.endsWith('.css'));
const bare = (name: string) => readFileSync(join(__dirname, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** What stands before each `{` at the top of a sheet, and whether its braces close. */
function top(css: string) {
  const heads: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < css.length; at++) {
    if (css[at] === '{') {
      if (depth === 0) heads.push(css.slice(from, at).trim());
      depth++;
    } else if (css[at] === '}') {
      depth--;
      if (depth === 0) from = at + 1;
    }
  }
  return { heads, closed: depth === 0, after: css.slice(from).trim() };
}

it('reads the sheets of her page', () => {
  expect(sheets).toEqual(expect.arrayContaining(['deck-fit.css', 'papers.css', 'uncharted.css']));
});

it.each(sheets)('%s keeps every rule in one scope of the whole page', (name) => {
  const { heads, closed, after } = top(bare(name));
  expect(closed, 'a brace is left open').toBe(true);
  expect(after, 'something stands under the last closing brace').toBe('');
  expect(heads.filter((head) => head === '@scope (:root)')).toHaveLength(1);
  // Names for the whole page stay outside: a scope holds rules, not these.
  const outside = heads.filter((head) => head !== '@scope (:root)' && !/^@(keyframes|font-face|property)\s/.test(head));
  expect(outside, 'these rules stand outside the scope, so they lose ties on a direct load').toEqual([]);
});

it.each(sheets)('%s names nothing a scoped rule cannot reach', (name) => {
  // A rule in the scope matches what lies under the root, never the root itself.
  const css = bare(name);
  const inside = css.slice(css.indexOf('@scope (:root)') + '@scope (:root)'.length);
  expect(inside).not.toMatch(/(^|[\s,>+~{}(])(:root|html)(?![\w-])/);
  expect(inside, 'names for the whole page stand above the scope').not.toMatch(/@(keyframes|font-face|property|import)\b/);
});

it.each(sheets)('%s names a scroll-driven animation in full', (name) => {
  // The build folds `animation` and `animation-timeline` into one line that no browser reads, and the animation is gone.
  const blocks = bare(name).match(/[^{}]*(?=[{}])/g) ?? [];
  expect(blocks.filter((block) => /animation-timeline\s*:/.test(block) && /(^|[\s;])animation\s*:/.test(block))).toEqual([]);
});
