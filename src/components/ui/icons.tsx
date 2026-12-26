import type { JSX } from '@solidjs/web';

// A small inline icon set (16px, stroke). lucide-solid does not support Solid 2 yet.
function Icon(props: { children: JSX.Element; filled?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={props.filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {props.children}
    </svg>
  );
}

export const PlayIcon = () => (
  <Icon filled>
    <polygon points="7 4 20 12 7 20 7 4" />
  </Icon>
);

export const PauseIcon = () => (
  <Icon filled>
    <rect x="6" y="4" width="4" height="16" rx="1" />
    <rect x="14" y="4" width="4" height="16" rx="1" />
  </Icon>
);

export const ChevronIcon = () => (
  <Icon>
    <polyline points="9 6 15 12 9 18" />
  </Icon>
);

export const SearchIcon = () => (
  <Icon>
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.5" y2="16.5" />
  </Icon>
);

export const ArrowRightIcon = () => (
  <Icon>
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="13 6 19 12 13 18" />
  </Icon>
);

const paths = {
  fleet: 'M12 2 7 13l5-3 5 3-5-11ZM5 12l-4 9 6-3 3 2-1-4m10-4 4 9-6-3-3 2 1-4',
  apps: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  book: 'M12 6C9 3 6 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-4-1-7-1-10 2v15',
  flag: 'M5 22V3m0 1 4-1c4-1 6 3 12 0v11c-6 3-8-1-12 0l-4 1Z',
  signal:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM7 6a8 8 0 0 0 0 12m10-12a8 8 0 0 1 0 12M4 3a12 12 0 0 0 0 18M20 3a12 12 0 0 1 0 18',
  game: 'M8 5h8q4 0 5 6l1 6q0 4-4 2l-3-3H9l-3 3q-4 2-4-2l1-6q1-6 5-6ZM8 9v4m-2-2h4m5 1h.1m2-2h.1',
  station: 'M12 2v5m0 10v5M2 12h5m10 0h5M4 8v8m16-8v8M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 11v2',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.8 7.2l-3.1 6.5-6.5 3.1 3.1-6.5Z',
  ship: 'M12 2 3 21l9-5 9 5-9-19Zm0 14V9',
  shield: 'M12 2 3.5 5.5V12C4 16.5 7 20 12 22c5-2 8-5.5 8.5-10V5.5L12 2ZM8 12l3 3 5-6',
  evade: 'M3 19h3c6 0 6-14 12-14h3m-4-3 4 3-4 4M3 5h3c2 0 3 1 4 3m4 8c1 2 2 3 4 3h3',
  radar: 'M12 12 21 3M21.5 9A10 10 0 1 1 15 2.5M17.8 11A6 6 0 1 1 13 6.2M12 11a1 1 0 1 0 .1 0',
  moon: 'M20.5 14.5a8.8 8.8 0 0 1-11-11 9 9 0 1 0 11 11Z',
  close: 'M6 6l12 12M18 6 6 18',
  clockwise: 'M21 11a9 9 0 1 0-2 7M21 5v6h-6',
  camera: 'M3 6h12v12H3zM15 10l6-4v12l-6-4',
  route:
    'M7 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM22 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM7 18h10a3 3 0 0 0 0-6H7A3.5 3.5 0 0 1 7 5h10',
  rocket:
    'M8 15C10 9 14 4 21 3c0 7-5 12-11 14L8 15ZM8 14l-5-1 4-4 5 0M11 17l1 5 4-4v-5M6 17l-3 4 4-2M16 8a1 1 0 1 0 .1 0',
  cube: 'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10',
  pan: 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
  orbit: 'M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 17c-2-4 15-16 19-12 4 5-16 17-19 12Z',
  trends: 'M3 3v18h18M6 15l5-6 4 3 6-8m-6 0h6v6',
  industry: 'M3 21V10l6 3V9l6 4 1-10h4l1 18ZM7 17h1m3 0h1m3 0h1',
  layers: 'm2 7 10-5 10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5',
  stars: 'M10 3c0 6 2 9 8 9-6 0-8 3-8 9 0-6-2-9-8-9 6 0 8-3 8-9ZM19 2v5M16.5 4.5h5M19 17v4M17 19h4',
  galaxy:
    'M13.6 12a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0ZM12 8.2c4-2.2 8.4.2 9 4.8M12 15.8c-4 2.2-8.4-.2-9-4.8M8.2 12c-2.2-4 .2-8.4 4.8-9M15.8 12c2.2 4-.2 8.4-4.8 9',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3.5 2',
  focus: 'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  collapse: 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
  down: 'm6 9 6 6 6-6',
  slower: 'm11 7-5 5 5 5m7-10-5 5 5 5',
  faster: 'm13 7 5 5-5 5M6 7l5 5-5 5',
  dots: 'M7 6a2 2 0 1 0-4 0 2 2 0 1 0 4 0ZM21 9a4 4 0 1 0-8 0 4 4 0 1 0 8 0ZM12 17a3 3 0 1 0-6 0 3 3 0 1 0 6 0Z',
  back: 'm11 7-6 5 6 5V7Zm9 0-6 5 6 5V7Z',
  forward: 'm4 7 6 5-6 5V7Zm9 0 6 5-6 5V7Z',
  calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
  reset: 'M3 11a9 9 0 1 1 2 7M3 5v6h6',
  left: 'M20 12H4m7-7-7 7 7 7',
  right: 'M4 12h16m-7-7 7 7-7 7',
  up: 'M12 20V4m-7 7 7-7 7 7',
  reverse: 'M12 4v16m-7-7 7 7 7-7',
  panel: 'M3 5h18v14H3zM9 5v14',
  people: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 20.5c.4-4 3-6.5 7-6.5s6.6 2.5 7 6.5',
  jobs: 'M9 4h6v3H9zM9 5.5H5V21h14V5.5h-4M8.5 12h7M8.5 16h4.5',
  flame:
    'M12 22a6.5 6.5 0 0 0 6.5-6.5c0-4-3.5-6-4.5-11-2.5 2-3.5 4.5-3.5 7-1.5-.5-2.5-2-2.5-4-2 2-3 4.5-3 8A6.5 6.5 0 0 0 12 22Z',
};

export function Glyph(props: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={props.size ?? 18}
      height={props.size ?? 18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={paths[props.name]} />
    </svg>
  );
}
