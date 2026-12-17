// The catalog as the UI sees it: server functions the pages call directly.
// On the server they are plain calls; in the browser, typed fetches. query()
// caches each read by its arguments and de-duplicates concurrent callers.
import { query } from '@solidjs/router';

import { catalogStatus, listSystems, loadSystem } from '../server/catalog';
import { PAGE_SIZE, type SystemSort } from './catalog-types';

export const getSystems = query(async (q: string, sort: SystemSort, multi: boolean, page: number) => {
  'use server';
  const index = Number.isInteger(page) && page >= 0 && page < 10_000 ? page : 0;
  return listSystems({ q, sort, multi, offset: index * PAGE_SIZE, limit: PAGE_SIZE });
}, 'systems');

export const getSystem = query(async (id: string) => {
  'use server';
  return loadSystem(id);
}, 'system');

export const getCatalogStatus = query(async () => {
  'use server';
  return catalogStatus();
}, 'catalog-status');
