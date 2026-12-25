import type { Faction } from '~/data/new-species/text';

// The story describes no emblem, so these five are ours. One color, one line
// weight, and clear at 24 pixels.
const marks: Record<Faction, string> = {
  // Four peoples, one ring.
  'united-systems':
    'M12 4a8 8 0 0 1 8 8M12 20a8 8 0 0 1-8-8M20 12a8 8 0 0 1-8 8M4 12a8 8 0 0 1 8-8M12 2v4M12 18v4M2 12h4M18 12h4M12 9.5 14.5 12 12 14.5 9.5 12Z',
  // Eight members round one table.
  republic:
    'M12 3v3.4M12 17.6V21M3 12h3.4M17.6 12H21M5.6 5.6 8 8M16 16l2.4 2.4M18.4 5.6 16 8M8 16l-2.4 2.4M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0Z',
  // One block, repeated.
  'omni-union':
    'M3 3h5v5H3zM9.5 3h5v5h-5zM16 3h5v5h-5zM3 9.5h5v5H3zM16 9.5h5v5h-5zM3 16h5v5H3zM9.5 16h5v5h-5zM16 16h5v5h-5z',
  // The ring of the United Systems, broken open.
  'gont-insurrection': 'M9 4.6A8 8 0 0 0 9 19.4M15 4.6a8 8 0 0 1 0 14.8M12 3v18M8.5 9.5 12 6l3.5 3.5',
  // A world, and nobody on it.
  dorin: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM4.6 9h14.8M4.6 15h14.8',
};
export function Emblem(props: { faction: Faction; size?: number }) {
  return (
    <svg
      width={props.size ?? 24}
      height={props.size ?? 24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linejoin="round"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d={marks[props.faction]} />
    </svg>
  );
}
