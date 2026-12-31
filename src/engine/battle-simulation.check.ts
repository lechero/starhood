import { expect, it } from 'vitest';
import { exercises, type Exercise } from './battle-scenarios';
import { play } from './battle-simulation';

// What must be true of every scenario, played out. Each level has a test file
// of its own that calls this, so that they run side by side: the tests of one
// file run one after another, and all the scenarios in a row take minutes.

export function checkScenarios(level: Exercise['level']) {
  it.each(exercises.filter((exercise) => exercise.level === level))('$name comes to an end', { timeout: 240_000 }, (exercise) => {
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
}
