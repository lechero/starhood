// Sign in with Google: the OAuth 2.0 authorization-code flow with PKCE and
// an OpenID Connect ID token. Configured by GOOGLE_CLIENT_ID and
// GOOGLE_CLIENT_SECRET; without them sign-in is simply off.
import { createHash, randomBytes } from 'node:crypto';

export const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
}

export function googleConfig(env: Record<string, string | undefined> = process.env): GoogleConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export const callbackPath = '/api/auth/google/callback';
/** The cookie that carries a sign-in flow, scoped to the two Google routes. */
export const FLOW_COOKIE = 'sh_oauth';
export const FLOW_PATH = '/api/auth/google';

/** A local test captain without Google: development servers started with STARHOOD_DEV_LOGIN=1 only. */
export const devLoginEnabled = (env: Record<string, string | undefined> = process.env) =>
  env.STARHOOD_DEV_LOGIN === '1' && env.NODE_ENV !== 'production';

const random = (bytes = 32) => randomBytes(bytes).toString('base64url');

/** What the browser keeps between leaving for Google and coming back, in a short-lived cookie. */
export interface Flow {
  state: string;
  verifier: string;
  nonce: string;
  returnTo: string;
}

export function startFlow(returnTo: string): Flow {
  return { state: random(), verifier: random(48), nonce: random(), returnTo };
}

export const encodeFlow = (flow: Flow) => Buffer.from(JSON.stringify(flow)).toString('base64url');

export function decodeFlow(value: string | null): Flow | null {
  if (!value) return null;
  try {
    const flow = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Partial<Flow>;
    return typeof flow.state === 'string' &&
      typeof flow.verifier === 'string' &&
      typeof flow.nonce === 'string' &&
      typeof flow.returnTo === 'string'
      ? (flow as Flow)
      : null;
  } catch {
    return null;
  }
}

export const challengeFor = (verifier: string) => createHash('sha256').update(verifier).digest('base64url');

export function authorizeUrl(config: GoogleConfig, flow: Flow, redirectUri: string) {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: challengeFor(flow.verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return url.toString();
}

/** Trade the code for tokens, straight from Google's token endpoint over TLS. */
export async function exchangeCode(
  config: GoogleConfig,
  input: { code: string; verifier: string; redirectUri: string },
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const response = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({
      code: input.code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: input.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => ({}))) as { id_token?: unknown; error?: unknown };
  if (!response.ok || typeof body.id_token !== 'string') {
    throw new Error(`Google refused the sign-in code (${response.status}${body.error ? `, ${String(body.error)}` : ''})`);
  }
  return body.id_token;
}

export interface GoogleIdentity {
  subject: string;
  email: string | null;
  name: string | null;
  picture: string | null;
}

/**
 * Read the ID token. It came straight from Google's token endpoint over TLS
 * in exchange for our own code, so TLS stands in for the signature check
 * (OpenID Connect Core 3.1.3.7); every claim is still checked.
 */
export function readIdToken(idToken: string, expect: { clientId: string; nonce: string; nowSeconds: number }): GoogleIdentity {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Malformed ID token');
  let claims: Record<string, unknown>;
  try {
    claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    throw new Error('Malformed ID token');
  }
  if (!ISSUERS.has(String(claims.iss))) throw new Error('ID token from another issuer');
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audience.includes(expect.clientId)) throw new Error('ID token for another client');
  if (typeof claims.exp !== 'number' || claims.exp < expect.nowSeconds - 60) throw new Error('ID token expired');
  if (claims.nonce !== expect.nonce) throw new Error('ID token nonce does not match');
  if (typeof claims.sub !== 'string' || !claims.sub) throw new Error('ID token without a subject');
  const verified = claims.email_verified === true || claims.email_verified === 'true';
  const text = (value: unknown, max: number) => (typeof value === 'string' && value ? value.slice(0, max) : null);
  return {
    subject: `google:${claims.sub}`,
    email: verified ? text(claims.email, 320) : null,
    name: text(claims.name, 120),
    picture: text(claims.picture, 1000),
  };
}
