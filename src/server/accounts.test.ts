import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { newCareer } from '../lib/world/career';
import {
  createSession,
  endSession,
  loadCareer,
  storeCareer,
  upsertUser,
  userForToken,
} from './accounts';
import { authorizeUrl, challengeFor, decodeFlow, encodeFlow, readIdToken, startFlow } from './auth/google';
import { cookie, publicOrigin, readCookie, safeReturnTo, sameOrigin } from './auth/http';
import type { Db } from './db/client';
import * as schema from './db/schema';

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (claims: object) => `${b64({ alg: 'RS256' })}.${b64(claims)}.signature`;
const NOW = 1_800_000_000;
const good = {
  iss: 'https://accounts.google.com',
  aud: 'client-1',
  exp: NOW + 3600,
  nonce: 'n-1',
  sub: '1098',
  email: 'captain@example.com',
  email_verified: true,
  name: 'A Captain',
};

describe('the Google ID token', () => {
  const expect_ = { clientId: 'client-1', nonce: 'n-1', nowSeconds: NOW };

  it('gives a stable subject and a verified email', () => {
    expect(readIdToken(idToken(good), expect_)).toEqual({
      subject: 'google:1098',
      email: 'captain@example.com',
      name: 'A Captain',
      picture: null,
    });
  });

  it('drops an email Google has not verified', () => {
    expect(readIdToken(idToken({ ...good, email_verified: false }), expect_).email).toBeNull();
  });

  it.each([
    ['another issuer', { iss: 'https://evil.example' }],
    ['another client', { aud: 'client-2' }],
    ['an expired token', { exp: NOW - 3600 }],
    ['a replayed nonce', { nonce: 'n-0' }],
    ['no subject', { sub: '' }],
  ])('refuses %s', (_, claims) => {
    expect(() => readIdToken(idToken({ ...good, ...claims }), expect_)).toThrow();
  });

  it('refuses something that is not a token', () => {
    expect(() => readIdToken('nope', expect_)).toThrow();
    expect(() => readIdToken('a.b.c', expect_)).toThrow();
  });
});

describe('the sign-in flow', () => {
  it('round-trips through its cookie and refuses a tampered one', () => {
    const flow = startFlow('/living');
    expect(decodeFlow(encodeFlow(flow))).toEqual(flow);
    expect(decodeFlow('garbage')).toBeNull();
    expect(decodeFlow(b64({ state: 1 }))).toBeNull();
    expect(decodeFlow(null)).toBeNull();
  });

  it('asks Google for a PKCE code bound to state and nonce', () => {
    const flow = startFlow('/living');
    const url = new URL(authorizeUrl({ clientId: 'client-1', clientSecret: 's' }, flow, 'https://x.test/cb'));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'client-1',
      redirect_uri: 'https://x.test/cb',
      response_type: 'code',
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: challengeFor(flow.verifier),
      code_challenge_method: 'S256',
    });
    expect(url.searchParams.has('client_secret')).toBe(false);
  });
});

describe('HTTP helpers', () => {
  const env = { PUBLIC_URL: 'https://starhood.example' };
  const request = (headers: Record<string, string>) => new Request('http://10.0.0.5:3000/api/career', { headers });

  it('only returns to paths on this site', () => {
    expect(safeReturnTo('/living?x=1')).toBe('/living?x=1');
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'living', '', null]) {
      expect(safeReturnTo(bad)).toBe('/living');
    }
  });

  it('knows its public origin behind the proxy', () => {
    expect(publicOrigin(request({}), env)).toBe('https://starhood.example');
    expect(publicOrigin(request({ 'x-forwarded-proto': 'https', 'x-forwarded-host': 'a.example' }), {})).toBe('https://a.example');
  });

  it('accepts writes from its own pages only', () => {
    expect(sameOrigin(request({ origin: 'https://starhood.example' }), env)).toBe(true);
    expect(sameOrigin(request({ origin: 'https://evil.example' }), env)).toBe(false);
    expect(sameOrigin(request({ 'sec-fetch-site': 'cross-site' }), env)).toBe(false);
    expect(sameOrigin(request({ origin: 'null' }), env)).toBe(false);
  });

  // Production: two hosts serve the game, so PUBLIC_URL is unset (k8s/app.yaml).
  it('keeps each address to itself when PUBLIC_URL is unset', () => {
    const at = (host: string, origin: string) =>
      sameOrigin(request({ 'x-forwarded-proto': 'https', 'x-forwarded-host': host, origin }), {});
    expect(at('voidmogul.com', 'https://voidmogul.com')).toBe(true);
    expect(at('starhood.hardlysimple.com', 'https://starhood.hardlysimple.com')).toBe(true);
    expect(at('voidmogul.com', 'https://starhood.hardlysimple.com')).toBe(false);
    expect(at('voidmogul.com', 'https://evil.example')).toBe(false);
  });

  it('writes HttpOnly cookies and reads them back', () => {
    const set = cookie('sh_session', 'tok/en', { maxAge: 60, secure: true });
    expect(set).toMatch(/HttpOnly/);
    expect(set).toMatch(/SameSite=Lax/);
    expect(set).toMatch(/Secure/);
    expect(readCookie(request({ cookie: `a=1; sh_session=${encodeURIComponent('tok/en')}` }), 'sh_session')).toBe('tok/en');
    expect(readCookie(request({}), 'sh_session')).toBeNull();
  });
});

describe('players, sessions and saves', () => {
  let dir: string;
  let db: Db;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'starhood-accounts-'));
    db = drizzle(createClient({ url: `file:${join(dir, 'test.db')}` }), { schema });
    await migrate(db, { migrationsFolder: './drizzle' });
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const identity = { subject: 'google:1', email: 'a@example.com', name: 'A', picture: null };

  it('keeps one player per Google account', async () => {
    const first = await upsertUser(db, identity);
    const again = await upsertUser(db, { ...identity, name: 'A renamed' });
    expect(again.id).toBe(first.id);
    expect(again.name).toBe('A renamed');
  });

  it('stores only a hash of the session token and ends sessions', async () => {
    const user = await upsertUser(db, identity);
    const { token } = await createSession(db, user.id);
    const rows = await db.select().from(schema.sessions);
    expect(rows.some((r) => r.id === token)).toBe(false);
    expect((await userForToken(db, token))?.id).toBe(user.id);
    expect(await userForToken(db, `${token}x`)).toBeNull();
    expect(await userForToken(db, token, new Date(Date.now() + 31 * 86_400_000))).toBeNull();
    await endSession(db, token);
    expect(await userForToken(db, token)).toBeNull();
  });

  it('refuses to save over a revision it has not seen', async () => {
    const user = await upsertUser(db, identity);
    const career = newCareer(Date.UTC(2026, 11, 19), 'c-1');
    expect(await loadCareer(db, user.id)).toBeNull();

    const first = await storeCareer(db, user.id, career, null);
    expect(first).toMatchObject({ ok: true, revision: 1 });
    // A second tab that also thinks there is no save yet.
    expect(await storeCareer(db, user.id, career, null)).toMatchObject({ ok: false, current: { revision: 1 } });

    const second = await storeCareer(db, user.id, { ...career, credits: 1 }, 1);
    expect(second).toMatchObject({ ok: true, revision: 2 });
    // A tab still on revision 1.
    expect(await storeCareer(db, user.id, career, 1)).toMatchObject({ ok: false, current: { revision: 2 } });

    const stored = await loadCareer(db, user.id);
    expect(stored?.revision).toBe(2);
    expect((stored!.data as { credits: number }).credits).toBe(1);
  });
});
