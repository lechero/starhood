import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readEvidence } from '../../scripts/read-evidence';
import { partById } from '../lib/fitting/components';
import { blackShipShip } from './black-ship/hulls';
import { blackShip, blackShipHulls, isBlackShip, type BlackShipFleet } from './black-ship-fleet';

const lines = readEvidence('docs/black-ship/evidence.csv'),
  byId = new Map(lines.map((l) => [l.id, l]));
const named = (note: string, word: string) =>
  [...note.matchAll(new RegExp(`${word} ([a-z0-9-]+)(?:, ([a-z0-9-]+))*(?: and ([a-z0-9-]+))?`, 'g'))].flatMap(
    (m) => m[0].slice(word.length).match(/[a-z0-9-]+-\d+/g) ?? [],
  );

describe('the evidence log of The Black Ship', () => {
  it('has one well-formed line for each fact', () => {
    expect(byId.size).toBe(lines.length);
    for (const l of lines) {
      expect(l.id, l.id).toMatch(/^[a-z0-9-]+-\d+$/);
      expect(['stated', 'wiki', 'measured', 'worked out', 'ours'], l.id).toContain(l.level);
      expect(['caption', 'text', 'wiki', 'sheet', 'ours'], l.id).toContain(l.from);
      if (l.from === 'caption') {
        expect(Number(l.chapter), l.id).toBeGreaterThan(0);
        expect(l.time, l.id).toMatch(/^(\d+:)?\d{1,2}:\d\d$/);
      }
      if (l.about.startsWith('tbs-')) expect(isBlackShip(l.about), l.about).toBe(true);
      if (l.level === 'worked out') expect(l.note, l.id).not.toBe('');
    }
  });

  it('gives chapter and time for all that the book states', () => {
    for (const l of lines.filter((l) => l.level === 'stated')) {
      expect(Number.isInteger(Number(l.chapter)), l.id).toBe(true);
      expect(Number(l.chapter), l.id).toBeGreaterThanOrEqual(1);
      expect(Number(l.chapter), l.id).toBeLessThanOrEqual(25);
      expect(l.time, l.id).toMatch(/^(\d+:)?\d{1,2}:\d\d$/);
    }
  });

  // Facts in our own words. Nothing here is long enough to be the book's text.
  it('keeps every fact short', () => {
    for (const l of lines) {
      expect(l.fact.split(/\s+/).length, l.id).toBeLessThanOrEqual(25);
      expect(l.fact.length, l.id).toBeLessThanOrEqual(200);
    }
  });

  it('points both ways where two facts disagree', () => {
    for (const l of lines) {
      for (const other of named(l.note, 'conflicts with'))
        expect(named(byId.get(other)?.note ?? '', 'conflicts with'), `${l.id} and ${other}`).toContain(l.id);
      for (const source of named(l.note, 'worked out from'))
        expect(byId.has(source), `${l.id} from ${source}`).toBe(true);
    }
  });

  it('holds every line that a ship size rests on', () => {
    for (const hull of blackShipHulls)
      for (const id of blackShip[hull].evidence) expect(byId.has(id), `${hull}: ${id}`).toBe(true);
  });

  // guns-raptor-1 for tbs-raptor. Civil craft and stations are no warships.
  it('holds the guns of every armed ship of the warring fleets', () => {
    const fleets: BlackShipFleet[] = ['black', 'astor', 'navy', 'cayston', 'drazzan', 'ykanti', 'pirate'];
    const armed = blackShipHulls.filter(
      (hull) =>
        fleets.includes(blackShip[hull].fleet) &&
        Object.values(blackShipShip(hull)?.standard.fit ?? {}).some((part) =>
          ['gun', 'launcher', 'defense'].includes(partById(part ?? '')?.effect.kind ?? ''),
        ),
    );
    expect(armed.length).toBeGreaterThan(30);
    for (const hull of armed) {
      const id = `guns-${hull.replace(/^tbs-/, '')}-1`;
      expect(byId.get(id)?.about, id).toBe(hull);
    }
  });
});

describe('the evidence log of Book two', () => {
  const second = readEvidence('docs/black-ship/evidence-book-two.csv'),
    ids = new Map(second.map((l) => [l.id, l]));
  const videoOf = (note: string) => Number(/^book two, video (\d+)/.exec(note)?.[1]);

  it('has a chapter, a video and a time for each fact', () => {
    expect(ids.size).toBe(second.length);
    for (const l of second) {
      expect(l.id, l.id).toMatch(/^b2-[a-z0-9-]+-\d+$/);
      expect(['stated', 'worked out'], l.id).toContain(l.level);
      expect(l.time, l.id).toMatch(/^(\d+:)?\d{1,2}:\d\d$/);
      expect(videoOf(l.note), l.id).toBeGreaterThan(0);
      // Chapter 0 is a side story or the list of ranks.
      const chapter = Number(l.chapter);
      expect(chapter === 0 || (chapter >= 26 && chapter <= 50), l.id).toBe(true);
      if (l.about.startsWith('tbs-')) expect(isBlackShip(l.about), l.about).toBe(true);
    }
  });

  it('keeps every fact short', () => {
    for (const l of second) {
      expect(l.fact.split(/\s+/).length, l.id).toBeLessThanOrEqual(25);
      expect(l.fact.length, l.id).toBeLessThanOrEqual(200);
    }
  });

  it('points both ways where two facts disagree', () => {
    for (const l of second)
      for (const other of named(l.note, 'conflicts with'))
        expect(named(ids.get(other)?.note ?? '', 'conflicts with'), `${l.id} and ${other}`).toContain(l.id);
  });

  it('never quotes a video that is marked as not for children', () => {
    expect(second.filter((l) => [18, 19].includes(videoOf(l.note)))).toEqual([]);
  });

  // "ch 45, 040 1:34" and "040 1:34" in the summary, both ends of "1:34 to 2:21" too.
  it('holds every place that the summary names', () => {
    const places = new Set(second.map((l) => `${videoOf(l.note)} ${l.time}`)),
      text = readFileSync('docs/black-ship/book-two.md', 'utf8').split('## What we changed')[1];
    const lost = [...text.matchAll(/\b(\d{3}) (\d+:\d\d)(?:(?: to| and) (\d+:\d\d))?/g)].flatMap(
      ([, video, ...times]) =>
        times.filter(Boolean).flatMap((time) => (places.has(`${Number(video)} ${time}`) ? [] : [`${video} ${time}`])),
    );
    expect(lost).toEqual([]);
  });
});
