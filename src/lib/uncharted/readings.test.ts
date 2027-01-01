import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { jdFromUnixMs } from '../astro/time';
import { clockAt, date, dateAt, datedAt, inDay, left, moment, momentAt, momentOfJd, portTime, setHours24, span, spoken, tank, tonnes } from './readings';
import { DAY, HOUR } from './types';

afterEach(() => { setHours24(false); flush(); });
const clock24 = () => { setHours24(true); flush(); };
const d = (days: number, hours = 0) => days * DAY + hours * HOUR;

describe('a duration', () => {
  it('has two units at most when it is short, and none that is nought', () => {
    expect([d(24, 16), d(39), 27 * HOUR + 42 * 60, 6 * HOUR, 9 * 60 + 49, 45 * 60, 30, 0].map(span))
      .toEqual(['24d 16h', '39d', '27h 42m', '6h', '9m 49s', '45m', '30s', '0s']);
  });
  it('counts in days from two days on', () => {
    expect([2 * DAY - 1, 2 * DAY].map(span)).toEqual(['47h 59m', '2d']);
    expect([2 * DAY - 1, 2 * DAY, 2 * DAY + 1].map(left)).toEqual(['2d', '2d', '2d 1h']);
  });
  it('never promises less than it takes, and does not fidget by the second above a minute', () => {
    expect([d(24, 15.2), 1.4 * HOUR, 59 * 60 + 1, 61, 60, 59.2, 0, -5].map(left))
      .toEqual(['24d 16h', '1h 24m', '1h', '2m', '1m', '1m', '0s', '0s']);
    expect(left(30.0000001)).toBe('30s');
  });
  it('fits the pod of a ring at its longest', () => {
    for (let s = 1; s < 400 * DAY; s = Math.ceil(s * 1.07)) for (const say of [span, left]) expect(say(s).length, String(s)).toBeLessThanOrEqual(8);
  });
  it('is whole words in a sentence', () => {
    expect([d(44), d(1, 27), 27.2 * HOUR, 10 * HOUR, 2.2 * HOUR, 6 * HOUR, HOUR, 61 * 60, 45 * 60, 60, 1, 0].map(spoken))
      .toEqual(['44 days', '3 days', '28 hours', '10 hours', '2 hours 12 minutes', '6 hours', '1 hour', '1 hour 1 minute', '45 minutes', '1 minute', '1 minute', '1 minute']);
  });
  it('is never shorter in words than the short countdown', () => {
    const unit = { d: DAY, h: HOUR, m: 60, s: 1 } as const, word = { day: DAY, hour: HOUR, minute: 60 } as const;
    const sum = (text: string, units: Record<string, number>) => [...text.matchAll(/(\d+) ?([a-z]+?)s?\b/g)].reduce((n, [, a, u]) => n + Number(a) * units[u === '' ? 's' : u], 0);
    for (let s = 61; s < 90 * DAY; s = Math.ceil(s * 1.13)) {
      expect(sum(left(s), unit), left(s)).toBeGreaterThanOrEqual(s);
      expect(sum(spoken(s), word), spoken(s)).toBeGreaterThanOrEqual(s);
    }
  });
});

describe('fuel', () => {
  it('is in tonnes with one decimal, and in kilograms under a tenth of one', () => {
    expect([9_000, 12_000, 1_146, 100, 99.6, 35.2, 0].map((kg) => tonnes(kg))).toEqual(['9.0\u00a0t', '12.0\u00a0t', '1.1\u00a0t', '0.1\u00a0t', '0.1\u00a0t', '35\u00a0kg', '0\u00a0kg']);
  });
  it('never reads the same for a tank and a need it cannot meet', () => {
    expect([tonnes(2_430, 'down'), tonnes(2_440, 'up')]).toEqual(['2.4\u00a0t', '2.5\u00a0t']);
    for (let aboard = 120; aboard < 12_000; aboard += 137) expect(tonnes(aboard + 3, 'up')).not.toBe(tonnes(aboard, 'down'));
  });
  it('does not lose a tenth to a fraction of a kilogram', () => {
    expect([tonnes(8_999.6, 'down'), tonnes(9_000.4, 'up'), tank(8_999.6, 12_000)]).toEqual(['9.0\u00a0t', '9.0\u00a0t', '9.0 / 12.0\u00a0t']);
  });
});

describe('a date', () => {
  const at = Date.UTC(2027, 0, 26, 18, 16, 40);
  it('has its time by the captain’s clock', () => {
    expect([date(at), moment(at)]).toEqual(['26 Jan', '26 Jan 6:16 PM']);
    clock24();
    expect(moment(at)).toBe('26 Jan 18:16');
  });
  it('is the month and the year when it is half a year away', () => {
    expect(date(Date.UTC(2028, 2, 4), at)).toBe('Mar 2028');
    expect(date(at + 179 * DAY * 1000, at)).toBe('24 Jul');
  });
  it('is the same from a Julian date, the voyage clock and the dial', () => {
    const game = { epoch: jdFromUnixMs(at), at: 0 };
    expect(momentOfJd(game.epoch)).toBe('26 Jan 6:16 PM');
    expect([dateAt(game, 2 * DAY), momentAt(game, 2 * DAY), clockAt(game, 2 * DAY), datedAt(game)]).toEqual(['28 Jan', '28 Jan 6:16 PM', '6:16 PM', '26 Jan 2027']);
    expect(portTime(at / 1000)).toMatchObject({ date: '26 Jan', label: '6:16:40 PM' });
  });
  it('of something kept by its day alone lies in that day, and never ahead of the clock', () => {
    expect([inDay(3), inDay(3, 3 * DAY + HOUR), inDay(3, 9 * DAY)]).toEqual([3.5 * DAY, 3 * DAY + HOUR, 3.5 * DAY]);
  });
});

// A dozen boards had a formatter of their own, and the same crossing read "27h 42m", "1.2 days" and "28 h" on the
// way from one to the next. The tables of the guide, the drawn deck plan and the balance scripts may write as they do.
it('is the only file that turns seconds, kilogrammes and dates into words', () => {
  const own = /^(readings|guide|planner|sim[\w-]*|deck-plan|drawing)\.ts$|\.test\.tsx?$/;
  const written = [/ UTC'/, /'(?:· )?Day ' \+/, /toLocale(?:Time|Date)?String\(\[\]/, /toFixed\(\d\) ?\+ ?'[ \u00a0]t\b/, /\b(?:HOUR|3600|DAY|86400)\)(?:\.toFixed\(\d\))? ?\+ ?' ?(?:h|d|hours?|days?)\b/, /import .*\b(?:formatMoment|formatJd|duration)\b/];
  const found = [__dirname, join(__dirname, '../../components/uncharted')].flatMap((folder) => readdirSync(folder)
    .filter((file) => /\.tsx?$/.test(file) && !own.test(file))
    .flatMap((file) => readFileSync(join(folder, file), 'utf8').split('\n')
      .flatMap((line, i) => written.some((sign) => sign.test(line)) ? [file + ':' + (i + 1) + ' ' + line.trim().slice(0, 90)] : [])));
  expect(found).toEqual([]);
});
