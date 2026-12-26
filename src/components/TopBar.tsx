import { createEffect, createSignal, onSettled } from 'solid-js';
import { markBox, windfallMark } from '~/engine/uncharted/windfall-mark';
import { useIsRouting, useLocation } from '@solidjs/router';

import { withBridge } from '~/lib/flight/bridge-link';
import { magpie } from '~/lib/uncharted/ship';
import { paths } from '../router';
import { Glyph } from './ui/icons';

export function TopBar() {
  const location = useLocation();
  const routing = useIsRouting();
  const [saved, setSaved] = createSignal(false);
  // Uncharted keeps a flight of its own under its own key.
  const [chartered, setChartered] = createSignal(false);
  let menu!: HTMLDetailsElement;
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
    menu.open = false;
    refresh();
  });
  onSettled(() => {
    const dismiss = (event: Event) => {
      if (!menu.contains(event.target as Node)) menu.open = false;
    };
    const close = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !menu.open) return;
      e.stopPropagation();
      menu.open = false;
      menu.querySelector('summary')?.focus();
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
  return (
    <header class="sh-header" aria-busy={routing() ? 'true' : 'false'}>
      <a href={paths()} class="sh-brand">
        <svg width="35" height="35" viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <circle cx="20" cy="20" r="11.5" fill="currentColor" />
          <ellipse
            cx="20"
            cy="20"
            rx="19"
            ry="6.4"
            transform="rotate(-32 20 20)"
            stroke="currentColor"
            stroke-width="2"
          />
          <path d="M10 27Q25 23 32 12" stroke="#060a13" stroke-width="2.6" />
          <circle cx="9" cy="8" r="2" fill="currentColor" />
        </svg>
        Starhood
      </a>
      <nav aria-label="Main">
        <a class="sh-admiral" aria-label={saved() ? 'Continue Admiral' : 'Play Admiral'} href={paths.admiral()} aria-current={location.pathname === '/admiral' ? 'page' : undefined}>
          <Glyph name="flag" size={16} />
          <span>{location.pathname === '/admiral' ? '' : saved() ? 'Continue ' : 'Play '}</span>Admiral
        </a>
        <a class="sh-uncharted" aria-label={chartered() ? 'Continue Uncharted' : 'Play Uncharted'} href={paths.uncharted()} aria-current={location.pathname === '/uncharted' ? 'page' : undefined}>
          <svg width="18" height="18" viewBox={`0 0 ${markBox} ${markBox}`} fill="currentColor" aria-hidden="true"><path d={windfallMark} /></svg>
          <span>{location.pathname === '/uncharted' ? '' : chartered() ? 'Continue ' : 'Play '}</span><b>Uncharted</b>
        </a>
        <a class="sh-link" aria-label="Explorer" href={paths()} aria-current={location.pathname === '/' ? 'page' : undefined}>
          <Glyph name="orbit" /><span>Explorer</span>
        </a>
        <a class="sh-link" aria-label="Encyclopedia" href={withBridge(paths.encyclopedia(), location.pathname + location.search)}>
          <Glyph name="book" /><span>Encyclopedia</span>
        </a>
        <details ref={menu} class="sh-places">
          <summary aria-label="All destinations"><Glyph name="apps" /><span>More</span><Glyph name="down" size={13} /></summary>
          <div onClick={(event) => {
            if ((event.target as Element).closest('a')) menu.open = false;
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
            <a href={paths.economy()}><Glyph name="layers" />Ship registry <em>Traffic demo</em></a>
            <a href={paths.systems()}><Glyph name="stars" />Star systems</a>
          </div>
        </details>
      </nav>
    </header>
  );
}
