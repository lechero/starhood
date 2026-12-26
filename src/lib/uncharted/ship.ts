// Every number of the Magpie class in one place. Pure data: the flight, the
// yard, the towns and the guide all read it from here.
export const POD_KG = 50;
/** A passenger and what they bring, for the planner. */
export const HEAD_KG = 110;

export const magpie = {
  id: 'magpie',
  class: 'Magpie',
  name: 'Windfall',
  code: 'MG',
  registry: 'MG-0417',
  metres: 140,
  dryKg: 8_000,
  tankKg: 12_000,
  pods: 20,
  cabins: 4,
  bunks: 6,
  drive: [1, 1.5],
  provisionsDays: 120,
  cradles: 2,
  cradleMetres: 25,
  craft: ['wren'],
  fabricator: { lines: 1, tooling: 0, bunkerKg: 600 },
  hullPoints: 60,
} as const;

export const wren = {
  id: 'wren',
  class: 'Wren',
  metres: 19,
  pods: 2,
  seats: 4,
  /** Hours for one run to a station or a ground site and back. */
  runHours: 1,
  price: 1_400,
} as const;

/** The small craft a cradle can hold, and what a yard asks for one. */
export const craftKinds = {
  wren: { name: 'Wren shuttle', metres: 19, price: 1_400, yard: 1, word: 'Four seats and two pods. Takes a drill pack.' },
  harvester: { name: 'Harvester', metres: 24, price: 3_800, yard: 2, word: 'Digs alone and brings four pods a trip.' },
  fighter: { name: 'Light fighter', metres: 21, price: 9_500, yard: 3, word: 'One seat and two guns. Raiders count it before they close.' },
} as const;
export type CraftKind = keyof typeof craftKinds;
