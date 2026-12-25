import type { SideId } from '~/data/black-ship/text';
import type { Faction } from '~/data/new-species/text';

// The stories describe hardly any emblem, so these are ours. One color, one line
// weight, and clear at 24 pixels.
const marks: Record<Faction | SideId, string> = {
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

  // A bird of prey over a wreath. This one is in the source, and the drawing is ours.
  'tbs-astor':
    'M12 10 3 5c0 4 3 7 7 8l2 3 2-3c4-1 7-4 7-8l-9 5ZM12 4v6M5.5 15.5c1 3 3.5 5 6.5 5.3 3-.3 5.5-2.3 6.5-5.3M7.6 18.2l-2.4.4M16.4 18.2l2.4.4',
  // A crown that somebody has turned over.
  'tbs-draymor': 'M4 7h16l-1.6 9-3.6-4L12 18l-2.8-6-3.6 4L4 7ZM4 4h16',
  // A plain shield with a bolted seam.
  'tbs-cayston': 'M5 4h14v8c0 4-3 7-7 9-4-2-7-5-7-9V4ZM12 4v17M8 8h.1M16 8h.1M8 12.5h.1M16 12.5h.1',
  // A ship seen from the front, and nothing round her.
  'tbs-black-ships': 'M12 3 9.8 12 3 17l7-1.6L12 21l2-5.6 7 1.6-6.8-5L12 3Z',
  // A house with many windows.
  'tbs-principality': 'M4 21V9l8-6 8 6v12H4ZM8.5 21v-6h7v6M8.5 10.8h.1M12 10.8h.1M15.5 10.8h.1',
  // Things that do not match, joined all the same.
  'tbs-wood-shaft': 'M8 8h8v8H8zM12 8V2.5M16 10h5.5V6M8 14H2.5v4M13.5 16v5.5h4M9.5 8 6 4.5',
  // A seed with a claw at both ends.
  'tbs-drazzan': 'M12 3c5 4 5 14 0 18-5-4-5-14 0-18ZM12 7v10M17.5 5.5c4 3 4 10 0 13M6.5 5.5c-4 3-4 10 0 13',
  // Six feathers.
  'tbs-ykanti':
    'M12 21C10 15 10 8 12 3c2 5 2 12 0 18ZM12 21C7.500 17 5 12 5 6.500 9 9 11.500 15 12 21ZM12 21c4.500-4 7-9 7-14.500C15 9 12.500 15 12 21ZM12 21c-4.500-.8-7.500-3.300-9.500-7.500M12 21c4.500-.8 7.500-3.300 9.500-7.500',
  // A patched plate with a grin.
  'tbs-pirates':
    'M5 5h14v9l-3 6H8l-3-6V5ZM9 9.500v.2M15 9.500v.2M8.500 14h7M10.500 14v2.500M13.500 14v2.500M3 3l3 3M21 3l-3 3',
  // Far lights.
  'tbs-others': 'M6 6h.1M18 5h.1M12 10h.1M5 15h.1M19 14h.1M11 19h.1M6 6l6 4 6-5M12 10l7 4M12 10l-7 5 6 4',
};
export function Emblem(props: { faction: Faction | SideId; size?: number }) {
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
