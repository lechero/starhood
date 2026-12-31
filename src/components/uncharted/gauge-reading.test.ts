import { expect, it } from 'vitest';
import { gaugeReading } from './gauge-reading';

it('reads hull and fuel as fractions with one or two decimal places', () => {
  expect([-1, 0, 3.2, 10, 30, 79, 99.6, 100, 101].map(gaugeReading))
    .toEqual(['0.0', '0.0', '0.03', '0.1', '0.3', '0.79', '1.0', '1.0', '1.0']);
});
