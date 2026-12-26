import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// A deck with its own game keeps its own books. Aurora's paid work is hers
// alone: the courier jobs of her berths and the mining rig at a station. Both
// were once offered on Uncharted, where they pay into a purse nobody has. The
// deck reads each through one gate, and these tests keep the gate the only way.

const deck = readFileSync(join(__dirname, '../ship/ShipDeck.tsx'), 'utf8');

it('reads Aurora’s mining rig through one gate', () => {
  const reads = deck.split('\n').filter((line) => line.includes('s().mine'));
  expect(reads).toHaveLength(1);
  expect(reads[0]).toContain('const rig = () => (profile().game ? undefined : s().mine)');
});

it('reads Aurora’s courier job through one gate', () => {
  const reads = deck.split('\n').filter((line) => line.includes('voyageJob('));
  expect(reads).toHaveLength(1);
  expect(reads[0]).toContain('profile().game ? undefined : voyageJob(');
});
