// Run with node --import tsx scripts/black-ship-casebook.ts [--check].
// Writes docs/black-ship/fleets.md and battles.md from the same data that the
// encyclopedia shows, so the study and the pages cannot disagree. With --check
// it writes nothing and fails when a file is out of date.
import { readFile, writeFile } from 'node:fs/promises';
import { battles } from '../src/data/black-ship/battles';
import { sides } from '../src/data/black-ship/org';
import { sideOf } from '../src/data/black-ship/text';
import { armamentText } from '../src/engine/armament';
import { blackShip, blackShipSize, type BlackShipHull } from '../src/engine/black-ship-fleet';
import { hangarNeed, hangars, wings } from '../src/engine/black-ship/hangars';
import { blackShipShip, builtHulls } from '../src/engine/black-ship/hulls';
import { bookName as nameOfBook, factText, levels, settingOf, type Fact, type Level } from '../src/lib/encyclopedia/page';

const row = (cells: readonly (string | number)[]) => `| ${cells.join(' | ')} |`;
const table = (head: readonly string[], rows: readonly (readonly (string | number)[])[]) =>
  [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
const metres = (value: number) => `${value.toLocaleString('en')} m`;
const bookName = (book: number) => nameOfBook('black-ship', book);
/** A heading, with the book that the text under it gives away. */
const covered = (title: string, book = 0) => {
  if (!book) return title;
  const from = book === 1 ? 'the end of Book one' : bookName(book);
  return title.endsWith(from) ? `Spoiler. ${title}` : `Spoiler, ${from}: ${title}`;
};
const mark = (level: Level) => (level === 'wiki' && settingOf('black-ship').wiki?.mark) || levels[level].name;
const factRow = (fact: Fact) => [
  covered(fact.label, fact.spoils),
  factText(fact),
  [mark(fact.level), fact.at].filter(Boolean).join(', '),
];
const nameOf = (hull: BlackShipHull) => {
  const { name, spoiler } = blackShipSize(hull);
  return name + (spoiler ? ` (${bookName(spoiler)})` : '');
};
const head = (title: string, more: string) =>
  `# ${title}\n\nWritten by \`node --import tsx scripts/black-ship-casebook.ts\` from \`src/data/black-ship\` and the size table. Change it there, never here.\n\nFacts come from *The Black Ship, Book one* by [u/EkhidnaWritez](https://www.reddit.com/user/EkhidnaWritez/), read by SciFi Stories. The words, the drawings and the models are ours. A time such as ch 8, 2:17:00 is a place in the audio.\n\n${more}`;

const fleetDoc = [
  head(
    'The Black Ship: the fleets',
    'Colors, shapes and what never to draw are in [art-direction.md](art-direction.md). Every size with its reason is in [scale.md](scale.md). Weapons are the ones that our model carries.',
  ),
  ...sides.map((side) => {
    const ships = builtHulls
      .filter((hull) => sideOf[blackShip[hull].fleet] === side.id)
      .sort((a, b) => blackShip[a].metres - blackShip[b].metres);
    return [
      `## ${side.name}\n\n${side.description}`,
      ...side.sections.map((s) => `**${covered(s.title, s.spoils)}** ${s.text}`),
      ...(side.facts.length ? [table(['Fact', 'Value', 'How we know'], side.facts.map(factRow))] : []),
      ...(ships.length
        ? [
            table(
              ['Ship', 'Class', 'Length', 'Weapons on our model'],
              ships.map((hull) => {
                const size = blackShipSize(hull);
                return [nameOf(hull), size.kind, metres(size.metres), armamentText(blackShipShip(hull)!) || 'None'];
              }),
            ),
          ]
        : []),
    ].join('\n\n');
  }),
  `## Wings and hangars\n\nFive fighters are a squadron and ${wings.wedge} are a wedge, says the book. ${wings.wing} are a wing and ${wings.talon} are a talon, says the wiki. A Raptor with one meter to walk round it needs ${Math.round(hangarNeed('tbs-raptor', 1).floor)} m² of floor. The floors are ours, and \`src/engine/black-ship/hangars.test.ts\` checks that the craft fit on them, that the floors fit into the hull and that every craft gets through the door.\n\n${table(
    ['Ship', 'Carries', 'Floor needed', 'Floor we gave her'],
    Object.entries(hangars).map(([id, { decks, floor, craft }]) => [
      nameOf(id as BlackShipHull),
      craft.map(([hull, count]) => `${count} × ${nameOf(hull)}`).join(', '),
      `${Math.round(craft.reduce((sum, [hull, count]) => sum + hangarNeed(hull, count).floor, 0)).toLocaleString('en')} m²`,
      `${decks} × ${floor[0]} × ${floor[1]} m`,
    ]),
  )}`,
];

const battleDoc = [
  head(
    'The Black Ship: the battles',
    'What our own rules make of these fights stands in [fitting.md](fitting.md) and in `src/engine/black-ship/proof.test.ts`.',
  ),
  ...battles.map((battle) =>
    [
      `## ${battle.name}\n\n${battle.type}. ${battle.description}`,
      table(
        ['Who', 'Side', 'How many', 'Our ship', 'Length'],
        battle.units.map((unit) => [
          unit.label,
          { loyal: 'Princess Clara’s side', foe: 'Against her', neutral: 'Neither' }[unit.side],
          unit.count ?? 'Not said',
          unit.hull ? nameOf(unit.hull) : 'None',
          unit.hull ? metres(blackShip[unit.hull].metres) : '',
        ]),
      ),
      battle.steps.map((step, i) => `${i + 1}. ${step.text}`).join('\n'),
      ...battle.sections.map((s) => `**${covered(s.title, s.spoils)}** ${s.text}`),
      ...(battle.facts?.length ? [table(['Fact', 'Value', 'How we know'], battle.facts.map(factRow))] : []),
      `*${battle.note}*`,
    ].join('\n\n'),
  ),
];

let stale = false;
for (const [name, parts] of [
  ['fleets', fleetDoc],
  ['battles', battleDoc],
] as const) {
  const file = `docs/black-ship/${name}.md`,
    text = parts.join('\n\n') + '\n';
  if (!process.argv.includes('--check')) await writeFile(file, text);
  else if (text !== (await readFile(file, 'utf8').catch(() => ''))) {
    console.error(`${file} is out of date.`);
    stale = true;
  }
}
if (stale) process.exit(1);
