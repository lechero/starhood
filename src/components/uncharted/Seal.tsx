import type { OwnerId, StationOwner } from '~/lib/uncharted/owners';

/** The mark of each power: on its door, its card, its flag and the sign at its pier. Drawn in a box of 24. */
export const seals: Record<OwnerId, string> = {
  'earth-accord': 'M5 12h14M12 5Q5 12 12 19Q19 12 12 5M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M2 9l2 7 4 4m14-11-2 7-4 4',
  'mars-commonwealth': 'M3 16 10 5l4 7 2-3 5 7ZM6 19h12M7 11h6',
  selene: 'M15 4a8 8 0 1 0 5 12A9 9 0 0 1 15 4ZM5 20 20 5m-4 0h4v4',
  meridian: 'M3 8h7l3 4-3 4H3m9-10 5 6-5 6m5-12 5 6-5 6',
  halden: 'm3 8 9-5 9 5-9 5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  occator: 'M12 3C10 7 5 11 5 15a7 7 0 0 0 14 0c0-4-5-8-7-12ZM3 15q5-4 9 0t9 0',
  ironvale: 'm4 6 8-3 8 3v6q0 5-8 9-8-4-8-9ZM8 10l4 5 4-5m-4-3v8',
  ishtar: 'M12 21V10M4 5q0 10 8 10 0-10-8-10Zm16 0q0 10-8 10 0-10 8-10ZM7 21h10',
  freehold: 'm4 7 13 13 3-3L7 4H4ZM4 17 17 4h3v3L7 20Z',
  jovian: 'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M5.6 9.5h12.8M5.6 14.5H14M2 20Q12 25 22 20M21 4v.1M17 2.5v.1M3 4v.1M7 2.5v.1',
  'titan-assembly': 'M17 11a5 5 0 1 1-10 0 5 5 0 0 1 10 0M7.5 13C2 16 1 19 5 18.5S16 14 20 9s1-6-3.5-3.2M6 21q3-2 6 0t6 0',
  longline: 'M2 12h13M15 12l-3-3m3 3-3 3M19 12h.1M22 12h.1M5 7v10M2 9v6',
  'far-wardens': 'M12 3v5M9 8h6l2 13H7ZM10 13h4M4 5 7 7M20 5l-3 2M2 11h3M22 11h-3',
};

export function Seal(props: { owner: StationOwner }) {
  return (
    <svg class="uc-seal" style={{ color: props.owner.ink }} viewBox="0 0 32 32" fill="none" stroke="currentColor"
      stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M16 1 29 8v16l-13 7-13-7V8Z" opacity=".54" fill="currentColor" fill-opacity=".12" />
      <path transform="translate(4 4)" d={seals[props.owner.id]} />
    </svg>
  );
}
