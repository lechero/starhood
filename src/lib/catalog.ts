// The catalog as the UI sees it: server functions the pages call directly.
// On the server they are plain calls; in the browser, typed fetches. query()
// caches each read by its arguments and de-duplicates concurrent callers.
import { query } from '@solidjs/router';

import { catalogStatus, listSystems, loadStarField, loadSystem } from '../server/catalog';
import { PAGE_SIZE, type PlanetFilter, type SystemSort } from './catalog-types';

export const getSystems = query(async (q: string, sort: SystemSort, planets: PlanetFilter, page: number) => {
  'use server';
  const index = Number.isInteger(page) && page >= 0 && page < 10_000 ? page : 0;
  return listSystems({ q, sort, planets, offset: index * PAGE_SIZE, limit: PAGE_SIZE });
}, 'systems');

export const getSystem = query(async (id: string) => {
  'use server';
  return loadSystem(id);
}, 'system');

/** The star systems around one system: what the viewer shows when you zoom out. */
export const getStarField = query(async (id: string) => {
  'use server';
  return loadStarField(id);
}, 'star-field');

export const getCatalogStatus = query(async () => {
  'use server';
  return catalogStatus();
}, 'catalog-status');
