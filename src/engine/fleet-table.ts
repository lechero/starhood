// One row of a fleet that stands in the encyclopedia: how large a ship is and
// how we know it. Each borrowed universe has a table of these rows.

/** Stated by the source, inferred from what it compares, or our own choice. */
export type Basis = 'stated' | 'inferred' | 'ours';
export type SizeRow<Fleet extends string> = {
  name: string;
  kind: string;
  fleet: Fleet;
  role: string;
  /** Metres: length, beam and height. */
  metres: number;
  beam: number;
  height: number;
  /** Bow to stern, for the rare hull that is taller than she is long. Her
   * `metres` is then her height. */
  deep?: number;
  basis: Basis;
  /** Where beam and height come from, if they are not our own. */
  cross?: 'stated' | 'measured';
  /** The line of reasoning, with the evidence it rests on. */
  why: string;
  at?: string;
  /** Lines of the evidence log of her universe that the size rests on. */
  evidence: readonly string[];
  sisters?: string[];
  crew?: string;
  /** The number of the book that she gives away, because she tells how it ends or is first seen in it.
   * She stays covered until the reader has finished that book. */
  spoiler?: number;
};
