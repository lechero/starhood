import { Show } from 'solid-js';
import { useIsRouting, useLocation } from '@solidjs/router';

import { paths } from '../router';
import { Glyph } from './ui/icons';

export function TopBar() {
  const location = useLocation();
  const routing = useIsRouting();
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
        <a
          href={paths()}
          class="sh-link"
          aria-current={
            ![
              '/systems',
              '/ship',
              '/vessel',
              '/admiral',
              '/encyclopedia',
              '/game',
              '/command',
              '/economy',
              '/living',
            ].includes(location.pathname)
              ? 'page'
              : undefined
          }
        >
          <Glyph name="orbit" /> Explorer
        </a>
        <a href={paths.systems()} class="sh-link" aria-current={location.pathname === '/systems' ? 'page' : undefined}>
          <Glyph name="stars" /> <span>Star systems</span>
        </a>
        <a
          href={paths.ship()}
          class="sh-link sh-ship-link"
          aria-label="Ship"
          aria-current={location.pathname === '/ship' ? 'page' : undefined}
        >
          <Glyph name="ship" /> <span>Ship</span>
        </a>
        <Show when={['/ship', '/vessel', '/admiral'].includes(location.pathname)}>
          <a
            href={paths.vessel()}
            class="sh-link"
            aria-label="Vessel"
            aria-current={location.pathname === '/vessel' ? 'page' : undefined}
          >
            <Glyph name="compass" /> <span>Vessel</span>
          </a>
          <a
            href={paths.admiral()}
            class="sh-link"
            aria-label="Admiral"
            aria-current={location.pathname === '/admiral' ? 'page' : undefined}
          >
            <Glyph name="flag" /> <span>Admiral</span>
          </a>
        </Show>
        <a
          href={paths.encyclopedia()}
          class="sh-link sh-book-link"
          aria-label="Encyclopedia"
          title="Encyclopedia"
          aria-current={location.pathname === '/encyclopedia' ? 'page' : undefined}
        >
          <Glyph name="book" />
          <span>Encyclopedia</span>
        </a>
        <a
          href={paths.game()}
          class="sh-link sh-game-link"
          aria-label="Game"
          aria-current={location.pathname === '/game' ? 'page' : undefined}
        >
          <Glyph name="game" /> <span>Game</span>
        </a>
        <a
          href={paths.command()}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            if (!window.dispatchEvent(new Event('starhood:command', { cancelable: true }))) e.preventDefault();
          }}
          class="sh-link sh-command-link"
          aria-label="Fleet command"
          aria-current={location.pathname === '/command' ? 'page' : undefined}
        >
          <Glyph name="shield" /> <span>Fleet command</span>
        </a>
        <a
          href={paths.economy()}
          class="sh-link sh-economy-link"
          aria-label="Economy"
          aria-current={location.pathname === '/economy' ? 'page' : undefined}
        >
          <Glyph name="layers" /> <span>Economy</span>
        </a>
        <a
          href={paths.living()}
          class="sh-link sh-living-link"
          aria-label="Living Sol"
          aria-current={location.pathname === '/living' ? 'page' : undefined}
        >
          <Glyph name="rocket" /> <span>Living Sol</span>
        </a>
      </nav>
    </header>
  );
}
