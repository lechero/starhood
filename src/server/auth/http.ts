// Small HTTP helpers for the account routes: cookies, the public origin
// behind the cluster's proxy, and a same-origin check for writes.
import { CAREER_PAGE } from '../../lib/world/career';

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return null;
}

export interface CookieOptions {
  maxAge: number;
  path?: string;
  secure: boolean;
}

export function cookie(name: string, value: string, options: CookieOptions) {
  return [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path ?? '/'}`,
    `Max-Age=${Math.max(0, Math.floor(options.maxAge))}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(options.secure ? ['Secure'] : []),
  ].join('; ');
}

export const clearCookie = (name: string, options: Omit<CookieOptions, 'maxAge'>) => cookie(name, '', { ...options, maxAge: 0 });

/**
 * The origin players see, e.g. https://voidmogul.com. PUBLIC_URL wins;
 * otherwise the proxy's forwarded headers, then the request itself. Production
 * leaves PUBLIC_URL unset, because more than one host serves it (k8s/app.yaml).
 */
export function publicOrigin(request: Request, env: Record<string, string | undefined> = process.env) {
  if (env.PUBLIC_URL) return new URL(env.PUBLIC_URL).origin;
  const url = new URL(request.url);
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || url.protocol.replace(':', '');
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host') || url.host;
  return `${proto}://${host}`;
}

export const isSecure = (request: Request, env?: Record<string, string | undefined>) =>
  publicOrigin(request, env).startsWith('https:');

/**
 * Whether a write comes from our own pages. Session cookies are SameSite=Lax,
 * so another site's script cannot send them anyway; this is the second lock.
 */
export function sameOrigin(request: Request, env?: Record<string, string | undefined>) {
  const origin = request.headers.get('origin');
  if (!origin) return request.headers.get('sec-fetch-site') !== 'cross-site';
  try {
    return new URL(origin).host === new URL(publicOrigin(request, env)).host;
  } catch {
    return false;
  }
}

/** Only a path on this site: no scheme, no other host, no `//host`. */
export function safeReturnTo(value: string | null | undefined, fallback = CAREER_PAGE) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}

export const json = (body: unknown, init: ResponseInit = {}) =>
  Response.json(body, { ...init, headers: { 'cache-control': 'no-store', ...init.headers } });

export function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ location, 'cache-control': 'no-store' });
  for (const c of cookies) headers.append('set-cookie', c);
  return new Response(null, { status: 302, headers });
}
