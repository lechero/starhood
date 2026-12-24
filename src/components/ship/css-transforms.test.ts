import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

// The production build minifies CSS, and the minifier drops translate, rotate
// and scale from a rule that sets transform after them. The dev server does not
// minify, so a sheet centred with "translate:-50% 0;transform:none" looks right
// there and hangs off the screen once deployed, as Operations did on phones.
const mixed = (css: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)]
    .filter(([, , body]) => /(^|[;\s])transform\s*:/.test(body!) && /(^|[;\s])(translate|rotate|scale)\s*:/.test(body!))
    .map(([, selector]) => selector!.trim().replace(/\s+/g, ' '));

it('positions no element with both transform and translate, rotate or scale in one rule', () => {
  expect(mixed('.a {translate:-50% 0;transform:none}')).toEqual(['.a']);
  expect(mixed('.a {translate:-50% 0;text-transform:none} .b {transform:rotate(9deg)}')).toEqual([]);

  const root = fileURLToPath(new URL('../..', import.meta.url));
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.css'));
  expect(files.length).toBeGreaterThan(20);
  const found = files.flatMap((file) => mixed(readFileSync(join(root, file), 'utf8')).map((rule) => file + ': ' + rule));
  expect(found).toEqual([]);
});
