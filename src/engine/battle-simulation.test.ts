import { describe, expect, it } from 'vitest';
import { exercises } from './battle-scenarios';
import { play } from './battle-simulation';

describe('every scenario, played out', () => {
  it.each(exercises)('$name comes to an end', { timeout: 240_000 }, (exercise) => {
    const { trial } = play(exercise, 1, { captain: 'nobody' });
    expect(trial.result).not.toBe('Unfinished');
    // She is safe in an easy one even with nobody at the guns.
    if (exercise.level === 'Easy') expect(trial.held).toBe(true);
    if (exercise.id === 'platform') {
      // The siege starts beyond both batteries. Holding the original orbit
      // defends the ship, but cannot take the platform.
      expect(trial.result).toBe('Aurora defended');
      expect(trial.sunk).toEqual([]);
      expect(trial.hits + trial.taken).toBe(0);
    } else expect(trial.hits + trial.taken).toBeGreaterThan(0);
  });
  it('goes the same way for the same seed', { timeout: 120_000 }, () => {
    const run = (seed: number) => play('lone-frigate', seed).trial;
    expect(run(2)).toEqual(run(2));
    expect(run(2)).not.toEqual({ ...run(3), seed: 2 });
  });
});
