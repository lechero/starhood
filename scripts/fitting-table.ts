// Run with node --import tsx scripts/fitting-table.ts [--check].
// Asks the fitting rules whether each part of The Black Ship goes on each ship
// of the game, and writes the answers to docs/black-ship/fitting.md. With
// --check it writes nothing and fails when the page is out of date.
import { readFile, writeFile } from 'node:fs/promises';
import { answers, everyShip, fleets, rare, type Fleet } from '../src/engine/fitting/matrix';
import { blackShip } from '../src/engine/black-ship-fleet';
import { blackShipShip, builtHulls } from '../src/engine/black-ship/hulls';
import { libraryShip, type LibraryId } from '../src/engine/library-hulls';
import { components, partById } from '../src/lib/fitting/components';
import { duel } from '../src/lib/fitting/duel';
import { HOT, totals } from '../src/lib/fitting/hardpoints';

const PAGE = 'docs/black-ship/fitting.md';
const names: Record<Fleet, string> = {
  starhood: 'Starhood',
  'new-species': 'The New Species',
  'black-ship': 'The Black Ship',
};
const line = (cells: readonly (string | number)[]) => `| ${cells.join(' | ')} |`;
const percent = (share: number) => `${Math.round(share * 100)}%`;
const nameOf = new Map(everyShip.map(({ id, ship }) => [id, ship.frame.name]));

const parts = components
  .filter((part) => part.universe === 'black-ship')
  .map((part) => {
    const list = answers(part),
      good = list.filter((a) => a.fits.length);
    const count = (fleet: Fleet) =>
      `${good.filter((a) => a.fleet === fleet).length} of ${list.filter((a) => a.fleet === fleet).length}`;
    const note = part.bound ? 'Never leaves the ship it was built into.' : (rare[part.id] ?? '');
    return line([part.name, part.size, part.mounts.join(' or '), ...fleets.map(count), note]);
  });

const ships = builtHulls.map((hull) => {
  const { frame, standard } = blackShipShip(hull)!;
  const sum = totals(frame, standard, partById);
  const free = frame.hardpoints.filter((p) => !p.builtIn && !standard.fit[p.id]).length;
  const used = (a: number, b: number) => (b ? percent(a / b) : '0%');
  return line([
    blackShip[hull].name,
    blackShip[hull].metres.toLocaleString('en'),
    frame.hardpoints.length,
    free,
    used(sum.power, sum.supply),
    percent(Math.max(sum.steady, sum.heat / HOT) / sum.cooling),
    used(sum.mass, frame.mass),
  ]);
});

const TIMES = 100;
const them: LibraryId[] = [
  'tbs-drazzan-destroyer',
  'tbs-drazzan-cruiser',
  'tbs-navy-destroyer',
  'tbs-navy-cruiser',
  'tbs-navy-battleship',
  'tbs-impaler',
  'tns-tripoli',
];
const jung = everyShip.find((s) => s.id === 'jung-destroyer');
const fights = [...(jung ? [jung.ship] : []), ...them.map((id) => libraryShip(id)!)].map((other) => {
  const all = Array.from({ length: TIMES }, (_, i) =>
    duel([{ ship: blackShipShip('tbs-noir-navio')! }, { ship: other }], 10_000, `table:${i}`),
  );
  const middle = all.map((d) => d.seconds).sort((a, b) => a - b)[TIMES / 2];
  const won = (side: 0 | 1) => all.filter((d) => d.winner === side).length;
  return line([
    other.frame.name,
    won(0),
    won(1),
    middle < 90 ? `${middle} seconds` : `${Math.round(middle / 60)} minutes`,
  ]);
});

const page = `# Which part goes on which ship

This page is written by \`node --import tsx scripts/fitting-table.ts\`. Do not edit it by hand.

A part fits when the ship has a mount of its type that is large enough, and when she can power, cool and carry it. The script takes one part off a mount as she was built, puts the new one there and asks the fitting rules. It asks about ${components.filter((p) => p.universe === 'black-ship').length} parts and ${everyShip.length} ships. \`src/engine/black-ship/proof.test.ts\` asks the same questions on every test run.

## Parts

The three columns count the ships of each universe that can take the part at once, with nothing else changed.

${line(['Part', 'Size', 'Mount', ...fleets.map((f) => names[f]), 'Note'])}
${line(['---', '---', '---', '---:', '---:', '---:', '---'])}
${parts.join('\n')}

## Ships as built

A ship as built uses about four fifths of what she offers. A ship with free mounts keeps more, enough for a modest part on each. Cooling counts what runs all the time, or everything at once against what she can stand in a fight, whichever is more.

${line(['Ship', 'Meters', 'Mounts', 'Free', 'Power', 'Cooling', 'Mass'])}
${line(['---', '---:', '---:', '---:', '---:', '---:', '---:'])}
${ships.join('\n')}

## Noir Navio against others

${TIMES} duels each, from 10,000 km, with the parts of the yard. When neither wins, both broke off after half an hour.

${line(['Against', 'She wins', 'She loses', 'Usual length'])}
${line(['---', '---:', '---:', '---:'])}
${fights.join('\n')}
`;

if (process.argv.includes('--check')) {
  if ((await readFile(PAGE, 'utf8')) !== page) throw new Error(`${PAGE} is out of date. Run this script again.`);
  console.log(`${PAGE} is up to date.`);
} else {
  await writeFile(PAGE, page);
  console.log(`${PAGE}: ${parts.length} parts, ${ships.length} ships, ${fights.length} opponents.`);
}
