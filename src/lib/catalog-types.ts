/** Shapes shared by the catalog's server queries and the pages that show them. */

export const SYSTEM_SORTS = ['distance', 'planets', 'recent', 'name'] as const;
export type SystemSort = (typeof SYSTEM_SORTS)[number];

export const isSystemSort = (value: unknown): value is SystemSort =>
  typeof value === 'string' && (SYSTEM_SORTS as readonly string[]).includes(value);

export const PAGE_SIZE = 60;

/** One row of the catalog: enough to list a system without loading its bodies. */
export interface SystemSummary {
  id: string;
  name: string;
  distancePc: number | null;
  starCount: number;
  planetCount: number;
  moonCount: number;
  spectralType: string | null;
  starTempK: number | null;
  starColor: string;
  discoveryYear: number | null;
  source: string;
  /** Planets, nearest first: orbit radius in AU and size in Earth radii. */
  planets: { a: number; r: number }[];
}

export interface SystemPage {
  items: SystemSummary[];
  total: number;
  /** Offset of the next page, or null on the last one. */
  nextOffset: number | null;
}

export interface CatalogSource {
  id: string;
  name: string;
  homepage: string;
  state: 'never' | 'syncing' | 'fresh' | 'stale' | 'error';
  lastSyncedAt: number | null;
  error: string | null;
}

export interface CatalogStatus {
  systems: number;
  planets: number;
  moons: number;
  syncing: boolean;
  sources: CatalogSource[];
}
