import type { Vec3 } from '../../lib/astro/kepler';

// How Raptors fly together. The counts are from the story and its wiki. The
// distances are ours: each one has room to turn without touching the next.
// Every place is metres from the leader: ahead, to port and up.

/** The same formation behind each of its leaders. */
const behind = (leaders: Vec3[], group: Vec3[]) =>
  leaders.flatMap((at) => group.map((place) => place.map((v, i) => v + at[i]) as Vec3));

const squadron: Vec3[] = [
  [0, 0, 0],
  [-17, 21, 1.5],
  [-17, -21, 1.5],
  [-34, 42, 3],
  [-34, -42, 3],
];
/** Four squadrons in a diamond. */
const wedge = behind([[0, 0, 0], [-62, 62, 9], [-62, -62, 9], [-124, 0, 18]], squadron); // prettier-ignore
/** Four wedges in a larger one. */
const wing = behind([[0, 0, 0], [-190, 180, 34], [-190, -180, 34], [-380, 0, 68]], wedge); // prettier-ignore
/** Three wings side by side, the middle one ahead. */
const talon = behind([[0, 0, 0], [-300, 560, 60], [-300, -560, 60]], wing); // prettier-ignore

export const formations = { squadron, wedge, wing, talon } as const;
