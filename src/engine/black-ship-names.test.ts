import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

// The captions of the video spell names by ear. docs/black-ship/names.md says
// which forms are wrong, and none of them may stand in anything we show.
const table = readFileSync('docs/black-ship/names.md', 'utf8').split('## Settled')[1].split('## Not settled')[0];
const heard = table
  .split('\n')
  .filter((line) => line.startsWith('| ') && !/^\| (Name|---)/.test(line))
  .flatMap((line) => line.split('|')[2].split(','))
  .map((form) => form.trim());

const files = [
  ...['src/data/black-ship', 'src/engine/black-ship'].flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => `${folder}/${file}`),
  ),
  ...readdirSync('src/lib/fitting/components').map((file) => `src/lib/fitting/components/${file}`),
  'src/engine/black-ship-fleet.ts',
  'docs/black-ship/README.md',
  'docs/black-ship/art-direction.md',
  'docs/black-ship/questions.md',
  'docs/black-ship/species.md',
].filter((file) => /\.(ts|md)$/.test(file) && !file.endsWith('.test.ts'));

it('knows the wrong forms', () => {
  expect(heard.length).toBeGreaterThan(30);
  expect(heard).toContain('Drazen');
});

it('writes every name as the author does', () => {
  const wrong = new RegExp(`\\b(${heard.join('|')})\\b`);
  const found = files.flatMap((file) => {
    const hit = wrong.exec(readFileSync(file, 'utf8'));
    return hit ? [`${file}: ${hit[0]}`] : [];
  });
  expect(found).toEqual([]);
});
