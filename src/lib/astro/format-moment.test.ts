import { expect, it } from 'vitest';
import { formatJd, formatMoment } from './format';

it('writes a moment short, without its year', () => {
  const jd = 2461772.9375;
  const long = formatJd(jd);
  expect(long).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d/);
  const [day, month, time] = formatMoment(jd).split(' ');
  expect(Number(day)).toBe(Number(long.slice(8, 10)));
  expect(month).toMatch(/^[A-Z][a-z]{2}$/);
  expect(time).toBe(long.slice(11, 16));
  // The first days of a month lose their zero.
  expect(formatMoment(2451545)).toBe('1 Jan 12:00');
});
