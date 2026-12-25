// Reads docs/new-species/evidence.csv, for the scripts and the tests.
import { readFileSync } from 'node:fs';

const columns = ['id', 'about', 'fact', 'chapter', 'time', 'level', 'from', 'checked by', 'note'] as const;
export type Evidence = Record<(typeof columns)[number], string>;

export function readEvidence(file = 'docs/new-species/evidence.csv'): Evidence[] {
  const text = readFileSync(file, 'utf8');
  // A field is bare, or in quotes with each inner quote doubled.
  const rows = text
    .trimEnd()
    .split('\n')
    .map((row) =>
      [...row.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,"]*))/g)].map(
        (m) => (m[1]?.replaceAll('""', '"') ?? m[2]) || '',
      ),
    );
  const head = rows.shift()!;
  if (head.join() !== columns.join()) throw new Error(`Unexpected columns in ${file}: ${head.join()}`);
  return rows.map((row, i) => {
    if (row.length !== columns.length) throw new Error(`${file}:${i + 2} has ${row.length} fields`);
    return Object.fromEntries(columns.map((c, k) => [c, row[k]])) as Evidence;
  });
}
