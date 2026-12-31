import { Show, createSignal, onSettled } from 'solid-js';

import { type SessionInfo, signInFailure } from '~/lib/session';
import { paths } from '../router';
import { Glyph } from './ui/icons';

interface AccountProps {
  /** Null until the server has answered: nothing shows, rather than a guess. */
  session: SessionInfo | null;
  signIn: string;
  /** Resolves to whether it worked. */
  onSignOut: () => Promise<boolean>;
}

type User = NonNullable<SessionInfo['user']>;
const nameOf = (user: User) => user.name ?? user.email ?? 'Captain';
const initialOf = (user: User) => [...nameOf(user)][0].toUpperCase();

/** What an account keeps. The other games have no save on the server yet. */
const KEEPS = 'Keeps your Living Sol career. Other games stay in this browser.';

/** Sign in from the bar, or who is signed in. A phone has these in More instead. */
export function Account(props: AccountProps) {
  return (
    <Show
      when={props.session?.user}
      fallback={
        <Show when={props.session?.google}>
          <a class="sh-signin" href={props.signIn} rel="external" aria-label="Sign in with Google" title={KEEPS}>
            <Glyph name="people" size={16} />
            <span>Sign in</span>
          </a>
        </Show>
      }
    >
      {(user) => (
        <details class="sh-places sh-account">
          <summary aria-label={`Signed in as ${nameOf(user())}`} title={nameOf(user())}>
            <i>{initialOf(user())}</i>
          </summary>
          <div>
            <SignedIn user={user()} onSignOut={props.onSignOut} />
          </div>
        </details>
      )}
    </Show>
  );
}

/** The same, as rows of the More menu. */
export function AccountRows(props: AccountProps) {
  return (
    <div class="sh-account-rows">
      <Show
        when={props.session?.user}
        fallback={
          <Show when={props.session?.google}>
            <small>Account</small>
            <a href={props.signIn} rel="external">
              <Glyph name="people" />
              Sign in <em>with Google</em>
            </a>
          </Show>
        }
      >
        {(user) => <SignedIn user={user()} onSignOut={props.onSignOut} />}
      </Show>
    </div>
  );
}

function SignedIn(props: { user: User; onSignOut: () => Promise<boolean> }) {
  const [failed, setFailed] = createSignal(false);
  return (
    <>
      <small>Signed in</small>
      <p class="sh-who">
        <b>{nameOf(props.user)}</b>
        <Show when={props.user.name && props.user.email}>
          <span>{props.user.email}</span>
        </Show>
        <span>{KEEPS}</span>
      </p>
      <a href={paths.living()}>
        <Glyph name="rocket" />
        Living Sol <em>Your career</em>
      </a>
      <button type="button" onClick={async () => setFailed(!(await props.onSignOut()))}>
        <Glyph name="back" />
        Sign out
      </button>
      <Show when={failed()}>
        <p class="sh-who" role="alert">
          <span>Could not sign out. Check your connection and try again.</span>
        </p>
      </Show>
    </>
  );
}

/** Why a sign-in did not finish, on the page it came back to. Living Sol has its own notice. */
export function SignInNote() {
  const [note, setNote] = createSignal('');
  onSettled(() => {
    const url = new URL(window.location.href);
    const reason = url.searchParams.get('signin');
    if (!reason || url.pathname === paths.living()) return;
    setNote(signInFailure(reason));
    url.searchParams.delete('signin');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  });
  return (
    <Show when={note()}>
      <p class="sh-note" role="status">
        {note()}
        <button type="button" aria-label="Dismiss" onClick={() => setNote('')}>
          <Glyph name="close" size={14} />
        </button>
      </p>
    </Show>
  );
}
