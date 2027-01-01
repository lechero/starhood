import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// The ship's key stands in the middle of the lower edge, and the rings open
// around it, aboard and ashore, on every screen. On a low window the rings once
// slid to the left corner and the key with them, which reads as a menu that
// runs away. So no sheet may place the key or its fan anywhere else.

interface Rule { file: string; selector: string; body: string }

/** Every block of a sheet with its own declarations, and the selectors it is nested in. */
function rules(file: string, css: string): Rule[] {
  const found: Rule[] = [];
  const open: { head: string; body: string }[] = [];
  let text = '';
  for (const sign of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (sign === '{') {
      const from = text.lastIndexOf(';') + 1;
      if (open.length) open.at(-1)!.body += text.slice(0, from);
      open.push({ head: text.slice(from).trim(), body: '' });
      text = '';
    } else if (sign === '}') {
      const block = open.pop()!;
      block.body += text;
      text = '';
      const heads = [...open.map((one) => one.head), block.head].filter((head) => !head.startsWith('@'));
      if (heads.length) found.push({ file, selector: heads.join(' ⟩ '), body: block.body });
    } else text += sign;
  }
  return found;
}

const sheets = (folder: string) =>
  readdirSync(folder).filter((name) => name.endsWith('.css')).flatMap((name) => rules(name, readFileSync(join(folder, name), 'utf8')));

/** The last thing a selector names is the key's own box: not something inside it, before it or after it. */
const isFan = (selector: string) =>
  selector.split(' ⟩ ').at(-1)!.split(/,(?![^()]*\))/).some((one) => {
    const last = one.trim().split(/[\s>+~]+(?![^()[\]]*[)\]])/).at(-1)!;
    return !last.includes('::') && /\.(am-dock|uc-fan|uc-hub)\b|^&?\[data-berthed\]/.test(last.replace(/:(?:has|not)\([^)]*\)+/g, ''));
  });
const places = /(?:^|;)\s*(left|right|inset|inset-inline|margin|margin-left|margin-right|translate|transform)\s*:\s*([^;]+)/g;

it('keeps the ship’s key and its fan in the middle of the lower edge on every screen', () => {
  const all = [...sheets(__dirname), ...sheets(join(__dirname, '../ship'))].filter((rule) => isFan(rule.selector));
  expect(all.length).toBeGreaterThan(6);
  const placed = all.flatMap((rule) => [...rule.body.matchAll(places)].map((one) => ({ where: rule.file + ' ' + rule.selector, what: one[1] + ':' + one[2].trim() })));
  expect(placed.map((one) => one.what)).toContain('left:50%');
  expect(placed.filter((one) => !['left:50%', 'translate:-50% 0'].includes(one.what))).toEqual([]);
});
