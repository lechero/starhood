import { expect, it } from 'vitest';
import { bridgeLink, withBridge } from './bridge-link';

it('keeps the original flight and named ship when the reader changes articles', () => {
  const page = withBridge('/encyclopedia?object=scout', '/admiral?follow=fleet/messier&zoom=3.12');
  const back = bridgeLink(new URL(page, 'https://local').searchParams.get('bridge')!);
  expect(back).toBe('/admiral?follow=fleet%2Fmessier&zoom=3.12');
  expect(bridgeLink('/ship')).toBe('/ship');
  expect(bridgeLink('/vessel?follow=defender')).toBe('/vessel?follow=defender');
  expect(bridgeLink('/uncharted?zoom=2.5&board=operations')).toBe('/uncharted?zoom=2.5&board=operations');
});
it('does not use arbitrary URLs or carry commands back to the bridge', () => {
  expect(bridgeLink('//example.com')).toBeUndefined();
  expect(bridgeLink('/admiral?reset=1&zoom=NaN&follow=../other')).toBe('/admiral');
});
