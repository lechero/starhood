// Where a career is kept, from the browser's side. Signed out, it lives in
// this browser. Signed in, it lives in the player's account; the first time
// they sign in, the career they were playing as a guest moves there.
import { CAREER_PAGE, type Career, newCareer, parseCareer } from '~/lib/world/career';

export interface SessionInfo {
  user: { name: string | null; email: string | null; picture: string | null } | null;
  google: boolean;
  dev: boolean;
}

export type SaveState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; at: number }
  | { status: 'error'; message: string }
  /** Saved from another tab or device since this one loaded: stop, so neither erases the other. */
  | { status: 'conflict' };

const GUEST_KEY = 'starhood:career:guest';

export async function fetchSession(): Promise<SessionInfo> {
  try {
    const response = await fetch('/api/auth/session', { headers: { accept: 'application/json' } });
    if (response.ok) return (await response.json()) as SessionInfo;
  } catch {
    // Offline or the server is down: play as a guest.
  }
  return { user: null, google: false, dev: false };
}

export function readGuest(): Career | null {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const parsed = parseCareer(JSON.parse(raw));
    return parsed.ok ? parsed.career : null;
  } catch {
    return null;
  }
}

export function writeGuest(career: Career) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(career));
    return true;
  } catch {
    return false;
  }
}

export const signInHref = (returnTo = CAREER_PAGE) => `/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`;

export async function signInAsTestCaptain() {
  const response = await fetch('/api/auth/dev', { method: 'POST' });
  if (!response.ok) throw new Error('The test sign-in is not available on this server.');
}

export async function signOut() {
  await fetch('/api/auth/session', { method: 'DELETE' });
}

/**
 * A career and where it is kept. `save()` writes the latest state; calls made
 * while a save is in flight fold into one more save after it.
 */
export class CareerStore {
  private revision: number | null = null;
  private inFlight: Promise<void> | null = null;
  private again = false;
  private leaving = false;
  private stopped = false;
  private guestSnapshot: string | null = null;
  private failed = false;

  get canLeave() {
    return !this.failed && !this.stopped;
  }

  constructor(
    readonly where: 'account' | 'browser',
    private readonly latest: () => Career | null,
    private readonly report: (state: SaveState) => void,
  ) {}

  /** Load the account's career, or bring the guest one across, or start a new one. */
  static async open(
    session: SessionInfo,
    latest: () => Career | null,
    report: (state: SaveState) => void,
    nowMs: number,
  ): Promise<{ store: CareerStore; career: Career; adopted: boolean }> {
    if (!session.user) {
      const store = new CareerStore('browser', latest, report);
      try {
        store.guestSnapshot = localStorage.getItem(GUEST_KEY);
      } catch {
        // The visit can continue. A save will report unavailable storage.
      }
      return { store, career: readGuest() ?? newCareer(nowMs), adopted: false };
    }
    const store = new CareerStore('account', latest, report);
    const response = await fetch('/api/career', { headers: { accept: 'application/json' } });
    const body = (await response.json().catch(() => ({}))) as {
      career?: unknown;
      revision?: number | null;
      error?: string;
    };
    if (!response.ok) throw new Error(body.error ?? `Could not load your career (${response.status}).`);
    if (body.career) {
      const parsed = parseCareer(body.career);
      if (!parsed.ok) throw new Error('Your saved career could not be read.');
      store.revision = body.revision ?? null;
      return { store, career: parsed.career, adopted: false };
    }
    const guest = readGuest();
    return { store, career: guest ?? newCareer(nowMs), adopted: !!guest };
  }

  get isStopped() {
    return this.stopped;
  }

  /** Write the latest state. `leaving` uses a request that outlives the page. */
  save(leaving = false): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.inFlight) {
      this.again = true;
      this.leaving ||= leaving;
      return this.inFlight;
    }
    this.inFlight = this.write(leaving).finally(() => {
      this.inFlight = null;
      if (this.again && !this.stopped) {
        this.again = false;
        const out = this.leaving;
        this.leaving = false;
        // A caller waiting to sign out must also wait for the newest order.
        return this.save(out);
      }
    });
    return this.inFlight;
  }

  private async write(leaving: boolean) {
    const career = this.latest();
    if (!career) return;
    if (this.where === 'browser') {
      try {
        if (localStorage.getItem(GUEST_KEY) !== this.guestSnapshot) {
          this.stopped = true;
          this.report({ status: 'conflict' });
          return;
        }
        const raw = JSON.stringify(career);
        localStorage.setItem(GUEST_KEY, raw);
        this.guestSnapshot = raw;
        this.failed = false;
        this.report({ status: 'saved', at: Date.now() });
      } catch {
        this.failed = true;
        this.report({ status: 'error', message: 'This browser would not store the save.' });
      }
      return;
    }
    this.failed = true;
    if (!leaving) this.report({ status: 'saving' });
    try {
      const response = await fetch('/api/career', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ career, baseRevision: this.revision }),
        keepalive: leaving,
      });
      const body = (await response.json().catch(() => ({}))) as { revision?: number; savedAt?: number; error?: string };
      if (response.status === 409) {
        this.stopped = true;
        this.report({ status: 'conflict' });
      } else if (!response.ok || typeof body.revision !== 'number') {
        this.report({ status: 'error', message: body.error ?? `Saving failed (${response.status}).` });
      } else {
        this.failed = false;
        this.revision = body.revision;
        this.report({ status: 'saved', at: body.savedAt ?? Date.now() });
      }
    } catch {
      this.report({
        status: 'error',
        message: 'Could not reach the server. Your career is kept on this page until it can.',
      });
    }
  }
}
