import { expect, it } from 'vitest';
import { keyHelp, plotCommand } from './keys';

const press = (key: string, more = {}) => plotCommand({ key, ctrlKey: false, metaKey: false, altKey: false, ...more });

it('knows its keys, with and without Shift', () => {
  expect(press('ArrowLeft')).toBe('left');
  expect(press('f')).toBe('fit');
  expect(press('F')).toBe('fit');
  expect(press('n')).toBe('flight');
  expect(press('N')).toBe('flight-back');
  expect(press('G')).toBe('group-back');
});
it('leaves every other key to the page and the browser', () => {
  expect(press('x')).toBeUndefined();
  expect(press('constructor')).toBeUndefined();
  expect(press('f', { metaKey: true })).toBeUndefined();
  expect(press('1', { ctrlKey: true })).toBeUndefined();
});
it('explains only keys that work', () => {
  const named: Record<string, string> = {
    '←': 'ArrowLeft',
    '→': 'ArrowRight',
    '↑': 'ArrowUp',
    '↓': 'ArrowDown',
    '−': '-',
  };
  for (const [keys] of keyHelp) for (const key of keys.split(' ')) expect(press(named[key] ?? key)).toBeDefined();
});
