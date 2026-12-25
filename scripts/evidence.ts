// Run with node --import tsx scripts/evidence.ts [black-ship] [id ...].
// With ids it lists every file that rests on those lines of
// docs/new-species/evidence.csv, or of the log of the fleet it is given, so a
// corrected fact shows what it touches.
// Without ids it counts the lines and lists the facts that disagree.
import { globSync, readFileSync } from 'node:fs';
import { readEvidence } from './read-evidence';

const fleets = ['new-species', 'black-ship'];
const words = process.argv.slice(2);
const fleet = words.find((word) => fleets.includes(word)) ?? 'new-species';
const asked = words.filter((word) => !fleets.includes(word));
const lines = readEvidence(`docs/${fleet}/evidence.csv`);
if (!asked.length) {
  const count = (key: 'level' | 'from') =>
    Object.entries(Object.groupBy(lines, (l) => l[key])).map(([name, rows]) => `${rows!.length} ${name}`);
  const unchecked = lines.filter((l) => !l['checked by']).length;
  console.log(
    `${lines.length} facts: ${count('level').join(', ')}. ${unchecked} not checked against the written text.`,
  );
  for (const l of lines)
    if (l.note.includes('conflicts with')) console.log(`${l.id} (ch ${l.chapter}): ${l.fact} [${l.note}]`);
}
for (const id of asked) {
  const line = lines.find((l) => l.id === id);
  if (!line) throw new Error(`${id} is not in the evidence log`);
  console.log(`${id}: ${line.fact} (ch ${line.chapter}, ${line.time})`);
  const whole = new RegExp(`(?<![\\w-])${id}(?![\\w-])`);
  for (const file of globSync('{src,scripts,docs}/**/*.{ts,tsx,md,csv,json}'))
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((text, i) => {
        if (whole.test(text) && !text.startsWith(id + ',')) console.log(`  ${file}:${i + 1}`);
      });
}
