// Who is signed in, from the browser's side. Kept apart from the career it
// saves (components/living/career-sync.ts), because the top bar needs this on
// every page and the career on none.

export interface SessionInfo {
  user: { name: string | null; email: string | null; picture: string | null } | null;
  google: boolean;
  dev: boolean;
}

export async function fetchSession(): Promise<SessionInfo> {
  try {
    const response = await fetch('/api/auth/session', { headers: { accept: 'application/json' } });
    if (response.ok) return (await response.json()) as SessionInfo;
  } catch {
    // Offline or the server is down: play as a guest.
  }
  return { user: null, google: false, dev: false };
}

/**
 * Leave for Google's sign-in page and come back to this one. A `signin=` left
 * by an earlier try stays behind, or a good sign-in would come back to it.
 *
 * A link to it needs rel="external": it is the server's, and without that the
 * router takes the click and shows its own "not found" page.
 */
export function signInFrom(pathname: string, search = '') {
  const query = new URLSearchParams(search);
  query.delete('signin');
  const rest = query.toString();
  return `/api/auth/google?returnTo=${encodeURIComponent(rest ? `${pathname}?${rest}` : pathname)}`;
}

/** Google sends the player back with ?signin=<reason> when sign-in did not finish. */
export function signInFailure(reason: string) {
  switch (reason) {
    case 'cancelled':
      return 'Sign-in was cancelled. Your saves are still here, in this browser.';
    case 'expired':
      return 'That sign-in took too long or was opened twice. Try again.';
    case 'unavailable':
      return 'Sign-in with Google is not set up on this server.';
    default:
      return 'Sign-in with Google did not go through. Try again in a moment.';
  }
}

export async function signInAsTestCaptain() {
  const response = await fetch('/api/auth/dev', { method: 'POST' });
  if (!response.ok) throw new Error('The test sign-in is not available on this server.');
}

export async function signOut() {
  await fetch('/api/auth/session', { method: 'DELETE' });
}

/**
 * The top bar's Sign out, before it happens. A page that saves to the account
 * cancels it, saves, and then signs out itself.
 */
export const SIGN_OUT_EVENT = 'starhood:sign-out';
