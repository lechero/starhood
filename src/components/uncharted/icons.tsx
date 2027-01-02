// Icons for the places of a town, the purse and the state of the ship: one
// path each on a 24 grid, 1.7 stroke, round ends, no fill, so they sit beside
// the deck's own (src/components/ui/icons.tsx) and read at 16 px.
import { markBox, windfallMark } from '~/engine/uncharted/windfall-mark';

const drawn = {
  /** A low armchair. */
  lounge: 'M6 12V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v5M3 11.5a2 2 0 0 1 4 0V15h10v-3.500a2 2 0 0 1 4 0V18H3v-6.500ZM6 18v2m12-2v2',
  convoy: 'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5ZM8 12l4-5 4 5M9 15l3-3 3 3',
  docking: 'M12 8v13M7 12h10M4 15v2l8 4 8-4v-2M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  paid: 'M4 12l5 5L20 6',
  decks: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  street: 'M4 10v11h16V10M2 10l2-7h16l2 7a3 3 0 0 1-5 2 3 3 0 0 1-5 0 3 3 0 0 1-5 0 3 3 0 0 1-5-2ZM9 21v-6h6v6',
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  /** A bollard with a line made fast to it. */
  harbour: 'M5 20h14M9.500 20v-8h5v8M8 12h8M9 12V9.500a3 3 0 0 1 6 0V12m-.5 3.500c3.200.1 5-1.700 6-5.500',
  /** A pair of scales. */
  exchange: 'M12 4v16M7 20h10M5 8h14M5 8l-2.500 6a3 3 0 0 0 5 0L5 8Zm14 0-2.500 6a3 3 0 0 0 5 0L19 8Z',
  /** A crane hook on its block. */
  yard: 'M12 2.500V7M9.500 7h5v3.500h-5V7ZM12 10.500V14a3.500 3.500 0 1 1-3.500 3.500',
  /** A glass. */
  bar: 'M6 4h12l-1.500 8a4.500 4.500 0 0 1-9 0L6 4Zm6 12.500V20m-3.500 0h7M7 8h10',
  /** A stake with a flag. */
  claim: 'M7 21V3.500m0 .5h10.500L15 7.750 17.500 11.500H7M4 21h6',
  /** A drop. */
  fuel: 'M12 3.500c3.500 4.200 5.500 7.200 5.500 10a5.500 5.500 0 0 1-11 0c0-2.800 2-5.800 5.500-10Zm-2.300 10.500a2.500 2.500 0 0 0 2.300 2.300',
  /** A crate, braced corner to corner. */
  provisions: 'M4.500 6h15v13.500h-15V6Zm0 0 15 13.500m-15 0L19.500 6',
  /** A coin. */
  purse: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Zm2.800 5.700c-.6-.9-1.600-1.400-2.800-1.400-1.800 0-3 1-3 2.300 0 3 6 1.400 6 4.300 0 1.300-1.200 2.300-3 2.300-1.300 0-2.400-.6-3-1.500M12 6v1.800m0 8.400V18',
  /** A pod: a small box with a lifting lug. */
  pod: 'M3.500 9.500h17V19h-17V9.500ZM9.500 9.500V6h5v3.500M8 12.500V16m4-3.500V16m4-3.500V16',
  /** A bunk. */
  cabin: 'M3.500 18v-9m0 6h17v3m0-3v-2.500a2.500 2.500 0 0 0-2.500-2.500H10V15M6.800 12.800a1.600 1.600 0 1 0 0-3.200 1.600 1.600 0 0 0 0 3.200Z',
  /** A cradle: a bracket holding a dot. */
  cradle: 'M3.500 5h5M6 5v8a6 6 0 0 0 12 0V5m-2.500 0h5M12 10a2.250 2.250 0 1 0 0 4.500 2.250 2.250 0 0 0 0-4.500Z',
  /** A cap. */
  crew: 'M4.500 18v-5a6.500 6.500 0 0 1 13 0v2.500M4.500 15.500h13c2.300 0 3.700.8 4 2.500h-17M11 10.500v1',
  reputation: 'M12 2.5 15 8l6 1-4.5 4.5 1 6-5.5-3-5.5 3 1-6L3 9l6-1Z',
  jobs: 'M8 4h8v3H8V4ZM6 5.500H5V20h14V5.500h-1M8.500 11h7m-7 3.500h7m-7 3.500h4',
  hull: 'M12 3.500 19 6v5.500c0 4.200-2.800 7.300-7 9-4.200-1.700-7-4.800-7-9V6l7-2.500Zm0 4.500v8m-3.500-4h7',
  wren: 'M4 14.500 9 9h6l5 5.500-2 2.500H6l-2-2.500Zm5-5.500 1.500-3h3L15 9m-6 8v2.500m6-2.500v2.500M10 12.500h4',
  story: 'M5 4.500h9.500a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.500Zm0 12.500a3 3 0 0 1 3-3h9.500M9 8h5',
  ledger: 'M5 4h14v16H5V4Zm3.500 4.500h7m-7 3.500h7m-7 3.500h4',
  clock: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Zm0 4V12l3 2',
  bench: 'M4 9h16v3H4V9Zm2 3v8m12-8v8M8 9V6h8v3m-9 7h10',
  deed: 'M6 3.500h9l3 3V20.500H6V3.500Zm9 0v3h3M9 10h6m-6 3.500h6M12 17a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3Z',
  /** A gear. */
  settings: 'M10.300 5.300 10.500 2.800h3l.2 2.500 1.900.8 1.800-1.700 2.200 2.200-1.700 1.800.8 1.900 2.500.2v3l-2.500.2-.8 1.900 1.700 1.800-2.200 2.200-1.800-1.700-1.900.8-.2 2.500h-3l-.2-2.500-1.900-.8-1.800 1.700-2.200-2.200 1.700-1.800-.8-1.900-2.500-.2v-3l2.500-.2.8-1.900-1.700-1.800 2.200-2.200 1.800 1.700ZM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600Z',
  raider: 'M12 3 4 9l3 9 5 3 5-3 3-9-8-6Zm-3 8 2 1.500M15 11l-2 1.500M10 16h4',
  /** What the scouts mark on a rock: a drop over a wave, an ingot, a weight that pulls down, and bands of rock. */
  water: 'M12 3c2.800 3.500 4.500 5.800 4.500 8.200a4.500 4.500 0 0 1-9 0C7.500 8.800 9.200 6.500 12 3ZM3.500 20c1.400-1.300 2.800-1.300 4.250 0s2.800 1.300 4.250 0 2.800-1.300 4.250 0 2.800 1.300 4.250 0',
  metal: 'M8 6.500h8l1.500 4.500h-11L8 6.500ZM4.500 13h6.500l1 5h-9l1.500-5Zm8.500 0h6.500l1.500 5h-9',
  heavy: 'M7 10h10l2.500 10.500h-15L7 10Zm2-.200a3 3 0 1 1 6 0M12 12.500v5m-2.200-2 2.200 2.200 2.200-2.200',
  layers: 'M3.500 8 20.500 4M3.500 12.500l17-4M3.500 17l17-4M3.500 21l17-4M10 6.500v4m5 1.300v4M8 16v4',
  /** A drone on its feet, and what it listens to. */
  lander: 'M7.500 8h9v5h-9V8Zm2 0a2.500 2.500 0 0 1 5 0M12 5.500v-3M8.500 13 5 20.500M3.500 20.500h3M15.500 13l3.500 7.500m-1.500 0h3M12 13v8',
  /** A way with its two ends, a shield, and a printed page. */
  route: 'M6.500 18.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM21.500 5.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM6.500 18.500h8a3.500 3.500 0 0 0 0-7h-5a3 3 0 0 1 0-6h8',
  /** A ship's wheel. */
  wheel: 'M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM12 2.500V10m0 4v7.500M2.500 12H10m4 0h7.500M5.300 5.300l5.300 5.300m2.800 2.800 5.300 5.300M18.700 5.300l-5.300 5.300m-2.800 2.800-5.300 5.300',
  /** A kitchen scale with something on it. */
  mass: 'M5 21h14l-2-10H7L5 21ZM12 11V7M7 7h10M12 18l2.500-3.500',
  /** Three rounds of ammunition. */
  rounds: 'M4 21V10c0-2.500 1-4.500 2-6 1 1.500 2 3.500 2 6v11H4ZM10 21V10c0-2.500 1-4.500 2-6 1 1.500 2 3.500 2 6v11h-4ZM16 21V10c0-2.500 1-4.500 2-6 1 1.500 2 3.500 2 6v11h-4ZM4 17h4m2 0h4m2 0h4',
  /** A rocket on its way. */
  missile: 'M21 3c-5 0-8 2-11 6l-4 .5L3 13l5 .5L10.500 16l.5 5 3.500-3 .5-4c4-3 6-6 6-11ZM7 17l-3 3',
  /** An open eye: have a look at it. */
  seen: 'M3 12c2.500-4.300 5.500-6.500 9-6.500s6.500 2.200 9 6.500c-2.500 4.300-5.500 6.500-9 6.500S5.500 16.300 3 12ZM14.500 12a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z',
  /** An eye with a line through it. */
  unseen: 'M3 12c2.500-4.300 5.500-6.500 9-6.500s6.500 2.200 9 6.500c-2.500 4.300-5.500 6.500-9 6.500S5.500 16.300 3 12ZM14.500 12a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM4 20 20 4',
  /** Away, and fast. */
  away: 'M4 6l6 6-6 6M11 6l6 6-6 6M20 5v14',
  shield: 'M12 3l7 2.500v5.500c0 4.500-3 7.800-7 10-4-2.200-7-5.500-7-10V5.500L12 3ZM12 7.500v8M8.500 11.500h7',
  news: 'M4 5h13v14H6a2 2 0 0 1-2-2V5Zm13 4h3v8a2 2 0 0 1-2 2M7 8.500h7M7 12h7M7 15.500h4',
  /** Engineering: a spanner, and what stands in the stern. */
  engine: 'M20.800 6 17.500 9.300 14.700 6.500 18 3.200a5 5 0 0 0-6.400 6.400L3.800 17.400a2 2 0 0 0 2.800 2.800l7.800-7.800A5 5 0 0 0 20.800 6Z',
  drive: 'M9 3h6v4l3.500 9h-13L9 7V3Zm0 4h6M8 19.500 7.500 21m4.500-1.500v2m4-2 .5 1.500',
  reactor: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3.500 12c0-2 3.800-3.600 8.500-3.600s8.500 1.600 8.500 3.600-3.800 3.600-8.500 3.600S3.500 14 3.500 12ZM12 3.500c2 0 3.600 3.800 3.600 8.500s-1.600 8.500-3.600 8.500-3.600-3.800-3.600-8.500S10 3.500 12 3.500Z',
  radiators: 'M4 4h16v9H4V4Zm4 0v9m4-9v9m4-9v9M7 16c0 2 1.500 2 1.500 4.500M11.500 16c0 2 1.500 2 1.500 4.500M16 16c0 2 1.500 2 1.500 4.500',
  arm: 'M3.500 20.500h8m-4 0v-3.500L6 9.500l9.500-5L19 10v2.500M15.500 16v-3.500h6.500V16M6 11a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3Z',
  crawler: 'M7 10h10a2 2 0 0 1 2 2v2H5v-2a2 2 0 0 1 2-2ZM6.500 14 4 19m8-5v5m5.500-5 2.500 5M12 10V6m-1.800 0h3.600',
  collar: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Zm0 4.300a4.200 4.200 0 1 0 0 8.400 4.200 4.200 0 0 0 0-8.400ZM12 3.500v4.300m0 8.400v4.300M3.500 12h4.300m8.400 0h4.300',
  hum: 'M12 12v.01M9 9a4.300 4.300 0 0 0 0 6m6-6a4.300 4.300 0 0 1 0 6M6.500 6.500a7.800 7.800 0 0 0 0 11m11-11a7.800 7.800 0 0 1 0 11',
  belt: 'M2.500 12c0-2.800 4.200-5 9.500-5s9.500 2.200 9.500 5-4.200 5-9.500 5-9.500-2.200-9.500-5ZM12 12v.01M6.200 8.700l1.600.6m8.400 5.600 1.700.6M16.800 8.200l-1.500.7M7 15.800l1.300-.8',
  heat: 'M12 3c3.700 4 5.500 6.800 5.500 10a5.500 5.500 0 0 1-11 0c0-1.800.8-3.400 2.200-4.800.3 1.500.9 2.400 1.900 2.900-.5-3 .1-5.500 1.400-8.100Z',
  radar: 'M12 12 18.300 5.800M20 9a8.500 8.500 0 1 1-4.300-4.700M15.800 10.500a4 4 0 1 1-2.300-2.300M12 12v.01',
  echo: 'M2.500 12H7l1.800-5.500 3.200 12 2.600-9.500 1.600 3h5.300',
  /** A house with a flag on its roof, a loop with two stops on it, and bays off a shaft. */
  company: 'M5 20.500V10l7-4 7 4v10.500M3.500 20.500h17M12 6V2.500h4.500L15 4l1.500 1.500H12M10 20.500v-5h4v5M8.500 12.500h.01m6.990 0h.01',
  lines: 'M8 7.500h8a4.500 4.500 0 0 1 0 9H8a4.500 4.500 0 0 1 0-9ZM11 5l2.500 2.500L11 10M13 14l-2.500 2.500L13 19',
  bases: 'M2.500 9c3-3.500 6-5 9.500-5s6.500 1.500 9.500 5M12 4v16M12 12H6.500V9.500M12 12h5.500V9.500M12 18H5v-3m7 3h7v-3',
  // Two flags on one field: who runs the ports, and who else flies.
  powers: 'M4.500 21V4.500M4.500 5h8.500l-2 3 2 3H4.500M13 21V9.500M13 10h7.500l-2 2.750 2 2.750H13',
  // A flask, half full.
  lab: 'M9 3.500h6M10 3.500v6L5 18a1.700 1.700 0 0 0 1.500 2.500h11A1.700 1.700 0 0 0 19 18l-5-8.500v-6M7.500 14.500h9',
  // Three faces of a mirror.
  glass: 'M12 2.800l4 2.300v4.600l-4 2.300-4-2.300V5.100zM8 9.700v0l-4 2.300v4.600l4 2.300 4-2.300V12zM16 9.700l4 2.300v4.600l-4 2.300-4-2.300V12z',
  // A head and two tails.
  comet: 'M16.500 11.500a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM15.800 9.300 21 3.500M12.800 7.500 15.500 3M16.500 12l4.500-2M5.500 19.500v.01',
  /** A head on its string, and the ground it goes into. */
  drill: 'M9 3h6v4.500H9V3Zm1.500 4.500h3V11h-3V7.500ZM8.500 11h7L14 15h-4l-1.500-4Zm1.500 4 2 6 2-6M3.500 17.500H8m8 0h4.500',
} as const;
/** Every icon of the page by name. A place of a town is its own name, so `claims`, `hold` and `cabins` are kept beside the short ones. */
export const iconPaths = { ...drawn, claims: drawn.claim, hold: drawn.pod, cabins: drawn.cabin } as const;
export type IconName = keyof typeof iconPaths;
/** The twelve the towns card asks for, in its order. */
export const townIcons = ['harbour', 'exchange', 'yard', 'bar', 'claim', 'fuel', 'provisions', 'purse', 'pod', 'cabin', 'cradle', 'crew'] as const satisfies readonly IconName[];

export function Icon(props: { name: IconName; size?: number }) {
  return (
    <svg
      class="uc-icon"
      width={props.size ?? 20}
      height={props.size ?? 20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={iconPaths[props.name]} />
    </svg>
  );
}
export const iconNames = Object.keys(iconPaths) as IconName[];

/** Her own mark: her plan from above, bow to the upper right, traced from the hull as built. */
export function Mark(props: { size?: number }) {
  return (
    <svg class="uc-hullmark" width={props.size ?? 24} height={props.size ?? 24} viewBox={`0 0 ${markBox} ${markBox}`} fill="currentColor" aria-hidden="true">
      <path d={windfallMark} />
    </svg>
  );
}
