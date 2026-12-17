import { paths } from '../router';

const link =
  'rounded-md px-2.5 py-1 text-[13px] text-muted transition-colors hover:text-fg hover:bg-hover ' +
  'aria-[current=page]:text-fg data-[active]:text-fg';

/** Global navigation. Floats over the viewer; sits on top of ordinary pages. */
export function TopBar() {
  return (
    <header class="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center gap-3 p-3">
      <nav class="panel pointer-events-auto flex items-center gap-1 px-1.5 py-1" aria-label="Main">
        <a href={paths()} class="flex items-center gap-2 rounded-md px-2 py-1 font-semibold tracking-tight">
          <Logo />
          Starhood
        </a>
        <span class="h-4 w-px bg-line" aria-hidden="true" />
        <a href={paths()} class={link}>
          Sol
        </a>
        <a href={paths.systems()} class={link}>
          Systems
        </a>
      </nav>
    </header>
  );
}

function Logo() {
  return (
    <svg width="16" height="16" viewBox="0 0 32 32" aria-hidden="true">
      <ellipse
        cx="16"
        cy="16"
        rx="13"
        ry="6"
        fill="none"
        stroke="currentColor"
        stroke-opacity="0.55"
        stroke-width="1.6"
        transform="rotate(-24 16 16)"
      />
      <circle cx="16" cy="16" r="4.6" fill="#ffd27a" />
      <circle cx="27" cy="11" r="2" fill="#52a8ff" />
    </svg>
  );
}
