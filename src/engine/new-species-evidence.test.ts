import { describe, expect, it } from 'vitest';
import { readEvidence, type Evidence } from '../../scripts/read-evidence';
import { isNewSpecies, newSpecies, newSpeciesHulls } from './new-species-fleet';

const named = (note: string, word: string) =>
  [...note.matchAll(new RegExp(`${word} ([a-z0-9-]+)(?: and ([a-z0-9-]+))?`, 'g'))].flatMap((m) =>
    m[2] ? [m[1], m[2]] : [m[1]],
  );

const index = (lines: Evidence[]) => new Map(lines.map((l) => [l.id, l]));

describe.each(['evidence', 'evidence-book-two'])('the log %s', (name) => {
  const lines = readEvidence(`docs/new-species/${name}.csv`),
    byId = index(lines);

  it('has one well-formed line for each fact', () => {
    expect(byId.size).toBe(lines.length);
    for (const l of lines) {
      expect(l.id, l.id).toMatch(/^[a-z0-9-]+-\d+$/);
      expect(Number(l.chapter), l.id).toBeGreaterThan(0);
      expect(l.time, l.id).toMatch(/^(\d:)?\d{1,2}:\d\d$/);
      expect(['stated', 'worked out', 'author', 'ours'], l.id).toContain(l.level);
      expect(['caption', 'text', 'author'], l.id).toContain(l.from);
      // Facts in our own words. Nothing here is long enough to be the book's text.
      expect(l.fact.split(/\s+/).length, l.id).toBeLessThanOrEqual(25);
      if (l.level === 'worked out') expect(l.note, l.id).not.toBe('');
      if (l.about.startsWith('tns-')) expect(isNewSpecies(l.about), l.about).toBe(true);
    }
  });

  it('points both ways where two facts disagree', () => {
    for (const l of lines) {
      for (const other of named(l.note, 'conflicts with'))
        expect(named(byId.get(other)?.note ?? '', 'conflicts with'), `${l.id} and ${other}`).toContain(l.id);
      for (const source of named(l.note, 'worked out from'))
        if (/\d$/.test(source)) expect(byId.has(source), `${l.id} from ${source}`).toBe(true);
    }
  });

  it('says on every line which book it is from', () => {
    const second = name.endsWith('two');
    for (const l of lines) {
      expect(l.id.startsWith('b2-'), l.id).toBe(second);
      expect(l.note.includes('book two'), l.id).toBe(second);
    }
  });
});

it('holds every line that a ship size rests on, and covers every ship', () => {
  const byId = index(readEvidence());
  for (const hull of newSpeciesHulls)
    for (const id of newSpecies[hull].evidence) expect(byId.has(id), `${hull}: ${id}`).toBe(true);
});
