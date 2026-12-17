// GET /api/systems/:id — one system with all its bodies, in the viewer's shape.
import type { APIHandler } from 'filesystem-routing/api';

import { loadSystem } from '../../../server/catalog';

export const GET: APIHandler = async ({ params }) => {
  const system = await loadSystem(params?.id);
  if (!system) return Response.json({ error: 'No such system' }, { status: 404 });
  return Response.json(system, { headers: { 'cache-control': 'public, max-age=300' } });
};
