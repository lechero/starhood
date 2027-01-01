import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { massOf, newGame } from './game';
import { stow } from './goods';
import { craftRows, shipRows } from './guide';
import { tripPairs, tripRow } from './planner';
import { unchartedGame, windfall } from './profile';
import { craftKinds, HEAD_KG, lark, magpie, POD_KG, wren } from './ship';
import { DEC_2026 } from './test-kit';
import { sheet } from './upgrades';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');

it('has her purse under her name, and says when she is docked', () => {
  const game = newGame(1), deck = unchartedGame;
  expect(deck.line!(game)).toBe('4,000 cr');
  expect(deck.berthed!({ ...game, inPort: true })).toBe(true);
  expect(deck.berthed!({ ...game, inPort: false })).toBe(false);
});

describe('H1: the ship is one record', () => {
  it('is the ship the game opens with and the ship the deck flies', () => {
    const s = sheet(newGame(1));
    expect(s).toMatchObject({
      dryKg: magpie.dryKg, tankKg: magpie.tankKg, pods: magpie.pods, cabins: magpie.cabins, bunks: magpie.bunks,
      drives: [...magpie.drive], provisionsDays: magpie.provisionsDays, cradles: magpie.cradles, hullPoints: magpie.hullPoints,
      lines: magpie.fabricator.lines, tooling: magpie.fabricator.tooling, bunkerKg: magpie.fabricator.bunkerKg,
    });
    expect(windfall).toMatchObject({
      name: magpie.name, class: magpie.class, registry: magpie.registry, lengthM: magpie.metres,
      dryKg: magpie.dryKg, tankKg: magpie.tankKg, drives: magpie.drive, pods: magpie.pods,
    });
    expect(newGame(1).hull).toBe(magpie.hullPoints);
    expect(newGame(1).craft.map((c) => c.kind)).toEqual(magpie.craft);
  });
  it('weighs what she carries: 50 kg a pod and 110 kg a head', () => {
    const game = newGame(1);
    expect(massOf(game)).toMatchObject({ dryKg: 8_000, tankKg: 12_000, cargoKg: 5 * HEAD_KG + 8 * POD_KG });
    expect(massOf({ ...game, hold: stow([], 'food', 20, 0) }).cargoKg).toBe(5 * HEAD_KG + 20 * POD_KG);
  });
  it('has a craft that fits her cradles', () => {
    expect(wren.metres).toBeLessThanOrEqual(magpie.cradleMetres);
    for (const shuttle of [wren, lark]) {
      const { metres, price, name } = craftKinds[shuttle.id];
      expect([metres, price, name]).toEqual([shuttle.metres, shuttle.price, shuttle.class + ' shuttle']);
    }
    expect(magpie.craft.length).toBeLessThanOrEqual(magpie.cradles);
    for (const craft of Object.values(craftKinds)) expect(craft.metres).toBeLessThanOrEqual(magpie.cradleMetres);
  });
  it('has her name in one line: every other file reads it from the sheet', () => {
    // Why: a change of name is one edit in ship.ts. Code names (showWindfall, windfall.ts) are not her name
    // on a screen, and comments are not shown, so both are left out.
    const shown = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    const files = (readdirSync('src', { recursive: true }) as string[])
      .map((f) => f.replaceAll('\\', '/'))
      .filter((f) => /\.(ts|tsx|css)$/.test(f) && !/\.test\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(200);
    const named = files.filter((f) => new RegExp('\\b' + magpie.name + '\\b').test(shown(readFileSync('src/' + f, 'utf8'))));
    expect(named).toEqual(['lib/uncharted/ship.ts']);
  });
  it('is the ship the guide describes, number for number', () => {
    for (const row of [...shipRows(), ...craftRows()]) expect(guide, row).toContain(row);
  });
  it('makes the trips the guide lists, by the real planner', () => {
    const loaded = { ...newGame(1), hold: stow([], 'food', magpie.pods, 0) };
    for (const [from, to] of tripPairs) {
      const row = tripRow(from, to, DEC_2026, loaded, [...magpie.drive]);
      expect(row).not.toContain('no course');
      expect(guide, row).toContain(row);
    }
  });
});
