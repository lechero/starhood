import { Show, createEffect, createSignal, onSettled } from 'solid-js';
import { markBox, windfallMark } from '~/engine/uncharted/windfall-mark';
import { useIsRouting, useLocation } from '@solidjs/router';

import { withBridge } from '~/lib/flight/bridge-link';
import { SIGN_OUT_EVENT, type SessionInfo, fetchSession, signInFrom, signOut } from '~/lib/session';
import { magpie } from '~/lib/uncharted/ship';
import { paths } from '../router';
import { Account, AccountRows } from './Account';
import { Glyph } from './ui/icons';

/** The game itself: the title screen and Uncharted. They lead to each other and to nothing else.
    The other pages are open to whoever has the address. */
const GAME = ['/', '/uncharted'];

export function TopBar() {
  const location = useLocation();
  return <Show when={!GAME.includes(location.pathname)}><Bar /></Show>;
}

function Bar() {
  const location = useLocation();
  const routing = useIsRouting();
  const [saved, setSaved] = createSignal(false);
  // Uncharted keeps a flight of its own under its own key.
  const [chartered, setChartered] = createSignal(false);
  const [session, setSession] = createSignal<SessionInfo | null>(null);
  let header!: HTMLElement;
  /** Close the bar's open menus, but not the one `inside` belongs to. */
  const closeMenus = (inside?: Node) => {
    for (const menu of header.querySelectorAll<HTMLDetailsElement>('details[open]')) {
      if (!inside || !menu.contains(inside)) menu.open = false;
    }
  };
  const refresh = () => {
    try {
      setSaved(!!localStorage.getItem('starhood:ship'));
      setChartered(!!localStorage.getItem('starhood:uncharted'));
    } catch {
      setSaved(false);
      setChartered(false);
    }
  };
  createEffect(() => location.pathname, () => {
    closeMenus();
    refresh();
  });
  onSettled(() => {
    const dismiss = (event: Event) => closeMenus(event.target as Node);
    const close = (e: KeyboardEvent) => {
      const open = header.querySelector<HTMLDetailsElement>('details[open]');
      if (e.key !== 'Escape' || !open) return;
      e.stopPropagation();
      open.open = false;
      open.querySelector('summary')?.focus();
    };
    window.addEventListener('keydown', close, true);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('keydown', close, true);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      window.removeEventListener('storage', refresh);
    };
  });
  onSettled(() => {
    let gone = false;
    void fetchSession().then((info) => {
      if (!gone) setSession(info);
    });
    return () => {
      gone = true;
    };
  });
  /** Whether the player is signed out now. A page with an account save does it itself. */
  const leave = async () => {
    if (!window.dispatchEvent(new Event(SIGN_OUT_EVENT, { cancelable: true }))) return true;
    try {
      await signOut();
    } catch {
      return false;
    }
    const info = await fetchSession();
    setSession(info);
    return !info.user;
  };
  const signIn = () => signInFrom(location.pathname, location.search);
  return (
    <header ref={header} class="sh-header" aria-busy={routing() ? 'true' : 'false'}>
      <a href={paths()} class="sh-brand" aria-label="Void Mogul home">
        <img src="/void-mogul.svg" alt="" width="48" height="34" />
        Void Mogul
      </a>
      <nav aria-label="Main">
        <a class="sh-admiral" aria-label={saved() ? 'Continue Admiral' : 'Play Admiral'} href={paths.admiral()} aria-current={location.pathname === '/admiral' ? 'page' : undefined}>
          <Glyph name="flag" size={16} />
          <span>{location.pathname === '/admiral' ? '' : saved() ? 'Continue ' : 'Play '}</span>Admiral
        </a>
        <a class="sh-uncharted" aria-label={chartered() ? 'Continue Uncharted' : 'Play Uncharted'} href={paths.uncharted()}>
          <svg width="18" height="18" viewBox={`0 0 ${markBox} ${markBox}`} fill="currentColor" aria-hidden="true"><path d={windfallMark} /></svg>
          <span>{chartered() ? 'Continue ' : 'Play '}</span><b>Uncharted</b>
        </a>
        <a class="sh-link" aria-label="Explorer" href={paths.universe()} aria-current={location.pathname === '/universe' ? 'page' : undefined}>
          <Glyph name="orbit" /><span>Explorer</span>
        </a>
        <a class="sh-link" aria-label="Encyclopedia" href={withBridge(paths.encyclopedia(), location.pathname + location.search)}>
          <Glyph name="book" /><span>Encyclopedia</span>
        </a>
        <details class="sh-places">
          <summary aria-label="All destinations"><Glyph name="apps" /><span>More</span><Glyph name="down" size={13} /></summary>
          <div onClick={(event) => {
            if ((event.target as Element).closest('a')) closeMenus();
          }}>
            <small>Aurora · Local voyage</small>
            <a href={paths.admiral()}><Glyph name="flag" />Admiral <em>Flight deck</em></a>
            <a href={paths.ship()}><Glyph name="ship" />Ship <em>Flight deck</em></a>
            <a href={paths.vessel()}><Glyph name="compass" />Vessel <em>Helm</em></a>
            <small>{magpie.name} · A ship of your own</small>
            <a href={paths.uncharted()}><Glyph name="route" />Uncharted <em>Free captain</em></a>
            <small>Separate saves &amp; exercises</small>
            <a href={paths.living()}><Glyph name="rocket" />Living Sol <em>Career</em></a>
            <a href={paths.game()}><Glyph name="game" />Courier <em>Lunar express</em></a>
            <a href={paths.command()} onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              if (!window.dispatchEvent(new Event('starhood:command', { cancelable: true }))) e.preventDefault();
            }}>
              <Glyph name="shield" />Nightwatch <em>Fleet command</em>
            </a>
            <small>Explore</small>
            <a href={paths.universe()}><Glyph name="orbit" />Universe <em>Explorer</em></a>
            <a href={paths.economy()}><Glyph name="layers" />Ship registry <em>Traffic demo</em></a>
            <a href={paths.systems()}><Glyph name="stars" />Star systems</a>
            <AccountRows session={session()} signIn={signIn()} onSignOut={leave} />
          </div>
        </details>
        <Account session={session()} signIn={signIn()} onSignOut={leave} />
      </nav>
    </header>
  );
}
