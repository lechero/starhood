import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { levels } from './battle-scenarios';
import { play } from './battle-simulation';

describe('every scenario, played out', () => {
  it('has a test file for every level', () => {
    const file = (level: string) => new URL(`./battle-simulation-${level.toLowerCase()}.test.ts`, import.meta.url);
    for (const level of levels) expect(existsSync(file(level)), level).toBe(true);
  });
  it('goes the same way for the same seed', { timeout: 120_000 }, () => {
    const run = (seed: number) => play('lone-frigate', seed).trial;
    expect(run(2)).toEqual(run(2));
    expect(run(2)).not.toEqual({ ...run(3), seed: 2 });
  });
});
