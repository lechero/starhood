// Run with node --import tsx scripts/black-ship-scale.ts.
// Writes docs/black-ship/scale.md: every size of the fleet table, for people.
import { writeFile } from 'node:fs/promises';
import { blackShip, blackShipFleets, blackShipHulls, blackShipSize } from '../src/engine/black-ship-fleet';
import { settingOf } from '../src/lib/encyclopedia/page';

const metres = (n: number) => n.toLocaleString('en-US');
const says = { stated: 'Stated', inferred: 'Worked out', ours: 'Ours' };
const raptor = blackShip['tbs-raptor'].metres;
const lines = [
  '# The Black Ship: every size',
  '',
  'Written by `node --import tsx scripts/black-ship-scale.ts` from `src/engine/black-ship-fleet.ts`. Change a size there, never here.',
  '',
  '**Stated** means a class sheet or the book gives the length. **Worked out** means the story compares things and we did the sum. **Ours** means nobody says, so we chose. `line-up.svg` shows all of them at one scale.',
];
for (const [fleet, name] of Object.entries(blackShipFleets)) {
  const hulls = blackShipHulls
    .filter((hull) => blackShip[hull].fleet === fleet)
    .sort((a, b) => blackShip[a].metres - blackShip[b].metres);
  lines.push(
    '',
    `## ${name}`,
    '',
    '| Ship | Length | Beam | Height | In Raptors | How we know |',
    '| --- | ---: | ---: | ---: | ---: | --- |',
  );
  for (const hull of hulls) {
    const size = blackShipSize(hull);
    const later = size.spoiler ? ` (${settingOf('black-ship').books?.[size.spoiler - 1]})` : '';
    lines.push(
      `| ${size.name}${later} | ${metres(size.metres)} m | ${metres(size.beam)} m | ${metres(size.height)} m | ${(size.metres / raptor).toFixed(1)} | **${says[size.basis]}.** ${size.why} |`,
    );
  }
}
await writeFile('docs/black-ship/scale.md', lines.join('\n') + '\n');
console.log('docs/black-ship/scale.md');
