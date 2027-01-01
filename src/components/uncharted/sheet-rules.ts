import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// For the tests that hold a rule over all sheets: every block with its own declarations.

export interface Rule {
  file: string;
  /** The selectors it is nested in, from the outside in. */
  selector: string;
  /** The media queries round it. */
  media: string[];
  body: string;
}

export function rules(file: string, css: string): Rule[] {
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
      const all = [...open.map((one) => one.head), block.head];
      const heads = all.filter((head) => !head.startsWith('@'));
      if (heads.length) found.push({ file, selector: heads.join(' ⟩ '), media: all.filter((head) => head.startsWith('@media')), body: block.body });
    } else text += sign;
  }
  return found;
}

export const sheets = (folder: string) =>
  readdirSync(folder).filter((name) => name.endsWith('.css')).flatMap((name) => rules(name, readFileSync(join(folder, name), 'utf8')));
