// Icons for the places of a town, the purse and the state of the ship. One
// weight and one grid, so they sit beside the deck's own.
const paths = {
  harbour: 'M12 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 4V20m-4-8h8M5 14c.6 3.4 3.4 6 7 6s6.400-2.600 7-6',
  exchange: 'M12 4v16M7 20h10M5 8h14M5 8l-2.500 6a3 3 0 0 0 5 0L5 8Zm14 0-2.500 6a3 3 0 0 0 5 0L19 8Z',
  yard: 'M4 20h16M6 20V9l6-4 6 4v11M9 20v-5h6v5M12 5V3m-3 9h6',
  bar: 'M6 4h12l-1.500 8a4.500 4.500 0 0 1-9 0L6 4Zm6 12.500V20m-3.500 0h7M7 8h10',
  jobs: 'M8 4h8v3H8V4ZM6 5.500H5V20h14V5.500h-1M8.500 11h7m-7 3.500h7m-7 3.500h4',
  claims: 'M4 20 14 10m-2.500-5.500c3 .2 6 1.800 8 5m-7.200-2.300 3 3M5 8l1.200-2.500L8.500 5 7 7.500 5 8Z',
  purse: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Zm2.800 5.700c-.6-.9-1.600-1.400-2.800-1.400-1.800 0-3 1-3 2.300 0 3 6 1.400 6 4.300 0 1.300-1.200 2.300-3 2.300-1.300 0-2.400-.6-3-1.500M12 6v1.800m0 8.400V18',
  fuel: 'M12 3.500c3.500 4.200 5.500 7.200 5.500 10a5.500 5.500 0 0 1-11 0c0-2.800 2-5.800 5.500-10Zm-2.300 10.500a2.500 2.500 0 0 0 2.300 2.300',
  provisions: 'M4 8.500 12 5l8 3.500v8L12 20l-8-3.500v-8Zm0 0 8 3.500m0 0 8-3.500M12 12v8M8 6.800l8 3.500',
  hold: 'M4 13h7v7H4v-7Zm9 0h7v7h-7v-7ZM8.500 5h7v7h-7V5Z',
  cabins: 'M3.500 18v-9m0 6h17v3m0-3v-2.500a2.500 2.500 0 0 0-2.500-2.500H10V15M6.800 12.800a1.600 1.600 0 1 0 0-3.200 1.600 1.600 0 0 0 0 3.200Z',
  hull: 'M12 3.500 19 6v5.500c0 4.200-2.800 7.300-7 9-4.200-1.700-7-4.800-7-9V6l7-2.500Zm0 4.500v8m-3.500-4h7',
  crew: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5.500 8c.4-3 2.600-5 5.500-5s5.100 2 5.500 5M16 11a2.500 2.500 0 1 0-1-4.800M17 14c2 .5 3.300 2.200 3.500 4.500',
  wren: 'M4 14.500 9 9h6l5 5.500-2 2.500H6l-2-2.500Zm5-5.500 1.500-3h3L15 9m-6 8v2.500m6-2.500v2.500M10 12.500h4',
  story: 'M5 4.500h9.500a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.500Zm0 12.500a3 3 0 0 1 3-3h9.500M9 8h5',
  ledger: 'M5 4h14v16H5V4Zm3.500 4.500h7m-7 3.500h7m-7 3.500h4',
  clock: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Zm0 4V12l3 2',
  bench: 'M4 9h16v3H4V9Zm2 3v8m12-8v8M8 9V6h8v3m-9 7h10',
  deed: 'M6 3.500h9l3 3V20.500H6V3.500Zm9 0v3h3M9 10h6m-6 3.500h6M12 17a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3Z',
  raider: 'M12 3 4 9l3 9 5 3 5-3 3-9-8-6Zm-3 8 2 1.500M15 11l-2 1.500M10 16h4',
} as const;
export type IconName = keyof typeof paths;

export function Icon(props: { name: IconName; size?: number }) {
  return (
    <svg
      class="uc-icon"
      width={props.size ?? 20}
      height={props.size ?? 20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={paths[props.name]} />
    </svg>
  );
}
export const iconNames = Object.keys(paths) as IconName[];
