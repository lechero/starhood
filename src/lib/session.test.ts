import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { safeReturnTo } from '../server/auth/http';
import { signInFailure, signInFrom } from './session';

const returnTo = (href: string) => new URL(href, 'https://voidmogul.com').searchParams.get('returnTo');

it('comes back to the page the player left, search and all', () => {
  expect(returnTo(signInFrom('/uncharted'))).toBe('/uncharted');
  expect(returnTo(signInFrom('/systems', '?q=kepler 90&sort=name'))).toBe('/systems?q=kepler+90&sort=name');
  expect(safeReturnTo(returnTo(signInFrom('/systems', '?q=a&b=//evil.example')))).toBe('/systems?q=a&b=%2F%2Fevil.example');
});

it('leaves an earlier failure behind, so a good sign-in does not come back to it', () => {
  expect(returnTo(signInFrom('/living', '?signin=cancelled'))).toBe('/living');
  expect(returnTo(signInFrom('/living', '?captain=&signin=failed'))).toBe('/living?captain=');
});

it('has something to say for every reason, known or not', () => {
  expect(signInFailure('cancelled')).toMatch(/cancelled/);
  expect(signInFailure('constructor')).toBe(signInFailure('failed'));
});

it('is a link the router leaves to the server, everywhere it is offered', () => {
  for (const [file, links] of [['Account.tsx', 2], ['living/panels.tsx', 1]] as const) {
    const source = readFileSync(new URL(`../components/${file}`, import.meta.url), 'utf8');
    const found = source.match(/<a [^>]*href=\{(?:props\.signIn|signInFrom\([^}]*\))\}[^>]*>/g) ?? [];
    expect(found).toHaveLength(links);
    for (const link of found) expect(link).toContain('rel="external"');
  }
});
