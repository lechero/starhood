import type { StarSystem } from '../../lib/astro/types';

/**
 * A trusted upstream catalogue. An adapter's whole job is to turn that
 * catalogue into `StarSystem`s; storage, scheduling and logging are shared.
 */
export interface SourceAdapter {
  id: string;
  name: string;
  /** The only host this adapter may contact. Enforced by the fetcher it is handed. */
  host: string;
  homepage: string;
  /** How long a successful sync stays fresh. */
  refreshHours: number;
  load(fetchJson: (url: string) => Promise<unknown>): Promise<{ rows: number; systems: StarSystem[] }>;
}
