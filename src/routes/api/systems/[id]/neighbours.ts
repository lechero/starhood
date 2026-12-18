// GET /api/systems/:id/neighbours?limit= — the nearest star systems to one
// system, nearest first, with positions measured from it (parsecs, ecliptic axes).
import type { APIHandler } from 'filesystem-routing/api';

import { loadStarField } from '../../../../server/catalog';

export const GET: APIHandler = async ({ params, request }) => {
  const limit = new URL(request.url).searchParams.get('limit');
  const field = await loadStarField(params?.id, limit ? Number(limit) : undefined);
  if (!field) return Response.json({ error: 'No such system, or its position is unknown' }, { status: 404 });
  return Response.json(field, { headers: { 'cache-control': 'public, max-age=300' } });
};
